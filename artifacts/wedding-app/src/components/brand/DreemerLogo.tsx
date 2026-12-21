import { Link } from "wouter";
import { VENUE_ARCH } from "@workspace/brand";
import { cn } from "@/lib/utils";

/** Two connected archways, one for each partner. The corporate mark stays with Dreemer. */
export function DreemerLogo({
  variant = "lockup",
  className,
  href = "/venue",
}: {
  variant?: "lockup" | "mark" | "wordmark";
  tone?: "color" | "mono";
  className?: string;
  href?: string | null;
}) {
  const logo = (
    <span className={cn("gv-logo", className)}>
      {variant !== "wordmark" && (
        <svg
          width="39"
          height="42"
          viewBox="0 0 40 42"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.7"
          aria-hidden
        >
          <path d={VENUE_ARCH} />
        </svg>
      )}
      {variant !== "mark" ? (
        <span>
          Glimpse<small>Venue</small>
        </span>
      ) : (
        <span className="sr-only">Glimpse Venue</span>
      )}
    </span>
  );
  return href ? (
    <Link href={href} aria-label="Glimpse Venue home" className="gv-home">
      {logo}
    </Link>
  ) : (
    logo
  );
}
