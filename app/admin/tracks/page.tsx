import { redirect } from "next/navigation";

export const metadata = { title: "Track management", robots: { index: false, follow: false } };

export default function AdminTracksPage() {
  redirect("/admin/catalog?entity=tracks");
}
