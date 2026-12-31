import { useEffect, useState } from "react";
import { Link, Navigate } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { ArrowRight } from "lucide-react";
import { updateProfile } from "firebase/auth";
import { supabase } from "@/lib/supabase";
import { isDemoCatalog } from "@/features/catalog/catalog-source";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { SignOutButton } from "@/features/auth/auth-pages";
import { useAuth } from "@/features/auth/auth-context";
import "./profile-page.css";

const profileSchema = z.object({
  fullName: z.string().trim().min(2, "Enter at least two characters for your name.").max(100, "Keep your name under 101 characters."),
  phone: z.string().trim().refine(value => !value || /^(?:\+8801|01)[3-9]\d{8}$/.test(value), "Enter a valid Bangladesh mobile number or leave blank."),
});
type ProfileForm = z.infer<typeof profileSchema>;

export function ProfilePage() {
  const { user } = useAuth();
  const [updated, setUpdated] = useState(false);
  const [saveError, setSaveError] = useState("");
  const mode = useQuery({ queryKey: ["catalog", "demo-mode"], queryFn: isDemoCatalog, staleTime: Infinity });
  const profile = useQuery({
    queryKey: ["account", "profile", user?.uid ?? null],
    queryFn: async ({ signal }) => {
      if (!supabase) return null;
      const { data: profileId, error: ensureError } = await supabase.rpc("fitora_ensure_profile");
      if (ensureError || !profileId) throw ensureError ?? new Error("Profile unavailable");
      const { data, error } = await supabase.from("profiles").select("id,full_name,phone").eq("id", profileId).abortSignal(signal).single();
      if (error) throw error;
      return data;
    },
    enabled: !!user && user.emailVerified && !!supabase && mode.isSuccess && !mode.data,
    staleTime: 60_000,
    retry: 1,
  });
  const { register, handleSubmit, reset, formState: { errors, isDirty, isSubmitting } } = useForm<ProfileForm>({
    resolver: zodResolver(profileSchema),
    defaultValues: { fullName: user?.displayName ?? "", phone: "" },
  });
  useEffect(() => {
    reset({
      fullName: profile.data?.full_name ?? user?.displayName ?? "",
      phone: profile.data?.phone ?? "",
    });
  }, [user, profile.data, reset]);
  if (!user) return <Navigate to="/fitora/login" replace />;
  const currentUser = user;
  async function onSubmit(values: ProfileForm) {
    setSaveError("");
    setUpdated(false);
    try {
      const cleanName = values.fullName.trim();
      const cleanPhone = values.phone.trim() || null;
      await updateProfile(currentUser, { displayName: cleanName });
      if (supabase && !mode.data) {
        const { data: profileId, error: ensureError } = await supabase.rpc("fitora_ensure_profile");
        if (ensureError || !profileId) throw ensureError ?? new Error("Profile could not be prepared.");
        const { error } = await supabase.from("profiles")
          .update({ full_name: cleanName, phone: cleanPhone })
          .eq("id", profileId)
          .select("id")
          .single();
        if (error) throw error;
      }
      reset({ fullName: cleanName, phone: cleanPhone ?? "" });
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
        <div className="profile-field">
          <label htmlFor="profile-phone">Mobile number (optional)</label>
          <Input id="profile-phone" type="tel" autoComplete="tel" placeholder="01712345678"
            aria-invalid={!!errors.phone} aria-describedby={errors.phone ? "profile-phone-error" : undefined}
            {...register("phone")} />
          {errors.phone && <p id="profile-phone-error" className="profile-error" role="alert">{errors.phone.message}</p>}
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
