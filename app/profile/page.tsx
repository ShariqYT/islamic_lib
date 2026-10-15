import { redirect } from "next/navigation";

export const metadata = { title: "Your profile", robots: { index: false, follow: false } };

export default function ProfilePage() {
  redirect("/settings#profile");
}
