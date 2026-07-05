$port = 3000
$listener = New-Object System.Net.HttpListener
$listener.Prefixes.Add("http://localhost:$port/")

try {
    $listener.Start()
    Write-Host "Server started at http://localhost:$port" -ForegroundColor Green
} catch {
    Write-Error "Failed to start server on port $port"
    Exit
}

$Cwd = Get-Location
$utf8BOM = New-Object System.Text.UTF8Encoding($true)

function Get-MimeType($path) {
    $ext = [System.IO.Path]::GetExtension($path).ToLower()
    switch ($ext) {
        ".html" { return "text/html; charset=utf-8" }
        ".css"  { return "text/css; charset=utf-8" }
        ".js"   { return "application/javascript; charset=utf-8" }
        ".jpg"  { return "image/jpeg" }
        ".jpeg" { return "image/jpeg" }
        ".png"  { return "image/png" }
        ".gif"  { return "image/gif" }
        ".svg"  { return "image/svg+xml" }
        ".csv"  { return "text/csv; charset=utf-8" }
        default { return "application/octet-stream" }
    }
}

function Escape-CsvField($field) {
    if ($null -eq $field) { return "" }
    $str = $field.ToString()
    if ($str.Contains(",") -or $str.Contains("""") -or $str.Contains("`n") -or $str.Contains("`r")) {
        return '"' + $str.Replace('"', '""') + '"'
    }
    return $str
}

function Is-Authorized($req) {
    $sessionCookie = $req.Cookies["session"]
    if ($null -ne $sessionCookie -and $sessionCookie.Value -eq "younghee-admin-secure-token") {
        return $true
    }
    return $false
}

$dataDir = Join-Path $Cwd "data"
$csvPath = Join-Path $dataDir "contacts.csv"

function Initialize-Csv {
    if (!(Test-Path $dataDir)) {
        New-Item -ItemType Directory -Path $dataDir | Out-Null
    }
    if (!(Test-Path $csvPath)) {
        [System.IO.File]::WriteAllText($csvPath, "Timestamp,Name,Email,Phone,Message`n", $utf8BOM)
    }
}

Initialize-Csv

while ($listener.IsListening) {
    try {
        $context = $listener.GetContext()
        $request = $context.Request
        $response = $context.Response
        
        $urlPath = $request.Url.LocalPath
        
        if ($urlPath -eq "/") {
            $urlPath = "/index.html"
        }
        
        # Security Guard: Redirect unauthorized users accessing admin.html to login.html
        if ($urlPath -eq "/admin.html") {
            if (!(Is-Authorized $request)) {
                $response.StatusCode = 302
                $response.Headers.Add("Location", "/login.html")
                $response.OutputStream.Close()
                continue
            }
        }
        
        # API: Login
        if ($urlPath -eq "/api/login" -and $request.HttpMethod -eq "POST") {
            $reader = New-Object System.IO.StreamReader($request.InputStream, $utf8BOM)
            $body = $reader.ReadToEnd()
            $reader.Close()
            
            try {
                $creds = ConvertFrom-Json $body
                
                # Check credentials: ID=admin, PW=admin1234
                if ($creds.username -eq "admin" -and $creds.password -eq "admin1234") {
                    # Create HTTPOnly Session Cookie
                    $cookie = New-Object System.Net.Cookie("session", "younghee-admin-secure-token")
                    $cookie.Path = "/"
                    $cookie.HttpOnly = $true
                    $response.AppendCookie($cookie)
                    
                    $jsonRes = '{"success":true,"message":"로그인에 성공했습니다."}'
                    $response.StatusCode = 200
                } else {
                    $jsonRes = '{"success":false,"message":"아이디 또는 비밀번호가 올바르지 않습니다."}'
                    $response.StatusCode = 401
                }
                
                $response.ContentType = "application/json; charset=utf-8"
                $buffer = $utf8BOM.GetBytes($jsonRes)
                $response.ContentLength64 = $buffer.Length
                $response.OutputStream.Write($buffer, 0, $buffer.Length)
            } catch {
                $jsonRes = '{"success":false,"message":"로그인 데이터 처리 실패"}'
                $response.StatusCode = 400
                $response.ContentType = "application/json; charset=utf-8"
                $buffer = $utf8BOM.GetBytes($jsonRes)
                $response.ContentLength64 = $buffer.Length
                $response.OutputStream.Write($buffer, 0, $buffer.Length)
            }
            $response.OutputStream.Close()
            continue
        }
        
        # API: Logout
        if ($urlPath -eq "/api/logout" -and $request.HttpMethod -eq "POST") {
            # Clear cookie by expiring it
            $cookie = New-Object System.Net.Cookie("session", "")
            $cookie.Path = "/"
            $cookie.HttpOnly = $true
            $cookie.Expired = $true
            $response.AppendCookie($cookie)
            
            $jsonRes = '{"success":true,"message":"로그아웃되었습니다."}'
            $response.StatusCode = 200
            $response.ContentType = "application/json; charset=utf-8"
            $buffer = $utf8BOM.GetBytes($jsonRes)
            $response.ContentLength64 = $buffer.Length
            $response.OutputStream.Write($buffer, 0, $buffer.Length)
            $response.OutputStream.Close()
            continue
        }
        
        # API: Submit Contact (Public API, no auth required)
        if ($urlPath -eq "/api/contact" -and $request.HttpMethod -eq "POST") {
            $reader = New-Object System.IO.StreamReader($request.InputStream, $utf8BOM)
            $body = $reader.ReadToEnd()
            $reader.Close()
            
            try {
                $data = ConvertFrom-Json $body
                Initialize-Csv
                
                $timestamp = (Get-Date).ToString("yyyy-MM-dd HH:mm:ss")
                
                $escapedTimestamp = Escape-CsvField $timestamp
                $escapedName = Escape-CsvField $data.name
                $escapedEmail = Escape-CsvField $data.email
                $escapedPhone = Escape-CsvField $data.phone
                $escapedMessage = Escape-CsvField $data.message
                
                $line = "$escapedTimestamp,$escapedName,$escapedEmail,$escapedPhone,$escapedMessage`n"
                [System.IO.File]::AppendAllText($csvPath, $line, $utf8BOM)
                
                $jsonRes = '{"success":true,"message":"문의 내용이 정상적으로 접수되었습니다."}'
                $response.StatusCode = 200
                $response.ContentType = "application/json; charset=utf-8"
                $buffer = $utf8BOM.GetBytes($jsonRes)
                $response.ContentLength64 = $buffer.Length
                $response.OutputStream.Write($buffer, 0, $buffer.Length)
            } catch {
                $jsonRes = '{"success":false,"message":"데이터 처리 중 오류가 발생했습니다."}'
                $response.StatusCode = 400
                $response.ContentType = "application/json; charset=utf-8"
                $buffer = $utf8BOM.GetBytes($jsonRes)
                $response.ContentLength64 = $buffer.Length
                $response.OutputStream.Write($buffer, 0, $buffer.Length)
            }
            $response.OutputStream.Close()
            continue
        }
        
        # API: Get Contacts (Protected)
        if ($urlPath -eq "/api/contacts" -and $request.HttpMethod -eq "GET") {
            if (!(Is-Authorized $request)) {
                $jsonRes = '{"success":false,"message":"Unauthorized"}'
                $response.StatusCode = 401
                $response.ContentType = "application/json; charset=utf-8"
                $buffer = $utf8BOM.GetBytes($jsonRes)
                $response.ContentLength64 = $buffer.Length
                $response.OutputStream.Write($buffer, 0, $buffer.Length)
                $response.OutputStream.Close()
                continue
            }
            
            Initialize-Csv
            $contacts = Import-Csv -Path $csvPath -Encoding UTF8
            
            if ($null -eq $contacts) {
                $contactsArray = @()
            } elseif ($contacts -isnot [array]) {
                $contactsArray = @($contacts)
            } else {
                $contactsArray = $contacts
            }
            
            $jsonRes = ConvertTo-Json $contactsArray -Depth 3
            
            $response.StatusCode = 200
            $response.ContentType = "application/json; charset=utf-8"
            $buffer = $utf8BOM.GetBytes($jsonRes)
            $response.ContentLength64 = $buffer.Length
            $response.OutputStream.Write($buffer, 0, $buffer.Length)
            $response.OutputStream.Close()
            continue
        }
        
        # API: Download Contacts CSV (Protected)
        if ($urlPath -eq "/api/contacts/download" -and $request.HttpMethod -eq "GET") {
            if (!(Is-Authorized $request)) {
                $response.StatusCode = 302
                $response.Headers.Add("Location", "/login.html")
                $response.OutputStream.Close()
                continue
            }
            
            Initialize-Csv
            if (Test-Path $csvPath) {
                $bytes = [System.IO.File]::ReadAllBytes($csvPath)
                $response.StatusCode = 200
                $response.ContentType = "text/csv; charset=utf-8"
                $response.Headers.Add("Content-Disposition", "attachment; filename=contacts.csv")
                $response.ContentLength64 = $bytes.Length
                $response.OutputStream.Write($bytes, 0, $bytes.Length)
            } else {
                $response.StatusCode = 404
            }
            $response.OutputStream.Close()
            continue
        }
        
        $cleanPath = $urlPath.Replace("/", "\").TrimStart("\")
        $filePath = Join-Path $Cwd $cleanPath
        
        if (Test-Path $filePath -PathType Leaf) {
            $bytes = [System.IO.File]::ReadAllBytes($filePath)
            $response.StatusCode = 200
            $response.ContentType = Get-MimeType $filePath
            $response.ContentLength64 = $bytes.Length
            $response.OutputStream.Write($bytes, 0, $bytes.Length)
        } else {
            $errorHtml = "<html><body><h1>404 Not Found</h1><p>File not found: $urlPath</p></body></html>"
            $buffer = $utf8BOM.GetBytes($errorHtml)
            $response.StatusCode = 404
            $response.ContentType = "text/html; charset=utf-8"
            $response.ContentLength64 = $buffer.Length
            $response.OutputStream.Write($buffer, 0, $buffer.Length)
        }
        $response.OutputStream.Close()
        
    } catch {
        Write-Host "Error handling request: $_" -ForegroundColor Red
        if ($null -ne $context -and $null -ne $context.Response) {
            try {
                $context.Response.StatusCode = 500
                $context.Response.OutputStream.Close()
            } catch {}
        }
    }
}

