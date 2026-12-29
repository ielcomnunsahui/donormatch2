import { Link } from "react-router-dom";
import { cn } from "@/lib/utils";

interface BrandLogoProps {
  className?: string;
  showTagline?: boolean;
  size?: "sm" | "md" | "lg";
  onClick?: () => void;
}

export function BrandLogo({
  className,
  showTagline = false,
  size = "md",
  onClick,
}: BrandLogoProps) {
  const iconSize =
    size === "sm"
      ? "h-8 w-8"
      : size === "lg"
        ? "h-12 w-12"
        : "h-10 w-10";

  const textSize =
    size === "sm"
      ? "text-base"
      : size === "lg"
        ? "text-2xl"
        : "text-lg";

  return (
    <Link
      to="/"
      onClick={onClick}
      className={cn("inline-flex items-center gap-2.5 group", className)}
      aria-label="DonorMatch.ng Home"
    >
      <img
        src="/brand-mark.png"
        alt="DonorMatch emblem"
        width={48}
        height={48}
        className={cn(
          iconSize,
          "shrink-0 object-contain transition-transform duration-200 group-hover:scale-105",
        )}
      />
      <span className="flex flex-col leading-none">
        <span className={cn("font-display font-extrabold tracking-tight", textSize)}>
          <span className="text-primary">Donor</span>
          <span className="text-foreground">Match</span>
          <span className="text-primary">.ng</span>
        </span>
        {showTagline && (
          <span className="mt-1 text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
            Right Donor · Right Place · Right Time · <span className="text-primary">Save Lives</span>
          </span>
        )}
      </span>
    </Link>
  );
}
