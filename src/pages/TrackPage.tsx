import { useState } from "react";
import { toast } from "sonner";
import { Search, Activity } from "lucide-react";
import { PageShell } from "@/components/site/SiteHeader";
import { Toaster } from "@/components/ui/sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { supabase } from "@/integrations/supabase/client";

type TrackedRequest = {
  hospital_name: string;
  blood_type: string;
  units: number;
  urgency: string;
  location: string;
  status: string;
  payment_status: string;
  alert_status: string | null;
  alert_sent_at: string | null;
  donors_contacted: number | null;
  created_at: string;
  reference: string | null;
};

export default function TrackPage() {
  const [busy, setBusy] = useState(false);
  const [rows, setRows] = useState<TrackedRequest[] | null>(null);

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const query = String(new FormData(e.currentTarget).get("query") ?? "").trim();
    if (query.length < 5) {
      toast.error("Enter your payment reference or the phone number you used");
      return;
    }
    setBusy(true);
    const { data, error } = await supabase.rpc("track_request", { p_query: query } as never);
    setBusy(false);
    if (error) {
      toast.error(error.message);
      return;
    }
    setRows((data ?? []) as TrackedRequest[]);
  }

  return (
    <PageShell>
      <section className="gradient-hero">
        <div className="container mx-auto px-4 py-16 text-center">
          <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-xl bg-primary/10 text-primary">
            <Activity className="h-6 w-6" />
          </div>
          <h1 className="text-3xl sm:text-5xl font-bold tracking-tight">Track your blood request</h1>
          <p className="mx-auto mt-4 max-w-2xl text-lg text-muted-foreground">
            Enter your payment reference or the phone number you used to see exactly where your request stands.
          </p>
        </div>
      </section>

      <section className="container mx-auto px-4 py-16">
        <div className="mx-auto max-w-2xl grid gap-6">
          <form onSubmit={handleSubmit} className="rounded-2xl border border-border bg-card p-8 shadow-soft grid gap-4">
            <div className="grid gap-2">
              <Label htmlFor="query">Payment reference or phone number</Label>
              <Input id="query" name="query" required maxLength={40} placeholder="DM-XXXXXX-XXXXXX or 0803…" />
            </div>
            <Button type="submit" variant="hero" disabled={busy} className="w-full sm:w-auto">
              <Search className="h-4 w-4" /> {busy ? "Looking up…" : "Track request"}
            </Button>
          </form>

          {rows !== null && rows.length === 0 && (
            <div className="rounded-xl border border-dashed border-border p-12 text-center text-muted-foreground">
              We couldn't find a request with those details. Check the reference or phone number and try again.
            </div>
          )}

          {rows?.map((r, idx) => (
            <Card key={`${r.reference ?? "req"}-${idx}`} className="border-border/60 shadow-soft">
              <CardContent className="p-6 grid gap-3">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-semibold">{r.hospital_name}</span>
                  <Badge variant="secondary">{r.blood_type}</Badge>
                  <Badge>{r.units} units</Badge>
                  <Badge variant="outline" className="capitalize">{r.urgency}</Badge>
                </div>
                <div className="text-sm text-muted-foreground">{r.location}</div>
                <div className="grid gap-3 sm:grid-cols-2">
                  <Info label="Request status" value={r.status.replace("_", " ")} />
                  <Info label="Payment" value={r.payment_status === "paid" ? "Paid" : r.payment_status === "subscription" ? "Covered by subscription" : "Not paid yet"} />
                  <Info
                    label="Donor alert"
                    value={
                      r.alert_status === "sent"
                        ? `Sent ${r.alert_sent_at ? new Date(r.alert_sent_at).toLocaleString() : ""}`
                        : r.alert_status === "failed"
                          ? "Failed — our team is on it"
                          : "Not sent yet"
                    }
                  />
                  <Info
                    label="Donors contacted"
                    value={typeof r.donors_contacted === "number" ? String(r.donors_contacted) : "—"}
                  />
                </div>
                <div className="text-xs text-muted-foreground">
                  Submitted {new Date(r.created_at).toLocaleString()}
                  {r.reference && ` · Reference ${r.reference}`}
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      </section>
      <Toaster richColors position="top-center" />
    </PageShell>
  );
}

function Info({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-xl border border-border bg-secondary/40 p-4">
      <div className="text-xs uppercase tracking-wide text-muted-foreground">{label}</div>
      <div className="mt-1 font-semibold capitalize">{value}</div>
    </div>
  );
}
