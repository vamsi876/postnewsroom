export function Logo({ height = 36 }: { height?: number }) {
  return (
    <span className="logo" style={{ ["--logo-h" as string]: `${height}px` }}>
      <img className="logo-light" src="/logo/lockup.svg" alt="PostNewsroom" style={{ height }} />
      <img className="logo-dark" src="/logo/lockup-dark.svg" alt="" style={{ height }} />
    </span>
  );
}
