"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Suspense, type ReactNode } from "react";
import { BookOpen, Compass, Heart, Library, Moon, Sunrise } from "lucide-react";
const sections = [
  { title: "Prayer & reflection", links: [
    { href: "/prayer-guide", label: "Prayer / Namaz guide", icon: Sunrise },
    { href: "/dua", label: "Dua & daily reflection", icon: Heart },
    { href: "/reminders", label: "Prayer times & qibla", icon: Compass },
    { href: "/ramadan", label: "Ramadan companion", icon: Moon },
  ] },
  { title: "Explore", links: [
    { href: "/quran", label: "Read the Qur’an", icon: BookOpen },
    { href: "/library", label: "Your library", icon: Library },
  ] },
];
function Navigation() {
  const path = usePathname();
  return <nav aria-label="Your IslamicLib space">{sections.map((section) => <section key={section.title}><h3>{section.title}</h3>{section.links.map(({ href, label, icon: Icon }) => <Link key={href} href={href} prefetch={false} aria-current={path === href || path.startsWith(`${href}/`) ? "page" : undefined}><Icon size={18} aria-hidden="true" /><span>{label}</span></Link>)}</section>)}</nav>;
}

export function WorshipShell({ children }: { children: ReactNode }) {
  return <div className="worship-shell"><aside className="worship-sidebar" lang="en" dir="ltr"><span className="worship-eyebrow">Your daily companion</span><h2>A little closer,<br />every day.</h2><Suspense fallback={<span>Loading navigation…</span>}><Navigation /></Suspense><p>A space to learn, reflect and return.</p></aside><div className="worship-shell-content">{children}</div></div>;
}
