import type { Metadata } from "next";
import { OfflineLibrary } from "@/app/(site)/offline/offline-library";

export const metadata: Metadata = {
  title: "Offline recordings",
  description: "Manage nasheeds saved for offline listening on this device.",
  robots: { index: false, follow: false },
};

export default function OfflinePage() {
  return <OfflineLibrary />;
}
