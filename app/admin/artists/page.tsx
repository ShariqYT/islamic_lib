import { redirect } from "next/navigation";

// This route only forwards to its new home, so there is nothing to validate for instant navigation.
export const instant = false;

export const metadata = { title: "Artist management", robots: { index: false, follow: false } };

export default function AdminArtistsPage() {
  redirect("/admin/catalog?entity=artists");
}
