import { useState } from "react";
import {
  GoogleAuthProvider,
  setPersistence,
  browserLocalPersistence,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signInWithPopup,
} from "firebase/auth";
import { auth } from "../firebase/firebaseConfig";
import { ensureSeaboxxGoogleUser } from "../firebase/provisionGoogleUser";

function GoogleMark({ className = "" }: { className?: string }) {
  return (
    <svg
      className={className}
      viewBox="0 0 24 24"
      aria-hidden
      xmlns="http://www.w3.org/2000/svg"
    >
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
  );
}

export default function Login() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [emailLoading, setEmailLoading] = useState(false);
  const [googleLoading, setGoogleLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [resetMessage, setResetMessage] = useState<string | null>(null);
  const [resetLoading, setResetLoading] = useState(false);

  const handleSendPasswordReset = async () => {
    const addr = email.trim();
    if (!addr) {
      setError("Enter your email above, then click “Set password (email link)”.");
      return;
    }
    setError(null);
    setResetMessage(null);
    setResetLoading(true);
    try {
      await sendPasswordResetEmail(auth, addr);
      setResetMessage(
        "If an account exists for this email, we sent a link to set or reset your password. Check your inbox (same account as Google sign-in)."
      );
    } catch (err: unknown) {
      const message =
        err instanceof Error ? err.message : "Could not send reset email.";
      setError(message);
      console.error("Password reset email error:", err);
    } finally {
      setResetLoading(false);
    }
  };

  const handleEmailLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setEmailLoading(true);
    try {
      await signInWithEmailAndPassword(auth, email.trim(), password);
    } catch (err: unknown) {
      const message =
        err instanceof Error ? err.message : "Sign-in failed. Try again.";
      setError(message);
      console.error("Email login error:", err);
    } finally {
      setEmailLoading(false);
    }
  };

  const handleGoogleLogin = async () => {
    setError(null);
    setGoogleLoading(true);
    try {
      await setPersistence(auth, browserLocalPersistence);
      const provider = new GoogleAuthProvider();
      provider.setCustomParameters({ prompt: "select_account" });
      const result = await signInWithPopup(auth, provider);
      await ensureSeaboxxGoogleUser(result.user);
    } catch (err: unknown) {
      console.error("Google login error:", err);
      const message =
        err instanceof Error ? err.message : "Google sign-in failed.";
      setError(message);
    } finally {
      setGoogleLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-gradient-to-b from-slate-100 via-slate-50 to-sky-50/40 px-4 py-10 sm:py-16">
      <div className="mx-auto flex w-full max-w-[420px] flex-col items-center">
        <div className="w-full rounded-2xl border border-slate-200/80 bg-white p-8 shadow-xl shadow-slate-200/60 sm:p-10">
          <div className="mb-8 flex w-full min-w-0 flex-col items-center text-center">
            <img
              src="/logo.png"
              alt="Seaboxx — Vins, Champagnes, Cigares"
              width={96}
              height={96}
              className="mx-auto mb-6 h-20 w-20 max-w-full object-contain drop-shadow-sm sm:h-24 sm:w-24"
              decoding="async"
            />
            <h1 className="text-xl font-semibold tracking-tight text-slate-900 sm:text-2xl">
              Welcome to{" "}
              <span className="font-bold text-slate-900">Seaboxx</span>{" "}
              <span className="font-semibold text-sky-800">Operations</span>
            </h1>
            <p className="mt-2 text-sm text-slate-600 sm:text-base">
              Sign in to continue
            </p>
          </div>

          {error && (
            <div
              className="mb-5 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800"
              role="alert"
            >
              {error}
            </div>
          )}

          <form onSubmit={handleEmailLogin} className="space-y-4">
            <div>
              <label
                htmlFor="login-email"
                className="mb-1.5 block text-sm font-medium text-slate-700"
              >
                Email
              </label>
              <input
                id="login-email"
                type="email"
                autoComplete="email"
                placeholder="you@company.com"
                className="w-full rounded-xl border border-slate-200 bg-slate-50/50 px-4 py-3 text-slate-900 outline-none ring-sky-500/20 transition placeholder:text-slate-400 focus:border-sky-500 focus:bg-white focus:ring-4"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                disabled={emailLoading || googleLoading}
              />
            </div>
            <div>
              <label
                htmlFor="login-password"
                className="mb-1.5 block text-sm font-medium text-slate-700"
              >
                Password
              </label>
              <input
                id="login-password"
                type="password"
                autoComplete="current-password"
                placeholder="••••••••"
                className="w-full rounded-xl border border-slate-200 bg-slate-50/50 px-4 py-3 text-slate-900 outline-none ring-sky-500/20 transition placeholder:text-slate-400 focus:border-sky-500 focus:bg-white focus:ring-4"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                disabled={emailLoading || googleLoading}
              />
            </div>
            <button
              type="submit"
              disabled={emailLoading || googleLoading}
              className="w-full rounded-xl bg-sky-600 py-3 text-sm font-semibold text-white shadow-sm transition hover:bg-sky-700 disabled:cursor-not-allowed disabled:opacity-60"
            >
              {emailLoading ? "Signing in…" : "Login"}
            </button>
            <button
              type="button"
              disabled={resetLoading || emailLoading || googleLoading}
              onClick={() => void handleSendPasswordReset()}
              className="w-full rounded-xl border border-slate-200 bg-white py-2.5 text-sm font-medium text-slate-700 shadow-sm transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-60"
            >
              {resetLoading ? "Sending…" : "Set password (email link)"}
            </button>
            {resetMessage && (
              <p className="text-xs text-emerald-700 bg-emerald-50 border border-emerald-100 rounded-lg px-3 py-2">
                {resetMessage}
              </p>
            )}
          </form>

          <div className="relative my-8">
            <div
              className="absolute inset-0 flex items-center"
              aria-hidden
            >
              <div className="w-full border-t border-slate-200" />
            </div>
            <div className="relative flex justify-center text-xs font-medium uppercase tracking-wide text-slate-400">
              <span className="bg-white px-3">or</span>
            </div>
          </div>

          <button
            type="button"
            onClick={() => void handleGoogleLogin()}
            disabled={emailLoading || googleLoading}
            className="flex w-full items-center justify-center gap-3 rounded-xl border border-slate-200 bg-white py-3 text-sm font-semibold text-slate-800 shadow-sm transition hover:border-slate-300 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-60"
          >
            <GoogleMark className="h-5 w-5 shrink-0" />
            {googleLoading ? "Connecting…" : "Continue with Google"}
          </button>

          <p className="mt-8 text-center text-xs text-slate-500">
            Seaboxx Ltd. — secure access for operations staff only.
          </p>
        </div>
      </div>
    </div>
  );
}
