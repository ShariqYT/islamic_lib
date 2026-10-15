import Link from "next/link";

const tabs = [
  { href: "/library", label: "Overview", key: "overview" },
  { href: "/recommendations", label: "For you", key: "recommendations" },
  { href: "/library/liked", label: "Liked tracks", key: "liked" },
  { href: "/library/albums", label: "Albums", key: "albums" },
  { href: "/library/artists", label: "Artists", key: "artists" },
  { href: "/library/playlists", label: "Playlists", key: "playlists" },
] as const;

export function LibraryCollectionNavigation({ current }: { current: typeof tabs[number]["key"] }) {
  return (
    <nav className="library-collection-nav" aria-label="Your library">
      {tabs.map((tab) => (
        <Link key={tab.key} href={tab.href} aria-current={tab.key === current ? "page" : undefined}>
          {tab.label}
        </Link>
      ))}
    </nav>
  );
}
