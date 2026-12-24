import { createHash, createHmac, timingSafeEqual } from "node:crypto";

export const ADMIN_COOKIE = "admin";
export const SESSION_HOURS = 12;

const equal = (a: string, b: string) => {
  const hash = (v: string) => createHash("sha256").update(v).digest();
  return timingSafeEqual(hash(a), hash(b));
};
const sign = (expires: string, secret: string) => createHmac("sha256", secret).update(expires).digest("base64url");

export const checkPassword = (given: string, expected: string | undefined) => !!expected && equal(given, expected);

export function createSession(secret: string, now = Date.now()) {
  const expires = String(now + SESSION_HOURS * 3600_000);
  return `${expires}.${sign(expires, secret)}`;
}

export function isValidSession(value: string | undefined, secret: string | undefined, now = Date.now()) {
  const [expires, signature] = value?.split(".") ?? [];
  return !!secret && !!expires && !!signature && equal(signature, sign(expires, secret)) && Number(expires) > now;
}
