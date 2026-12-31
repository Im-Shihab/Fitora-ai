import { useState, type FormEvent } from "react";
import { createUserWithEmailAndPassword, GoogleAuthProvider, sendEmailVerification, sendPasswordResetEmail, signInWithEmailAndPassword, signInWithPopup, signOut, updateProfile, type User } from "firebase/auth";
import { Link, Navigate, useLocation, useNavigate, useSearchParams } from "react-router-dom";
import { useQueryClient } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { firebaseAuth } from "@/lib/firebase";
import { supabase } from "@/lib/supabase";
import { useAuth } from "./auth-context";
import { syncFitoraClaims } from "./sync-claims";
import { defaultAdminRouteForRole, resolveStaffRole } from "./use-staff-role";
import "./auth-pages.css";

type Mode = "login" | "signup" | "reset";
function messageFor(error: unknown) {
  const code = typeof error === "object" && error && "code" in error ? String(error.code) : "";
  const messages: Record<string, string> = {
    "auth/invalid-credential": "Email or password is incorrect.",
    "auth/user-disabled": "This account is disabled. Contact support.",
    "auth/email-already-in-use": "An account already uses this email. Try signing in.",
    "auth/invalid-email": "Enter a valid email address.",
    "auth/weak-password": "Choose a stronger password with at least 8 characters.",
    "auth/too-many-requests": "Too many attempts. Wait a little and try again.",
    "auth/network-request-failed": "Network error. Check your connection and try again.",
    "auth/operation-not-allowed": "Email and password sign-in is not enabled for this Firebase project.",
    "auth/unauthorized-domain": "This website domain is not authorized in Firebase Authentication settings.",
    "auth/popup-blocked": "Your browser blocked the Google sign-in window. Allow pop-ups and try again.",
    "auth/popup-closed-by-user": "Google sign-in was closed before it finished.",
    "auth/cancelled-popup-request": "Google sign-in was cancelled. Try again.",
  };
  return messages[code] ?? "Something went wrong. Please try again.";
}

function safeDestination(value: unknown, fallback: string) {
  return typeof value === "string" && value.startsWith("/fitora/") && !value.startsWith("//") ? value : fallback;
}

function AuthForm({ mode, staffOnly = false }: { mode: Mode; staffOnly?: boolean }) {
  const [params] = useSearchParams();
  const location = useLocation();
  const navigate = useNavigate();
  const { enabled } = useAuth();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [status, setStatus] = useState("");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");

  async function prepareAccount(user: User) {
    try {
      await syncFitoraClaims(user);
      return true;
    } catch {
      if (supabase && firebaseAuth) {
        await signOut(firebaseAuth).catch(() => undefined);
        setError("Your account could not connect to Fitora services. Please try signing in again shortly.");
        return false;
      }
      setStatus("Signed in. Fitora backend permissions will sync when the auth service is available.");
      return true;
    }
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setStatus("");
    if (!enabled || !firebaseAuth) {
      setError("Firebase Authentication is not configured for this deployment.");
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      setError("Enter a valid email address.");
      return;
    }
    if (mode !== "reset" && password.length < 8) {
      setError("Choose a password with at least 8 characters.");
      return;
    }
    if (mode === "signup" && name.trim().length < 2) {
      setError("Enter your name using at least two characters.");
      return;
    }
    if (mode === "signup" && password !== confirm) {
      setError("Passwords do not match.");
      return;
    }
    setBusy(true);
    try {
      if (mode === "reset") {
        await sendPasswordResetEmail(firebaseAuth, email.trim());
        setStatus("If an account exists for that email, a password reset link has been sent.");
      } else if (mode === "signup") {
        const credential = await createUserWithEmailAndPassword(firebaseAuth, email.trim(), password);
        if (name.trim()) await updateProfile(credential.user, { displayName: name.trim() });
        await sendEmailVerification(credential.user);
        await signOut(firebaseAuth);
        setStatus("Account created. Check your email for the verification link, then sign in.");
      } else {
        const credential = await signInWithEmailAndPassword(firebaseAuth, email.trim(), password);
        if (!credential.user.emailVerified) {
          try { await sendEmailVerification(credential.user); } catch { /* Keep the verification message useful if resend is rate limited. */ }
          await signOut(firebaseAuth);
          setError("Verify your email before signing in. We sent another verification link if possible.");
          return;
        }
        if (!await prepareAccount(credential.user)) return;
        const staffRole = await resolveStaffRole(credential.user);
        if (staffOnly && !staffRole) {
          await signOut(firebaseAuth);
          setError("This account is not assigned staff access.");
          return;
        }
        const from = (location.state as { from?: { pathname?: string; search?: string } } | null)?.from;
        const next = params.get("next") ?? (from?.pathname ? from.pathname + (from.search ?? "") : "");
        const fallback = staffOnly || staffRole ? defaultAdminRouteForRole(staffRole) : "/fitora/account";
        navigate(safeDestination(next, fallback), { replace: true });
      }
    } catch (caught) {
      setError(messageFor(caught));
    } finally {
      setBusy(false);
    }
  }

  async function continueWithGoogle() {
    setError("");
    setStatus("");
    if (!firebaseAuth) {
      setError("Firebase Authentication is not configured for this deployment.");
      return;
    }
    setBusy(true);
    try {
      const provider = new GoogleAuthProvider();
      provider.setCustomParameters({ prompt: "select_account" });
      const credential = await signInWithPopup(firebaseAuth, provider);
      if (!await prepareAccount(credential.user)) return;
      const staffRole = await resolveStaffRole(credential.user);
      if (staffOnly && !staffRole) {
        await signOut(firebaseAuth);
        setError("This Google account is not assigned staff access.");
        return;
      }
      const from = (location.state as { from?: { pathname?: string; search?: string } } | null)?.from;
      const next = params.get("next") ?? (from?.pathname ? from.pathname + (from.search ?? "") : "");
      navigate(safeDestination(next, staffRole ? defaultAdminRouteForRole(staffRole) : "/fitora/account"), { replace: true });
    } catch (caught) {
      setError(messageFor(caught));
    } finally {
      setBusy(false);
    }
  }

  const title = staffOnly ? "Staff sign in" : mode === "signup" ? "Create your account" : mode === "reset" ? "Reset your password" : "Welcome back";
  return <section className="auth-card" aria-labelledby="auth-title">
    <div className="page-kicker">{staffOnly ? "Fitora / Management" : "Fitora / Account"}</div>
    <h1 id="auth-title">{title}</h1>
    <p className="auth-intro">{staffOnly ? "Sign in with your verified staff account." : mode === "signup" ? "Create an account to manage your Fitora profile." : mode === "reset" ? "We’ll email you a link to choose a new password." : "Sign in to view your account and saved details."}</p>
    <form className="auth-form" onSubmit={submit} noValidate>
      {mode === "signup" && <label className="auth-field">Full name <Input autoComplete="name" value={name} onChange={event => setName(event.target.value)} required maxLength={100} /></label>}
      <label className="auth-field">Email address <Input type="email" autoComplete="email" value={email} onChange={event => setEmail(event.target.value)} required /></label>
      {mode !== "reset" && <label className="auth-field">Password <Input type="password" autoComplete={mode === "signup" ? "new-password" : "current-password"} value={password} onChange={event => setPassword(event.target.value)} required minLength={8} /></label>}
      {mode === "signup" && <label className="auth-field">Confirm password <Input type="password" autoComplete="new-password" value={confirm} onChange={event => setConfirm(event.target.value)} required minLength={8} /></label>}
      {mode === "login" && !staffOnly && <div className="auth-form-links"><Link to="/fitora/forgot-password">Forgot password?</Link></div>}
      {error && <p className="auth-error" role="alert">{error}</p>}
      {status && <p className="auth-status" role="status">{status}</p>}
      <Button type="submit" size="lg" disabled={busy || !enabled}>{busy ? "Please wait…" : mode === "signup" ? "Create account" : mode === "reset" ? "Send reset link" : "Sign in"}</Button>
    </form>
    {mode !== "reset" && <div className="google-auth">
      <div className="auth-divider"><span>or</span></div>
      <Button variant="outline" size="lg" className="google-button" onClick={continueWithGoogle} disabled={busy || !enabled}>
        <span className="google-g" aria-hidden="true">G</span> Continue with Google
      </Button>
    </div>}
    <p className="auth-switch">{mode === "login" && !staffOnly ? <>New to Fitora? <Link to="/fitora/signup">Create an account</Link></> : mode === "signup" ? <>Already have an account? <Link to="/fitora/login">Sign in</Link></> : mode === "reset" ? <Link to="/fitora/login">Back to sign in</Link> : <Link to="/fitora">Back to storefront</Link>}</p>
  </section>;
}

function AuthPage({ mode }: { mode: Mode }) {
  const { user, loading } = useAuth();
  const [params] = useSearchParams();
  const location = useLocation();
  if ((mode === "login" || mode === "signup") && !loading && user?.emailVerified) {
    const target = safeDestination(params.get("next") ?? (location.state as { from?: unknown } | null)?.from, "/fitora/account");
    return <Navigate replace to={target} />;
  }
  return <div className="auth-page"><AuthForm mode={mode} /></div>;
}
export function LoginPage() { return <AuthPage mode="login" />; }
export function SignupPage() { return <AuthPage mode="signup" />; }
export function ResetPasswordPage() { return <AuthPage mode="reset" />; }
export function StaffLoginPage() { return <main className="admin-login-page"><AuthForm mode="login" staffOnly /></main>; }
export function SignOutButton({ className }: { className?: string }) {
  const [error, setError] = useState("");
  const queryClient = useQueryClient();
  async function leave() {
    if (!firebaseAuth) return;
    try {
      await signOut(firebaseAuth);
      for (const key of ["auth", "orders", "messages", "admin", "discovery"]) {
        queryClient.removeQueries({ queryKey: [key] });
      }
    } catch { setError("Could not sign out. Please try again."); }
  }
  return <span className={className}>
    <Button variant="outline" size="sm" onClick={leave}>Sign out</Button>
    {error && <span className="auth-error" role="alert">{error}</span>}
  </span>;
}
