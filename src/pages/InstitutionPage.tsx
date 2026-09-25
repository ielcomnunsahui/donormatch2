import { useEffect, useState } from "react";
import { z } from "zod";
import { toast } from "sonner";
import { Building2, Mail, CalendarCheck, Rocket, CreditCard, KeyRound } from "lucide-react";
import { PageShell } from "@/components/site/SiteHeader";
import { Toaster } from "@/components/ui/sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { StatePicker, LgaPicker } from "@/components/site/LocationPickers";
import { PaymentDialog, formatNaira } from "@/components/site/PaymentDialog";
import { callFunction } from "@/lib/api";
import { supabase } from "@/integrations/supabase/client";

const ENTRY_FEE = 100000;

export type Plan = {
  code: string;
  label: string;
  mobilisations: number;
  monthly_fee_ngn: number;
};

function usePlans() {
  const [plans, setPlans] = useState<Plan[]>([]);
  useEffect(() => {
    supabase
      .from("subscription_plans")
      .select("code, label, mobilisations, monthly_fee_ngn")
      .eq("active", true)
      .order("sort_order")
      .then(({ data }) => setPlans((data ?? []) as Plan[]));
  }, []);
  return plans;
}

type Account = {
  id: string;
  institution_name: string;
  institution_type: string;
  contact_person: string;
  email: string;
  state: string;
  lga: string;
  status: string;
  proposal_sent_at: string | null;
  interview_at: string | null;
  trial_started_at: string | null;
  trial_ends_at: string | null;
  next_billing_at: string | null;
  monthly_fee_ngn: number;
  access_code: string;
  institution_code: string | null;
  plan_code?: string | null;
  mobilisations_used?: number | null;
};

const registerSchema = z.object({
  institution_name: z.string().trim().min(2, "Institution name is required").max(160),
  institution_type: z.string().min(1, "Select institution type"),
  contact_person: z.string().trim().min(2, "Contact person is required").max(80),
  email: z.string().trim().email("Valid email required").max(160),
  phone: z.string().trim().min(7, "Valid phone required").max(20),
  state: z.string().trim().min(2, "Select a state"),
  lga: z.string().trim().min(2, "Select a local government / town"),
  address: z.string().trim().max(240).optional(),
  bed_count: z.string().optional(),
  notes: z.string().trim().max(1000).optional(),
});

function daysLeft(dateIso: string | null) {
  if (!dateIso) return 0;
  const ms = new Date(dateIso).getTime() - Date.now();
  return Math.max(0, Math.ceil(ms / 86400000));
}

function fmt(dateIso: string | null) {
  return dateIso ? new Date(dateIso).toLocaleDateString("en-NG", { day: "numeric", month: "long", year: "numeric" }) : "—";
}

export default function InstitutionPage() {
  const [account, setAccount] = useState<Account | null>(null);
  const [emailStatus, setEmailStatus] = useState<string | null>(null);

  useEffect(() => {
    const query = new URLSearchParams(window.location.search);
    const transactionId = query.get("transaction_id");
    const reference = query.get("tx_ref");
    if (!transactionId || !reference) return;
    window.history.replaceState({}, "", window.location.pathname);
    callFunction<{ account: Account }>("flutterwave-payment", {
      action: "verify",
      transaction_id: transactionId,
      reference,
    })
      .then((res) => {
        setAccount(res.account);
        toast.success("Subscription payment verified");
      })
      .catch((error) => toast.error(error instanceof Error ? error.message : "Payment could not be verified"));
  }, []);

  return (
    <PageShell>
      <section className="gradient-hero">
        <div className="container mx-auto px-4 py-16 sm:py-20" id="register">
          <div className="mx-auto max-w-3xl text-center">
            <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-xl bg-primary/10 text-primary">
              <Building2 className="h-6 w-6" />
            </div>
            <h1 className="text-3xl sm:text-5xl font-bold tracking-tight">Hospitals, clinics & institutions</h1>
            <p className="mt-4 text-lg text-muted-foreground">
              Register your facility, receive our proposal documents by email, meet our team, then run a 30-day free
              trial. After the trial, packages start at {formatNaira(ENTRY_FEE)} per month.
            </p>
          </div>

          <div className="mt-12 grid gap-6 md:grid-cols-4">
            {[
              { icon: Building2, title: "1. Register", text: "Tell us about your facility and contact person." },
              { icon: Mail, title: "2. Proposal email", text: "We email your proposal documents immediately." },
              { icon: CalendarCheck, title: "3. Interview", text: "Our team contacts you for a meeting." },
              { icon: Rocket, title: "4. Free month", text: `Then from ${formatNaira(ENTRY_FEE)}/month to continue.` },
            ].map((s) => (
              <Card key={s.title} className="border-border/60 shadow-soft">
                <CardContent className="p-6">
                  <s.icon className="h-5 w-5 text-primary mb-3" />
                  <div className="font-semibold">{s.title}</div>
                  <p className="text-sm text-muted-foreground mt-1">{s.text}</p>
                </CardContent>
              </Card>
            ))}
          </div>
        </div>
      </section>

      <section className="container mx-auto px-4 pt-16" id="packages">
        <div className="mx-auto max-w-3xl text-center">
          <h2 className="text-2xl sm:text-3xl font-bold tracking-tight">Hospital packages</h2>
          <p className="mt-2 text-muted-foreground">
            Every package includes unlimited dashboard access. Donor mobilisations are the emergency alerts we run for
            you each month.
          </p>
        </div>
        <PlanGrid />
      </section>

      <section className="container mx-auto px-4 py-16" id="form">
        <div className="mx-auto max-w-2xl">
          {account ? (
            <AccountPanel account={account} emailStatus={emailStatus} onUpdate={setAccount} />
          ) : (
            <Tabs defaultValue="register">
              <TabsList className="w-full">
                <TabsTrigger value="register" className="flex-1">Register facility</TabsTrigger>
                <TabsTrigger value="status" className="flex-1">Check my status</TabsTrigger>
              </TabsList>
              <TabsContent value="register" className="mt-6">
                <RegisterForm
                  onDone={(a, status) => {
                    setAccount(a);
                    setEmailStatus(status);
                  }}
                />
              </TabsContent>
              <TabsContent value="status" className="mt-6">
                <StatusForm onFound={(a) => setAccount(a)} />
              </TabsContent>
            </Tabs>
          )}
        </div>
      </section>
      <Toaster richColors position="top-center" />
    </PageShell>
  );
}

function PlanGrid({ selected, onSelect }: { selected?: string; onSelect?: (code: string) => void } = {}) {
  const plans = usePlans();
  if (!plans.length) return null;
  return (
    <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
      {plans.map((p) => {
        const active = selected === p.code;
        return (
          <Card
            key={p.code}
            role={onSelect ? "button" : undefined}
            onClick={onSelect ? () => onSelect(p.code) : undefined}
            className={`border-border/60 shadow-soft transition-colors ${
              onSelect ? "cursor-pointer hover:border-primary/60" : ""
            } ${active ? "border-primary ring-1 ring-primary" : ""}`}
          >
            <CardContent className="p-6">
              <div className="font-semibold">{p.label}</div>
              <div className="mt-2 text-2xl font-bold">{formatNaira(p.monthly_fee_ngn)}</div>
              <div className="text-xs text-muted-foreground">per month</div>
              <div className="mt-3 text-sm">{p.mobilisations} donor mobilisations</div>
              {active && <Badge className="mt-3">Selected</Badge>}
            </CardContent>
          </Card>
        );
      })}
    </div>
  );
}

function RegisterForm({ onDone }: { onDone: (account: Account, emailStatus: string) => void }) {
  const [state, setState] = useState("");
  const [lga, setLga] = useState("");
  const [planCode, setPlanCode] = useState("essential");
  const [busy, setBusy] = useState(false);

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    const parsed = registerSchema.safeParse({ ...Object.fromEntries(fd.entries()), state, lga });
    if (!parsed.success) {
      toast.error(parsed.error.issues[0].message);
      return;
    }
    setBusy(true);
    try {
      const res = await callFunction<{ account: Account; email_status: string }>("institution-onboarding", {
        action: "register",
        ...parsed.data,
        plan_code: planCode,
        bed_count: parsed.data.bed_count ? Number(parsed.data.bed_count) : null,
      });
      onDone(res.account, res.email_status);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Registration failed");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="rounded-2xl border border-border bg-card p-8 shadow-soft">
      <h2 className="text-2xl font-bold">Institution registration</h2>
      <p className="text-muted-foreground mt-1">Takes about two minutes. No card required to start.</p>
      <form onSubmit={handleSubmit} className="mt-6 grid gap-4 sm:grid-cols-2">
        <Field label="Institution name" id="institution_name">
          <Input id="institution_name" name="institution_name" required maxLength={160} />
        </Field>
        <Field label="Type" id="institution_type">
          <Select name="institution_type" required>
            <SelectTrigger><SelectValue placeholder="Select" /></SelectTrigger>
            <SelectContent>
              <SelectItem value="hospital">Hospital</SelectItem>
              <SelectItem value="clinic">Clinic</SelectItem>
              <SelectItem value="diagnostic">Diagnostic centre</SelectItem>
              <SelectItem value="blood_bank">Blood bank</SelectItem>
              <SelectItem value="institution">Other institution</SelectItem>
            </SelectContent>
          </Select>
        </Field>
        <Field label="Contact person" id="contact_person">
          <Input id="contact_person" name="contact_person" required maxLength={80} />
        </Field>
        <Field label="Official email" id="email">
          <Input id="email" name="email" type="email" required maxLength={160} />
        </Field>
        <Field label="Phone number" id="phone">
          <Input id="phone" name="phone" type="tel" required maxLength={20} />
        </Field>
        <Field label="Beds (optional)" id="bed_count">
          <Input id="bed_count" name="bed_count" type="number" min={0} max={10000} />
        </Field>
        <div className="sm:col-span-2 grid gap-4 sm:grid-cols-2">
          <StatePicker value={state} onChange={(v) => { setState(v); setLga(""); }} />
          <LgaPicker state={state} value={lga} onChange={setLga} />
        </div>
        <div className="sm:col-span-2">
          <Field label="Street address (optional)" id="address">
            <Input id="address" name="address" maxLength={240} />
          </Field>
        </div>
        <div className="sm:col-span-2">
          <Field label="Anything we should know? (optional)" id="notes">
            <Textarea id="notes" name="notes" rows={4} maxLength={1000} />
          </Field>
        </div>
        <div className="sm:col-span-2">
          <Label>Choose your package (you can change it later)</Label>
          <PlanGrid selected={planCode} onSelect={setPlanCode} />
        </div>
        <div className="sm:col-span-2 pt-2">
          <Button type="submit" variant="hero" size="lg" disabled={busy} className="w-full sm:w-auto">
            {busy ? "Registering…" : "Register & receive proposal"}
          </Button>
        </div>
      </form>
    </div>
  );
}

function StatusForm({ onFound }: { onFound: (account: Account) => void }) {
  const [busy, setBusy] = useState(false);

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    setBusy(true);
    try {
      const res = await callFunction<{ account: Account }>("institution-onboarding", {
        action: "status",
        email: String(fd.get("email") ?? ""),
        access_code: String(fd.get("access_code") ?? "").toUpperCase(),
      });
      onFound(res.account);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Lookup failed");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="rounded-2xl border border-border bg-card p-8 shadow-soft">
      <div className="flex items-center gap-2 text-lg font-semibold">
        <KeyRound className="h-5 w-5 text-primary" /> Institution portal
      </div>
      <p className="text-muted-foreground mt-1 text-sm">
        Use the email you registered with and the access code from your proposal email.
      </p>
      <form onSubmit={handleSubmit} className="mt-6 grid gap-4">
        <Field label="Registered email" id="status_email">
          <Input id="status_email" name="email" type="email" required maxLength={160} />
        </Field>
        <Field label="Access code" id="status_code">
          <Input id="status_code" name="access_code" required maxLength={16} placeholder="e.g. 8F2A91C4" />
        </Field>
        <Button type="submit" variant="hero" disabled={busy}>
          {busy ? "Checking…" : "View my onboarding status"}
        </Button>
      </form>
    </div>
  );
}

function AccountPanel({
  account,
  emailStatus,
  onUpdate,
}: {
  account: Account;
  emailStatus: string | null;
  onUpdate: (a: Account) => void;
}) {
  const [payOpen, setPayOpen] = useState(false);
  const trialDays = daysLeft(account.trial_ends_at);
  const inTrial = account.status === "trial" && trialDays > 0;
  const plans = usePlans();
  const plan = plans.find((p) => p.code === (account.plan_code ?? "essential"));
  const used = account.mobilisations_used ?? 0;
  const remaining = plan ? Math.max(0, plan.mobilisations - used) : null;

  async function pay(email: string) {
    try {
      const pending = await callFunction<{ reference: string }>("institution-onboarding", {
        action: "start-subscription-payment",
        email: account.email,
        access_code: account.access_code,
      });
      const res = await callFunction<{ checkout_url: string }>("flutterwave-payment", {
        action: "initialize",
        reference: pending.reference,
        email,
        redirect_path: "/institution",
      });
      window.location.assign(res.checkout_url);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Secure checkout could not be opened");
    }
  }

  return (
    <div className="grid gap-6">
      <div className="rounded-2xl border border-border bg-card p-8 shadow-soft">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-2xl font-bold">{account.institution_name}</h2>
            <p className="text-muted-foreground text-sm">
              {account.lga}, {account.state} · {account.contact_person}
            </p>
          </div>
          <Badge variant={account.status === "active" ? "default" : "secondary"} className="capitalize">
            {account.status === "trial" ? "Free trial" : account.status}
          </Badge>
        </div>

        <div className="mt-6 grid gap-4 sm:grid-cols-2">
          <Info label="DonorMatch ID" value={account.institution_code ?? "—"} mono />
          <Info label="Access code" value={account.access_code} mono />
          <Info label="Proposal email" value={emailStatus === "sent" ? "Sent to your inbox" : emailStatus === "queued" ? "Queued for delivery" : fmt(account.proposal_sent_at)} />
          <Info label="Free trial ends" value={fmt(account.trial_ends_at)} />
          <Info label="Next billing" value={`${fmt(account.next_billing_at)} · ${formatNaira(account.monthly_fee_ngn)}`} />
          <Info label="Package" value={plan?.label ?? "DonorMatch Essential"} />
          <Info
            label="Donor mobilisations"
            value={plan ? `${used} used of ${plan.mobilisations} this month` : `${used} used`}
          />
        </div>

        {remaining === 0 && (
          <div className="mt-6 rounded-xl border border-destructive/30 bg-destructive/5 p-4 text-sm">
            You've used every donor mobilisation in this package for the month. Contact our team to upgrade and keep
            alerting donors.
          </div>
        )}


        {inTrial && (
          <div className="mt-6 rounded-xl border border-primary/30 bg-primary/5 p-4 text-sm">
            <strong>{trialDays} day{trialDays === 1 ? "" : "s"} left</strong> in your free trial. Our partnerships team
            will contact you shortly to schedule your interview/meeting.
          </div>
        )}

        <div className="mt-6 flex flex-wrap gap-3">
          <Button variant="hero" onClick={() => setPayOpen(true)}>
            <CreditCard className="h-4 w-4" /> Pay {formatNaira(account.monthly_fee_ngn)} monthly
          </Button>
          <Button variant="outline" asChild>
            <a href="/hospital#form">Create a blood request</a>
          </Button>
        </div>
        <p className="mt-3 text-xs text-muted-foreground">
          Keep your access code safe — your team uses it with your email to submit blood requests.
        </p>
      </div>

      <PaymentDialog
        open={payOpen}
        onOpenChange={setPayOpen}
        amount={account.monthly_fee_ngn}
        title="Monthly subscription"
        description="Covers unlimited blood requests, donor matching, dashboard and inventory tracking for 30 days."
        customerEmail={account.email}
        onPay={pay}
      />
    </div>
  );
}

function Info({ label, value, mono }: { label: string; value: string; mono?: boolean }) {
  return (
    <div className="rounded-xl border border-border bg-secondary/40 p-4">
      <div className="text-xs uppercase tracking-wide text-muted-foreground">{label}</div>
      <div className={`mt-1 font-semibold ${mono ? "font-mono" : ""}`}>{value}</div>
    </div>
  );
}

function Field({ id, label, children }: { id: string; label: string; children: React.ReactNode }) {
  return (
    <div className="grid gap-2">
      <Label htmlFor={id}>{label}</Label>
      {children}
    </div>
  );
}
