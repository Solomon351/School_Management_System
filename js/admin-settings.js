(function () {
  'use strict';

  const page = document.querySelector('[data-settings-page]');
  if (!page || !window.eduSettingsApi) return;

  const demoMode = new URLSearchParams(window.location.search).get('demo') === '1';
  // TEMPORARY: remove before final merge.
  const demoSettings = {
    school: {
      name: 'Educanize Academy',
      address: '12 School Road, Lagos',
      phone: '08012345678',
      email: 'info@educanize.example',
      motto: 'Learning for a brighter future',
      logo: ''
    },
    idFormats: {
      student: { prefix: 'EDU', includeYear: true, digits: 4, separator: '/' },
      staff: { prefix: 'TCH', digits: 3, separator: '-' }
    },
    idNext: {
      nextStudentNumber: '0001',
      nextStaffNumber: '001',
      studentExample: 'EDU/2026/0001',
      staffExample: 'TCH-001'
    },
    currentSession: { name: '2026/2027', currentTerm: 'First Term' },
    scratchCards: { priceKobo: 50000, usesPerCard: 1, pinLength: 12, maxCardsPerBatch: 500 },
    grading: {
      primary: {
        scoreParts: [{ name: 'CA1', maximumMarks: 15 }, { name: 'CA2', maximumMarks: 15 }, { name: 'Exam', maximumMarks: 70 }],
        gradingScale: [{ from: 70, to: 100, grade: 'A', remark: 'Excellent' }, { from: 60, to: 69, grade: 'B', remark: 'Very Good' }, { from: 50, to: 59, grade: 'C', remark: 'Good' }, { from: 45, to: 49, grade: 'D', remark: 'Fair' }, { from: 40, to: 44, grade: 'E', remark: 'Pass' }, { from: 0, to: 39, grade: 'F', remark: 'Fail' }],
        passMark: 40, promotionAverage: 40, thirdTermRule: 'yearly-average',
        reportOptions: { showPosition: true, showClassAverage: true, showTeacherRemark: true, showSubjectPosition: false }
      },
      junior: {
        scoreParts: [{ name: 'CA1', maximumMarks: 15 }, { name: 'CA2', maximumMarks: 15 }, { name: 'Exam', maximumMarks: 70 }],
        gradingScale: [{ from: 75, to: 100, grade: 'A1', remark: 'Excellent' }, { from: 70, to: 74, grade: 'B2', remark: 'Very Good' }, { from: 65, to: 69, grade: 'B3', remark: 'Good' }, { from: 60, to: 64, grade: 'C4', remark: 'Credit' }, { from: 55, to: 59, grade: 'C5', remark: 'Credit' }, { from: 50, to: 54, grade: 'C6', remark: 'Credit' }, { from: 45, to: 49, grade: 'D7', remark: 'Pass' }, { from: 40, to: 44, grade: 'E8', remark: 'Pass' }, { from: 0, to: 39, grade: 'F9', remark: 'Fail' }],
        passMark: 40, promotionAverage: 40, thirdTermRule: 'yearly-average',
        reportOptions: { showPosition: true, showClassAverage: true, showTeacherRemark: true, showSubjectPosition: true }
      },
      senior: {
        scoreParts: [{ name: 'CA1', maximumMarks: 15 }, { name: 'CA2', maximumMarks: 15 }, { name: 'Exam', maximumMarks: 70 }],
        gradingScale: [{ from: 75, to: 100, grade: 'A1', remark: 'Excellent' }, { from: 70, to: 74, grade: 'B2', remark: 'Very Good' }, { from: 65, to: 69, grade: 'B3', remark: 'Good' }, { from: 60, to: 64, grade: 'C4', remark: 'Credit' }, { from: 55, to: 59, grade: 'C5', remark: 'Credit' }, { from: 50, to: 54, grade: 'C6', remark: 'Credit' }, { from: 45, to: 49, grade: 'D7', remark: 'Pass' }, { from: 40, to: 44, grade: 'E8', remark: 'Pass' }, { from: 0, to: 39, grade: 'F9', remark: 'Fail' }],
        passMark: 40, promotionAverage: 40, thirdTermRule: 'yearly-average',
        reportOptions: { showPosition: true, showClassAverage: true, showTeacherRemark: true, showSubjectPosition: true }
      }
    }
  };
  // TEMPORARY: remove before final merge.
  const demoAdmins = [
    { _id: 'demo-admin-1', name: 'Ada Okafor', email: 'ada@example.test', loginId: 'ADA-ADMIN', status: 'active', lastLoginAt: '2026-12-10T09:30:00Z' },
    { _id: 'demo-admin-2', name: 'Tunde Bello', email: 'tunde@example.test', loginId: 'TUNDE-ADMIN', status: 'inactive', lastLoginAt: null }
  ];

  const tabs = [...page.querySelectorAll('[data-settings-tab]')];
  const panels = [...page.querySelectorAll('[data-settings-panel]')];
  const dirty = Object.create(null);
  let activeTab = 'school';
  let settings = null;
  let nextIds = null;
  let admins = [];
  let currentAdminId = '';
  let logoDataUrl = '';
  let logoFile = null;
  let idPreviewTimer = 0;
  let confirmResolver = null;

  function escapeHtml(value) {
    return String(value == null ? '' : value).replace(/[&<>"']/g, (character) => ({
      '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
    })[character]);
  }

  function showFeedback(text, success) {
    const feedback = document.getElementById('settings-feedback');
    feedback.textContent = text;
    feedback.classList.remove('hidden', 'border-success/20', 'bg-success/10', 'text-success', 'border-danger', 'bg-danger/10', 'text-danger');
    feedback.classList.add(...(success
      ? ['border-success/20', 'bg-success/10', 'text-success']
      : ['border-danger', 'bg-danger/10', 'text-danger']));
  }

  function setPanelState(name, state, message) {
    const panel = page.querySelector(`[data-settings-panel="${name}"]`);
    if (!panel) return;
    panel.querySelectorAll('[data-state]').forEach((item) => item.classList.add('hidden'));
    const content = panel.querySelector('.settings-content');
    if (content) content.classList.toggle('hidden', !state.content);

    if (state.loading) {
      panel.querySelector('[data-state="loading"]').classList.remove('hidden');
    }
    if (state.empty) {
      const empty = panel.querySelector('[data-state="empty"]');
      if (empty) {
        if (message) empty.textContent = message;
        empty.classList.remove('hidden');
      }
    }
    if (state.error) {
      const error = panel.querySelector('[data-state="error"]');
      if (error) {
        error.textContent = message || 'Unable to load this section.';
        error.classList.remove('hidden');
      }
    }
  }

  function switchTab(name) {
    if (name === activeTab) return;
    if (dirty[activeTab] && !window.confirm('This tab has unsaved changes. Leave without saving?')) return;
    dirty[activeTab] = false;
    activeTab = name;
    tabs.forEach((tab) => {
      const selected = tab.dataset.settingsTab === name;
      tab.classList.toggle('is-active', selected);
      tab.setAttribute('aria-selected', String(selected));
      tab.tabIndex = selected ? 0 : -1;
    });
    panels.forEach((panel) => panel.classList.toggle('hidden', panel.dataset.settingsPanel !== name));
  }

  tabs.forEach((tab, index) => {
    tab.addEventListener('click', () => switchTab(tab.dataset.settingsTab));
    tab.addEventListener('keydown', (event) => {
      if (!['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(event.key)) return;
      event.preventDefault();
      const next = event.key === 'Home' ? 0 : event.key === 'End' ? tabs.length - 1
        : (index + (event.key === 'ArrowRight' ? 1 : tabs.length - 1)) % tabs.length;
      tabs[next].focus();
      switchTab(tabs[next].dataset.settingsTab);
    });
  });

  window.addEventListener('beforeunload', (event) => {
    if (!Object.keys(dirty).some((name) => dirty[name])) return;
    event.preventDefault();
    event.returnValue = '';
  });

  page.querySelectorAll('form').forEach((form) => {
    form.addEventListener('input', () => {
      const panel = form.closest('[data-settings-panel]');
      if (panel) dirty[panel.dataset.settingsPanel] = true;
    });
    form.addEventListener('change', () => {
      const panel = form.closest('[data-settings-panel]');
      if (panel) dirty[panel.dataset.settingsPanel] = true;
    });
  });

  function rootSettings(response) {
    if (response && response.settings && typeof response.settings === 'object') return response.settings;
    return response || {};
  }

  function sectionFrom(data, keys) {
    for (const key of keys) {
      if (Object.prototype.hasOwnProperty.call(data, key)) return data[key];
    }
    return null;
  }

  function formSet(form, name, value) {
    const field = form.elements.namedItem(name);
    if (!field) return;
    if (field.type === 'checkbox') field.checked = Boolean(value);
    else field.value = value == null ? '' : String(value);
  }

  function readSchool(data) {
    const form = document.getElementById('school-form');
    formSet(form, 'name', data && data.name);
    formSet(form, 'address', data && data.address);
    formSet(form, 'phone', data && data.phone);
    formSet(form, 'email', data && data.email);
    formSet(form, 'motto', data && data.motto);
    logoDataUrl = data && data.logo ? String(data.logo) : '';
    document.getElementById('school-logo-preview').classList.toggle('hidden', !logoDataUrl);
    if (logoDataUrl) document.getElementById('school-logo-preview').src = logoDataUrl;
  }

  function readIdFormats(data) {
    const form = document.getElementById('ids-form');
    const student = data && (data.student || data.studentIdFormat);
    const staff = data && (data.staff || data.staffIdFormat);
    formSet(form, 'studentPrefix', student && student.prefix);
    formSet(form, 'studentIncludeYear', student && student.includeYear);
    formSet(form, 'studentDigits', student && student.digits);
    formSet(form, 'studentSeparator', student && student.separator);
    formSet(form, 'staffPrefix', staff && staff.prefix);
    formSet(form, 'staffDigits', staff && staff.digits);
    formSet(form, 'staffSeparator', staff && staff.separator);
  }

  function sessionData(data) {
    const session = data && (data.currentSession || data.session);
    if (!session) return null;
    const term = session.currentTerm || session.term || (data && data.currentTerm);
    return { session, term };
  }

  function readAcademics(data) {
    const value = sessionData(data);
    const sessionName = value && (typeof value.session === 'string' ? value.session : value.session.name);
    const termName = value && (typeof value.term === 'string' ? value.term : value.term && (value.term.name || value.term.title));
    document.getElementById('current-session').textContent = sessionName || '—';
    document.getElementById('current-term').textContent = termName || '—';
    return Boolean(sessionName || termName);
  }

  function readScratchCards(data) {
    const form = document.getElementById('scratch-form');
    if (!data) return;
    const priceKobo = data.priceKobo == null ? data.price : data.priceKobo;
    formSet(form, 'priceNaira', priceKobo == null ? '' : Number(priceKobo) / 100);
    formSet(form, 'usesPerCard', data.usesPerCard);
    formSet(form, 'pinLength', data.pinLength);
    formSet(form, 'maxCardsPerBatch', data.maxCardsPerBatch);
  }

  function setNextIdValues(data) {
    nextIds = data;
    const student = data && data.student && typeof data.student === 'object' ? data.student : {};
    const staff = data && data.staff && typeof data.staff === 'object' ? data.staff : {};
    const studentNumber = data && (data.nextStudentNumber || data.studentNumber || data.studentNextNumber || student.nextNumber);
    const staffNumber = data && (data.nextStaffNumber || data.staffNumber || data.staffNextNumber || staff.nextNumber);
    document.getElementById('next-student-number').textContent = studentNumber == null ? 'Not provided' : String(studentNumber);
    document.getElementById('next-staff-number').textContent = staffNumber == null ? 'Not provided' : String(staffNumber);
    document.getElementById('student-example').textContent = data && (data.studentExample || data.studentIdExample || student.example) || 'Not provided';
    document.getElementById('staff-example').textContent = data && (data.staffExample || data.staffIdExample || staff.example) || 'Not provided';
  }

  function setSaveLoading(form, loading) {
    const button = form.querySelector('[data-save-button]');
    if (!button) return;
    button.disabled = loading;
    if (loading) {
      button.dataset.originalText = button.textContent;
      button.textContent = 'Saving…';
    } else if (button.dataset.originalText) {
      button.textContent = button.dataset.originalText;
      delete button.dataset.originalText;
    }
  }

  function showFieldError(name, text) {
    const element = page.querySelector(`[data-field-error="${name}"]`);
    if (element) element.textContent = text || '';
  }

  function fileToDataUrl(file) {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.addEventListener('load', () => resolve(reader.result));
      reader.addEventListener('error', () => reject(new Error('Unable to read the selected logo image.')));
      reader.readAsDataURL(file);
    });
  }

  const schoolForm = document.getElementById('school-form');
  document.getElementById('school-logo').addEventListener('change', async (event) => {
    const file = event.target.files && event.target.files[0];
    showFieldError('logo', '');
    logoFile = null;
    if (!file) return;
    if (!file.type || !file.type.startsWith('image/')) {
      event.target.value = '';
      showFieldError('logo', 'Choose an image file.');
      return;
    }
    if (file.size > 2 * 1024 * 1024) {
      event.target.value = '';
      showFieldError('logo', 'The logo must be 2 MB or smaller.');
      return;
    }
    try {
      logoDataUrl = await fileToDataUrl(file);
      logoFile = file;
      const preview = document.getElementById('school-logo-preview');
      preview.src = logoDataUrl;
      preview.classList.remove('hidden');
    } catch (error) {
      showFieldError('logo', error.message);
    }
  });

  schoolForm.addEventListener('submit', async (event) => {
    event.preventDefault();
    const name = schoolForm.elements.namedItem('name').value.trim();
    showFieldError('name', name ? '' : 'School name is required.');
    if (!name) {
      schoolForm.elements.namedItem('name').focus();
      return;
    }
    const value = {
      name,
      address: schoolForm.elements.namedItem('address').value.trim(),
      phone: schoolForm.elements.namedItem('phone').value.trim(),
      email: schoolForm.elements.namedItem('email').value.trim(),
      motto: schoolForm.elements.namedItem('motto').value.trim()
    };
    if (logoFile) value.logo = logoDataUrl;
    setSaveLoading(schoolForm, true);
    try {
      const saved = demoMode ? Object.assign(demoSettings.school, value) : await window.eduSettingsApi.saveSchool(value);
      if (!demoMode && saved && saved.school) settings.school = saved.school;
      else if (!demoMode && saved) settings.school = saved;
      dirty.school = false;
      showFeedback('School profile saved.', true);
    } catch (error) {
      showFeedback(error.message, false);
    } finally {
      setSaveLoading(schoolForm, false);
    }
  });

  function idFormatsFromForm() {
    const form = document.getElementById('ids-form');
    return {
      student: {
        prefix: form.elements.namedItem('studentPrefix').value.trim().toUpperCase(),
        includeYear: form.elements.namedItem('studentIncludeYear').checked,
        digits: Number(form.elements.namedItem('studentDigits').value),
        separator: form.elements.namedItem('studentSeparator').value
      },
      staff: {
        prefix: form.elements.namedItem('staffPrefix').value.trim().toUpperCase(),
        digits: Number(form.elements.namedItem('staffDigits').value),
        separator: form.elements.namedItem('staffSeparator').value
      }
    };
  }

  async function refreshIdPreview() {
    if (demoMode) {
      setNextIdValues(demoSettings.idNext);
      return;
    }
    const formats = idFormatsFromForm();
    try {
      const data = await window.eduSettingsApi.getNextIdFormats(formats);
      setNextIdValues(data && data.data ? data.data : data);
    } catch (error) {
      setPanelState('ids', { content: true, error: true }, error.message);
    }
  }

  const idsForm = document.getElementById('ids-form');
  idsForm.addEventListener('input', () => {
    window.clearTimeout(idPreviewTimer);
    idPreviewTimer = window.setTimeout(refreshIdPreview, 300);
  });
  idsForm.addEventListener('change', () => {
    window.clearTimeout(idPreviewTimer);
    idPreviewTimer = window.setTimeout(refreshIdPreview, 0);
  });

  function validateIdFormats(value) {
    const validPrefix = /^[A-Za-z]+$/;
    if (!validPrefix.test(value.student.prefix) || !validPrefix.test(value.staff.prefix)) {
      throw new Error('Student and staff prefixes must contain letters only.');
    }
    if (![3, 4, 5, 6, 7, 8].includes(value.student.digits) || ![3, 4, 5, 6, 7, 8].includes(value.staff.digits)) {
      throw new Error('Choose a number of digits from 3 to 8.');
    }
    if (!['', '/', '-'].includes(value.student.separator) || !['', '/', '-'].includes(value.staff.separator)) {
      throw new Error('Choose slash, hyphen, or no separator.');
    }
  }

  async function confirmAction(title, text, actionLabel) {
    const dialog = document.getElementById('settings-confirm-dialog');
    document.getElementById('settings-confirm-title').textContent = title;
    document.getElementById('settings-confirm-message').textContent = text;
    document.getElementById('settings-confirm-accept').textContent = actionLabel || 'Confirm';
    return new Promise((resolve) => {
      confirmResolver = resolve;
      dialog.showModal();
    });
  }

  function finishConfirmation(result) {
    const dialog = document.getElementById('settings-confirm-dialog');
    if (dialog.open) dialog.close();
    if (confirmResolver) {
      confirmResolver(result);
      confirmResolver = null;
    }
  }
  document.getElementById('settings-confirm-cancel').addEventListener('click', () => finishConfirmation(false));
  document.getElementById('settings-confirm-accept').addEventListener('click', () => finishConfirmation(true));
  document.getElementById('settings-confirm-dialog').addEventListener('cancel', (event) => {
    event.preventDefault();
    finishConfirmation(false);
  });

  idsForm.addEventListener('submit', async (event) => {
    event.preventDefault();
    const value = idFormatsFromForm();
    try {
      validateIdFormats(value);
      const confirmed = await confirmAction('Change ID formats?', 'This affects NEW IDs only. Existing IDs will not change. Counters stay automatic and IDs are never reused.', 'Save formats');
      if (!confirmed) return;
      setSaveLoading(idsForm, true);
      const saved = demoMode ? Object.assign(demoSettings.idFormats, value) : await window.eduSettingsApi.saveIdFormats(value);
      if (!demoMode && saved) {
        settings.idFormats = saved.idFormats || saved;
        const next = saved.nextIds || saved;
        if (next.nextStudentNumber != null || next.studentExample) setNextIdValues(next);
      }
      dirty.ids = false;
      showFeedback('ID formats saved.', true);
      await refreshIdPreview();
    } catch (error) {
      showFeedback(error.message, false);
    } finally {
      setSaveLoading(idsForm, false);
    }
  });

  const scratchForm = document.getElementById('scratch-form');
  scratchForm.addEventListener('submit', async (event) => {
    event.preventDefault();
    const fields = ['priceNaira', 'usesPerCard', 'pinLength', 'maxCardsPerBatch'];
    const values = {};
    for (const name of fields) {
      const number = Number(scratchForm.elements.namedItem(name).value);
      if (!Number.isFinite(number) || number < (name === 'priceNaira' ? 0 : 1)
        || (name !== 'priceNaira' && !Number.isSafeInteger(number))) {
        showFeedback(`${name === 'priceNaira' ? 'Price' : name} must be a whole number in the allowed range.`, false);
        return;
      }
      values[name] = number;
    }
    const value = {
      priceKobo: Math.round(values.priceNaira * 100),
      usesPerCard: values.usesPerCard,
      pinLength: values.pinLength,
      maxCardsPerBatch: values.maxCardsPerBatch
    };
    if (!Number.isSafeInteger(value.priceKobo)) {
      showFeedback('Price is too large.', false);
      return;
    }
    setSaveLoading(scratchForm, true);
    try {
      if (demoMode) Object.assign(demoSettings.scratchCards, value);
      else await window.eduSettingsApi.saveScratchCards(value);
      dirty.scratch = false;
      showFeedback('Scratch-card settings saved.', true);
    } catch (error) {
      showFeedback(error.message, false);
    } finally {
      setSaveLoading(scratchForm, false);
    }
  });

  function normalizeAdminUsers(response) {
    if (Array.isArray(response)) return response;
    if (response && Array.isArray(response.users)) return response.users;
    if (response && Array.isArray(response.items)) return response.items;
    throw new Error('The server returned an invalid admin-user list.');
  }

  function fullName(user) {
    return user.name || [user.firstName, user.lastName].filter(Boolean).join(' ') || 'Admin';
  }

  function renderAdminUsers() {
    const query = document.getElementById('admin-search').value.trim().toLowerCase();
    const filtered = admins.filter((user) => [
      fullName(user), user.email, user.loginId
    ].some((value) => String(value || '').toLowerCase().includes(query)));
    const empty = document.getElementById('admins-empty');
    empty.classList.toggle('hidden', filtered.length > 0);
    const list = document.getElementById('admin-user-list');
    if (!filtered.length) {
      list.innerHTML = '';
      return;
    }

    const rows = filtered.map((user) => {
      const id = user._id || user.id || '';
      const isSelf = String(id) === String(currentAdminId);
      const active = String(user.status || 'active').toLowerCase() === 'active';
      const date = user.lastLoginAt ? new Date(user.lastLoginAt).toLocaleString() : 'Never';
      const status = `<span class="settings-status ${active ? 'settings-status-active' : 'settings-status-inactive'}">${active ? 'Active' : 'Inactive'}</span>`;
      const actionLabel = active ? 'Deactivate' : 'Reactivate';
      const actionDisabled = active && isSelf;
      return `<tr>
        <td class="font-semibold">${escapeHtml(fullName(user))}${isSelf ? '<span class="ml-1 text-xs text-muted">(You)</span>' : ''}</td>
        <td>${escapeHtml(user.email || '—')}</td><td class="font-mono">${escapeHtml(user.loginId || '—')}</td>
        <td>${status}</td><td>${escapeHtml(date)}</td>
        <td><div class="flex flex-wrap gap-2">
          <button type="button" class="settings-secondary-button min-h-10 px-3 py-1 text-xs" data-admin-reset="${escapeHtml(id)}">Reset password</button>
          <button type="button" class="settings-secondary-button min-h-10 px-3 py-1 text-xs ${actionDisabled ? 'opacity-50' : ''}" data-admin-status="${escapeHtml(id)}" data-next-status="${active ? 'inactive' : 'active'}" ${actionDisabled ? 'disabled aria-label="You cannot deactivate your own account"' : ''}>${actionLabel}</button>
        </div></td>
      </tr>`;
    }).join('');

    list.innerHTML = `<div class="settings-admin-table-wrap"><table class="settings-admin-table">
      <caption class="sr-only">Administrator accounts</caption>
      <thead><tr><th>Name</th><th>Email</th><th>Login ID</th><th>Status</th><th>Last login</th><th>Actions</th></tr></thead>
      <tbody>${rows}</tbody>
    </table></div>
    <div class="settings-admin-cards">${filtered.map((user) => {
      const id = user._id || user.id || '';
      const isSelf = String(id) === String(currentAdminId);
      const active = String(user.status || 'active').toLowerCase() === 'active';
      const date = user.lastLoginAt ? new Date(user.lastLoginAt).toLocaleString() : 'Never';
      return `<article class="settings-admin-card rounded-input border border-border bg-bg p-4">
        <div class="flex items-start justify-between gap-3"><h3 class="font-semibold">${escapeHtml(fullName(user))}${isSelf ? ' <span class="text-xs text-muted">(You)</span>' : ''}</h3>
        <span class="settings-status ${active ? 'settings-status-active' : 'settings-status-inactive'}">${active ? 'Active' : 'Inactive'}</span></div>
        <dl class="mt-3 grid grid-cols-1 gap-2 text-sm"><div><dt class="text-xs text-muted">Email</dt><dd class="break-all">${escapeHtml(user.email || '—')}</dd></div>
        <div><dt class="text-xs text-muted">Login ID</dt><dd class="break-all font-mono">${escapeHtml(user.loginId || '—')}</dd></div>
        <div><dt class="text-xs text-muted">Last login</dt><dd>${escapeHtml(date)}</dd></div></dl>
        <div class="mt-4 flex flex-wrap gap-2"><button type="button" class="settings-secondary-button min-h-11 px-3 py-1 text-xs" data-admin-reset="${escapeHtml(id)}">Reset password</button>
        <button type="button" class="settings-secondary-button min-h-11 px-3 py-1 text-xs" data-admin-status="${escapeHtml(id)}" data-next-status="${active ? 'inactive' : 'active'}" ${active && isSelf ? 'disabled aria-label="You cannot deactivate your own account"' : ''}>${active ? 'Deactivate' : 'Reactivate'}</button></div>
      </article>`;
    }).join('')}</div>`;
  }

  document.getElementById('admin-search').addEventListener('input', renderAdminUsers);
  document.getElementById('admin-user-list').addEventListener('click', async (event) => {
    const button = event.target.closest('button');
    if (!button) return;
    const id = button.dataset.adminReset || button.dataset.adminStatus;
    const user = admins.find((item) => String(item._id || item.id) === String(id));
    if (!user || !id) return;
    if (button.dataset.adminReset) {
      const confirmed = await confirmAction('Reset password?', `Reset the password for ${fullName(user)}? The new temporary password will be shown once.`, 'Reset password');
      if (!confirmed) return;
      button.disabled = true;
      try {
        const result = demoMode
          ? { user, createdLogin: true, temporaryPassword: randomDemoPassword(), passwordShownOnce: true }
          : await window.eduSettingsApi.resetAdminPassword(id);
        showTemporaryPassword(result);
        showFeedback('Password reset. Copy the temporary password now.', true);
      } catch (error) {
        showFeedback(error.message, false);
      } finally {
        button.disabled = false;
      }
      return;
    }

    const status = button.dataset.nextStatus;
    if (status === 'inactive' && String(id) === String(currentAdminId)) {
      showFeedback('You cannot deactivate your own account.', false);
      return;
    }
    const confirmed = await confirmAction(`${status === 'inactive' ? 'Deactivate' : 'Reactivate'} admin?`, `${fullName(user)} will be ${status === 'inactive' ? 'unable' : 'able'} to sign in${status === 'inactive' ? ' until reactivated' : ''}.`, status === 'inactive' ? 'Deactivate' : 'Reactivate');
    if (!confirmed) return;
    button.disabled = true;
    try {
      const updated = demoMode
        ? Object.assign(user, { status })
        : await window.eduSettingsApi.setAdminStatus(id, status);
      const updatedUser = updated && (updated.user || updated);
      if (updatedUser && (updatedUser._id || updatedUser.id)) {
        admins = admins.map((item) => String(item._id || item.id) === String(id) ? updatedUser : item);
      } else {
        user.status = status;
      }
      renderAdminUsers();
      showFeedback(`Admin ${status === 'active' ? 'reactivated' : 'deactivated'}.`, true);
    } catch (error) {
      showFeedback(error.message, false);
    }
  });

  function showTemporaryPassword(result) {
    const temporaryPassword = result && result.temporaryPassword;
    const createdLogin = result && result.createdLogin;
    if (!temporaryPassword || !createdLogin || result.passwordShownOnce !== true) return;
    const user = result.user || result.admin || {};
    document.getElementById('created-login').textContent = typeof createdLogin === 'string'
      ? createdLogin
      : createdLogin.loginId || createdLogin.email || user.loginId || user.email || 'Created login';
    document.getElementById('created-password').textContent = temporaryPassword;
    document.getElementById('temporary-password-panel').classList.remove('hidden');
  }

  document.getElementById('copy-temporary-password').addEventListener('click', async () => {
    const password = document.getElementById('created-password').textContent;
    if (!password) return;
    try {
      await navigator.clipboard.writeText(password);
      showFeedback('Temporary password copied.', true);
    } catch (error) {
      showFeedback('Could not copy the password. Select and copy it now.', false);
    }
  });

  const adminDialog = document.getElementById('admin-dialog');
  const adminForm = document.getElementById('admin-form');
  document.getElementById('open-add-admin').addEventListener('click', () => {
    adminForm.reset();
    document.getElementById('typed-password-field').classList.add('hidden');
    document.getElementById('admin-form-error').classList.add('hidden');
    adminDialog.showModal();
  });
  document.getElementById('admin-dialog-close').addEventListener('click', () => adminDialog.close());
  document.getElementById('admin-dialog-cancel').addEventListener('click', () => adminDialog.close());
  adminForm.querySelectorAll('input[name="passwordMode"]').forEach((radio) => {
    radio.addEventListener('change', () => {
      document.getElementById('typed-password-field').classList.toggle('hidden', radio.value !== 'typed' || !radio.checked);
    });
  });

  function utf8ByteLength(value) {
    return new TextEncoder().encode(value).length;
  }

  function validateTypedPassword(password, email, loginId) {
    const commonPasswords = new Set(['password', 'password1', '12345678', 'qwerty123', 'admin123', 'letmein123']);
    if (password.length < 8 || password.length > 64) return 'Password must be 8 to 64 characters.';
    if (!password.trim()) return 'Password cannot contain only spaces.';
    if (utf8ByteLength(password) > 72) return 'Password must be no more than 72 bytes.';
    if (commonPasswords.has(password.toLowerCase())) return 'Choose a less common password.';
    if (password.toLowerCase() === String(email).toLowerCase() || password.toLowerCase() === String(loginId).toLowerCase()) {
      return 'Password cannot match the login ID or email.';
    }
    return '';
  }

  function randomDemoPassword() {
    const values = new Uint32Array(4);
    crypto.getRandomValues(values);
    return `Demo-${Array.from(values, (value) => (value % 100000).toString().padStart(5, '0')).join('')}-Once!`;
  }

  adminForm.addEventListener('submit', async (event) => {
    event.preventDefault();
    const errorElement = document.getElementById('admin-form-error');
    const firstName = adminForm.elements.namedItem('firstName').value.trim();
    const lastName = adminForm.elements.namedItem('lastName').value.trim();
    const email = adminForm.elements.namedItem('email').value.trim();
    const phone = adminForm.elements.namedItem('phone').value.trim();
    const passwordMode = adminForm.elements.namedItem('passwordMode').value;
    const password = adminForm.elements.namedItem('password').value;
    const loginId = email;
    let message = '';
    if (!firstName || !lastName || !email || !phone) message = 'First name, last name, email and phone are required.';
    else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) message = 'Enter a valid email address.';
    else if (!/^(?:0\d{10}|\+234\d{10})$/.test(phone)) message = 'Phone number must be 08012345678 or +2348012345678.';
    else if (passwordMode === 'typed') message = validateTypedPassword(password, email, loginId);
    if (message) {
      errorElement.textContent = message;
      errorElement.classList.remove('hidden');
      return;
    }

    const submit = document.getElementById('admin-form-submit');
    submit.disabled = true;
    submit.textContent = 'Creating…';
    errorElement.classList.add('hidden');
    const name = `${firstName} ${lastName}`;
    const userData = { firstName, lastName, name, email, phone };
    if (passwordMode === 'typed') userData.password = password;
    try {
      const result = demoMode
        ? { user: { _id: `demo-admin-${Date.now()}`, name, email, phone, loginId: email.toUpperCase(), status: 'active', lastLoginAt: null }, createdLogin: email, temporaryPassword: passwordMode === 'typed' ? null : randomDemoPassword(), passwordShownOnce: passwordMode !== 'typed' }
        : await window.eduSettingsApi.createAdmin(userData);
      const user = result && (result.user || result.admin);
      if (user) {
        admins.unshift(user);
        renderAdminUsers();
      }
      if (result && result.passwordShownOnce === true) showTemporaryPassword(result);
      adminDialog.close();
      adminForm.reset();
      showFeedback(result && result.passwordShownOnce ? 'Admin created. Copy the temporary password now.' : 'Admin created.', true);
    } catch (error) {
      errorElement.textContent = error.message;
      errorElement.classList.remove('hidden');
    } finally {
      submit.disabled = false;
      submit.textContent = 'Create Admin';
    }
  });

  function gradingLevelMap(grading) {
    if (!grading || typeof grading !== 'object') return null;
    const primary = grading.primary;
    const junior = grading.junior || grading.juniorSecondary;
    const senior = grading.senior || grading.seniorSecondary;
    if (!primary || !junior || !senior) return null;
    const levels = { primary, junior, senior };
    const complete = Object.values(levels).every((value) =>
      Array.isArray(value.scoreParts)
      && Array.isArray(value.gradingScale)
      && value.passMark != null
      && (value.promotionAverage != null || value.yearlyPromotionMark != null)
      && Boolean(value.thirdTermRule)
      && Boolean(value.reportOptions || value.reportCardOptions));
    if (!complete) return null;
    return levels;
  }

  function toLegacyGrading(level, value) {
    const options = value.reportOptions || value.reportCardOptions || {};
    const promotionAverage = value.promotionAverage == null ? value.yearlyPromotionMark : value.promotionAverage;
    return {
      scoreParts: value.scoreParts,
      gradingScale: value.gradingScale,
      passMark: value.passMark,
      yearlyPromotionMark: promotionAverage,
      thirdTermRule: value.thirdTermRule,
      reportCardOptions: {
        showClassPosition: Boolean(options.showPosition == null ? options.showClassPosition : options.showPosition),
        showClassAverage: Boolean(options.showClassAverage),
        showSubjectPosition: Boolean(options.showSubjectPosition)
      }
    };
  }

  function gradingApiLevel(level) {
    return level === 'juniorSecondary' ? 'junior' : level === 'seniorSecondary' ? 'senior' : level;
  }

  function gradeValueFromFrame(frame, level) {
    const doc = frame.contentDocument;
    const form = doc.getElementById('grading-settings-form');
    const scoreParts = [...doc.querySelectorAll('[data-score-part]')].map((row) => ({
      name: row.querySelector('[data-score-name]').value.trim(),
      maximumMarks: row.querySelector('[data-score-marks]').value === '' ? '' : Number(row.querySelector('[data-score-marks]').value)
    }));
    const gradingScale = [...doc.querySelectorAll('[data-grade-row]')].map((row) => ({
      from: row.querySelector('[data-grade-from]').value === '' ? '' : Number(row.querySelector('[data-grade-from]').value),
      to: row.querySelector('[data-grade-to]').value === '' ? '' : Number(row.querySelector('[data-grade-to]').value),
      grade: row.querySelector('[data-grade-value]').value.trim(),
      remark: row.querySelector('[data-grade-remark]').value.trim()
    }));
    const selectedRule = form.querySelector('input[name="third-term-rule"]:checked');
    const options = settings.grading[gradingApiLevel(level)] || settings.grading[level];
    const originalOptions = options.reportOptions || {};
    return {
      scoreParts,
      gradingScale,
      passMark: doc.getElementById('pass-mark').value === '' ? '' : Number(doc.getElementById('pass-mark').value),
      promotionAverage: doc.getElementById('promotion-mark').value === '' ? '' : Number(doc.getElementById('promotion-mark').value),
      thirdTermRule: selectedRule ? selectedRule.value : '',
      reportOptions: {
        showPosition: doc.getElementById('show-class-position').checked,
        showClassAverage: doc.getElementById('show-class-average').checked,
        showTeacherRemark: Boolean(originalOptions.showTeacherRemark),
        showSubjectPosition: doc.getElementById('show-subject-position').checked
      }
    };
  }

  function setFrameMessage(frame, text, success) {
    const message = frame.contentDocument.getElementById('form-message');
    if (!message) return;
    message.textContent = text;
    message.classList.remove('hidden', 'border-success/20', 'bg-success/10', 'text-success', 'border-danger', 'bg-danger/10', 'text-danger');
    message.classList.add(...(success
      ? ['border-success/20', 'bg-success/10', 'text-success']
      : ['border-danger', 'bg-danger/10', 'text-danger']));
  }

  async function onGradeSubmit(frame) {
    const doc = frame.contentDocument;
    const level = doc.getElementById('school-level').value;
    const title = 'Save grading rules?';
    const approved = await confirmAction(title, 'Changing grading rules applies to FUTURE results. Published results are not changed.', 'Save grading rules');
    if (!approved) return;
    const button = doc.getElementById('save-settings');
    button.disabled = true;
    try {
      const value = gradeValueFromFrame(frame, level);
      const apiLevel = gradingApiLevel(level);
      const response = demoMode ? value : await window.eduSettingsApi.saveGrading(apiLevel, value);
      if (demoMode) demoSettings.grading[apiLevel] = Object.assign({}, value, {
        promotionAverage: value.promotionAverage,
        reportOptions: value.reportOptions
      });
      else if (response && response.grading) settings.grading[apiLevel] = response.grading;
      else settings.grading[apiLevel] = value;
      dirty.grading = false;
      setFrameMessage(frame, demoMode ? 'Grading settings saved for this demo visit.' : 'Grading settings saved.', true);
      document.getElementById('settings-feedback').classList.add('hidden');
    } catch (error) {
      setFrameMessage(frame, error.message, false);
    } finally {
      button.disabled = false;
    }
  }

  async function buildGradingFrame(grading) {
    const levels = gradingLevelMap(grading);
    if (!levels) {
      setPanelState('grading', { content: false, empty: true });
      return;
    }
    const frame = document.getElementById('grading-frame');
    try {
      const htmlResponse = await fetch('./grading-settings.html', { credentials: 'same-origin' });
      if (!htmlResponse.ok) throw new Error('Unable to load the existing grading settings page.');
      let html = await htmlResponse.text();
      const config = {
        primary: toLegacyGrading('primary', levels.primary),
        juniorSecondary: toLegacyGrading('juniorSecondary', levels.junior),
        seniorSecondary: toLegacyGrading('seniorSecondary', levels.senior)
      };
      const bridge = `
        <script>
          (function () {
            var serverValues = ${JSON.stringify(config).replace(/</g, '\\u003c')};
            var originalGet = window.ResultsDemoData.getSettings.bind(window.ResultsDemoData);
            window.ResultsDemoData.getSettings = function (level) {
              return serverValues[level] ? JSON.parse(JSON.stringify(serverValues[level])) : originalGet(level);
            };
            window.parent.__settingsGradeDirty = function () { window.parent.postMessage({ type: 'settings-grade-dirty' }, '*'); };
            document.addEventListener('input', window.parent.__settingsGradeDirty);
            document.addEventListener('change', window.parent.__settingsGradeDirty);
            document.addEventListener('submit', function (event) {
              if (!event.target || event.target.id !== 'grading-settings-form') return;
              event.preventDefault();
              event.stopImmediatePropagation();
              window.parent.__settingsGradeSubmit();
            }, true);
            document.addEventListener('DOMContentLoaded', function () {
              var warning = document.createElement('p');
              warning.className = 'mb-4 rounded-input border border-warning/30 bg-warning/10 px-4 py-3 text-sm text-warning';
              warning.textContent = 'Changing grading rules applies to FUTURE results. Published results are not changed.';
              var save = document.getElementById('save-settings');
              if (save && save.closest('.flex')) save.closest('.flex').before(warning);
              var observer = new ResizeObserver(function () {
                window.parent.postMessage({ type: 'settings-grade-height', height: document.documentElement.scrollHeight }, '*');
              });
              observer.observe(document.documentElement);
            });
          })();
        </script>`;
      const bridgeScript = bridge;
      const gradeScriptUrl = new URL('../../js/admin-grading-settings.js', new URL('./', window.location.href)).href;
      const gradeScriptResponse = await fetch(gradeScriptUrl, { credentials: 'same-origin' });
      if (!gradeScriptResponse.ok) throw new Error('Unable to load the existing grading form logic.');
      let gradeScript = await gradeScriptResponse.text();
      gradeScript = gradeScript.replace(
        "const demoMode = new URLSearchParams(window.location.search).get('demo') === '1';",
        'const demoMode = true;'
      );
      html = html.replace(/<script src="\.\.\/\.\.\/js\/admin-grading-settings\.js"><\/script>/i, `${bridgeScript}<script>${gradeScript}</script>`);
      html = html.replace('<head>', `<head><base href="${new URL('./', window.location.href).href}"><style>
        html,body{overflow-x:hidden!important}body{display:block!important;min-height:0!important}
        #admin-sidebar,#admin-header,#site-footer{display:none!important}
        main{min-height:0!important}.mx-auto.w-full.max-w-5xl{max-width:none!important}
        .mx-auto.w-full.max-w-5xl>.mb-5.flex{display:none!important}
        section.min-w-0.flex-1{padding:0!important}
        </style>`);
      frame.addEventListener('load', () => {
        document.getElementById('grading-embed-notice').classList.toggle('hidden', !demoMode);
      }, { once: true });
      frame.srcdoc = html;
      setPanelState('grading', { content: true });
    } catch (error) {
      setPanelState('grading', { content: false, error: true }, error.message);
    }
  }

  window.__settingsConfirmAction = confirmAction;
  window.__settingsGradeSubmit = () => {
    const frame = document.getElementById('grading-frame');
    return onGradeSubmit(frame);
  };
  window.__settingsGradeDirty = () => { dirty.grading = true; };
  window.addEventListener('message', (event) => {
    const frame = document.getElementById('grading-frame');
    if (!frame || event.source !== frame.contentWindow) return;
    if (event.data && event.data.type === 'settings-grade-dirty') dirty.grading = true;
    if (event.data && event.data.type === 'settings-grade-height' && Number.isFinite(event.data.height)) {
      frame.style.height = `${Math.max(800, event.data.height)}px`;
    }
  });

  function normalizeSettings(response) {
    const data = rootSettings(response);
    const school = sectionFrom(data, ['school', 'schoolProfile']);
    const idFormats = sectionFrom(data, ['idFormats', 'studentIdFormat']);
    const grading = sectionFrom(data, ['grading', 'gradingByLevel']);
    const scratch = sectionFrom(data, ['scratchCards', 'scratchCardSettings']);
    return { data, school, idFormats, grading, scratch };
  }

  async function loadSettings() {
    ['school', 'ids', 'academics', 'grading', 'scratch'].forEach((name) => setPanelState(name, { loading: true }));
    try {
      const result = demoMode ? demoSettings : await window.eduSettingsApi.getSettings();
      settings = normalizeSettings(result);
      const school = settings.school;
      readSchool(school || {});
      setPanelState('school', { content: true, empty: !school });

      readIdFormats(settings.idFormats || {});
      setPanelState('ids', { content: true, empty: !settings.idFormats });
      try {
        const next = demoMode ? demoSettings.idNext : await window.eduSettingsApi.getNextIdFormats();
        setNextIdValues(next && next.data ? next.data : next);
      } catch (error) {
        setPanelState('ids', { content: true, error: true }, error.message);
      }

      const hasSession = readAcademics(settings.data);
      setPanelState('academics', { content: true, empty: !hasSession });

      readScratchCards(settings.scratch || {});
      setPanelState('scratch', { content: true, empty: !settings.scratch });
      await buildGradingFrame(settings.grading);
    } catch (error) {
      ['school', 'ids', 'academics', 'grading', 'scratch'].forEach((name) => setPanelState(name, { error: true }, error.message));
    }
  }

  async function loadAdmins() {
    setPanelState('admins', { loading: true });
    try {
      let users;
      let current;
      if (demoMode) {
        users = demoAdmins;
        current = demoAdmins[0];
      } else {
        const results = await Promise.all([
          window.eduSettingsApi.getAdminUsers(),
          window.eduSettingsApi.getCurrentUser()
        ]);
        users = results[0];
        current = results[1] && (results[1].user || results[1]);
      }
      admins = normalizeAdminUsers(users);
      currentAdminId = current && (current._id || current.id) || '';
      document.getElementById('self-deactivation-note').classList.toggle('hidden', !currentAdminId);
      setPanelState('admins', { content: true, empty: !admins.length });
      renderAdminUsers();
    } catch (error) {
      setPanelState('admins', { error: true }, error.message);
    }
  }

  if (demoMode) document.getElementById('settings-demo-notice').classList.remove('hidden');
  loadSettings();
  loadAdmins();
})();
