(function () {
  'use strict';

  function redirectForUnauthorized() {
    if (window.eduSession) window.eduSession.clearToken();
    window.location.replace('../login.html');
  }

  async function requestSettings(path, options, fallbackMessage) {
    if (!window.eduSession || typeof window.eduSession.request !== 'function') {
      throw new Error('The session helper is not available.');
    }

    const { response, payload } = await window.eduSession.request(path, options);
    if (response.status === 401) {
      redirectForUnauthorized();
      throw new Error((payload && payload.message) || 'Your session has expired. Sign in again.');
    }
    if (!response.ok || !payload || payload.success !== true) {
      throw new Error((payload && payload.message) || fallbackMessage);
    }
    if (!Object.prototype.hasOwnProperty.call(payload, 'data')) {
      throw new Error('The server returned an invalid settings response.');
    }
    return payload.data;
  }

  function getSettings() {
    return requestSettings('/settings', { method: 'GET' }, 'Unable to load settings.');
  }

  function getNextIdFormats(formats) {
    let path = '/settings/id-formats/next';
    if (formats) {
      const query = new URLSearchParams();
      query.set('student', JSON.stringify(formats.student));
      query.set('staff', JSON.stringify(formats.staff));
      path += `?${query.toString()}`;
    }
    return requestSettings(path, { method: 'GET' }, 'Unable to load the next ID numbers.');
  }

  function saveSchool(value) {
    return requestSettings('/settings/school', {
      method: 'PATCH',
      body: JSON.stringify(value)
    }, 'Unable to save the school profile.');
  }

  function saveIdFormats(value) {
    return requestSettings('/settings/id-formats', {
      method: 'PATCH',
      body: JSON.stringify(value)
    }, 'Unable to save ID formats.');
  }

  function saveGrading(level, value) {
    return requestSettings(`/settings/grading/${encodeURIComponent(level)}`, {
      method: 'PATCH',
      body: JSON.stringify(value)
    }, 'Unable to save grading rules.');
  }

  function saveScratchCards(value) {
    return requestSettings('/settings/scratch-cards', {
      method: 'PATCH',
      body: JSON.stringify(value)
    }, 'Unable to save scratch-card settings.');
  }

  function getAdminUsers() {
    return requestSettings('/users?role=admin', { method: 'GET' }, 'Unable to load admin users.');
  }

  function getCurrentUser() {
    return requestSettings('/auth/me', { method: 'GET' }, 'Unable to identify the current admin.');
  }

  function createAdmin(value) {
    return requestSettings('/users', {
      method: 'POST',
      body: JSON.stringify(Object.assign({}, value, { role: 'admin' }))
    }, 'Unable to create the admin account.');
  }

  function setAdminStatus(id, status) {
    return requestSettings(`/users/${encodeURIComponent(id)}/status`, {
      method: 'PATCH',
      body: JSON.stringify({ status })
    }, 'Unable to update the admin status.');
  }

  function resetAdminPassword(id) {
    return requestSettings(`/users/${encodeURIComponent(id)}/reset-password`, {
      method: 'POST'
    }, 'Unable to reset the admin password.');
  }

  window.eduSettingsApi = {
    createAdmin,
    getAdminUsers,
    getCurrentUser,
    getNextIdFormats,
    getSettings,
    resetAdminPassword,
    saveGrading,
    saveIdFormats,
    saveSchool,
    saveScratchCards,
    setAdminStatus
  };
})();
