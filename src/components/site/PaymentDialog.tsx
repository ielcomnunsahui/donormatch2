import { useState } from "react";
import { CreditCard, ExternalLink, Lock, Loader2 } from "lucide-react";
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
  customerEmail,
  onPay,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  amount: number;
  reference?: string;
  title: string;
  description: string;
  customerEmail?: string;
  onPay: (email: string) => Promise<void> | void;
}) {
  const [busy, setBusy] = useState(false);
  const [email, setEmail] = useState(customerEmail ?? "");

  async function pay() {
    if (!email.trim()) return;
    setBusy(true);
    try {
      await onPay(email.trim());
    } finally {
      setBusy(false);
    }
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

        <div className="grid gap-2">
          <Label htmlFor="payment-email">Email for your payment receipt</Label>
          <Input id="payment-email" type="email" value={email} onChange={(event) => setEmail(event.target.value)} required />
        </div>

        <Button variant="hero" size="lg" onClick={pay} disabled={busy || !email.trim()}>
          {busy ? (
            <>
              <Loader2 className="h-4 w-4 animate-spin" /> Opening secure checkout…
            </>
          ) : (
            <>Pay securely with Flutterwave <ExternalLink /></>
          )}
        </Button>
        <p className="flex items-center justify-center gap-1.5 text-xs text-muted-foreground">
          <Lock className="h-3 w-3" /> Card details are entered securely on Flutterwave.
        </p>
      </DialogContent>
    </Dialog>
  );
}
