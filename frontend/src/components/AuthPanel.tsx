import Segmented from "./Segmented";
import { copy } from "../lib/copy";
import { FormEvent, useEffect, useRef, useState } from "react";
import { toast } from "../lib/toast";
import FieldCheck from "./FieldCheck";
import { signUp, logIn, logOut, loginWithGoogle, fetchActivity, ApiError } from "../lib/api";
import { setAuthToken, clearAuthToken } from "../lib/auth";
import type { ActivityEntry, UserPublic } from "../lib/types";
import GoogleSignInButton from "./GoogleSignInButton";
import { LogoMark } from "./Logo";
import { useSheet } from "../hooks/useSheet";
import { recordUsage } from "../lib/reports";

// T18: reset emails only work once the Gmail settings exist in Vercel.
const RESET_EMAIL_ON = import.meta.env.VITE_RESET_EMAIL === "true";
import { isGoogleSignInConfigured } from "../lib/googleAuth";
import ForgotPasswordForm from "./ForgotPasswordForm";
import { SkeletonRows } from "./Skeleton";

interface AuthPanelProps {
  user: UserPublic | null;
  onAuthChange: (user: UserPublic | null) => void;
  onClose: () => void;
}

type Mode = "signin" | "signup" | "forgot";

const ACTION_LABEL: Record<string, string> = {
  signed_up: "Created account",
  logged_in: "Signed in",
  searched: "Searched",
};

// activity_log.created_at is SQLite's `datetime('now')`, which is UTC with
// no timezone suffix ("YYYY-MM-DD HH:MM:SS") -- appending "Z" after
// swapping in the ISO separator is what tells Date() to parse it as UTC
// instead of (incorrectly) local time.
function formatTimestamp(sqliteUtc: string): string {
  const date = new Date(`${sqliteUtc.replace(" ", "T")}Z`);
  return date.toLocaleString("en-IN", { dateStyle: "medium", timeStyle: "short" });
}

export default function AuthPanel({ user, onAuthChange, onClose }: AuthPanelProps) {
  const sheetRef = useRef<HTMLDivElement>(null);
  useSheet(sheetRef, onClose);
  const [mode, setMode] = useState<Mode>("signin");
  const [email, setEmail] = useState("");
  const [name, setName] = useState("");
  const [password, setPassword] = useState("");
  // The required "I agree to the Terms and Privacy Policy" box (2026-11).
  // A ref too, because GoogleSignInButton keeps the credential callback it
  // was mounted with.
  const [agreed, setAgreed] = useState(false);
  const agreedRef = useRef(false);
  agreedRef.current = agreed;
  const [loading, setLoading] = useState(false);
  // Phase 20: checks as you go, shown once you've left a field.
  const [touched, setTouched] = useState<{ name?: boolean; email?: boolean; password?: boolean }>({});
  const fieldErrors = {
    name: name.trim() === "" ? "Enter your name." : null,
    email: email.trim() === "" ? "Enter your email address." : !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email.trim()) ? "That doesn't look like an email address. Check for a missing @ or dot." : null,
    password: password === "" ? "Enter your password." : mode === "signup" && password.length < 8 ? `Use at least 8 characters (${8 - password.length} more).` : null,
  };
  const [error, setError] = useState<string | null>(null);

  const [activity, setActivity] = useState<ActivityEntry[] | null>(null);
  const [activityError, setActivityError] = useState<string | null>(null);

  useEffect(() => {
    if (!user) return;
    let cancelled = false;
    fetchActivity()
      .then((res) => {
        if (!cancelled) setActivity(res.entries);
      })
      .catch((err) => {
        if (!cancelled) setActivityError(err instanceof ApiError ? err.message : "Couldn't load activity.");
      });
    return () => {
      cancelled = true;
    };
  }, [user]);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (loading) return; // no double submits
    // Stripe's pattern: say what's wrong beside the field, before sending.
    setTouched({ name: true, email: true, password: true });
    if (fieldErrors.email || fieldErrors.password || (mode === "signup" && fieldErrors.name)) return;
    setLoading(true);
    setError(null);
    try {
      const res = mode === "signup" ? await signUp(email, name, password, agreed) : await logIn(email, password);
      if (mode === "signup") recordUsage("signup_done", "signin");
      setAuthToken(res.token);
      onAuthChange(res.user);
      toast.success(mode === "signup" ? "Account created" : "Signed in", `Welcome, ${res.user.name}.`);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Something went wrong. Please try again.");
      if (!(err instanceof ApiError))
        toast.error(mode === "signup" ? "Your account wasn't created" : "You weren't signed in", "Check your connection and try again.");
    } finally {
      setLoading(false);
    }
  }

  async function handleGoogleCredential(credential: string) {
    setLoading(true);
    setError(null);
    try {
      const res = await loginWithGoogle(credential, agreedRef.current);
      setAuthToken(res.token);
      onAuthChange(res.user);
      toast.success("Signed in", `Welcome, ${res.user.name}.`);
    } catch (err) {
      if (err instanceof ApiError && err.code === "terms_required") {
        // A new Google account from the sign-in tab: nothing was created.
        setMode("signup");
        setError("New to Stackly? Tick the box to agree to the Terms of Use and Privacy Policy, then continue with Google.");
        return;
      }
      setError(err instanceof ApiError ? err.message : "Something went wrong. Please try again.");
    } finally {
      setLoading(false);
    }
  }

  async function handleLogOut() {
    await logOut();
    clearAuthToken();
    onAuthChange(null);
  }

  return (
    <>
      <div className="settings-backdrop" onClick={onClose} aria-hidden="true" />
      <div className="settings-panel sheet" role="dialog" aria-modal="true" aria-label="Account" ref={sheetRef} tabIndex={-1}>
        {/* A53 (7 Dec audit): the ball and a line at the top. DRAFT wording. */}
        {!user && mode !== "forgot" && (
          <div className="auth-brand">
            <LogoMark tight size={28} />
            <p className="auth-brand-line">{copy("authBrandLine")}</p>
          </div>
        )}
        <div className="settings-panel-header">
          <h2>
            {user ? "Your account" : mode === "signup" ? "Create your account" : mode === "forgot" ? "Reset password" : "Sign in"}
          </h2>
          <button type="button" className="icon-button" aria-label="Close" onClick={onClose}>
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
              <path d="M6 6l12 12M18 6L6 18" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
            </svg>
          </button>
        </div>

        {user ? (
          <>
            <div className="auth-user-summary">
              <div className="auth-user-name">{user.name}</div>
              <div className="auth-user-email">{user.email}</div>
            </div>

            <div className="auth-activity">
              <div className="auth-activity-label">Recent activity</div>
              {activityError && <div className="form-error">{activityError}</div>}
              {activity === null && !activityError && <SkeletonRows rows={3} label="Loading your activity" />}
              {activity && activity.length === 0 && (
                <div className="auth-activity-empty">No activity yet. Look up a company in Research to start.</div>
              )}
              {activity && activity.length > 0 && (
                <ul className="auth-activity-list">
                  {activity.map((entry, i) => (
                    <li className="auth-activity-item" key={i}>
                      <span className="auth-activity-action">
                        {ACTION_LABEL[entry.action] ?? entry.action}
                        {entry.detail ? `: ${entry.detail}` : ""}
                      </span>
                      <span className="auth-activity-time">{formatTimestamp(entry.created_at)}</span>
                    </li>
                  ))}
                </ul>
              )}
            </div>

            <button type="button" className="btn btn-secondary btn-block" onClick={handleLogOut}>
              Sign out
            </button>
          </>
        ) : mode === "forgot" ? (
          <ForgotPasswordForm initialEmail={email} onBack={() => setMode("signin")} />
        ) : (
          <form className="auth-form" onSubmit={handleSubmit}>
            <Segmented full role="group" aria-label="Sign in or create an account">
              <button
                type="button"
                className={mode === "signin" ? "active" : ""}
                aria-pressed={mode === "signin"}
                onClick={() => setMode("signin")}
              >
                Sign in
              </button>
              <button
                type="button"
                className={mode === "signup" ? "active" : ""}
                aria-pressed={mode === "signup"}
                onClick={() => setMode("signup")}
              >
                Sign up
              </button>
            </Segmented>

            {/* K2/K3 (master plan): Google first and full width (reset emails
                don't send yet, so it's the safest way in), then email below.
                On sign-up Google creates the account at once, so the Terms box
                comes first. Renders nothing if VITE_GOOGLE_CLIENT_ID isn't set. */}
            {mode === "signup" && (
              <label className="checkbox-row">
                <input type="checkbox" checked={agreed} onChange={(e) => setAgreed(e.target.checked)} required />
                <span>
                  I agree to the{" "}
                  <a href="#/terms" target="_blank" rel="noopener">
                    Terms of Use
                  </a>{" "}
                  and{" "}
                  <a href="#/privacy" target="_blank" rel="noopener">
                    Privacy Policy
                  </a>
                </span>
              </label>
            )}
            {mode === "signup" && !agreed ? (
              isGoogleSignInConfigured() && <p className="field-hint">Tick the box above to continue with Google.</p>
            ) : (
              <div className="auth-google">
                <GoogleSignInButton onCredential={handleGoogleCredential} />
              </div>
            )}
            {isGoogleSignInConfigured() && (
              <div className="auth-divider">
                <span>or</span>
              </div>
            )}

            {mode === "signup" && (
              <label className="field">
                <span className="field-label">Name</span>
                <input
                  className="input"
                  type="text"
                  autoComplete="name"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  onBlur={() => setTouched((t) => ({ ...t, name: true }))}
                  aria-invalid={(touched.name && !!fieldErrors.name) || undefined}
                  aria-describedby="auth-name-check"
                  required
                />
                <FieldCheck id="auth-name-check" show={touched.name} error={fieldErrors.name} />
              </label>
            )}
            <label className="field">
              <span className="field-label">Email</span>
              <input
                className="input"
                type="email"
                autoComplete="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                onBlur={() => setTouched((t) => ({ ...t, email: true }))}
                aria-invalid={(touched.email && !!fieldErrors.email) || undefined}
                aria-describedby="auth-email-check"
                required
              />
              <FieldCheck id="auth-email-check" show={touched.email} error={fieldErrors.email} />
            </label>
            <label className="field">
              <span className="field-label">Password</span>
              <input
                className="input"
                type="password"
                autoComplete={mode === "signup" ? "new-password" : "current-password"}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                onBlur={() => setTouched((t) => ({ ...t, password: true }))}
                aria-invalid={(touched.password && !!fieldErrors.password) || undefined}
                aria-describedby="auth-password-check"
                required
                minLength={mode === "signup" ? 8 : undefined}
              />
              {mode === "signup" && !touched.password && <span className="field-hint">At least 8 characters.</span>}
              <FieldCheck id="auth-password-check" show={touched.password} error={fieldErrors.password} good={mode === "signup" ? "Long enough." : undefined} />
            </label>

            {/* T18 (master plan): reset emails need GMAIL_ADDRESS and GMAIL_APP_PASSWORD in
                Vercel. Until then (VITE_RESET_EMAIL unset) the link is hidden. Wording approved at Stop 2. */}
            {mode === "signin" &&
              (RESET_EMAIL_ON ? (
                <button type="button" className="btn btn-tertiary auth-forgot" onClick={() => setMode("forgot")}>
                  Forgot password?
                </button>
              ) : (
                <p className="field-hint auth-forgot-note">Forgot your password? Use Continue with Google, or ask your teacher.</p>
              ))}


            {error && <div className="form-error">{error}</div>}

            {/* RW6/W5 (master plan): no liability line here; it's in the Terms and the footer. */}

            <button
              type="submit"
              className="btn btn-primary btn-block"
              disabled={mode === "signup" && !agreed}
              aria-disabled={loading || undefined}
              aria-busy={loading || undefined}
              data-main-action
            >
              {loading && <span className="btn-spinner" aria-hidden="true" />}
              {loading
                ? mode === "signup"
                  ? "Creating account..."
                  : "Signing in..."
                : mode === "signup"
                  ? "Create account"
                  : "Sign in"}
            </button>

          </form>
        )}
      </div>
    </>
  );
}
