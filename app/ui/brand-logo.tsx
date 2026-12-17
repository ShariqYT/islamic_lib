/** The IslamicLib arch, open book and sound waves in the website palette. */
function MarkPaths({ prefix }: { prefix: string }) {
  return <>
    <defs>
      <linearGradient id={`${prefix}-bg`} x1="0" y1="0" x2="1" y2="1"><stop stopColor="#5360A8" /><stop offset="1" stopColor="#1B234B" /></linearGradient>
      <linearGradient id={`${prefix}-arch`} x1="0" y1="0" x2="1" y2="1"><stop stopColor="#F5F3E9" /><stop offset=".55" stopColor="#EDE3C6" /><stop offset="1" stopColor="#D4AF60" /></linearGradient>
      <linearGradient id={`${prefix}-book`} x1="0" y1="0" x2="1" y2="1"><stop stopColor="#F5E8BF" /><stop offset="1" stopColor="#C59A48" /></linearGradient>
    </defs>
    <rect width="512" height="512" rx="116" fill={`url(#${prefix}-bg)`} />
    <path d="M126 315v-66c0-73 52-113 130-164 78 51 130 91 130 164v66" fill="none" stroke={`url(#${prefix}-arch)`} strokeWidth="27" strokeLinejoin="round" />
    <path d="M111 337c59-9 106 8 145 56 39-48 86-65 145-56l-12 27c-55-5-98 15-133 58-35-43-78-63-133-58z" fill={`url(#${prefix}-book)`} />
    <path d="M145 317c44 1 81 17 111 51 30-34 67-50 111-51" fill="none" stroke="#BEEBD7" strokeWidth="12" strokeLinecap="round" strokeLinejoin="round" />
    <path d="M214 239v45M256 211v86M298 239v45" fill="none" stroke="#BEEBD7" strokeWidth="20" strokeLinecap="round" />
  </>;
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
