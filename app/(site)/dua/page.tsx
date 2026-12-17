import type { Metadata } from "next";
import { WorshipShell } from "@/app/ui/worship-shell";
import { Suspense } from "react";
import { connection } from "next/server";
import { DuaLibrary } from "./dua-library";
import { pageMetadata } from "@/lib/seo/site";
export async function generateMetadata(): Promise<Metadata> {
  return pageMetadata({
    path: "/dua",
    title: "Dua & Dua of the Day",
    description: "A quiet space for Qur’anic supplications, with Arabic, transliteration, meanings and references.",
  });
}
async function Library() {
  await connection();
  return <DuaLibrary initialDate={new Date().toISOString().slice(0, 10)} />;
}
export default function DuaPage() {
  return <WorshipShell><Suspense fallback={<main className="page-width worship-page" aria-busy="true">Preparing your daily reflection…</main>}><Library /></Suspense></WorshipShell>;
}
