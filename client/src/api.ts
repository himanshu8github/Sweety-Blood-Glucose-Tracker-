export async function api<T = void>(
  path: string,
  method = 'GET',
  body?: unknown,
): Promise<T> {
  const res = await fetch('/api/' + path, {
    method,
    headers: { 'Content-Type': 'application/json' },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  if (!res.ok) {
    throw new Error((await res.text()) || 'Request failed.');
  }
  return res.status === 204 ? (undefined as T) : res.json();
}
