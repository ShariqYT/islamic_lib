import { redirect } from "next/navigation";

export const metadata = { title: "Artist management", robots: { index: false, follow: false } };

export default function AdminArtistsPage() {
  redirect("/admin/catalog?entity=artists");
}
