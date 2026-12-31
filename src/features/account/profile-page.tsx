import { useState } from "react";
import { Link } from "react-router-dom";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { ArrowRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { unreadCount, useMessagePreview } from "@/stores/message-preview";
import "./profile-page.css";

const profileSchema = z.object({
  fullName: z.string().trim().min(2, "Enter at least two characters for your name.").max(100, "Keep your name under 101 characters."),
  phone: z.string().trim().refine(
    (value) => value === "" || /^(?:\+8801|01)[3-9]\d{8}$/.test(value),
    "Enter a Bangladesh number such as 01712345678 or +8801712345678.",
  ),
});
type ProfileForm = z.infer<typeof profileSchema>;

export function ProfilePage() {
  const unread = useMessagePreview(state => unreadCount(state.messages, "customer"));
  const [updated, setUpdated] = useState(false);
  const { register, handleSubmit, reset, formState: { errors, isDirty } } = useForm<ProfileForm>({
    resolver: zodResolver(profileSchema),
    defaultValues: { fullName: "", phone: "" },
  });
  function onSubmit(values: ProfileForm) {
    reset(values);
    setUpdated(true);
  }
  return <div className="profile-page">
    <div className="page-kicker">Fitora / Account</div>
    <h1>My profile</h1>
    <p className="profile-intro">Manage your personal details.</p>
    <div className="profile-panel">
      <h2>Personal details</h2>
      <p className="profile-notice">Local preview only. Changes are not saved to an account.</p>
      <form onSubmit={handleSubmit(onSubmit)} noValidate>
        <div className="profile-field">
          <label htmlFor="profile-name">Full name</label>
          <Input id="profile-name" autoComplete="name" placeholder="Your full name"
            aria-invalid={!!errors.fullName} aria-describedby={errors.fullName ? "profile-name-error" : undefined}
            {...register("fullName")} />
          {errors.fullName && <p id="profile-name-error" className="profile-error" role="alert">{errors.fullName.message}</p>}
        </div>
        <div className="profile-field">
          <label htmlFor="profile-phone">Phone number <span>(optional)</span></label>
          <Input id="profile-phone" type="tel" autoComplete="tel" placeholder="01712345678"
            aria-invalid={!!errors.phone} aria-describedby={errors.phone ? "profile-phone-error" : undefined}
            {...register("phone")} />
          {errors.phone && <p id="profile-phone-error" className="profile-error" role="alert">{errors.phone.message}</p>}
        </div>
        <Button type="submit">Update preview</Button>
        {updated && !isDirty && <p role="status" className="profile-status">Preview updated for this page.</p>}
      </form>
    </div>
    <Link className="profile-orders-link" to="/fitora/account/orders">Order history <ArrowRight size={16} /></Link>
    <Link className="profile-orders-link ml-4" to="/fitora/account/messages">Messages{unread > 0 ? ` (${unread} unread)` : ""} <ArrowRight size={16} /></Link>
  </div>;
}
