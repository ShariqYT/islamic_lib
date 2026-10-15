import { redirect } from "next/navigation";

export const metadata = { title: "Album management", robots: { index: false, follow: false } };

export default function AdminAlbumsPage() {
  redirect("/admin/catalog?entity=albums");
}
