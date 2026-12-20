import { useEffect, useRef, useState } from "react";
import { X, AlertCircle, Copy, Check, Sparkles } from "lucide-react";
import { useAuth } from "../contexts/AuthContext";

declare global {
  interface Window {
    google?: {
      accounts: {
        id: {
          initialize: (cfg: {
            client_id: string;
            callback: (res: { credential: string }) => void;
            hd?: string;
            auto_select?: boolean;
          }) => void;
          renderButton: (el: HTMLElement, options: Record<string, unknown>) => void;
        };
      };
    };
  }
}

export function LoginModal() {
  const {
    loginModalOpen,
    closeLoginModal,
    authConfig,
    signInWithGoogleCredential,
    devLogin,
    authError,
    clearAuthError,
  } = useAuth();
  const [localError, setLocalError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [devEmail, setDevEmail] = useState("taweep@sby.ac.th");
  const googleBtnRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    // Only initialize GIS Popup button as fallback when server-side OAuth Redirect is unavailable.
    // Server-side Redirect avoids iOS/iPadOS Safari popup & 3rd-party cookie Google 500 errors.
    if (!loginModalOpen || !authConfig.googleClientId || authConfig.oauthRedirectEnabled || !googleBtnRef.current) return;
    let cancelled = false;

    const tryInit = () => {
      if (cancelled || !window.google?.accounts?.id || !googleBtnRef.current) return false;
      googleBtnRef.current.innerHTML = "";
      window.google.accounts.id.initialize({
        client_id: authConfig.googleClientId,
        callback: async (res) => {
          setBusy(true);
          setLocalError(null);
          try {
            await signInWithGoogleCredential(res.credential);
          } catch (e) {
            setLocalError(e instanceof Error ? e.message : "เข้าสู่ระบบไม่สำเร็จ");
          } finally {
            setBusy(false);
          }
        },
      });
      window.google.accounts.id.renderButton(googleBtnRef.current, {
        theme: "filled_blue",
        size: "large",
        shape: "pill",
        text: "signin_with",
        locale: "th",
        width: 320,
      });
      return true;
    };

    if (!tryInit()) {
      const timer = window.setInterval(() => {
        if (tryInit()) window.clearInterval(timer);
      }, 300);
      setTimeout(() => window.clearInterval(timer), 6000);
      return () => {
        cancelled = true;
        window.clearInterval(timer);
      };
    }
    return () => {
      cancelled = true;
    };
  }, [loginModalOpen, authConfig.googleClientId, authConfig.oauthRedirectEnabled, signInWithGoogleCredential]);

  if (!loginModalOpen) return null;

  const origin = window.location.origin;
  const callbackUrl = `${origin}/api/auth/google/callback`;
  const displayedError = localError || authError;

  const copyText = (key: string, val: string) => {
    void navigator.clipboard.writeText(val);
    setCopiedKey(key);
    setTimeout(() => setCopiedKey(null), 1800);
  };

  const handleDevSubmit = async (email: string, name?: string) => {
    setBusy(true);
    setLocalError(null);
    try {
      await devLogin(email, name);
    } catch (e) {
      setLocalError(e instanceof Error ? e.message : "เข้าสู่ระบบทดสอบไม่สำเร็จ");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4 backdrop-blur-sm no-print">
      <div className="relative w-full max-w-md overflow-hidden rounded-2xl bg-white shadow-2xl border border-slate-200">
        <div className="bg-gradient-to-r from-blue-900 via-indigo-800 to-sky-700 px-6 py-5 text-white">
          <button
            onClick={() => {
              clearAuthError();
              setLocalError(null);
              closeLoginModal();
            }}
            className="absolute right-4 top-4 rounded-full p-1.5 text-white/80 hover:bg-white/20 hover:text-white transition"
            aria-label="ปิดหน้าต่าง"
          >
            <X className="h-5 w-5" />
          </button>
          <div className="flex items-center gap-3">
            <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-white p-1.5 shadow-sm">
              <img
                src="/images/school-logo.png"
                alt="ตราโรงเรียนส่วนบุญโญปถัมภ์ ลำพูน"
                className="h-full w-full object-contain"
              />
            </div>
            <div>
              <h2 className="text-lg font-semibold leading-tight">เข้าสู่ระบบโรงเรียนส่วนบุญโญปถัมภ์</h2>
              <p className="text-xs text-sky-100">ใช้บัญชี Google ของโรงเรียน (@{authConfig.schoolDomain})</p>
            </div>
          </div>
        </div>

        <div className="space-y-4 p-6">
          {displayedError && (
            <div className="flex items-start gap-2.5 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-3 text-sm text-rose-800">
              <AlertCircle className="h-4 w-4 shrink-0 mt-0.5 text-rose-600" />
              <span>{displayedError}</span>
            </div>
          )}

          {authConfig.googleClientId ? (
            <div className="space-y-3 text-center">
              <p className="text-sm text-slate-600">
                กดปุ่มด้านล่างแล้วเลือกบัญชีโรงเรียน <strong className="text-blue-900">@{authConfig.schoolDomain}</strong>
              </p>
              {authConfig.oauthRedirectEnabled ? (
                <div className="space-y-2">
                  <a
                    href="/api/auth/google/login"
                    className="inline-flex w-full items-center justify-center gap-2.5 rounded-full bg-blue-900 px-5 py-3 text-sm font-semibold text-white shadow-md hover:bg-blue-800 transition"
                  >
                    <span className="flex h-6 w-6 items-center justify-center rounded-full bg-white">
                      <svg className="h-4 w-4" viewBox="0 0 24 24" aria-hidden="true">
                        <path
                          fill="#4285F4"
                          d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
                        />
                        <path
                          fill="#34A853"
                          d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
                        />
                        <path
                          fill="#FBBC05"
                          d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"
                        />
                        <path
                          fill="#EA4335"
                          d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"
                        />
                      </svg>
                    </span>
                    เข้าสู่ระบบด้วย Google (@{authConfig.schoolDomain})
                  </a>
                  <p className="text-[11px] text-slate-400">
                    ใช้ระบบ Google OAuth Redirect รองรับ iPad / iPhone (Safari) และทุกเบราว์เซอร์
                  </p>
                </div>
              ) : (
                <div ref={googleBtnRef} className="flex min-h-[44px] items-center justify-center" />
              )}
              {busy && <p className="text-xs text-slate-500">กำลังตรวจสอบบัญชี...</p>}
            </div>
          ) : (
            <div className="space-y-3 rounded-xl border border-amber-200 bg-amber-50 p-4 text-xs text-amber-900">
              <p className="font-semibold text-sm">ยังไม่ได้ตั้งค่า Google OAuth Client ID</p>
              <p className="leading-relaxed">
                ผู้ดูแลระบบสามารถนำ <strong>Google OAuth Client ID</strong> (จาก Google Cloud Console) มากรอกในหน้า{" "}
                <strong>Admin &rarr; ตั้งค่าระบบ</strong> หรือกำหนดในตัวแปรสภาพแวดล้อม <code>GOOGLE_CLIENT_ID</code>
              </p>
              <div className="space-y-2 pt-1">
                <div>
                  <span className="text-[11px] font-medium text-amber-800">Authorized JavaScript Origin:</span>
                  <div className="mt-0.5 flex items-center gap-1.5">
                    <code className="flex-1 truncate rounded bg-white px-2 py-1 text-[11px] border border-amber-200">
                      {origin}
                    </code>
                    <button
                      onClick={() => copyText("origin", origin)}
                      className="rounded border border-amber-300 bg-white p-1 hover:bg-amber-100"
                      title="คัดลอก"
                    >
                      {copiedKey === "origin" ? <Check className="h-3.5 w-3.5 text-emerald-600" /> : <Copy className="h-3.5 w-3.5" />}
                    </button>
                  </div>
                </div>
                <div>
                  <span className="text-[11px] font-medium text-amber-800">Authorized Redirect URI (ถ้าใช้ Secret):</span>
                  <div className="mt-0.5 flex items-center gap-1.5">
                    <code className="flex-1 truncate rounded bg-white px-2 py-1 text-[11px] border border-amber-200">
                      {callbackUrl}
                    </code>
                    <button
                      onClick={() => copyText("cb", callbackUrl)}
                      className="rounded border border-amber-300 bg-white p-1 hover:bg-amber-100"
                      title="คัดลอก"
                    >
                      {copiedKey === "cb" ? <Check className="h-3.5 w-3.5 text-emerald-600" /> : <Copy className="h-3.5 w-3.5" />}
                    </button>
                  </div>
                </div>
              </div>
            </div>
          )}

          {authConfig.devAuthEnabled && (
            <div className="rounded-xl border border-indigo-200 bg-indigo-50/70 p-4 space-y-2.5">
              <div className="flex items-center gap-1.5 text-xs font-semibold text-indigo-900">
                <Sparkles className="h-3.5 w-3.5" />
                โหมดทดสอบภายในเครื่อง (Localhost Only — ปิดบนระบบจริง)
              </div>
              <div className="flex flex-wrap gap-2">
                <button
                  disabled={busy}
                  onClick={() => handleDevSubmit("taweep@sby.ac.th", "นายทวีป นวคุณานนท์")}
                  className="flex-1 rounded-lg bg-indigo-700 px-3 py-2 text-xs font-medium text-white hover:bg-indigo-800 disabled:opacity-50"
                >
                  เข้าเป็น Admin (ครูทวีป)
                </button>
                <button
                  disabled={busy}
                  onClick={() => handleDevSubmit("67001@sby.ac.th", "นักเรียนทดสอบ SMTE")}
                  className="flex-1 rounded-lg border border-indigo-300 bg-white px-3 py-2 text-xs font-medium text-indigo-800 hover:bg-indigo-50 disabled:opacity-50"
                >
                  เข้าเป็นนักเรียนทดสอบ
                </button>
              </div>
              <div className="flex gap-1.5 pt-1">
                <input
                  value={devEmail}
                  onChange={(e) => setDevEmail(e.target.value)}
                  className="flex-1 rounded-lg border border-indigo-200 bg-white px-2.5 py-1.5 text-xs"
                  placeholder="ระบุอีเมล @sby.ac.th"
                />
                <button
                  disabled={busy}
                  onClick={() => handleDevSubmit(devEmail)}
                  className="rounded-lg bg-slate-800 px-3 py-1.5 text-xs font-medium text-white hover:bg-slate-900"
                >
                  เข้าสู่ระบบ
                </button>
              </div>
            </div>
          )}

          <p className="text-center text-[11px] text-slate-400">
            ระบบจะจับคู่บัญชีกับทะเบียนนักเรียนอัตโนมัติ หรือให้เลือกผูกชื่อในครั้งแรกที่เข้าใช้งาน
          </p>
        </div>
      </div>
    </div>
  );
}
