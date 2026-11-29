document.addEventListener('DOMContentLoaded', async () => {
  const form = document.getElementById('changePasswordForm');
  const errorBox = document.getElementById('changePasswordError');
  const submitButton = document.getElementById('changePasswordSubmit');
  const loginUrl = './login.html';

  function showError(message) {
    errorBox.textContent = message;
    errorBox.classList.remove('hidden');
  }

  function redirectToPortal(role) {
    const destinations = {
      admin: './admin/dashboard.html',
      student: './student/index.html',
      teacher: './teacher/index.html',
      parent: './parent/index.html'
    };
    if (!destinations[role]) {
      window.eduSession.clearToken();
      window.location.replace(loginUrl);
      return;
    }
    window.location.replace(destinations[role]);
  }

  if (!window.eduSession.getToken()) {
    window.location.replace(loginUrl);
    return;
  }

  let user;
  try {
    const { response, payload } = await window.eduSession.request('/auth/me');
    if (response.status === 401) {
      window.eduSession.clearToken();
      window.location.replace(loginUrl);
      return;
    }
    if (!response.ok || !payload || payload.success !== true || !payload.data || !payload.data.user) {
      showError((payload && payload.message) || 'Unable to verify your account. Please try again.');
      form.hidden = true;
      return;
    }
    user = payload.data.user;
    if (!user.mustChangePassword) {
      redirectToPortal(user.role);
      return;
    }
  } catch (error) {
    showError(error.message || 'Unable to connect to the school server.');
    form.hidden = true;
    return;
  }

  form.addEventListener('submit', async event => {
    event.preventDefault();
    errorBox.classList.add('hidden');

    const currentPassword = form.elements.currentPassword.value;
    const newPassword = form.elements.newPassword.value;
    const confirmPassword = form.elements.confirmPassword.value;
    if (newPassword.length < 8 || newPassword.length > 64) {
      showError('Your new password must be 8 to 64 characters long.');
      return;
    }
    if (newPassword === currentPassword) {
      showError('Your new password must be different from your current password.');
      return;
    }
    const newLower = newPassword.toLocaleLowerCase();
    if ((user.loginId && newLower === user.loginId.toLocaleLowerCase())
      || (user.email && newLower === user.email.toLocaleLowerCase())) {
      showError('Your new password must not match your login ID or email address.');
      return;
    }
    if (newPassword !== confirmPassword) {
      showError('The new passwords do not match.');
      return;
    }

    submitButton.disabled = true;
    submitButton.textContent = 'Changing password…';
    try {
      const { response, payload } = await window.eduSession.request('/auth/change-password', {
        method: 'POST',
        body: JSON.stringify({ currentPassword, newPassword })
      });
      if (!response.ok || !payload || payload.success !== true) {
        showError((payload && payload.message) || 'Unable to change your password. Please try again.');
        return;
      }

      const data = payload.data || {};
      const newToken = data.token || data.accessToken;
      if (newToken) window.eduSession.setToken(newToken);
      redirectToPortal((data.user && data.user.role) || user.role);
    } catch (error) {
      showError(error.message || 'Unable to connect to the school server.');
    } finally {
      submitButton.disabled = false;
      submitButton.textContent = 'Change password';
    }
  });
});
