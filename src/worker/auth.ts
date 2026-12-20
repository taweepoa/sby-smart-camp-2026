import type { Context, MiddlewareHandler } from "hono";
import { getCookie, setCookie, deleteCookie } from "hono/cookie";
import {
  extractStudentIdFromEmail,
  isAllowedSchoolOrAdminEmail,
  normalizeEmail,
  parseAdminEmailList,
} from "../shared/authRules";
import type { AppEnv, ProjectSettingsRow, SessionPayload, StudentRow, WorkerBindings } from "./types";
import { logJson } from "./types";

const SESSION_COOKIE = "sby_camp_session";
const OAUTH_STATE_COOKIE = "sby_oauth_state";
const SESSION_TTL_SECONDS = 60 * 60 * 24 * 7; // 7 days

function base64UrlEncode(bytes: Uint8Array): string {
  let binary = "";
  for (let i = 0; i < bytes.length; i++) binary += String.fromCharCode(bytes[i]);
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

function base64UrlDecode(str: string): Uint8Array<ArrayBuffer> {
  const padded = str.replace(/-/g, "+").replace(/_/g, "/") + "===".slice((str.length + 3) % 4);
  const binary = atob(padded);
  const buf = new ArrayBuffer(binary.length);
  const bytes = new Uint8Array(buf);
  for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
  return bytes;
}

async function importHmacKey(secret: string): Promise<CryptoKey> {
  return crypto.subtle.importKey(
    "raw",
    new TextEncoder().encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign", "verify"]
  );
}

async function timingSafeStringEqual(a: string, b: string): Promise<boolean> {
  const enc = new TextEncoder();
  const [ha, hb] = await Promise.all([
    crypto.subtle.digest("SHA-256", enc.encode(a)),
    crypto.subtle.digest("SHA-256", enc.encode(b)),
  ]);
  const subtleWithTiming = crypto.subtle as SubtleCrypto & {
    timingSafeEqual?: (x: ArrayBuffer, y: ArrayBuffer) => boolean;
  };
  if (typeof subtleWithTiming.timingSafeEqual === "function") {
    return subtleWithTiming.timingSafeEqual(ha, hb);
  }
  const va = new Uint8Array(ha);
  const vb = new Uint8Array(hb);
  let diff = va.length ^ vb.length;
  for (let i = 0; i < va.length && i < vb.length; i++) diff |= va[i] ^ vb[i];
  return diff === 0;
}

export function isLocalhostRequest(req: Request): boolean {
  try {
    const hostname = new URL(req.url).hostname.toLowerCase();
    return hostname === "localhost" || hostname === "127.0.0.1" || hostname === "::1";
  } catch {
    return false;
  }
}

export function isDevAuthAllowed(c: Context<AppEnv>): boolean {
  return c.env.ALLOW_DEV_AUTH === "true" && isLocalhostRequest(c.req.raw);
}

export async function signSessionToken(payload: SessionPayload, secret: string): Promise<string> {
  const dataBytes = new TextEncoder().encode(JSON.stringify(payload));
  const payloadB64 = base64UrlEncode(dataBytes);
  const key = await importHmacKey(secret);
  const sigBuf = await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(payloadB64));
  const sigB64 = base64UrlEncode(new Uint8Array(sigBuf));
  return `${payloadB64}.${sigB64}`;
}

export async function verifySessionToken(token: string, secret: string): Promise<SessionPayload | null> {
  try {
    const parts = token.split(".");
    if (parts.length !== 2) return null;
    const [payloadB64, sigB64] = parts;
    const key = await importHmacKey(secret);
    const expectedSig = base64UrlEncode(
      new Uint8Array(await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(payloadB64)))
    );
    const ok = await timingSafeStringEqual(sigB64, expectedSig);
    if (!ok) return null;
    const decoded = JSON.parse(new TextDecoder().decode(base64UrlDecode(payloadB64))) as SessionPayload;
    if (!decoded.email || !decoded.sub || typeof decoded.exp !== "number") return null;
    if (decoded.exp < Math.floor(Date.now() / 1000)) return null;
    return decoded;
  } catch {
    return null;
  }
}

function getSessionSecret(env: WorkerBindings): string {
  if (env.SESSION_SECRET && env.SESSION_SECRET.length >= 16) return env.SESSION_SECRET;
  throw new Error("SESSION_SECRET is not configured");
}

export function setSessionCookie(c: Context<AppEnv>, token: string) {
  const isHttps = new URL(c.req.url).protocol === "https:";
  setCookie(c, SESSION_COOKIE, token, {
    httpOnly: true,
    secure: isHttps,
    sameSite: "Lax",
    path: "/",
    maxAge: SESSION_TTL_SECONDS,
  });
}

export function clearSessionCookie(c: Context<AppEnv>) {
  deleteCookie(c, SESSION_COOKIE, { path: "/" });
}

interface GoogleJwk {
  kid: string;
  kty: string;
  alg?: string;
  n: string;
  e: string;
}

interface GoogleIdTokenPayload {
  iss: string;
  aud: string;
  sub: string;
  email: string;
  email_verified?: boolean | string;
  name?: string;
  picture?: string;
  exp: number;
}

export async function verifyGoogleIdToken(
  idToken: string,
  expectedClientId: string
): Promise<GoogleIdTokenPayload> {
  const parts = idToken.split(".");
  if (parts.length !== 3) throw new Error("รูปแบบ Google ID Token ไม่ถูกต้อง");
  const [headerB64, payloadB64, sigB64] = parts;

  const header = JSON.parse(new TextDecoder().decode(base64UrlDecode(headerB64))) as {
    kid?: string;
    alg?: string;
  };
  if (header.alg !== "RS256" || !header.kid) {
    throw new Error("อัลกอริทึมหรือ Key ID ของ Google Token ไม่ถูกต้อง");
  }

  const jwksRes = await fetch("https://www.googleapis.com/oauth2/v3/certs");
  if (!jwksRes.ok) throw new Error("ไม่สามารถตรวจสอบใบรับรองจาก Google ได้");
  const jwks = (await jwksRes.json()) as { keys?: GoogleJwk[] };
  const jwk = jwks.keys?.find((k) => k.kid === header.kid);
  if (!jwk) throw new Error("ไม่พบ Public Key ของ Google สำหรับตรวจสอบ Token");

  const key = await crypto.subtle.importKey(
    "jwk",
    jwk,
    { name: "RSASSA-PKCS1-v1_5", hash: "SHA-256" },
    false,
    ["verify"]
  );
  const signedData = new TextEncoder().encode(`${headerB64}.${payloadB64}`);
  const signature = base64UrlDecode(sigB64);
  const valid = await crypto.subtle.verify("RSASSA-PKCS1-v1_5", key, signature, signedData);
  if (!valid) throw new Error("ลายเซ็น Google ID Token ไม่ถูกต้อง");

  const payload = JSON.parse(
    new TextDecoder().decode(base64UrlDecode(payloadB64))
  ) as GoogleIdTokenPayload;

  const validIssuers = ["https://accounts.google.com", "accounts.google.com"];
  if (!validIssuers.includes(payload.iss)) {
    throw new Error("Issuer ของ Token ไม่ถูกต้อง");
  }
  if (payload.aud !== expectedClientId) {
    throw new Error("Google Client ID ไม่ตรงกับระบบ");
  }
  if (typeof payload.exp !== "number" || payload.exp < Math.floor(Date.now() / 1000)) {
    throw new Error("Google Token หมดอายุแล้ว");
  }
  if (payload.email_verified !== true && payload.email_verified !== "true") {
    throw new Error("อีเมล Google นี้ยังไม่ได้รับการยืนยัน");
  }
  if (!payload.email || !payload.sub) {
    throw new Error("ไม่พบข้อมูลอีเมลใน Google Token");
  }
  return payload;
}

export async function getConfiguredGoogleClientId(env: WorkerBindings): Promise<string> {
  if (env.GOOGLE_CLIENT_ID && env.GOOGLE_CLIENT_ID.trim()) return env.GOOGLE_CLIENT_ID.trim();
  const row = await env.DB.prepare("SELECT google_client_id FROM project_settings WHERE id = 1").first<{
    google_client_id: string;
  }>();
  return row?.google_client_id?.trim() || "";
}

export async function getAdminEmails(env: WorkerBindings): Promise<{
  allEmails: Set<string>;
  roleByEmail: Map<string, "superadmin" | "admin">;
}> {
  const bootstrap = parseAdminEmailList(env.BOOTSTRAP_ADMIN_EMAILS);
  const { results } = await env.DB.prepare("SELECT email, role FROM admins").all<{
    email: string;
    role: "superadmin" | "admin";
  }>();
  const allEmails = new Set<string>();
  const roleByEmail = new Map<string, "superadmin" | "admin">();

  for (const e of bootstrap) {
    allEmails.add(e);
    roleByEmail.set(e, "superadmin");
  }
  for (const row of results) {
    const norm = normalizeEmail(row.email);
    allEmails.add(norm);
    if (!roleByEmail.has(norm) || roleByEmail.get(norm) !== "superadmin") {
      roleByEmail.set(norm, row.role);
    }
  }
  return { allEmails, roleByEmail };
}

export async function tryAutoBindStudent(
  env: WorkerBindings,
  email: string,
  googleSub: string
): Promise<StudentRow | null> {
  const normEmail = normalizeEmail(email);

  // 1. Already bound by sub or bound_email
  const existing = await env.DB.prepare(
    "SELECT * FROM students WHERE bound_google_sub = ? OR LOWER(bound_email) = ? LIMIT 1"
  )
    .bind(googleSub, normEmail)
    .first<StudentRow>();
  if (existing) return existing;

  // 2. Match pre-loaded email column
  const byEmail = await env.DB.prepare(
    "SELECT * FROM students WHERE LOWER(email) = ? AND (bound_google_sub IS NULL OR bound_google_sub = '') LIMIT 1"
  )
    .bind(normEmail)
    .first<StudentRow>();
  if (byEmail) {
    const now = new Date().toISOString();
    await env.DB.prepare(
      "UPDATE students SET bound_google_sub = ?, bound_email = ?, updated_at = ? WHERE student_id = ?"
    )
      .bind(googleSub, normEmail, now, byEmail.student_id)
      .run();
    return { ...byEmail, bound_google_sub: googleSub, bound_email: normEmail, updated_at: now };
  }

  // 3. Match numeric student ID from local part of @sby.ac.th email
  const guessedId = extractStudentIdFromEmail(normEmail);
  if (guessedId) {
    const byId = await env.DB.prepare(
      "SELECT * FROM students WHERE student_id = ? AND (bound_google_sub IS NULL OR bound_google_sub = '') LIMIT 1"
    )
      .bind(guessedId)
      .first<StudentRow>();
    if (byId) {
      const now = new Date().toISOString();
      await env.DB.prepare(
        "UPDATE students SET bound_google_sub = ?, bound_email = ?, email = CASE WHEN email = '' THEN ? ELSE email END, updated_at = ? WHERE student_id = ?"
      )
        .bind(googleSub, normEmail, normEmail, now, byId.student_id)
        .run();
      return { ...byId, bound_google_sub: googleSub, bound_email: normEmail, updated_at: now };
    }
  }

  return null;
}

export const sessionMiddleware: MiddlewareHandler<AppEnv> = async (c, next) => {
  c.set("session", null);
  c.set("isAdmin", false);
  c.set("isSuperAdmin", false);
  c.set("studentId", null);

  const token = getCookie(c, SESSION_COOKIE);
  if (token) {
    try {
      const secret = getSessionSecret(c.env);
      const payload = await verifySessionToken(token, secret);
      if (payload) {
        c.set("session", payload);
        const { allEmails, roleByEmail } = await getAdminEmails(c.env);
        const normEmail = normalizeEmail(payload.email);
        if (allEmails.has(normEmail)) {
          c.set("isAdmin", true);
          c.set("isSuperAdmin", roleByEmail.get(normEmail) === "superadmin");
        }
        const student = await c.env.DB.prepare(
          "SELECT student_id FROM students WHERE bound_google_sub = ? OR LOWER(bound_email) = ? LIMIT 1"
        )
          .bind(payload.sub, normEmail)
          .first<{ student_id: string }>();
        if (student) c.set("studentId", student.student_id);
      }
    } catch (err) {
      logJson("error", "session verification failed", {
        error: err instanceof Error ? err.message : String(err),
      });
    }
  }

  await next();
};

export const requireAuth: MiddlewareHandler<AppEnv> = async (c, next) => {
  if (!c.get("session")) {
    return c.json({ error: "กรุณาเข้าสู่ระบบด้วยบัญชี @sby.ac.th ก่อนดำเนินการ" }, 401);
  }
  await next();
};

export const requireAdmin: MiddlewareHandler<AppEnv> = async (c, next) => {
  if (!c.get("session")) {
    return c.json({ error: "กรุณาเข้าสู่ระบบผู้ดูแลระบบ" }, 401);
  }
  if (!c.get("isAdmin")) {
    return c.json({ error: "คุณไม่มีสิทธิ์เข้าถึงส่วนผู้ดูแลระบบ" }, 403);
  }
  await next();
};

export const requireSuperAdmin: MiddlewareHandler<AppEnv> = async (c, next) => {
  if (!c.get("session") || !c.get("isSuperAdmin")) {
    return c.json({ error: "เฉพาะผู้ดูแลระบบหลัก (Super Admin) เท่านั้นที่ทำรายการนี้ได้" }, 403);
  }
  await next();
};

export function createOAuthStateCookie(c: Context<AppEnv>): string {
  const bytes = new Uint8Array(16);
  crypto.getRandomValues(bytes);
  const state = base64UrlEncode(bytes);
  const isHttps = new URL(c.req.url).protocol === "https:";
  setCookie(c, OAUTH_STATE_COOKIE, state, {
    httpOnly: true,
    secure: isHttps,
    sameSite: "Lax",
    path: "/",
    maxAge: 600,
  });
  return state;
}

export function verifyOAuthStateCookie(c: Context<AppEnv>, provided: string): boolean {
  const expected = getCookie(c, OAUTH_STATE_COOKIE);
  deleteCookie(c, OAUTH_STATE_COOKIE, { path: "/" });
  return Boolean(expected && provided && expected === provided);
}

export async function finalizeGoogleSignIn(
  c: Context<AppEnv>,
  email: string,
  sub: string,
  name: string,
  picture?: string
) {
  const normEmail = normalizeEmail(email);
  const { allEmails, roleByEmail } = await getAdminEmails(c.env);
  const check = isAllowedSchoolOrAdminEmail(normEmail, c.env.SCHOOL_DOMAIN || "sby.ac.th", allEmails);

  if (!check.allowed) {
    return {
      ok: false as const,
      error: `อนุญาตเฉพาะบัญชี @${c.env.SCHOOL_DOMAIN || "sby.ac.th"} หรือผู้ดูแลระบบที่ได้รับอนุมัติเท่านั้น (อีเมลปัจจุบัน: ${normEmail})`,
    };
  }

  const secret = getSessionSecret(c.env);
  const session: SessionPayload = {
    email: normEmail,
    sub,
    name: name || normEmail.split("@")[0],
    picture,
    exp: Math.floor(Date.now() / 1000) + SESSION_TTL_SECONDS,
  };
  const token = await signSessionToken(session, secret);
  setSessionCookie(c, token);

  let student: StudentRow | null = null;
  if (!check.isListedAdmin || check.isSchoolEmail) {
    student = await tryAutoBindStudent(c.env, normEmail, sub);
  }

  const settings = await c.env.DB.prepare("SELECT * FROM project_settings WHERE id = 1").first<ProjectSettingsRow>();
  return {
    ok: true as const,
    user: {
      email: session.email,
      name: session.name,
      picture: session.picture,
      isAdmin: check.isListedAdmin,
      isSuperAdmin: roleByEmail.get(normEmail) === "superadmin",
      student,
      needsBinding: !check.isListedAdmin && !student,
      settings,
    },
  };
}
