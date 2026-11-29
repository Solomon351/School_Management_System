document.addEventListener('DOMContentLoaded', () => {
  const role = document.body.dataset.portalRole;
  const navigation = document.getElementById('portal-navigation');
  const content = document.getElementById('portal-content');
  const sidebar = document.getElementById('portal-sidebar');
  const backdrop = document.getElementById('portal-backdrop');
  const menuButton = document.getElementById('portal-menu-button');
  const portalMenus = {
    student: [
      ['my-profile', 'My Profile', '👤'],
      ['my-results', 'My Results', '📝'],
      ['pay-fees', 'Pay Fees', '💳'],
      ['timetable', 'Timetable', '🗓️']
    ],
    teacher: [
      ['my-classes', 'My Classes', '🏫'],
      ['attendance', 'Attendance', '✅'],
      ['enter-results', 'Enter Results', '📝'],
      ['assignments', 'Assignments', '📎'],
      ['timetable', 'Timetable', '🗓️']
    ],
    parent: [
      ['my-children', 'My Children', '👪'],
      ['child-results', 'Child Results', '📝'],
      ['pay-fees', 'Pay Fees', '💳'],
      ['attendance', 'Attendance', '✅'],
      ['notices', 'Notices', '📣']
    ]
  };
  const menu = portalMenus[role];
  if (!menu || !window.eduSession) return;

  const roleNames = { student: 'Student', teacher: 'Teacher', parent: 'Parent', admin: 'Admin' };
  const escapeHtml = value => String(value == null ? '' : value).replace(/[&<>"']/g, character => ({
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&#39;'
  })[character]);
  const panel = content => `<section class="rounded-card border border-border bg-card p-4 shadow-sm sm:p-5">${content}</section>`;
  const demoBlock = content => `<!-- TEMPORARY: remove before final merge -->${content}`;
  const heading = (title, subtitle) => `
    <div class="mb-5">
      <h1 class="text-2xl font-bold tracking-tight text-text">${title}</h1>
      <p class="mt-1 text-sm text-muted">${subtitle}</p>
    </div>`;
  const table = (headers, rows) => `
    <div class="max-w-full overflow-x-auto">
      <table class="w-full min-w-80 border-collapse text-left">
        <thead class="bg-bg text-xs font-semibold uppercase tracking-wide text-muted">
          <tr>${headers.map(item => `<th scope="col" class="px-4 py-3">${escapeHtml(item)}</th>`).join('')}</tr>
        </thead>
        <tbody class="divide-y divide-border text-sm text-text">
          ${rows.map(row => `<tr>${row.map(item => `<td class="px-4 py-3">${escapeHtml(item)}</td>`).join('')}</tr>`).join('')}
        </tbody>
      </table>
    </div>`;
  const statusNote = 'Demo view only. This data is not connected to the school records.';

  function renderProfile(user) {
    const profileRows = [
      ['Student ID', user.loginId || 'Not provided'],
      ['Email', user.email || 'Not provided'],
      ['Phone', user.phone || 'Not provided'],
      ['Role', roleNames[user.role] || user.role]
    ];
    return `${heading('My Profile', 'Account details currently available from the school server.')}
      ${panel(`
        <div class="mb-5 flex items-center gap-4 border-b border-border pb-5">
          <div class="flex h-14 w-14 shrink-0 items-center justify-center rounded-full bg-primary/10 text-2xl text-primary" aria-hidden="true">🎓</div>
          <div class="min-w-0">
            <h2 class="truncate text-lg font-semibold">${escapeHtml(user.name || 'Student')}</h2>
            <p class="text-sm text-muted">Student account</p>
          </div>
        </div>
        <dl class="grid gap-4 sm:grid-cols-2">
          ${profileRows.map(([label, value]) => `<div><dt class="text-xs font-medium text-muted">${escapeHtml(label)}</dt><dd class="mt-1 break-words text-sm font-semibold text-text">${escapeHtml(value)}</dd></div>`).join('')}
        </dl>
      `)}`;
  }

  function renderResults(title) {
    return `${heading(title, 'Enter your scratch card details to view results.')}
      ${demoBlock(`
        ${panel(`
          <p class="mb-4 text-sm text-muted">${statusNote}</p>
          <form data-results-form class="grid gap-3 sm:grid-cols-2">
            <label class="flex flex-col gap-1 text-xs font-medium text-muted">
              <span>Term</span>
              <select class="h-10 rounded-input border border-border bg-bg px-3 text-sm text-text">
                <option>First Term 2026/2027</option>
                <option>Second Term 2026/2027</option>
                <option>Third Term 2026/2027</option>
              </select>
            </label>
            <label class="flex flex-col gap-1 text-xs font-medium text-muted">
              <span>Serial Number <span class="font-normal">(optional)</span></span>
              <input type="text" autocomplete="off" placeholder="Enter serial number"
                class="h-10 rounded-input border border-border bg-bg px-3 text-sm text-text placeholder:text-muted focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20">
            </label>
            <label class="flex flex-col gap-1 text-xs font-medium text-muted sm:col-span-2">
              <span>Scratch Card PIN</span>
              <input type="password" autocomplete="off" placeholder="Enter PIN" required
                class="h-10 rounded-input border border-border bg-bg px-3 text-sm text-text placeholder:text-muted focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20">
            </label>
            <div class="sm:col-span-2">
              <button type="submit" class="btn-action h-10 rounded-input bg-primary px-4 text-sm font-semibold text-white hover:bg-primary/90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary">Check Result</button>
            </div>
          </form>
        `)}
        <div data-results-output class="mt-4">${panel(`<p class="text-sm text-muted">Your result will appear here.</p>`)}</div>
      `)}`;
  }

  function renderDemoPage(key) {
    const pages = {
      'my-results': () => renderResults('My Results'),
      'child-results': () => renderResults('Child Results'),
      'pay-fees': () => `${heading('Pay Fees', 'Review the sample fee items and payment information.')}
        ${demoBlock(`<p class="mb-4 text-sm text-muted">${statusNote}</p>
          <div class="grid gap-4 lg:grid-cols-2">
            ${panel(`<h2 class="mb-3 text-base font-semibold">Fee Breakdown</h2>${table(['Item', 'Demo amount', 'Status'], [['Tuition', '₦60,000', 'Paid'], ['Development levy', '₦10,000', 'Paid'], ['Books', '₦15,000', 'Unpaid'], ['Transport', '₦20,000', 'Unpaid']])}`)}
            ${panel(`<h2 class="mb-3 text-base font-semibold">Payment</h2><p class="text-sm text-muted">Online fee payment is not available yet.</p><button type="button" disabled class="mt-4 h-10 cursor-not-allowed rounded-input bg-primary px-4 text-sm font-semibold text-white opacity-50">Payment unavailable</button>`)}</div>`)}`,
      timetable: () => `${heading('Timetable', 'Weekly class schedule.')}
        ${demoBlock(`<p class="mb-4 text-sm text-muted">${statusNote}</p>${panel(table(['Time', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday'], [
          ['8:00–9:00', 'Mathematics', 'English', 'Physics', 'Biology', 'Civic Education'],
          ['9:00–10:00', 'English', 'Physics', 'Biology', 'Civic Education', 'Mathematics'],
          ['10:00–11:00', 'Physics', 'Biology', 'Civic Education', 'Mathematics', 'English'],
          ['11:00–12:00', 'Biology', 'Civic Education', 'Mathematics', 'English', 'Physics']
        ]))}`)}`,
      'my-classes': () => `${heading('My Classes', 'Your assigned classes and subjects.')}
        ${demoBlock(`<p class="mb-4 text-sm text-muted">${statusNote}</p><div class="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          ${[['SS1A', '40 students', 'Physics'], ['SS2C', '36 students', 'Physics'], ['SS3A', '32 students', 'Physics']].map(([name, count, subject]) => panel(`<h2 class="text-base font-semibold">${name}</h2><p class="mt-2 text-sm text-muted">${count} · ${subject}</p>`)).join('')}
        </div>`)}`,
      attendance: () => `${heading('Attendance', 'Attendance records for your classes.')}
        ${demoBlock(`<p class="mb-4 text-sm text-muted">${statusNote}</p>${panel(table(['Student', 'Class', 'Monday', 'Tuesday', 'Wednesday', 'Today'], [
          ['Mary Johnson', 'SS1A', 'Present', 'Present', 'Absent', 'Present'],
          ['Peter Johnson', 'SS1A', 'Present', 'Late', 'Present', 'Present'],
          ['Amina Bello', 'SS2C', 'Present', 'Present', 'Present', 'Late']
        ]))}`)}`,
      'enter-results': () => `${heading('Enter Results', 'Demo score-entry form. Results are not submitted or calculated.')}
        ${demoBlock(`<p class="mb-4 text-sm text-muted">${statusNote}</p>${panel(table(['Student', 'CA score (demo)', 'Exam score (demo)'], [
          ['Mary Johnson', '20', '35'],
          ['Peter Johnson', '24', '41'],
          ['Amina Bello', '18', '37']
        ]))}`)}`,
      assignments: () => `${heading('Assignments', 'Homework and submissions.')}
        ${demoBlock(`<p class="mb-4 text-sm text-muted">${statusNote}</p>${panel(table(['Title', 'Class', 'Due', 'Submissions', 'Status'], [
          ['Physics Assignment', 'SS1A', 'Nov 2', '32/40', 'Published'],
          ['Essay: My School', 'JSS2B', 'Nov 4', '18/36', 'Draft'],
          ['Algebra Set 3', 'SS1A', 'Nov 6', '40/40', 'Submitted']
        ]))}`)}`,
      'my-children': () => `${heading('My Children', 'Linked student accounts.')}
        ${demoBlock(`<p class="mb-4 text-sm text-muted">${statusNote}</p><div class="grid gap-4 sm:grid-cols-2">
          ${[['Mary Johnson', 'SS1A'], ['Peter Johnson', 'JSS2B']].map(([name, className]) => panel(`<h2 class="text-base font-semibold">${name}</h2><p class="mt-2 text-sm text-muted">${className}</p>`)).join('')}
        </div>`)}`,
      notices: () => `${heading('Notices', 'Announcements for parents.')}
        ${demoBlock(`<p class="mb-4 text-sm text-muted">${statusNote}</p>${panel(table(['Title', 'Audience', 'Date'], [
          ['Mid-term break', 'All families', 'Oct 14'],
          ['PTA meeting', 'Parents', 'Oct 10'],
          ['Exam timetable', 'Students and parents', 'Oct 5']
        ]))}`)}`
    };

    return pages[key] ? pages[key]() : '';
  }

  function render(pageKey, user) {
    const activePage = menu.find(([key]) => key === pageKey) || menu[0];
    if (pageKey === 'my-profile' && role === 'student') {
      content.innerHTML = renderProfile(user);
    } else {
      content.innerHTML = renderDemoPage(activePage[0]);
    }

    document.getElementById('portal-page-title').textContent = activePage[1];
    document.querySelectorAll('[data-portal-link]').forEach(link => {
      const active = link.dataset.portalLink === activePage[0];
      link.classList.toggle('bg-primary', active);
      link.classList.toggle('text-white', active);
      link.classList.toggle('text-white/75', !active);
      if (active) link.setAttribute('aria-current', 'page');
      else link.removeAttribute('aria-current');
    });

    const resultsForm = content.querySelector('[data-results-form]');
    if (resultsForm) {
      resultsForm.addEventListener('submit', event => {
        event.preventDefault();
        const output = content.querySelector('[data-results-output]');
        output.innerHTML = demoBlock(panel(`
          <h2 class="mb-3 text-base font-semibold">Sample results</h2>
          <p class="mb-3 text-sm text-muted">Demo only. No submitted PIN is checked, stored, or displayed.</p>
          ${table(['Subject', 'Demo score'], [
            ['Mathematics', '78'],
            ['English', '72'],
            ['Physics', '65'],
            ['Biology', '81']
          ])}
        `));
      });
    }
    sidebar.classList.remove('translate-x-0');
    sidebar.classList.add('-translate-x-full');
    backdrop.classList.add('hidden');
    menuButton.setAttribute('aria-expanded', 'false');
  }

  function redirectToRole(userRole) {
    const destinations = {
      admin: '../admin/dashboard.html',
      student: '../student/index.html',
      teacher: '../teacher/index.html',
      parent: '../parent/index.html'
    };
    if (destinations[userRole]) {
      window.location.replace(destinations[userRole]);
    } else {
      window.eduSession.clearToken();
      window.location.replace('../login.html');
    }
  }

  async function checkSessionAndRender() {
    if (!window.eduSession.getToken()) {
      window.location.replace('../login.html');
      return;
    }
    try {
      const { response, payload } = await window.eduSession.request('/auth/me');
      if (response.status === 401) {
        window.eduSession.clearToken();
        window.location.replace('../login.html');
        return;
      }
      if (!response.ok || !payload || payload.success !== true || !payload.data || !payload.data.user) {
        throw new Error((payload && payload.message) || 'Unable to verify your session.');
      }
      const user = payload.data.user;
      if (user.mustChangePassword) {
        window.location.replace('../change-password.html');
        return;
      }
      if (user.role !== role) {
        redirectToRole(user.role);
        return;
      }

      document.getElementById('portal-user-name').textContent = user.name || roleNames[role];
      document.getElementById('portal-user-role').textContent = roleNames[user.role];
      const requestedPage = window.location.hash.slice(1);
      const pageKey = menu.some(([key]) => key === requestedPage) ? requestedPage : menu[0][0];
      if (!requestedPage || requestedPage !== pageKey) {
        window.history.replaceState(null, '', `#${pageKey}`);
      }
      render(pageKey, user);
    } catch (error) {
      content.innerHTML = `<p class="rounded-input border border-danger/20 bg-danger/10 p-4 text-sm text-danger" role="alert">${escapeHtml(error.message || 'Unable to verify your session.')}</p>`;
    }
  }

  navigation.innerHTML = menu.map(([key, title, icon]) => `
    <a href="#${key}" data-portal-link="${key}"
      class="flex items-center gap-3 rounded-input px-3 py-2.5 text-sm font-medium text-white/75 transition-colors hover:bg-white/10 hover:text-white">
      <span aria-hidden="true">${icon}</span><span>${title}</span>
    </a>`).join('') + `
    <button type="button" id="portal-logout"
      class="mt-2 flex w-full items-center gap-3 rounded-input px-3 py-2.5 text-left text-sm font-medium text-white/75 transition-colors hover:bg-white/10 hover:text-white">
      <span aria-hidden="true">🚪</span><span>Logout</span>
    </button>`;

  function setMenuOpen(open) {
    sidebar.classList.toggle('translate-x-0', open);
    sidebar.classList.toggle('-translate-x-full', !open);
    backdrop.classList.toggle('hidden', !open);
    menuButton.setAttribute('aria-expanded', String(open));
  }

  menuButton.addEventListener('click', () => {
    setMenuOpen(menuButton.getAttribute('aria-expanded') !== 'true');
  });
  backdrop.addEventListener('click', () => setMenuOpen(false));
  navigation.addEventListener('click', event => {
    const link = event.target.closest('[data-portal-link]');
    if (link) setMenuOpen(false);
  });
  navigation.querySelector('#portal-logout').addEventListener('click', async () => {
    let logoutError = '';
    try {
      const { response, payload } = await window.eduSession.request('/auth/logout', { method: 'POST' });
      if (!response.ok) logoutError = (payload && payload.message) || 'The server could not end this session.';
    } catch (error) {
      logoutError = error.message || 'Could not contact the server to end this session.';
    } finally {
      window.eduSession.clearToken();
    }
    if (logoutError) window.alert(logoutError);
    window.location.replace('../login.html');
  });
  window.addEventListener('hashchange', checkSessionAndRender);
  checkSessionAndRender();
});
