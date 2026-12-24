/** Address set by the host's proxy; the last forwarded entry is the one a client cannot forge. */
export const clientIp = (headers: Headers) =>
  headers.get("x-real-ip") ?? headers.get("x-forwarded-for")?.split(",").at(-1)?.trim() ?? "unknown";

/** CSRF guard: a browser always sends Origin on a POST. */
export function isSameOrigin(headers: Headers) {
  const origin = headers.get("origin");
  try {
    return !!origin && new URL(origin).host === (headers.get("x-forwarded-host") ?? headers.get("host"));
  } catch {
    return false;
  }
}

export async function readJson(request: Request): Promise<unknown> {
  const text = await request.text();
  if (text.length > 4096) return null;
  try {
    return JSON.parse(text);
  } catch {
    return null;
  }
}
