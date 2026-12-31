import { useEffect, useState } from "react";
import { Link, Navigate } from "react-router-dom";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { ArrowRight } from "lucide-react";
import { updateProfile } from "firebase/auth";
import { supabase } from "@/lib/supabase";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { SignOutButton } from "@/features/auth/auth-pages";
import { useAuth } from "@/features/auth/auth-context";
import "./profile-page.css";

const profileSchema = z.object({
  fullName: z.string().trim().min(2, "Enter at least two characters for your name.").max(100, "Keep your name under 101 characters."),
});
type ProfileForm = z.infer<typeof profileSchema>;

export function ProfilePage() {
  const { user } = useAuth();
  const [updated, setUpdated] = useState(false);
  const [saveError, setSaveError] = useState("");
  const { register, handleSubmit, reset, formState: { errors, isDirty, isSubmitting } } = useForm<ProfileForm>({
    resolver: zodResolver(profileSchema),
    defaultValues: { fullName: user?.displayName ?? "" },
  });
  useEffect(() => { reset({ fullName: user?.displayName ?? "" }); }, [user, reset]);
  if (!user) return <Navigate to="/fitora/login" replace />;
  const currentUser = user;
  async function onSubmit(values: ProfileForm) {
    setSaveError("");
    setUpdated(false);
    try {
      await updateProfile(currentUser, { displayName: values.fullName.trim() });
      if (supabase) {
        const { error } = await supabase.from("profiles").update({full_name: values.fullName.trim()})
          .eq("firebase_uid", currentUser.uid).select("id").single();
        if (error) throw error;
      }
      reset({ fullName: values.fullName.trim() });
      setUpdated(true);
    } catch {
      setSaveError("Your profile could not be updated. Please try again.");
    }
  }
  return <div className="profile-page">
    <div className="page-kicker">Fitora / Account</div>
    <h1>My profile</h1>
    <p className="profile-intro">Manage your verified Fitora account.</p>
    <div className="profile-panel">
      <h2>Personal details</h2>
      <p className="profile-notice">Signed in as {currentUser.email}. {currentUser.emailVerified ? "Email verified." : "Email not verified."}</p>
      <form onSubmit={handleSubmit(onSubmit)} noValidate>
        <div className="profile-field">
          <label htmlFor="profile-name">Full name</label>
          <Input id="profile-name" autoComplete="name" placeholder="Your full name"
            aria-invalid={!!errors.fullName} aria-describedby={errors.fullName ? "profile-name-error" : undefined}
            {...register("fullName")} />
          {errors.fullName && <p id="profile-name-error" className="profile-error" role="alert">{errors.fullName.message}</p>}
        </div>
        {saveError && <p className="profile-error" role="alert">{saveError}</p>}
        {updated && !isDirty && <p role="status" className="profile-status">Profile updated.</p>}
        <Button type="submit" disabled={isSubmitting || !isDirty}>{isSubmitting ? "Saving…" : "Save profile"}</Button>
      </form>
    </div>
    <div className="profile-links">
      <Link className="profile-orders-link" to="/fitora/account/orders">Order history <ArrowRight size={16} /></Link>
      <Link className="profile-orders-link" to="/fitora/account/messages">Messages <ArrowRight size={16} /></Link>
    </div>
    <SignOutButton className="profile-signout" />
  </div>;
}
