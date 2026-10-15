import { PageLoading } from "@/app/ui/page-loading";
import Link from "next/link";
import { Suspense } from "react";
import { io } from "next/cache";
import { z } from "zod";
import { ArrowLeft, ArrowRight, BadgeCheck, Disc3, Globe2, Languages, Mic2, Search, UploadCloud, UsersRound } from "lucide-react";
import { auth } from "@/auth";
import { hasPermission } from "@/lib/auth/permissions";
import { DatabaseConfigurationError } from "@/lib/config/env";
import { listPublicCreatorProfiles, type PublicCreatorSort } from "@/lib/creator/service";
import { SelectField } from "@/app/ui/select";
import { avatarToneFor, initialsFor } from "@/app/ui/initials";

export const metadata = {
  title: "Verified creators",
  description: "Meet NasheedLibrary creators whose profiles have been reviewed and verified.",
  alternates: { canonical: "/creators" },
};

const pageSchema = z.coerce.number().int().min(1).max(10_000);
const sortSchema = z.enum(["name", "recent", "releases"]).catch("name");
type Props = { searchParams: Promise<{ page?: string | string[]; q?: string | string[]; sort?: string | string[] }> };
const one = (value?: string | string[]) => Array.isArray(value) ? value[0] : value;

function directoryHref(params: { q?: string; sort: PublicCreatorSort; page: number }) {
  const search = new URLSearchParams();
  if (params.q) search.set("q", params.q);
  if (params.sort !== "name") search.set("sort", params.sort);
  if (params.page > 1) search.set("page", String(params.page));
  const value = search.toString();
  return value ? `/creators?${value}` : "/creators";
}

async function CreatorsContent({ searchParams }: Props) {
  await io();
  const params = await searchParams;
  const parsedPage = pageSchema.safeParse(one(params.page) ?? "1");
  const page = parsedPage.success ? parsedPage.data : 1;
  const query = (one(params.q) ?? "").trim().slice(0, 120);
  const sort = sortSchema.parse(one(params.sort) ?? "name");
  let result: Awaited<ReturnType<typeof listPublicCreatorProfiles>> | null = null;
  let unavailable = false;
  let unconfigured = false;
  try {
    result = await listPublicCreatorProfiles(page, 24, { query: query || undefined, sort });
  } catch (error) {
    unconfigured = error instanceof DatabaseConfigurationError;
    unavailable = !unconfigured;
  }
  const session = await auth().catch(() => null);
  const role = session?.user?.role;
  const isCreator = role ? hasPermission(role, "creator:manage-own") : false;

  return (
    <main className="subpage page-width discovery-page creators-page">
      <div className="section-kicker"><span>THE PEOPLE BEHIND THE MUSIC</span><span className="kicker-line" /> VERIFIED CREATORS</div>
      <div className="subpage-heading">
        <p className="eyebrow"><span className="eyebrow-dot" /> Reviewed creator profiles</p>
        <h1>Meet the voices<br /><em>behind the work.</em></h1>
        <p className="subpage-lede">These profiles were reviewed by NasheedLibrary. Verification confirms the creator profile, not ownership or rights to any particular recording.</p>
      </div>

      {unavailable || unconfigured ? (
        <section className="ui-empty creators-empty">
          <span className="ui-empty-icon"><UsersRound size={24} aria-hidden="true" /></span>
          <h2>{unconfigured ? "The creator directory is being connected." : "The creator directory is temporarily unavailable."}</h2>
          <p>{unconfigured ? "Verified profiles will appear when the catalog database is configured." : "Please try again in a little while."}</p>
        </section>
      ) : result ? <>
        <form className="creator-toolbar" action="/creators" method="get" role="search">
          <div className="ui-field">
            <label className="ui-label" htmlFor="creator-search">Search creators</label>
            <span className="ui-input-icon">
              <Search size={17} aria-hidden="true" />
              <input id="creator-search" className="ui-input" type="search" name="q" maxLength={120} defaultValue={query} placeholder="Search by creator name" />
            </span>
          </div>
          <div className="ui-field ui-field-narrow">
            <label className="ui-label" htmlFor="creator-sort">Sort by</label>
            <SelectField id="creator-sort" name="sort" defaultValue={sort} options={[
              { value: "name", label: "Name A–Z" },
              { value: "recent", label: "Recently verified" },
              { value: "releases", label: "Most recordings" },
            ]} />
          </div>
          <button className="ui-btn" type="submit"><Search size={16} aria-hidden="true" /> Search</button>
          {query ? <Link className="ui-btn ui-btn-ghost" href={directoryHref({ sort, page: 1 })}>Clear</Link> : null}
        </form>

        <section className="track-section" aria-labelledby="creator-results-title">
          <header className="track-section-header">
            <div>
              <h2 id="creator-results-title">{result.total.toLocaleString("en")} {result.total === 1 ? "verified creator" : "verified creators"}</h2>
              <p>{query ? <>Matching “{query}”</> : "Public profiles reviewed by the NasheedLibrary team"}</p>
            </div>
            <span className="ui-badge" data-tone="success"><BadgeCheck size={13} aria-hidden="true" /> Verified profiles</span>
          </header>
          {result.items.length ? (
            <div className="creator-grid">
              {result.items.map((creator) => (
                <Link className="creator-card" key={creator.id} href={`/creators/${creator.id}`} aria-label={`View ${creator.displayName}’s creator profile`}>
                  <div className="creator-card-top">
                    <span className="ui-avatar ui-avatar-lg" data-tone={avatarToneFor(creator.displayName)} aria-hidden="true">{initialsFor(creator.displayName)}</span>
                    <div className="creator-card-name">
                      <strong>{creator.displayName}</strong>
                      <span className="ui-badge" data-tone="success"><BadgeCheck size={12} aria-hidden="true" /> Verified creator</span>
                    </div>
                  </div>
                  <p className="creator-card-bio">{creator.biography || "This creator hasn’t added a biography yet. Open the profile to explore their approved recordings."}</p>
                  <div className="creator-card-stats">
                    <span className="ui-chip"><Disc3 size={12} aria-hidden="true" /> {creator.releaseCount} {creator.releaseCount === 1 ? "recording" : "recordings"}</span>
                    {creator.languages.length ? <span className="ui-chip"><Languages size={12} aria-hidden="true" /> {creator.languages.slice(0, 2).join(", ")}{creator.languages.length > 2 ? ` +${creator.languages.length - 2}` : ""}</span> : null}
                    {creator.hasLinks ? <span className="ui-chip"><Globe2 size={12} aria-hidden="true" /> Links</span> : null}
                    <span className="creator-card-open">View profile <ArrowRight size={14} aria-hidden="true" /></span>
                  </div>
                </Link>
              ))}
            </div>
          ) : (
            <div className="ui-empty creators-empty">
              <span className="ui-empty-icon">{query ? <Search size={24} aria-hidden="true" /> : <UsersRound size={24} aria-hidden="true" />}</span>
              <h3>{query ? `No verified creators match “${query}”.` : "Creator profiles are being prepared."}</h3>
              <p>{query ? "Check the spelling or try a shorter name." : "Profiles will appear here after creator review is complete."}</p>
              {query ? <Link className="ui-btn ui-btn-secondary" href="/creators">Show all creators</Link> : <Link className="ui-btn ui-btn-secondary" href="/explore">Explore the public catalog</Link>}
            </div>
          )}
          {result.pages > 1 ? (
            <nav className="ui-pagination" aria-label="Creator directory pages">
              <span>Page {result.page} of {result.pages}</span>
              <div className="ui-pagination-controls">
                {result.page > 1 ? <Link className="ui-btn ui-btn-secondary ui-btn-sm" href={directoryHref({ q: query, sort, page: result.page - 1 })}><ArrowLeft size={15} aria-hidden="true" /> Previous</Link> : null}
                {result.page < result.pages ? <Link className="ui-btn ui-btn-secondary ui-btn-sm" href={directoryHref({ q: query, sort, page: result.page + 1 })}>Next <ArrowRight size={15} aria-hidden="true" /></Link> : null}
              </div>
            </nav>
          ) : null}
        </section>

        <section className="creator-cta" aria-labelledby="creator-cta-title">
          <span className="creator-cta-icon" aria-hidden="true"><Mic2 size={24} /></span>
          <div>
            <h2 id="creator-cta-title">{isCreator ? "Keep your creator profile up to date" : "Do you create nasheeds?"}</h2>
            <p>{isCreator ? "Update your biography and links, then follow listening insights for your approved releases in the creator studio." : "Share your recordings with listeners who care. Every submission is reviewed, and verified creators get a public profile with their approved work."}</p>
          </div>
          {isCreator
            ? <Link className="ui-btn" href="/creator/profile">Open creator studio <ArrowRight size={16} aria-hidden="true" /></Link>
            : <Link className="ui-btn" href="/upload"><UploadCloud size={16} aria-hidden="true" /> Submit a nasheed</Link>}
        </section>
      </> : null}
    </main>
  );
}

function Loading() {
  return <PageLoading variant="catalog" label="Finding your next listen" />;
}

export default function CreatorsPage(props: Props) {
  return <Suspense fallback={<Loading />}><CreatorsContent {...props} /></Suspense>;
}
