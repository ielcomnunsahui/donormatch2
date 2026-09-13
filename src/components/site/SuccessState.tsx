import { CheckCircle2 } from "lucide-react";
import { Link } from "react-router-dom";
import { Button } from "@/components/ui/button";

export function SuccessState({
  title,
  message,
  primaryHref = "/",
  primaryLabel = "Back to home",
  onReset,
  resetLabel = "Submit another",
}: {
  title: string;
  message: string;
  primaryHref?: string;
  primaryLabel?: string;
  onReset?: () => void;
  resetLabel?: string;
}) {
  return (
    <div className="mx-auto max-w-lg rounded-2xl border border-border bg-card p-10 text-center shadow-soft">
      <div className="mx-auto mb-5 flex h-14 w-14 items-center justify-center rounded-full bg-primary/10 text-primary">
        <CheckCircle2 className="h-7 w-7" />
      </div>
      <h2 className="text-2xl font-bold tracking-tight">{title}</h2>
      <p className="mt-3 text-muted-foreground">{message}</p>
      <div className="mt-7 flex flex-wrap justify-center gap-3">
        {onReset && (
          <Button variant="outline" onClick={onReset}>
            {resetLabel}
          </Button>
        )}
        <Button asChild variant="hero">
          <Link to={primaryHref}>{primaryLabel}</Link>
        </Button>
      </div>
    </div>
  );
}
