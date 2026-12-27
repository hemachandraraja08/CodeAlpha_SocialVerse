/* ==========================================================================
   SocialVerse — Authentication Logic (login.html & register.html)
   Genuine Supabase Auth (email/password + email verification).
   No Google OAuth, no demo mode, no stored passwords.
   Validation errors appear ONLY after field interaction or form submit.
   ========================================================================== */

document.addEventListener('DOMContentLoaded', async () => {
  window.SVUI.initTheme();
  window.SVUI.mountLoader();
  const { icon, logoMark } = window.SVIcons;

  document.querySelectorAll('[data-logo-mark]').forEach(el => {
    el.innerHTML = logoMark();
  });

  // If already signed in, redirect straight to home feed
  const existing = await window.SVApi.ready({ redirectIfUnauth: false, needs: [] });
  if (existing.authenticated) {
    const next = new URLSearchParams(window.location.search).get('next') || 'home.html';
    window.location.replace(next);
    return;
  }

  // Password visibility toggles
  document.querySelectorAll('[data-toggle-password]').forEach(btn => {
    btn.innerHTML = icon('eye');
    btn.addEventListener('click', () => {
      const target = document.getElementById(btn.dataset.togglePassword);
      if (!target) return;
      const isPass = target.type === 'password';
      target.type = isPass ? 'text' : 'password';
      btn.innerHTML = icon(isPass ? 'eyeOff' : 'eye');
      btn.setAttribute('aria-label', isPass ? 'Hide password' : 'Show password');
    });
  });

  function showStatus(msg, isSuccess = false) {
    const el = document.getElementById('auth-status-msg');
    if (!el) return;
    el.textContent = msg;
    el.style.display = 'block';
    el.style.borderColor = isSuccess ? 'rgba(16, 185, 129, 0.45)' : 'rgba(239, 68, 68, 0.45)';
    el.style.color = 'var(--text-primary)';
  }

  function clearStatus() {
    const el = document.getElementById('auth-status-msg');
    if (el) el.style.display = 'none';
  }

  // Helper: validate a single field only after user touches it or submits
  function attachFieldValidator(inputEl, errEl, validatorFn) {
    if (!inputEl || !errEl) return () => true;
    let touched = false;
    const run = (force = false) => {
      if (!touched && !force) return true;
      const message = validatorFn(inputEl.value);
      errEl.textContent = message || '';
      inputEl.classList.toggle('error', Boolean(message));
      return !message;
    };
    inputEl.addEventListener('blur', () => { touched = true; run(); });
    inputEl.addEventListener('input', () => { if (touched) run(); });
    return () => { touched = true; return run(true); };
  }

  // Login Form
  const loginForm = document.getElementById('login-form');
  if (loginForm) {
    const emailEl = document.getElementById('login-email');
    const passEl = document.getElementById('login-password');
    const validateEmail = attachFieldValidator(
      emailEl,
      document.getElementById('login-email-err'),
      v => (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v.trim()) ? 'Please enter a valid email address.' : '')
    );
    const validatePass = attachFieldValidator(
      passEl,
      document.getElementById('login-password-err'),
      v => (!v ? 'Please enter your password.' : '')
    );

    loginForm.addEventListener('submit', async e => {
      e.preventDefault();
      clearStatus();
      const ok = validateEmail() & validatePass();
      if (!ok) return;

      const submitBtn = loginForm.querySelector('button[type="submit"]');
      const origText = submitBtn.textContent;
      submitBtn.disabled = true;
      submitBtn.textContent = 'Signing in...';
      try {
        await window.SVApi.loginRemote({ email: emailEl.value.trim(), password: passEl.value });
        window.SVUI.toast('Signed in successfully!', 'success');
        const next = new URLSearchParams(window.location.search).get('next') || 'home.html';
        setTimeout(() => { window.location.href = next; }, 250);
      } catch (err) {
        showStatus(err.message || 'Sign in failed. Please check your credentials.');
      } finally {
        submitBtn.disabled = false;
        submitBtn.textContent = origText;
      }
    });
  }

  // Register Form
  const regForm = document.getElementById('register-form');
  if (regForm) {
    const nameEl = document.getElementById('reg-name');
    const handleEl = document.getElementById('reg-handle');
    const emailEl = document.getElementById('reg-email');
    const passEl = document.getElementById('reg-password');
    const confirmEl = document.getElementById('reg-confirm');

    const validateName = attachFieldValidator(
      nameEl,
      document.getElementById('reg-name-err'),
      v => (v.trim().length < 2 ? 'Enter your full name (at least 2 characters).' : '')
    );
    const validateHandle = attachFieldValidator(
      handleEl,
      document.getElementById('reg-handle-err'),
      v => (!/^[a-zA-Z0-9._]{3,32}$/.test(v.trim().replace(/^@/, '')) ? 'Username must be 3–32 characters (letters, numbers, dots, underscores).' : '')
    );
    const validateEmail = attachFieldValidator(
      emailEl,
      document.getElementById('reg-email-err'),
      v => (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v.trim()) ? 'Please enter a valid email address.' : '')
    );
    const validatePass = attachFieldValidator(
      passEl,
      document.getElementById('reg-password-err'),
      v => (v.length < 8 ? 'Password must be at least 8 characters.' : '')
    );
    const validateConfirm = attachFieldValidator(
      confirmEl,
      document.getElementById('reg-confirm-err'),
      v => (v !== passEl.value ? 'Passwords do not match.' : '')
    );

    regForm.addEventListener('submit', async e => {
      e.preventDefault();
      clearStatus();
      const ok = validateName() & validateHandle() & validateEmail() & validatePass() & validateConfirm();
      if (!ok) return;

      const submitBtn = regForm.querySelector('button[type="submit"]');
      const origText = submitBtn.textContent;
      submitBtn.disabled = true;
      submitBtn.textContent = 'Creating account...';
      try {
        const res = await window.SVApi.registerRemote({
          name: nameEl.value.trim(),
          handle: handleEl.value.trim().replace(/^@/, '').toLowerCase(),
          email: emailEl.value.trim(),
          password: passEl.value
        });
        if (res.requiresEmailConfirmation) {
          showStatus('Account created! Please check your email inbox and click the verification link before signing in.', true);
          window.SVUI.toast('Verification email sent', 'success');
          regForm.reset();
        } else {
          window.SVUI.toast('Account created! Welcome to SocialVerse.', 'success');
          setTimeout(() => { window.location.href = 'home.html'; }, 250);
        }
      } catch (err) {
        showStatus(err.message || 'Registration failed. Please try again.');
      } finally {
        submitBtn.disabled = false;
        submitBtn.textContent = origText;
      }
    });
  }
});
