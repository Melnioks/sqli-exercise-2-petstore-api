async function send(request, method, path, endpoint, options = {}) {
  try {
    return await request.fetch(path, {
      method,
      timeout: 8_000,
      maxRedirects: 0,
      ...options,
    });
  } catch (error) {
    const detail = error.message.match(/\b(ENOTFOUND|EAI_AGAIN|ECONNREFUSED|ECONNRESET|ETIMEDOUT)\b/)?.[0];
    const cause = error.name === 'TimeoutError' ? 'timed out after 8 s' : detail ?? 'no HTTP response';
    throw new Error(`${method} ${endpoint}: ${cause}`);
  }
}

export function createUser(request, user) {
  return send(request, 'POST', 'user', '/user', { data: user });
}

export function getUser(request, username) {
  return send(request, 'GET', `user/${encodeURIComponent(username)}`, '/user/{username}');
}

export function deleteUser(request, username) {
  return send(request, 'DELETE', `user/${encodeURIComponent(username)}`, '/user/{username}');
}

export function findSoldPets(request) {
  return send(request, 'GET', 'pet/findByStatus', '/pet/findByStatus', { params: { status: 'sold' } });
}
