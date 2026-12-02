(function () {
  function initializeTimetablePage() {
    const page = document.querySelector('[data-timetable-page]');
    if (!page) return;

    const classSelect = document.getElementById('timetable-class');
    const sessionText = document.getElementById('timetable-session');
    const feedback = document.getElementById('timetable-feedback');
    const loading = document.getElementById('timetable-loading');
    const emptyState = document.getElementById('timetable-empty');
    const gridPanel = document.getElementById('timetable-grid-panel');
    const grid = document.getElementById('timetable-grid');
    const gridTitle = document.getElementById('timetable-grid-title');
    const tableHead = document.getElementById('timetable-head');
    const tableRows = document.getElementById('timetable-rows');
    const dayPicker = document.getElementById('timetable-day');
    const dialog = document.getElementById('timetable-dialog');
    const form = document.getElementById('timetable-form');
    const formDay = document.getElementById('timetable-form-day');
    const formPeriod = document.getElementById('timetable-form-period');
    const formSubject = document.getElementById('timetable-form-subject');
    const formTeacher = document.getElementById('timetable-form-teacher');
    const formError = document.getElementById('timetable-form-error');
    const saveButton = document.getElementById('timetable-save');
    const clearButton = document.getElementById('timetable-clear');
    const demoMode = new URLSearchParams(window.location.search).get('demo') === '1';

    if (!classSelect || !sessionText || !feedback || !loading || !emptyState || !gridPanel
      || !grid || !gridTitle || !tableHead || !tableRows || !dayPicker || !dialog || !form
      || !formDay || !formPeriod || !formSubject || !formTeacher || !formError
      || !saveButton || !clearButton) {
      throw new Error('Timetable page is missing a required element.');
    }

    const days = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday'];
    const periodNumbers = [1, 2, 3, 4, 5];

    // TEMPORARY: remove before final merge
    const demoClasses = [
      { id: 'CLS-JSS1A', name: 'JSS1A' },
      { id: 'CLS-JSS1B', name: 'JSS1B' },
      { id: 'CLS-SS1A', name: 'SS1A' },
      { id: 'CLS-SS1B', name: 'SS1B' },
      { id: 'CLS-SS2A', name: 'SS2A' }
    ];
    const demoSubjects = [
      { id: 'SUB-MATH', name: 'Mathematics' },
      { id: 'SUB-ENG', name: 'English Language' },
      { id: 'SUB-BIO', name: 'Biology' },
      { id: 'SUB-PHY', name: 'Physics' },
      { id: 'SUB-CHEM', name: 'Chemistry' },
      { id: 'SUB-CIVIC', name: 'Civic Education' }
    ];
    const demoTeachers = [
      { id: 'TCH-ADA', name: 'Mrs. Ada Obi' },
      { id: 'TCH-DAVID', name: 'Mr. David Brown' },
      { id: 'TCH-SAM', name: 'Mr. Sam Yusuf' },
      { id: 'TCH-IFE', name: 'Ms. Ife Bello' }
    ];
    const demoSlots = [
      { id: 'TT-001', class: 'CLS-JSS1A', day: 'Monday', period: 1, subject: 'SUB-MATH', teacher: 'TCH-ADA' },
      { id: 'TT-002', class: 'CLS-JSS1A', day: 'Monday', period: 2, subject: 'SUB-ENG', teacher: 'TCH-SAM' },
      { id: 'TT-003', class: 'CLS-JSS1A', day: 'Tuesday', period: 1, subject: 'SUB-BIO', teacher: 'TCH-IFE' },
      { id: 'TT-004', class: 'CLS-JSS1A', day: 'Tuesday', period: 3, subject: 'SUB-CIVIC', teacher: 'TCH-DAVID' },
      { id: 'TT-005', class: 'CLS-JSS1A', day: 'Wednesday', period: 2, subject: 'SUB-PHY', teacher: 'TCH-DAVID' },
      { id: 'TT-006', class: 'CLS-JSS1A', day: 'Thursday', period: 1, subject: 'SUB-CHEM', teacher: 'TCH-IFE' },
      { id: 'TT-007', class: 'CLS-JSS1A', day: 'Friday', period: 2, subject: 'SUB-MATH', teacher: 'TCH-ADA' },
      { id: 'TT-008', class: 'CLS-JSS1B', day: 'Monday', period: 1, subject: 'SUB-BIO', teacher: 'TCH-DAVID' },
      { id: 'TT-009', class: 'CLS-JSS1B', day: 'Monday', period: 3, subject: 'SUB-ENG', teacher: 'TCH-SAM' },
      { id: 'TT-010', class: 'CLS-SS1A', day: 'Wednesday', period: 2, subject: 'SUB-CHEM', teacher: 'TCH-ADA' },
      { id: 'TT-011', class: 'CLS-SS1B', day: 'Thursday', period: 1, subject: 'SUB-PHY', teacher: 'TCH-IFE' }
    ];
    const demoSession = '2026/2027';
    const demoTerm = 'First Term';

    const classById = new Map(demoClasses.map((classItem) => [classItem.id, classItem]));
    const subjectById = new Map(demoSubjects.map((subject) => [subject.id, subject]));
    const teacherById = new Map(demoTeachers.map((teacher) => [teacher.id, teacher]));
    const schedules = new Map();
    if (demoMode) {
      demoClasses.forEach((classItem) => {
        schedules.set(classItem.id, demoSlots
          .filter((slot) => slot.class === classItem.id)
          .map((slot) => ({ ...slot })));
      });
    }
    let activeSlot = null;
    let isSaving = false;

    function escapeHtml(value) {
      return String(value).replace(/[&<>"']/g, (character) => ({
        '&': '&amp;',
        '<': '&lt;',
        '>': '&gt;',
        '"': '&quot;',
        "'": '&#39;'
      })[character]);
    }

    function valueName(map, value) {
      const item = map.get(value);
      return item ? item.name : value;
    }

    function className(classId) {
      const item = classById.get(classId);
      return item ? item.name : classId;
    }

    function showFeedback(message, isError) {
      feedback.textContent = message;
      feedback.classList.remove('hidden', 'border-danger/30', 'bg-danger/5', 'text-danger', 'text-success');
      feedback.classList.add(isError ? 'border-danger/30' : 'border-border');
      feedback.classList.add(isError ? 'bg-danger/5' : 'bg-card');
      feedback.classList.add(isError ? 'text-danger' : 'text-success');
    }

    function hideFeedback() {
      feedback.textContent = '';
      feedback.classList.add('hidden');
    }

    function showFormError(message) {
      formError.textContent = message;
      formError.classList.remove('hidden');
    }

    function hideFormError() {
      formError.textContent = '';
      formError.classList.add('hidden');
    }

    function slotId(slot) {
      return slot.id || slot._id || '';
    }

    function getAllKnownSlots() {
      return [...schedules.values()].flat();
    }

    function scheduleFor(classId) {
      return schedules.get(classId) || [];
    }

    function firstOpenSlot(classId) {
      const slots = scheduleFor(classId);
      for (const day of days) {
        for (const period of periodNumbers) {
          const isOccupied = slots.some((slot) => (
            slot.day === day && Number(slot.period) === period
          ));
          if (!isOccupied) return { day, period };
        }
      }
      return null;
    }

    function hasConflict(candidate, editingId) {
      const allSlots = getAllKnownSlots();
      const matchingSlot = allSlots.find((slot) => {
        if (editingId && slotId(slot) === editingId) return false;
        if (slot.day !== candidate.day || Number(slot.period) !== Number(candidate.period)) return false;
        if (slot.class === candidate.class) return true;
        return slot.teacher === candidate.teacher;
      });

      if (!matchingSlot) return '';
      if (matchingSlot.class === candidate.class) {
        return `This class already has a period scheduled for ${candidate.day}, period ${candidate.period}.`;
      }
      return `${valueName(teacherById, candidate.teacher)} is already teaching ${className(matchingSlot.class)} on ${candidate.day}, period ${candidate.period}.`;
    }

    function renderGrid() {
      const classId = classSelect.value;
      const classSlots = scheduleFor(classId);
      const occupied = new Map(classSlots.map((slot) => [`${slot.day}:${Number(slot.period)}`, slot]));
      const headings = days.map((day) => (
        `<th scope="col" data-day-column="${day}">${day}</th>`
      )).join('');
      tableHead.innerHTML = `<tr><th scope="col">Period</th>${headings}</tr>`;

      const rows = periodNumbers.map((period) => {
        const cells = days.map((day) => {
          const slot = occupied.get(`${day}:${period}`);
          const attributes = `data-day-column="${day}"`;
          if (!slot) {
            return `<td ${attributes}>
              <button type="button" class="timetable-cell timetable-cell-empty text-sm focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
                data-slot-day="${day}" data-slot-period="${period}" aria-label="Add a period on ${day}, period ${period}">
                <span aria-hidden="true">＋</span><span>Add period</span>
              </button>
            </td>`;
          }

          return `<td ${attributes}>
            <button type="button" class="timetable-cell timetable-cell-filled focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
              data-slot-id="${escapeHtml(slotId(slot))}" data-slot-day="${day}" data-slot-period="${period}"
              aria-label="Edit ${escapeHtml(valueName(subjectById, slot.subject))} with ${escapeHtml(valueName(teacherById, slot.teacher))}, ${day} period ${period}">
              <span class="text-sm font-semibold text-primary">${escapeHtml(valueName(subjectById, slot.subject))}</span>
              <span class="text-xs text-muted">${escapeHtml(valueName(teacherById, slot.teacher))}</span>
            </button>
          </td>`;
        }).join('');

        return `<tr>
          <th scope="row">Period ${period}<span class="mt-1 block text-xs font-normal text-muted">${period === 1 ? '8:00 – 8:40' : period === 2 ? '8:40 – 9:20' : period === 3 ? '9:40 – 10:20' : period === 4 ? '10:20 – 11:00' : '11:00 – 11:40'}</span></th>
          ${cells}
        </tr>${period === 2 ? `<tr class="timetable-break">
          <th scope="row">Break<span class="mt-1 block text-xs font-normal">9:20 – 9:40</span></th>
          ${days.map((day) => `<td data-day-column="${day}">Break</td>`).join('')}
        </tr>` : ''}`;
      });

      tableRows.innerHTML = rows.join('');
      gridTitle.textContent = `${className(classId)} weekly schedule`;
      grid.dataset.selectedDay = dayPicker.value;

      const hasSlots = classSlots.length > 0;
      loading.classList.add('hidden');
      emptyState.classList.toggle('hidden', hasSlots);
      gridPanel.classList.toggle('hidden', !hasSlots);
    }

    function updateClassSelector() {
      classSelect.innerHTML = demoClasses.map((classItem) => (
        `<option value="${escapeHtml(classItem.id)}">${escapeHtml(classItem.name)}</option>`
      )).join('');
      sessionText.textContent = `Current session: ${demoSession} · ${demoTerm}`;
    }

    function updateSubjectAndTeacherOptions() {
      formSubject.innerHTML = '<option value="">Select subject</option>' + demoSubjects.map((subject) => (
        `<option value="${escapeHtml(subject.id)}">${escapeHtml(subject.name)}</option>`
      )).join('');
      formTeacher.innerHTML = '<option value="">Select teacher</option>' + demoTeachers.map((teacher) => (
        `<option value="${escapeHtml(teacher.id)}">${escapeHtml(teacher.name)}</option>`
      )).join('');
    }

    async function loadClass(classId) {
      loading.classList.remove('hidden');
      emptyState.classList.add('hidden');
      gridPanel.classList.add('hidden');
      try {
        if (!demoMode) {
          const slots = await window.eduTimetableApi.listByClass(classId);
          schedules.set(classId, slots);
        }
        renderGrid();
      } catch (error) {
        loading.classList.add('hidden');
        showFeedback(error.message || 'Unable to load this class timetable.', true);
      }
    }

    function openEditor(day, period, slot) {
      activeSlot = slot || null;
      form.reset();
      hideFormError();
      formDay.value = day || '';
      formPeriod.value = period ? String(period) : '';
      formSubject.value = slot ? slot.subject : '';
      formTeacher.value = slot ? slot.teacher : '';
      document.getElementById('timetable-dialog-title').textContent = slot ? 'Edit period' : 'Add period';
      clearButton.classList.toggle('hidden', !slot);
      clearButton.classList.toggle('inline-flex', Boolean(slot));
      saveButton.disabled = false;
      if (!dialog.open) dialog.showModal();
      formDay.focus();
    }

    function closeEditor() {
      if (dialog.open) dialog.close();
      activeSlot = null;
      hideFormError();
    }

    function validateForm(candidate) {
      if (!candidate.class || !candidate.day || !candidate.period || !candidate.subject || !candidate.teacher) {
        return 'Complete all fields before saving the period.';
      }
      if (!days.includes(candidate.day) || !periodNumbers.includes(Number(candidate.period))) {
        return 'Choose a valid school day and period.';
      }
      return hasConflict(candidate, activeSlot ? slotId(activeSlot) : '');
    }

    async function ensureKnownSchedules() {
      if (demoMode) return;
      const classesToLoad = demoClasses.filter((classItem) => !schedules.has(classItem.id));
      const results = await Promise.all(classesToLoad.map(async (classItem) => ({
        classId: classItem.id,
        slots: await window.eduTimetableApi.listByClass(classItem.id)
      })));
      results.forEach(({ classId, slots }) => schedules.set(classId, slots));
    }

    function upsertSlot(classId, slot) {
      const slots = scheduleFor(classId);
      if (activeSlot) {
        const oldIndex = slots.findIndex((entry) => slotId(entry) === slotId(activeSlot));
        if (oldIndex >= 0) slots.splice(oldIndex, 1);
      }
      const index = slots.findIndex((entry) => (
        entry.day === slot.day && Number(entry.period) === Number(slot.period)
      ));
      if (index >= 0) slots[index] = slot;
      else slots.push(slot);
      schedules.set(classId, slots);
    }

    function setSaving(saving) {
      isSaving = saving;
      saveButton.disabled = saving;
      saveButton.textContent = saving ? 'Saving...' : 'Save period';
      clearButton.disabled = saving;
      clearButton.classList.toggle('opacity-60', saving);
    }

    form.addEventListener('submit', async (event) => {
      event.preventDefault();
      if (isSaving) return;

      const candidate = {
        class: classSelect.value,
        day: formDay.value,
        period: Number(formPeriod.value),
        subject: formSubject.value,
        teacher: formTeacher.value
      };
      setSaving(true);
      hideFormError();
      try {
        if (!candidate.class || !candidate.day || !candidate.period || !candidate.subject || !candidate.teacher) {
          showFormError('Complete all fields before saving the period.');
          return;
        }
        if (!days.includes(candidate.day) || !periodNumbers.includes(Number(candidate.period))) {
          showFormError('Choose a valid school day and period.');
          return;
        }
        await ensureKnownSchedules();
        const validationMessage = validateForm(candidate);
        if (validationMessage) {
          showFormError(validationMessage);
          return;
        }

        if (demoMode) {
          const saved = { ...candidate, id: activeSlot ? slotId(activeSlot) : `TT-DEMO-${Date.now()}` };
          upsertSlot(candidate.class, saved);
        } else {
          const data = await window.eduTimetableApi.saveSlot(candidate);
          const returnedSlot = data && (data.slot || data);
          const saved = returnedSlot && returnedSlot.day
            ? returnedSlot
            : { ...candidate, id: activeSlot ? slotId(activeSlot) : '' };
          upsertSlot(candidate.class, saved);
        }
        closeEditor();
        renderGrid();
        showFeedback(demoMode
          ? 'Period saved. Changes are only kept for this demo session.'
          : 'Period saved.', false);
      } catch (error) {
        showFormError(error.message || 'Unable to save this timetable period.');
      } finally {
        setSaving(false);
      }
    });

    document.getElementById('timetable-add').addEventListener('click', () => {
      hideFeedback();
      const firstSlot = firstOpenSlot(classSelect.value);
      if (!firstSlot) {
        showFeedback('Every period in this class timetable is already assigned.', true);
        return;
      }
      openEditor(firstSlot.day, firstSlot.period, null);
    });
    document.getElementById('timetable-add-first').addEventListener('click', () => {
      hideFeedback();
      openEditor(days[0], periodNumbers[0], null);
    });
    document.getElementById('timetable-print').addEventListener('click', () => window.print());
    document.getElementById('timetable-cancel').addEventListener('click', closeEditor);
    document.getElementById('timetable-dialog-close').addEventListener('click', closeEditor);
    dialog.addEventListener('click', (event) => {
      if (event.target === dialog) closeEditor();
    });

    clearButton.addEventListener('click', async () => {
      if (!activeSlot || isSaving) return;
      setSaving(true);
      hideFormError();
      try {
        if (demoMode) {
          schedules.set(classSelect.value, scheduleFor(classSelect.value)
            .filter((slot) => slotId(slot) !== slotId(activeSlot)));
        } else {
          await window.eduTimetableApi.clearSlot(slotId(activeSlot));
          schedules.set(classSelect.value, scheduleFor(classSelect.value)
            .filter((slot) => slotId(slot) !== slotId(activeSlot)));
        }
        closeEditor();
        renderGrid();
        showFeedback(demoMode
          ? 'Period cleared. Changes are only kept for this demo session.'
          : 'Period cleared.', false);
      } catch (error) {
        showFormError(error.message || 'Unable to clear this timetable period.');
      } finally {
        setSaving(false);
      }
    });

    tableRows.addEventListener('click', (event) => {
      const button = event.target.closest('button[data-slot-day]');
      if (!button) return;
      hideFeedback();
      const slot = scheduleFor(classSelect.value).find((entry) => (
        entry.day === button.dataset.slotDay
        && Number(entry.period) === Number(button.dataset.slotPeriod)
      ));
      openEditor(button.dataset.slotDay, Number(button.dataset.slotPeriod), slot || null);
    });

    classSelect.addEventListener('change', () => {
      hideFeedback();
      loadClass(classSelect.value);
    });
    dayPicker.addEventListener('change', () => {
      grid.dataset.selectedDay = dayPicker.value;
    });

    updateClassSelector();
    updateSubjectAndTeacherOptions();
    dayPicker.value = days[0];
    loadClass(classSelect.value);
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initializeTimetablePage);
  } else {
    initializeTimetablePage();
  }
})();
