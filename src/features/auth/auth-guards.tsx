import { useState, type ReactNode } from "react";
import { sendEmailVerification, signOut } from "firebase/auth";
import { Link, Navigate, Outlet, useLocation } from "react-router-dom";
import { useQueryClient } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { useAuth } from "./auth-context";
import { useStaffRole } from "./use-staff-role";
import { firebaseAuth } from "@/lib/firebase";

function AuthLoading() {
  return <div className="route-loading" role="status">Checking your account…</div>;
}

function VerificationRequired() {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  async function resend() {
    if (!user) return;
    setBusy(true);
    setMessage("");
    try {
      await sendEmailVerification(user);
      setMessage("Verification email sent. Check your inbox and spam folder.");
    } catch {
      setMessage("Could not send the email right now. Try again in a moment.");
    } finally { setBusy(false); }
  }
  async function leave() {
    if (firebaseAuth) await signOut(firebaseAuth);
    queryClient.clear();
  }
  return <section className="auth-card" aria-labelledby="verify-title">
    <div className="page-kicker">Email verification</div>
    <h1 id="verify-title">Verify your email</h1>
    <p>Open the verification link sent to <strong>{user?.email}</strong>, then sign in again to continue.</p>
    <div className="auth-actions">
      <Button onClick={resend} disabled={busy}>{busy ? "Sending…" : "Resend verification email"}</Button>
      <Button variant="outline" onClick={leave}>Sign out</Button>
    </div>
    {message && <p className="auth-status" role="status">{message}</p>}
  </section>;
}

export function RequireAuth() {
  const { user, loading } = useAuth();
  const location = useLocation();
  if (loading) return <AuthLoading />;
  if (!user) return <Navigate to="/fitora/login" state={{ from: location }} replace />;
  if (!user.emailVerified) return <VerificationRequired />;
  return <Outlet />;
}

export function RequireStaff({ children }: { children: ReactNode }) {
  const { user, loading: authLoading } = useAuth();
  const { role, loading: roleLoading } = useStaffRole();
  const location = useLocation();
  if (authLoading || roleLoading) return <AuthLoading />;
  if (!user) return <Navigate to="/fitora/admin/login" state={{ from: location }} replace />;
  if (!user.emailVerified) return <VerificationRequired />;
  if (!role) return <main className="admin-login-page"><section className="login-panel" role="alert">
    <div className="page-kicker">Management</div><h1>Staff access required</h1>
    <p>This account is signed in, but it has no staff access. Ask the project administrator to assign a staff or admin role.</p>
    <div className="placeholder-links"><Link to="/fitora">Return to storefront</Link></div>
  </section></main>;
  return <>{children}</>;
}

export function RequireAdminRoles({ roles, children }: { roles: string[]; children: ReactNode }) {
  const { role, loading } = useStaffRole();
  if (loading) return <AuthLoading />;
  if (!role || !roles.includes(role)) return <main className="admin-login-page"><section className="login-panel" role="alert">
    <div className="page-kicker">Management</div><h1>Role access required</h1>
    <p>This account does not have permission to open this section.</p>
    <div className="placeholder-links"><Link to="/fitora">Return to storefront</Link></div>
  </section></main>;
  return <>{children}</>;
}
