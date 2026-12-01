/** The Star Crossed mark: a slender four-point star with softly curved sides. */
export const STAR_PATH =
  "M12 0.5 C12.6 7.4 16.6 11.4 23.5 12 C16.6 12.6 12.6 16.6 12 23.5 C11.4 16.6 7.4 12.6 0.5 12 C7.4 11.4 11.4 7.4 12 0.5 Z";

export function StarMark({ size = 20, className = "" }: { size?: number; className?: string }) {
  return (
    <svg aria-hidden width={size} height={size} viewBox="0 0 24 24" className={className} fill="currentColor">
      <path d={STAR_PATH} />
    </svg>
  );
}
