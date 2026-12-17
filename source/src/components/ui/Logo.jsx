/** The Kamil wordmark: a large K followed by small capitals, set in Cinzel. */
export function Logo({ size = 28, className = '' }) {
  return (
    <span className={`wordmark ${className}`} style={{ fontSize: size }} role="img" aria-label="Kamil">
      <span className="wm-k" aria-hidden>K</span>
      <span className="wm-rest" aria-hidden>AMIL</span>
    </span>
  );
}
