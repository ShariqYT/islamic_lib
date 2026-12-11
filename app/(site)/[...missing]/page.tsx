import { notFound } from "next/navigation";

/** Unmatched paths render the 404 inside the root layout (header, footer and theme intact). */
export default function MissingPage() {
  notFound();
}
