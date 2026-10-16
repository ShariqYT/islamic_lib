import { redirect } from "next/navigation";

// This route only forwards to its new home, so there is nothing to validate for instant navigation.
export const instant = false;

export const metadata = { title: "Your profile", robots: { index: false, follow: false } };

export default function ProfilePage() {
  redirect("/settings#profile");
}
