document.addEventListener('DOMContentLoaded', () => {
  const form = document.getElementById('loginForm');
  const identifier = document.getElementById('email-address');
  const password = document.getElementById('password');
  const alert = document.getElementById('formAlert');
  const alertText = document.getElementById('formAlertText');
  const submitButton = document.getElementById('submitBtn');
  const togglePassword = document.getElementById('togglePassword');
  let retryTimer;
  let rateLimited = false;

  if (!form || !identifier || !password || !alert || !alertText || !submitButton || !window.eduSession) return;

  function showMessage(message) {
    alertText.textContent = message;
    alert.className = 'p-3.5 mb-5 rounded-input bg-danger/10 border border-danger/20 text-danger text-xs flex items-start gap-2.5';
    alert.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  }

  function hideMessage() {
    alert.classList.add('hidden');
    alertText.textContent = '';
  }

  function portalPath(role) {
    const routes = {
      admin: './admin/dashboard.html',
      student: './student/index.html',
      teacher: './teacher/index.html',
      parent: './parent/index.html'
    };
    return routes[role];
  }

  function retrySeconds(header) {
    if (!header) return 0;
    const seconds = Number(header);
    if (Number.isFinite(seconds)) return Math.max(0, Math.ceil(seconds));
    const date = Date.parse(header);
    return Number.isNaN(date) ? 0 : Math.max(0, Math.ceil((date - Date.now()) / 1000));
  }

  function startRateLimit(seconds) {
    window.clearInterval(retryTimer);
    retryTimer = undefined;
    rateLimited = seconds > 0;
    if (!seconds) {
      submitButton.disabled = false;
      submitButton.textContent = 'Log In';
      showMessage('Too many attempts, try later.');
      return;
    }

    let remaining = seconds;
    submitButton.disabled = true;
    submitButton.textContent = 'Log In';
    showMessage(`Too many attempts, try later. Please wait ${remaining} seconds.`);
    retryTimer = window.setInterval(() => {
      remaining -= 1;
      if (remaining <= 0) {
        window.clearInterval(retryTimer);
        retryTimer = undefined;
        rateLimited = false;
        submitButton.disabled = false;
        showMessage('You can try logging in again now.');
        return;
      }
      showMessage(`Too many attempts, try later. Please wait ${remaining} seconds.`);
    }, 1000);
  }

  form.addEventListener('submit', async event => {
    event.preventDefault();
    if (rateLimited) return;
    hideMessage();

    const identifierValue = identifier.value.trim();
    if (!identifierValue || !password.value) {
      showMessage(!identifierValue ? 'Enter your ID, email, or phone number.' : 'Enter your password.');
      return;
    }

    submitButton.disabled = true;
    submitButton.textContent = 'Signing in…';
    try {
      const { response, payload } = await window.eduSession.request('/auth/login', {
        method: 'POST',
        body: JSON.stringify({ identifier: identifierValue, password: password.value })
      });

      if (!response.ok || !payload || payload.success !== true) {
        if (response.status === 429) {
          startRateLimit(retrySeconds(response.headers.get('Retry-After')));
          return;
        }
        showMessage(response.status === 401
          ? 'Invalid login details'
          : (payload && payload.message) || 'Unable to log in. Please try again.');
        return;
      }

      const data = payload.data || {};
      if (typeof data.token !== 'string' || !data.token || !data.user) {
        showMessage('The server returned incomplete login details. Please contact your school administrator.');
        return;
      }

      const destination = data.user.mustChangePassword
        ? './change-password.html'
        : portalPath(data.user.role);
      if (!destination) {
        showMessage('The server returned incomplete login details. Please contact your school administrator.');
        return;
      }

      window.eduSession.setToken(data.token);
      window.location.replace(destination);
    } catch (error) {
      showMessage(error.message || 'Unable to connect to the school server.');
    } finally {
      if (!rateLimited) {
        submitButton.disabled = false;
        submitButton.textContent = 'Log In';
      }
    }
  });

  if (togglePassword) {
    togglePassword.addEventListener('click', () => {
      const isPassword = password.type === 'password';
      password.type = isPassword ? 'text' : 'password';
      togglePassword.setAttribute('aria-label', isPassword ? 'Hide password' : 'Show password');
      togglePassword.querySelector('.icon-eye').classList.toggle('hidden', isPassword);
      togglePassword.querySelector('.icon-eye-off').classList.toggle('hidden', !isPassword);
    });
  }
});
