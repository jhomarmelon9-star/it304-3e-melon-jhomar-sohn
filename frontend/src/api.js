const BASE_URL = '/api/'

let onUnauthorized = null

// App.jsx registers a function here so that an expired session sends the
// user back to the sign-in page instead of showing a confusing error.
export function setUnauthorizedHandler(handler) {
  onUnauthorized = handler
}

async function request(path, options = {}) {
  const headers = {
    'Content-Type': 'application/json',
    ...options.headers,
  }

  const res = await fetch(`${BASE_URL}${path}`, {
    ...options,
    headers,
    credentials: 'include',
  })

  const data = await res.json().catch(() => ({}))

  if (!res.ok) {
    // The API answers "Please log in." when there is no valid session.
    if (
      res.status === 401 &&
      data.error === 'Please log in.' &&
      onUnauthorized
    ) {
      onUnauthorized()
    }

    throw new Error(
      data.error || data.message || `Request failed (${res.status})`
    )
  }

  return data
}

export const api = {
  get: (path) => request(path),

  post: (path, body) =>
    request(path, {
      method: 'POST',
      body: JSON.stringify(body),
    }),

  put: (path, body) =>
    request(path, {
      method: 'PUT',
      body: JSON.stringify(body),
    }),

  patch: (path, body) =>
    request(path, {
      method: 'PATCH',
      body: JSON.stringify(body),
    }),

  del: (path) =>
    request(path, {
      method: 'DELETE',
    }),
}
