export function BrandLogo() {
  return (
    <>
      <span className="brand-mark" aria-hidden="true">
        <svg viewBox="0 0 192 192" focusable="false">
          <rect width="192" height="192" rx="48" fill="#5360A8" />
          <path d="M48 132V80a48 48 0 0 1 96 0v52" fill="none" stroke="#F5F7FC" strokeWidth="12" strokeLinecap="round" />
          <path d="M72 100v16m24-44v56m24-28v16" fill="none" stroke="#BEEBD7" strokeWidth="12" strokeLinecap="round" />
        </svg>
      </span>
      <span className="brand-name">Nasheed<span>Library</span></span>
    </>
  );
}
