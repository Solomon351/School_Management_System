(function () {
  async function requestTimetable(path, options, fallbackMessage) {
    if (!window.eduSession || typeof window.eduSession.request !== 'function') {
      throw new Error('The session helper is not available.');
    }

    const { response, payload } = await window.eduSession.request(path, options);
    if (!response.ok || !payload || payload.success !== true) {
      throw new Error((payload && payload.message) || fallbackMessage);
    }
    return payload.data;
  }

  async function listByClass(classId) {
    const data = await requestTimetable(
      `/timetable?class=${encodeURIComponent(classId)}`,
      { method: 'GET' },
      'Unable to load this class timetable.'
    );

    if (Array.isArray(data)) return data;
    if (data && Array.isArray(data.slots)) return data.slots;
    throw new Error('The server returned an invalid timetable.');
  }

  function saveSlot(slot) {
    return requestTimetable(
      '/timetable',
      { method: 'PUT', body: JSON.stringify(slot) },
      'Unable to save this timetable period.'
    );
  }

  function clearSlot(id) {
    if (!id) throw new Error('This period cannot be cleared because it has no server ID.');
    return requestTimetable(
      `/timetable/${encodeURIComponent(id)}`,
      { method: 'DELETE' },
      'Unable to clear this timetable period.'
    );
  }

  window.eduTimetableApi = { clearSlot, listByClass, saveSlot };
})();
