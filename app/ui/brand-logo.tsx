/** The IslamicLib mark: a gold mihrab arch with a Rub el Hizb star over three sound bars, on midnight indigo. */
function MarkPaths({ prefix }: { prefix: string }) {
  return (
    <>
      <defs>
        <linearGradient id={`${prefix}-bg`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#232D73" />
          <stop offset="1" stopColor="#0B1030" />
        </linearGradient>
        <radialGradient id={`${prefix}-glow`} cx="0.5" cy="0.26" r="0.62">
          <stop offset="0" stopColor="#4656B8" stopOpacity="0.6" />
          <stop offset="1" stopColor="#4656B8" stopOpacity="0" />
        </radialGradient>
        <linearGradient id={`${prefix}-gold`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#FBEDBF" />
          <stop offset="0.48" stopColor="#E2BC63" />
          <stop offset="1" stopColor="#B5842E" />
        </linearGradient>
      </defs>
      <rect width="512" height="512" rx="116" fill={`url(#${prefix}-bg)`} />
      <rect width="512" height="512" rx="116" fill={`url(#${prefix}-glow)`} />
      <path d="M118 408V252C118 182 176 134 256 80C336 134 394 182 394 252V408" fill="none" stroke={`url(#${prefix}-gold)`} strokeWidth="32" strokeLinecap="round" strokeLinejoin="round" />
      <g transform="translate(256 178)" fill={`url(#${prefix}-gold)`}>
        <rect x="-22" y="-22" width="44" height="44" />
        <rect x="-22" y="-22" width="44" height="44" transform="rotate(45)" />
      </g>
      <path d="M196 314v50M256 266v98M316 314v50" fill="none" stroke="#F6F1E4" strokeWidth="32" strokeLinecap="round" />
    </>
  );
}

export function BrandMark({ size = 34, id = "il-mark" }: { size?: number; id?: string }) {
  const prefix = id;
  return (
    <svg width={size} height={size} viewBox="0 0 512 512" focusable="false" aria-hidden="true">
      <MarkPaths prefix={prefix} />
    </svg>
  );
}

export function BrandLogo({ id = "il-logo" }: { id?: string }) {
  const prefix = id;
  return (
    <>
      <span className="brand-mark" aria-hidden="true">
        <svg viewBox="0 0 512 512" focusable="false"><MarkPaths prefix={prefix} /></svg>
      </span>
      <span className="brand-name">Islamic<span>Lib</span></span>
    </>
  );
}
