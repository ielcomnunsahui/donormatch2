import { useState } from "react";
import { CreditCard, Lock, Loader2 } from "lucide-react";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

export function formatNaira(amount: number) {
  return `₦${amount.toLocaleString("en-NG")}`;
}

export function PaymentDialog({
  open,
  onOpenChange,
  amount,
  reference,
  title,
  description,
  onPaid,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  amount: number;
  reference?: string;
  title: string;
  description: string;
  onPaid: () => Promise<void> | void;
}) {
  const [busy, setBusy] = useState(false);

  async function pay() {
    setBusy(true);
    await new Promise((r) => setTimeout(r, 1400));
    await onPaid();
    setBusy(false);
  }

  return (
    <Dialog open={open} onOpenChange={busy ? undefined : onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <CreditCard className="h-5 w-5 text-primary" /> {title}
          </DialogTitle>
          <DialogDescription>{description}</DialogDescription>
        </DialogHeader>

        <div className="rounded-xl border border-border bg-secondary/40 p-4">
          <div className="flex items-baseline justify-between">
            <span className="text-sm text-muted-foreground">Amount due</span>
            <span className="text-2xl font-bold">{formatNaira(amount)}</span>
          </div>
          {reference && (
            <div className="mt-2 flex items-center justify-between text-xs text-muted-foreground">
              <span>Reference</span>
              <span className="font-mono">{reference}</span>
            </div>
          )}
        </div>

        <div className="grid gap-3">
          <div className="grid gap-2">
            <Label htmlFor="card">Card number</Label>
            <Input id="card" inputMode="numeric" placeholder="4084 0000 0000 0408" defaultValue="4084 0000 0000 0408" />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div className="grid gap-2">
              <Label htmlFor="exp">Expiry</Label>
              <Input id="exp" placeholder="09/29" defaultValue="09/29" />
            </div>
            <div className="grid gap-2">
              <Label htmlFor="cvv">CVV</Label>
              <Input id="cvv" placeholder="123" defaultValue="123" />
            </div>
          </div>
        </div>

        <Button variant="hero" size="lg" onClick={pay} disabled={busy}>
          {busy ? (
            <>
              <Loader2 className="h-4 w-4 animate-spin" /> Processing payment…
            </>
          ) : (
            <>Pay {formatNaira(amount)}</>
          )}
        </Button>
        <p className="flex items-center justify-center gap-1.5 text-xs text-muted-foreground">
          <Lock className="h-3 w-3" /> Demo checkout — no real card is charged yet.
        </p>
      </DialogContent>
    </Dialog>
  );
}
