import { redirect } from "next/navigation";

export const metadata = { title: "Rights reports", robots: { index: false, follow: false } };

export default function AdminReportsPage() {
  redirect("/admin/copyright");
}
