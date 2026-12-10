/** The ImranTech mark: an eight-pointed star made of two overlapping squares (one rotated 45°) in a rounded square. Colours come from tokens. */
export function LogoMark({ size = 32 }: { size?: number }) {
  return (
    <svg className="logo__mark" width={size} height={size} viewBox="0 0 32 32" aria-hidden="true" focusable="false">
      <rect className="logo__bg" x="0.75" y="0.75" width="30.5" height="30.5" rx="8" />
      <g className="logo__star">
        <rect x="9" y="9" width="14" height="14" rx="2.2" />
        <rect x="9" y="9" width="14" height="14" rx="2.2" transform="rotate(45 16 16)" />
      </g>
    </svg>
  );
}

/** Mark + wordmark ("ImranTech" over "Developer Resources"). Render inside a link. */
export function Logo({ brand, sub }: { brand: string; sub: string }) {
  return (
    <>
      <LogoMark />
      <span className="logo__text">
        <span className="logo__name">{brand}</span>
        <span className="logo__sub">{sub}</span>
      </span>
    </>
  );
}
