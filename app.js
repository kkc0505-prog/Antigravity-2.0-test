document.addEventListener('DOMContentLoaded', () => {
    // -------------------------------------------------------------
    // 1. 공통 네비게이션 액티브 처리 & 모바일 토글 메뉴
    // -------------------------------------------------------------
    const currentPath = window.location.pathname;
    const pageName = currentPath.substring(currentPath.lastIndexOf('/') + 1);
    
    const navLinks = document.querySelectorAll('.nav-link');
    navLinks.forEach(link => {
        const href = link.getAttribute('href');
        if (pageName === href || (pageName === '' && href === 'index.html')) {
            link.classList.add('active');
        } else {
            link.classList.remove('active');
        }
    });

    const mobileMenuBtn = document.getElementById('mobile-menu-btn');
    const navMenuList = document.getElementById('nav-menu-list');

    if (mobileMenuBtn && navMenuList) {
        mobileMenuBtn.addEventListener('click', () => {
            mobileMenuBtn.classList.toggle('active');
            navMenuList.classList.toggle('active');
        });
    }

    // -------------------------------------------------------------
    // 2. Intersection Observer 기반 스크롤 페이드인 효과
    // -------------------------------------------------------------
    const fadeSections = document.querySelectorAll('.fade-in-section');
    
    if (fadeSections.length > 0) {
        const observerOptions = {
            root: null,
            threshold: 0.1,
            rootMargin: '0px 0px -50px 0px'
        };

        const observer = new IntersectionObserver((entries, observer) => {
            entries.forEach(entry => {
                if (entry.isIntersecting) {
                    entry.target.classList.add('visible');
                    observer.unobserve(entry.target); // 한 번 노출되면 감시 종료
                }
            });
        }, observerOptions);

        fadeSections.forEach(section => {
            observer.observe(section);
        });
    }

    // -------------------------------------------------------------
    // 3. Projects 페이지: 아코디언 카드 확장 인터랙션
    // -------------------------------------------------------------
    if (pageName === 'projects.html') {
        const projectCards = document.querySelectorAll('.project-card');
        
        projectCards.forEach(card => {
            const summary = card.querySelector('.project-summary');
            const details = card.querySelector('.project-details');
            
            if (summary && details) {
                summary.addEventListener('click', (e) => {
                    // 다른 카드를 모두 닫고 싶다면 아래 주석을 해제하세요.
                    /*
                    projectCards.forEach(c => {
                        if (c !== card && c.classList.contains('expanded')) {
                            c.classList.remove('expanded');
                            c.querySelector('.project-details').style.maxHeight = '0';
                        }
                    });
                    */
                    
                    const isExpanded = card.classList.toggle('expanded');
                    
                    if (isExpanded) {
                        details.style.maxHeight = details.scrollHeight + 'px';
                        
                        // 자연스럽게 열린 카드로 스크롤 포커스 이동 (모바일 배려)
                        setTimeout(() => {
                            card.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
                        }, 300);
                    } else {
                        details.style.maxHeight = '0';
                    }
                });
            }
        });
    }

    // -------------------------------------------------------------
    // 4. Contact 페이지: 폼 검증 및 AJAX 제출
    // -------------------------------------------------------------
    if (pageName === 'contact.html') {
        const contactForm = document.getElementById('contact-form');
        const alertBox = document.getElementById('submit-status-alert');

        if (contactForm && alertBox) {
            contactForm.addEventListener('submit', async (e) => {
                e.preventDefault();
                
                // 입력 필드 값 가져오기
                const name = document.getElementById('form-name').value.trim();
                const email = document.getElementById('form-email').value.trim();
                const phone = document.getElementById('form-phone').value.trim();
                const message = document.getElementById('form-message').value.trim();

                // 간단한 클라이언트 사이드 벨리데이션
                if (!name || !email || !phone || !message) {
                    showAlert('모든 필수 항목(*)을 채워주세요.', 'error');
                    return;
                }

                if (!validateEmail(email)) {
                    showAlert('올바른 이메일 형식을 입력해주세요.', 'error');
                    return;
                }

                // 제출 시작 (버튼 비활성화 및 로딩 표시)
                const submitBtn = contactForm.querySelector('button[type="submit"]');
                const originalBtnText = submitBtn.textContent;
                submitBtn.disabled = true;
                submitBtn.textContent = '제출하는 중...';

                try {
                    const response = await fetch('/api/contact', {
                        method: 'POST',
                        headers: {
                            'Content-Type': 'application/json'
                        },
                        body: JSON.stringify({ name, email, phone, message })
                    });

                    const result = await response.json();

                    if (response.ok && result.success) {
                        showAlert('성공적으로 접수되었습니다. 곧 회신 드리겠습니다!', 'success');
                        contactForm.reset();
                    } else {
                        showAlert(result.message || '서버 오류로 인해 제출에 실패했습니다.', 'error');
                    }
                } catch (error) {
                    showAlert('서버와 통신하는 중 오류가 발생했습니다. 나중에 다시 시도해주세요.', 'error');
                } finally {
                    submitBtn.disabled = false;
                    submitBtn.textContent = originalBtnText;
                }
            });
        }

        function showAlert(msg, type) {
            alertBox.textContent = msg;
            alertBox.className = 'submit-alert ' + type;
            // 화면 상단으로 스크롤 이동하지 않고 상태창이 보일 수 있게 유도
            alertBox.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
        }

        function validateEmail(email) {
            const re = /^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$/;
            return re.test(String(email).toLowerCase());
        }
    }

    // -------------------------------------------------------------
    // 5. Admin 페이지: 문의 데이터 비동기 로드 및 바인딩
    // -------------------------------------------------------------
    if (pageName === 'admin.html') {
        const tableBody = document.getElementById('contacts-table-body');
        const logoutBtn = document.getElementById('logout-btn');

        if (logoutBtn) {
            logoutBtn.addEventListener('click', async () => {
                if (confirm('정말로 로그아웃 하시겠습니까?')) {
                    try {
                        const response = await fetch('/api/logout', {
                            method: 'POST'
                        });
                        if (response.ok) {
                            window.location.href = 'login.html';
                        } else {
                            alert('로그아웃에 실패했습니다.');
                        }
                    } catch (error) {
                        alert('서버 오류로 로그아웃할 수 없습니다.');
                    }
                }
            });
        }

        async function loadContacts() {
            if (!tableBody) return;
            
            try {
                const response = await fetch('/api/contacts');
                if (!response.ok) throw new Error('데이터 로드 실패');
                
                const contacts = await response.json();
                
                if (!contacts || contacts.length === 0) {
                    renderEmptyState();
                    return;
                }
                
                tableBody.innerHTML = '';
                
                // 데이터를 역순으로 렌더링하여 최신 문의가 가장 위에 나오도록 함
                contacts.slice().reverse().forEach(contact => {
                    const tr = document.createElement('tr');
                    
                    // XSS 방지를 위한 안전한 엘리먼트 콘텐츠 대입
                    const tdTime = document.createElement('td');
                    tdTime.className = 'td-timestamp';
                    tdTime.textContent = contact.Timestamp || '-';
                    
                    const tdName = document.createElement('td');
                    tdName.className = 'td-name';
                    tdName.textContent = contact.Name || '-';
                    
                    const tdEmail = document.createElement('td');
                    tdEmail.className = 'td-email';
                    tdEmail.textContent = contact.Email || '-';
                    
                    const tdPhone = document.createElement('td');
                    tdPhone.className = 'td-phone';
                    tdPhone.textContent = contact.Phone || '-';
                    
                    const tdMsg = document.createElement('td');
                    tdMsg.className = 'td-message';
                    tdMsg.textContent = contact.Message || '-';
                    
                    tr.appendChild(tdTime);
                    tr.appendChild(tdName);
                    tr.appendChild(tdEmail);
                    tr.appendChild(tdPhone);
                    tr.appendChild(tdMsg);
                    
                    tableBody.appendChild(tr);
                });
                
            } catch (error) {
                console.error(error);
                tableBody.innerHTML = `
                    <tr>
                        <td colspan="5" class="empty-state">
                            <div class="empty-state-icon" style="color: #991b1b;">⚠️</div>
                            <p>문의 내역 데이터를 불러오지 못했습니다. 서버가 실행 중인지 확인하세요.</p>
                        </td>
                    </tr>
                `;
            }
        }

        function renderEmptyState() {
            tableBody.innerHTML = `
                <tr>
                    <td colspan="5" class="empty-state">
                        <div class="empty-state-icon">📥</div>
                        <p>접수된 문의 내역이 없습니다.</p>
                    </td>
                </tr>
            `;
        }

        // 최초 실행
        loadContacts();
    }

    // -------------------------------------------------------------
    // 6. Login 페이지: 로그인 폼 제출 처리
    // -------------------------------------------------------------
    if (pageName === 'login.html') {
        const loginForm = document.getElementById('login-form');
        const alertBox = document.getElementById('login-status-alert');

        if (loginForm && alertBox) {
            loginForm.addEventListener('submit', async (e) => {
                e.preventDefault();
                
                const username = document.getElementById('login-username').value.trim();
                const password = document.getElementById('login-password').value.trim();

                if (!username || !password) {
                    showLoginAlert('아이디와 비밀번호를 모두 입력해주세요.', 'error');
                    return;
                }

                const submitBtn = loginForm.querySelector('button[type="submit"]');
                const originalBtnText = submitBtn.textContent;
                submitBtn.disabled = true;
                submitBtn.textContent = '인증 중...';

                try {
                    const response = await fetch('/api/login', {
                        method: 'POST',
                        headers: {
                            'Content-Type': 'application/json'
                        },
                        body: JSON.stringify({ username, password })
                    });

                    const result = await response.json();

                    if (response.ok && result.success) {
                        showLoginAlert('로그인에 성공했습니다! 대시보드로 이동합니다...', 'success');
                        setTimeout(() => {
                            window.location.href = 'admin.html';
                        }, 800);
                    } else {
                        showLoginAlert(result.message || '인증에 실패했습니다.', 'error');
                    }
                } catch (error) {
                    showLoginAlert('서버와의 통신에 실패했습니다.', 'error');
                } finally {
                    submitBtn.disabled = false;
                    submitBtn.textContent = originalBtnText;
                }
            });
        }

        function showLoginAlert(msg, type) {
            alertBox.textContent = msg;
            alertBox.className = 'submit-alert ' + type;
            alertBox.style.display = 'block';
        }
    }
});
