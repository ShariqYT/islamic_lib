export function BrandMark({ size = 34 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 512 512" focusable="false" aria-hidden="true">
      <rect width="512" height="512" rx="116" fill="#5360A8" />
      <path d="M96 396V236a160 160 0 0 1 320 0v160" fill="none" stroke="#F5F7FC" strokeWidth="38" strokeLinecap="round" />
      <path d="M184 276v56m72-148v184m72-92v56" fill="none" stroke="#BEEBD7" strokeWidth="38" strokeLinecap="round" />
    </svg>
  );
}

export function BrandLogo() {
  return (
    <>
      <span className="brand-mark" aria-hidden="true">
        <svg viewBox="0 0 512 512" focusable="false">
          <rect width="512" height="512" rx="116" fill="#5360A8" />
          <path d="M96 396V236a160 160 0 0 1 320 0v160" fill="none" stroke="#F5F7FC" strokeWidth="38" strokeLinecap="round" />
          <path d="M184 276v56m72-148v184m72-92v56" fill="none" stroke="#BEEBD7" strokeWidth="38" strokeLinecap="round" />
        </svg>
      </span>
      <span className="brand-name">Nasheed<span>Library</span></span>
    </>
  );
}
