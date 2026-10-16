import { sign, verify } from "hono/jwt";

const enc = new TextEncoder();
const ALG = "HS256";

export const COOKIE_NAME = "tl_session";
export const SESSION_SECONDS = 60 * 60 * 24 * 30; // 30 days

// Constant-time string compare (hashes both sides so length doesn't leak)
export async function safeEqual(a: string, b: string) {
  const [ha, hb] = await Promise.all([
    crypto.subtle.digest("SHA-256", enc.encode(a)),
    crypto.subtle.digest("SHA-256", enc.encode(b)),
  ]);
  const x = new Uint8Array(ha);
  const y = new Uint8Array(hb);
  let diff = 0;
  for (let i = 0; i < x.length; i++) diff |= x[i]! ^ y[i]!;
  return diff === 0;
}

// Signed JWT with a server-checked `exp`
export function makeToken(secret: string) {
  return sign(
    { sub: "owner", exp: Math.floor(Date.now() / 1000) + SESSION_SECONDS },
    secret,
    ALG,
  );
}

// verify() checks the signature and rejects expired tokens; it throws on any failure
export async function verifyToken(secret: string, token: string | undefined) {
  if (!token) return false;
  try {
    await verify(token, secret, ALG);
    return true;
  } catch {
    return false;
  }
}
