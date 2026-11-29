(function () {
  const API_BASE = 'http://localhost:5000/api/v1';
  const TOKEN_KEY = 'educanize.accessToken';

  function getToken() {
    return window.localStorage.getItem(TOKEN_KEY);
  }

  function setToken(token) {
    if (typeof token !== 'string' || !token) {
      throw new Error('The server did not provide a valid session token.');
    }
    window.localStorage.setItem(TOKEN_KEY, token);
  }

  function clearToken() {
    window.localStorage.removeItem(TOKEN_KEY);
  }

  async function request(path, options) {
    const requestOptions = Object.assign({}, options || {});
    const headers = new Headers(requestOptions.headers || {});
    if (requestOptions.body && !headers.has('Content-Type')) {
      headers.set('Content-Type', 'application/json');
    }
    const token = getToken();
    if (token) headers.set('Authorization', `Bearer ${token}`);
    requestOptions.headers = headers;

    const response = await window.fetch(`${API_BASE}${path}`, requestOptions);
    let payload;
    try {
      payload = await response.json();
    } catch (error) {
      throw new Error('The server returned an invalid response.');
    }
    return { response, payload };
  }

  window.eduSession = { API_BASE, clearToken, getToken, request, setToken };
})();
