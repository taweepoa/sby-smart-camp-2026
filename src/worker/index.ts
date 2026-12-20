import { Hono } from "hono";
import { z } from "zod";
import {
  clearSessionCookie,
  createOAuthStateCookie,
  finalizeGoogleSignIn,
  getConfiguredGoogleClientId,
  isDevAuthAllowed,
  sessionMiddleware,
  verifyGoogleIdToken,
  verifyOAuthStateCookie,
} from "./auth";
import { adminRoutes } from "./routes/admin";
import { dashboardRoutes } from "./routes/dashboard";
import { mediaRoutes } from "./routes/media";
import { publicRoutes } from "./routes/public";
import { studentRoutes } from "./routes/student";
import type { AppEnv, StudentRow, WorkerBindings } from "./types";
import { logJson } from "./types";

const app = new Hono<AppEnv>();

// Security headers & error handling
app.onError((err, c) => {
  logJson("error", "unhandled api error", {
    path: new URL(c.req.url).pathname,
    method: c.req.method,
    error: err instanceof Error ? err.message : String(err),
  });
  return c.json({ error: "เกิดข้อผิดพลาดภายในระบบ กรุณาลองใหม่อีกครั้ง" }, 500);
});

app.use("/api/*", async (c, next) => {
  await next();
  c.header("X-Content-Type-Options", "nosniff");
  c.header("Referrer-Policy", "strict-origin-when-cross-origin");
});

app.use("/api/*", sessionMiddleware);

// Auth routes
app.get("/api/auth/me", async (c) => {
  const session = c.get("session");
  const isAdmin = c.get("isAdmin");
  const isSuperAdmin = c.get("isSuperAdmin");
  const studentId = c.get("studentId");
  const googleClientId = await getConfiguredGoogleClientId(c.env);
  const oauthRedirectEnabled = Boolean(googleClientId && c.env.GOOGLE_CLIENT_SECRET);
  const devAuthEnabled = isDevAuthAllowed(c);

  let student: StudentRow | null = null;
  if (studentId) {
    student = await c.env.DB.prepare("SELECT * FROM students WHERE student_id = ?")
      .bind(studentId)
      .first<StudentRow>();
  }

  return c.json({
    authenticated: Boolean(session),
    user: session
      ? {
          email: session.email,
          name: session.name,
          picture: session.picture,
          isAdmin,
          isSuperAdmin,
          student,
          needsBinding: !isAdmin && !student,
        }
      : null,
    authConfig: {
      schoolDomain: c.env.SCHOOL_DOMAIN || "sby.ac.th",
      googleClientId,
      oauthRedirectEnabled,
      devAuthEnabled,
    },
  });
});

const credentialSchema = z.object({
  credential: z.string().min(20),
});

app.post("/api/auth/google/credential", async (c) => {
  const googleClientId = await getConfiguredGoogleClientId(c.env);
  if (!googleClientId) {
    return c.json({ error: "ยังไม่ได้ตั้งค่า Google OAuth Client ID กรุณาติดต่อผู้ดูแลระบบ" }, 400);
  }
  const parsed = credentialSchema.safeParse(await c.req.json().catch(() => ({})));
  if (!parsed.success) {
    return c.json({ error: "ไม่พบ Google ID Token" }, 400);
  }
  try {
    const payload = await verifyGoogleIdToken(parsed.data.credential, googleClientId);
    const result = await finalizeGoogleSignIn(c, payload.email, payload.sub, payload.name || "", payload.picture);
    if (!result.ok) {
      return c.json({ error: result.error }, 403);
    }
    return c.json({ user: result.user });
  } catch (err) {
    logJson("error", "google credential verification failed", {
      error: err instanceof Error ? err.message : String(err),
    });
    return c.json({ error: err instanceof Error ? err.message : "ยืนยันตัวตน Google ไม่สำเร็จ" }, 401);
  }
});

app.get("/api/auth/google/login", async (c) => {
  const googleClientId = await getConfiguredGoogleClientId(c.env);
  if (!googleClientId || !c.env.GOOGLE_CLIENT_SECRET) {
    return c.redirect("/?authError=oauth_not_configured");
  }
  const origin = new URL(c.req.url).origin;
  const redirectUri = `${origin}/api/auth/google/callback`;
  const state = createOAuthStateCookie(c);
  const authUrl = new URL("https://accounts.google.com/o/oauth2/v2/auth");
  authUrl.searchParams.set("client_id", googleClientId);
  authUrl.searchParams.set("redirect_uri", redirectUri);
  authUrl.searchParams.set("response_type", "code");
  authUrl.searchParams.set("scope", "openid email profile");
  // Do NOT pass `hd` to Google OAuth because Safari on iOS/iPadOS with multiple accounts
  // can throw Google 500 errors; backend finalizeGoogleSignIn strictly enforces @sby.ac.th.
  authUrl.searchParams.set("prompt", "select_account");
  authUrl.searchParams.set("state", state);
  return c.redirect(authUrl.toString());
});

app.get("/api/auth/google/callback", async (c) => {
  const code = c.req.query("code") || "";
  const state = c.req.query("state") || "";
  if (!code || !verifyOAuthStateCookie(c, state)) {
    return c.redirect("/?authError=invalid_state");
  }
  const googleClientId = await getConfiguredGoogleClientId(c.env);
  if (!googleClientId || !c.env.GOOGLE_CLIENT_SECRET) {
    return c.redirect("/?authError=oauth_not_configured");
  }
  try {
    const origin = new URL(c.req.url).origin;
    const redirectUri = `${origin}/api/auth/google/callback`;
    const tokenRes = await fetch("https://oauth2.googleapis.com/token", {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({
        code,
        client_id: googleClientId,
        client_secret: c.env.GOOGLE_CLIENT_SECRET,
        redirect_uri: redirectUri,
        grant_type: "authorization_code",
      }),
    });
    if (!tokenRes.ok) {
      logJson("error", "oauth token exchange failed", { status: tokenRes.status });
      return c.redirect("/?authError=token_exchange_failed");
    }
    const tokenData = (await tokenRes.json()) as { id_token?: string };
    if (!tokenData.id_token) return c.redirect("/?authError=missing_id_token");

    const payload = await verifyGoogleIdToken(tokenData.id_token, googleClientId);
    const result = await finalizeGoogleSignIn(c, payload.email, payload.sub, payload.name || "", payload.picture);
    if (!result.ok) {
      return c.redirect(`/?authError=${encodeURIComponent(result.error)}`);
    }
    return c.redirect(result.user.isAdmin ? "/#admin" : "/#record");
  } catch (err) {
    logJson("error", "oauth callback failed", {
      error: err instanceof Error ? err.message : String(err),
    });
    return c.redirect("/?authError=callback_failed");
  }
});

// Localhost-only dev login (strictly disabled on production)
app.post("/api/auth/dev-login", async (c) => {
  if (!isDevAuthAllowed(c)) {
    return c.json({ error: "Not available" }, 403);
  }
  const body = (await c.req.json().catch(() => ({}))) as { email?: string; name?: string };
  const email = (body.email || "taweep@sby.ac.th").trim().toLowerCase();
  const name = (body.name || (email === "taweep@sby.ac.th" ? "นายทวีป นวคุณานนท์ (Dev)" : "นักเรียนทดสอบ (Dev)")).trim();
  const sub = `dev-${email}`;
  const result = await finalizeGoogleSignIn(c, email, sub, name);
  if (!result.ok) return c.json({ error: result.error }, 403);
  return c.json({ user: result.user });
});

app.post("/api/auth/logout", (c) => {
  clearSessionCookie(c);
  return c.json({ ok: true });
});

app.get("/api/health", (c) => {
  return c.json({ ok: true, service: "sby-smart-camp-2026" });
});

// Feature routes
app.route("/api/public", publicRoutes);
app.route("/api/student", studentRoutes);
app.route("/api/media", mediaRoutes);
app.route("/api/dashboard", dashboardRoutes);
app.route("/api/admin", adminRoutes);

app.all("/api/*", (c) => c.json({ error: "API endpoint not found" }, 404));

// Fallback to Static Assets for non-API requests
app.all("*", (c) => c.env.ASSETS.fetch(c.req.raw));

export default {
  async fetch(request: Request, env: Env, ctx: ExecutionContext): Promise<Response> {
    return app.fetch(request, env as WorkerBindings, ctx);
  },
} satisfies ExportedHandler<Env>;
