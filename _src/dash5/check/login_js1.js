
    document.body.classList.add('visible');

    function switchTab(tab) {
        var tl = document.getElementById('tabLogin'), tr = document.getElementById('tabRegister');
        var fl = document.getElementById('formLogin'), fr = document.getElementById('formRegister');
        // вкладки регистрации может не быть (регистрация закрыта) — код не должен падать
        if (!tr && tab === 'register') tab = 'login';
        if (tl) { tl.classList.toggle('active', tab === 'login'); tl.setAttribute('aria-selected', tab === 'login'); }
        if (tr) { tr.classList.toggle('active', tab === 'register'); tr.setAttribute('aria-selected', tab === 'register'); }
        if (fl) fl.classList.toggle('hidden', tab !== 'login');
        if (fr) fr.classList.toggle('hidden', tab !== 'register');
        var le = document.getElementById('loginError'), re = document.getElementById('registerError'), rs = document.getElementById('registerSuccess');
        if (le) le.classList.add('hidden');
        if (re) re.classList.add('hidden');
        if (rs) rs.classList.add('hidden');
    }

    function togglePw(inputId, btn) {
        var inp = document.getElementById(inputId);
        if (inp.type === 'password') {
            inp.type = 'text';
            setIcon(btn, 'eye-off');
        } else {
            inp.type = 'password';
            setIcon(btn, 'eye');
        }
    }

    function checkPwStrength(val) {
        var bar = document.getElementById('pwStrengthBar');
        var txt = document.getElementById('pwStrengthText');
        if (!val) { bar.style.width = '0'; txt.textContent = ''; return; }
        var score = 0;
        if (val.length >= 3) score++;
        if (val.length >= 6) score++;
        if (/[A-ZА-Я]/.test(val) && /[a-zа-я]/.test(val)) score++;
        if (/\d/.test(val)) score++;
        if (/[^A-Za-zА-Яа-я0-9]/.test(val)) score++;
        var levels = [
            {w:'20%',c:'var(--danger)',t:'Очень слабый'},
            {w:'40%',c:'var(--danger)',t:'Слабый'},
            {w:'60%',c:'var(--warning)',t:'Средний'},
            {w:'80%',c:'var(--info)',t:'Хороший'},
            {w:'100%',c:'var(--success)',t:'Надёжный'}
        ];
        var l = levels[Math.min(score, 4)];
        bar.style.width = l.w;
        bar.style.background = l.c;
        txt.textContent = l.t;
        txt.style.color = l.c;
    }

    function doLogin() {
        const btn = document.getElementById('loginBtn');
        const err = document.getElementById('loginError');
        const login = document.getElementById('login').value.trim();
        const password = document.getElementById('password').value;

        if (!login || !password) {
            err.textContent = 'Заполните все поля';
            err.classList.remove('hidden');
            return;
        }

        btn.disabled = true;
        btn.textContent = 'Вход...';
        err.classList.add('hidden');

        fetch('/api/dashboard/login', {
            method: 'POST',
            headers: {'Content-Type': 'application/json'},
            body: JSON.stringify({username: login, password: password})
        })
        .then(res => res.json())
        .then(data => {
            btn.disabled = false;
            btn.textContent = 'Войти';
            if (data.success) {
                localStorage.setItem('dashboard_token', data.token);
                localStorage.setItem('dashboard_user', data.login);
                window.location.href = '/dashboard';
            } else {
                err.textContent = data.error || 'Ошибка входа';
                err.classList.remove('hidden');
            }
        })
        .catch(() => {
            err.textContent = 'Ошибка соединения';
            err.classList.remove('hidden');
            btn.disabled = false;
            btn.textContent = 'Войти';
        });
    }

    function doRegister() {
        const btn = document.getElementById('registerBtn');
        const err = document.getElementById('registerError');
        const ok = document.getElementById('registerSuccess');
        const login = document.getElementById('regLogin').value.trim();
        const password = document.getElementById('regPassword').value;

        if (!login || !password) {
            err.textContent = 'Заполните все поля';
            err.classList.remove('hidden');
            ok.classList.add('hidden');
            return;
        }
        if (password.length < 3) {
            err.textContent = 'Пароль слишком короткий (мин. 3 символа)';
            err.classList.remove('hidden');
            ok.classList.add('hidden');
            return;
        }

        btn.disabled = true;
        btn.textContent = 'Регистрация...';
        err.classList.add('hidden');
        ok.classList.add('hidden');

        fetch('/api/dashboard/register', {
            method: 'POST',
            headers: {'Content-Type': 'application/json'},
            body: JSON.stringify({name: login, password: password})
        })
        .then(res => res.json())
        .then(data => {
            btn.disabled = false;
            btn.textContent = 'Зарегистрироваться';
            if (data.success) {
                ok.textContent = 'Аккаунт создан! Теперь можете войти.';
                ok.classList.remove('hidden');
                document.getElementById('regLogin').value = '';
                document.getElementById('regPassword').value = '';
                setTimeout(() => { switchTab('login'); document.getElementById('login').value = login; }, 2000);
            } else {
                err.textContent = data.error || 'Ошибка регистрации';
                err.classList.remove('hidden');
            }
        })
        .catch(() => {
            err.textContent = 'Ошибка соединения';
            err.classList.remove('hidden');
            btn.disabled = false;
            btn.textContent = 'Зарегистрироваться';
        });
    }

    document.getElementById('password').addEventListener('keydown', e => {
        if (e.key === 'Enter') doLogin();
    });
    var regPw = document.getElementById('regPassword');  // поля регистрации может не быть
    if (regPw) regPw.addEventListener('keydown', e => {
        if (e.key === 'Enter') doRegister();
    });
