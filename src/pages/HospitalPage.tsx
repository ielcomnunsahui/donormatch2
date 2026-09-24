import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { z } from "zod";
import { toast } from "sonner";
import { Hospital, ShieldCheck, Clock, MapPin, User, Building2, Sparkles } from "lucide-react";
import { PageShell } from "@/components/site/SiteHeader";
import { Toaster } from "@/components/ui/sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { SuccessState } from "@/components/site/SuccessState";
import { StatePicker, LgaPicker, HospitalPicker } from "@/components/site/LocationPickers";
import { PaymentDialog, formatNaira } from "@/components/site/PaymentDialog";
import { callFunction } from "@/lib/api";

const bloodTypes = ["A+", "A-", "B+", "B-", "AB+", "AB-", "O+", "O-"];
const REQUEST_FEE = 10000;

const schema = z.object({
  requester_type: z.enum(["individual", "hospital"]),
  hospital_name: z.string().trim().min(2, "Select or type the hospital").max(160),
  patient_name: z.string().trim().max(120).optional(),
  contact_person: z.string().trim().min(2, "Contact person is required").max(80),
  phone: z.string().trim().min(7, "Valid phone required").max(20),
  state: z.string().trim().min(2, "Select a state"),
  lga: z.string().trim().min(2, "Select a local government / town"),
  blood_type: z.string().min(1, "Select blood type"),
  units: z.coerce.number().int().min(1, "At least 1 unit").max(100),
  urgency: z.string().min(1, "Select urgency"),
  institution_email: z.string().trim().optional(),
  access_code: z.string().trim().optional(),
});

type CreateResult = {
  request_id: string;
  payment_required: boolean;
  reference?: string;
  amount_ngn?: number;
  matched_donors?: number;
  compatible_types?: string[];
  alert_status?: string | null;
  alert_error?: string | null;
};

export default function HospitalPage() {
  const [requesterType, setRequesterType] = useState<"individual" | "hospital">("individual");
  const [state, setState] = useState("");
  const [lga, setLga] = useState("");
  const [hospitalName, setHospitalName] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [payment, setPayment] = useState<{ requestId: string; reference: string } | null>(null);
  const [result, setResult] = useState<{ matched: number; types: string[]; paid: boolean; alert?: string | null } | null>(
    null,
  );

  useEffect(() => {
    const query = new URLSearchParams(window.location.search);
    const transactionId = query.get("transaction_id");
    const reference = query.get("tx_ref");
    const requestId = window.sessionStorage.getItem("donormatch_request_id");
    if (!transactionId || !reference || !requestId) return;
    window.history.replaceState({}, "", window.location.pathname);
    setSubmitting(true);
    callFunction<{ matched_donors: number; compatible_types: string[]; alert_status?: string | null }>(
      "flutterwave-payment",
      {
        action: "verify",
        transaction_id: transactionId,
        reference,
      },
    )
      .then((res) => {
        setResult({ matched: res.matched_donors, types: res.compatible_types, paid: true, alert: res.alert_status });
        toast.success("Payment verified — matching started");
      })
      .catch((error) => toast.error(error instanceof Error ? error.message : "Payment could not be verified"))
      .finally(() => {
        setSubmitting(false);
        window.sessionStorage.removeItem("donormatch_request_id");
      });
  }, []);

  function reset() {
    setResult(null);
    setPayment(null);
    setHospitalName("");
    setLga("");
    setState("");
  }

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    const parsed = schema.safeParse({
      ...Object.fromEntries(fd.entries()),
      requester_type: requesterType,
      state,
      lga,
      hospital_name: hospitalName,
    });
    if (!parsed.success) {
      toast.error(parsed.error.issues[0].message);
      return;
    }
    if (requesterType === "hospital" && (!parsed.data.institution_email || !parsed.data.access_code)) {
      toast.error("Enter your institution email and access code");
      return;
    }

    setSubmitting(true);
    try {
      const res = await callFunction<CreateResult>("blood-request", { action: "create", ...parsed.data });
      if (res.payment_required && res.reference) {
        setPayment({ requestId: res.request_id, reference: res.reference });
      } else {
        setResult({
          matched: res.matched_donors ?? 0,
          types: res.compatible_types ?? [],
          paid: false,
          alert: res.alert_status,
        });
      }
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Something went wrong");
    } finally {
      setSubmitting(false);
    }
  }

  async function startPayment(email: string) {
    if (!payment) return;
    try {
      const res = await callFunction<{ checkout_url: string }>("flutterwave-payment", {
        action: "initialize",
        reference: payment.reference,
        email,
        redirect_path: "/hospital",
      });
      window.sessionStorage.setItem("donormatch_request_id", payment.requestId);
      window.location.assign(res.checkout_url);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Secure checkout could not be opened");
    }
  }

  return (
    <PageShell>
      <section className="gradient-hero">
        <div className="container mx-auto px-4 py-16 sm:py-20" id="request">
          <div className="mx-auto max-w-3xl text-center">
            <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-xl bg-primary/10 text-primary">
              <Hospital className="h-6 w-6" />
            </div>
            <h1 className="text-3xl sm:text-5xl font-bold tracking-tight">Request blood</h1>
            <p className="mt-4 text-lg text-muted-foreground">
              Individuals and families pay a one-time {formatNaira(REQUEST_FEE)} request fee. Registered hospitals,
              clinics and institutions request under their monthly subscription.
            </p>
          </div>

          <div className="mt-12 grid lg:grid-cols-3 gap-6">
            {[
              { icon: ShieldCheck, title: "1. Fill the request", text: "Blood type, units, urgency, state and area." },
              { icon: MapPin, title: "2. Pay & activate", text: `${formatNaira(REQUEST_FEE)} unlocks geo-matching.` },
              { icon: Clock, title: "3. Track in real time", text: "Nearby compatible donors are alerted instantly." },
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

      <section className="container mx-auto px-4 py-16" id="form">
        {result ? (
          <div className="mx-auto max-w-2xl">
            <SuccessState
              title={result.paid ? "Payment received — matching now" : "Request submitted — matching now"}
              message={`We are alerting ${result.matched} compatible donor${result.matched === 1 ? "" : "s"} near ${
                lga ? `${lga}, ` : ""
              }${state}. You'll get responses by SMS as donors accept.`}
              onReset={reset}
              resetLabel="New request"
            />
            <Card className="mt-6 border-border/60 shadow-soft">
              <CardContent className="p-6">
                <div className="flex items-center gap-2 font-semibold">
                  <Sparkles className="h-4 w-4 text-primary" /> AI matching summary
                </div>
                <div className="mt-3 flex flex-wrap gap-2">
                  {result.types.map((t) => (
                    <Badge key={t} variant="secondary">
                      {t}
                    </Badge>
                  ))}
                </div>
                <p className="mt-3 text-sm text-muted-foreground">
                  Compatible donor blood types being alerted inside your geofence.
                </p>
                {result.alert === "sent" && (
                  <p className="mt-2 text-sm text-emerald-600">Nearby donors have been contacted by email.</p>
                )}
                {result.alert && result.alert !== "sent" && (
                  <p className="mt-2 text-sm text-muted-foreground">
                    Our team is finalising your donor alerts and will follow up shortly.
                  </p>
                )}
              </CardContent>
            </Card>
          </div>
        ) : (
          <div className="mx-auto max-w-2xl rounded-2xl border border-border bg-card p-8 shadow-soft">
            <h2 className="text-2xl font-bold">Blood request form</h2>
            <p className="text-muted-foreground mt-1">All fields are required unless marked optional.</p>

            <div className="mt-6 grid grid-cols-2 gap-3">
              {[
                { key: "individual", icon: User, label: "Individual / family", note: `${formatNaira(REQUEST_FEE)} per request` },
                { key: "hospital", icon: Building2, label: "Hospital / institution", note: "Covered by subscription" },
              ].map((opt) => (
                <button
                  key={opt.key}
                  type="button"
                  onClick={() => setRequesterType(opt.key as "individual" | "hospital")}
                  className={`rounded-xl border p-4 text-left transition-colors ${
                    requesterType === opt.key
                      ? "border-primary bg-primary/5"
                      : "border-border hover:border-primary/40"
                  }`}
                >
                  <opt.icon className="h-5 w-5 text-primary" />
                  <div className="mt-2 text-sm font-semibold">{opt.label}</div>
                  <div className="text-xs text-muted-foreground">{opt.note}</div>
                </button>
              ))}
            </div>

            <form onSubmit={handleSubmit} className="mt-6 grid gap-4 sm:grid-cols-2">
              <div className="sm:col-span-2 grid gap-4 sm:grid-cols-2">
                <StatePicker
                  value={state}
                  onChange={(v) => {
                    setState(v);
                    setLga("");
                    setHospitalName("");
                  }}
                />
                <LgaPicker
                  state={state}
                  value={lga}
                  onChange={(v) => {
                    setLga(v);
                    setHospitalName("");
                  }}
                />
              </div>
              <div className="sm:col-span-2">
                <HospitalPicker state={state} lga={lga} value={hospitalName} onChange={setHospitalName} />
              </div>
              <Field label="Contact person" id="contact_person">
                <Input id="contact_person" name="contact_person" required maxLength={80} />
              </Field>
              <Field label="Phone number" id="phone">
                <Input id="phone" name="phone" type="tel" required maxLength={20} />
              </Field>
              <Field label="Patient name (optional)" id="patient_name">
                <Input id="patient_name" name="patient_name" maxLength={120} />
              </Field>
              <Field label="Blood type needed" id="blood_type">
                <Select name="blood_type" required>
                  <SelectTrigger><SelectValue placeholder="Select blood type" /></SelectTrigger>
                  <SelectContent>{bloodTypes.map((b) => <SelectItem key={b} value={b}>{b}</SelectItem>)}</SelectContent>
                </Select>
              </Field>
              <Field label="Units needed" id="units">
                <Input id="units" name="units" type="number" min={1} max={100} required />
              </Field>
              <Field label="Urgency level" id="urgency">
                <Select name="urgency" required>
                  <SelectTrigger><SelectValue placeholder="Select urgency" /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="critical">Critical — within 1 hour</SelectItem>
                    <SelectItem value="urgent">Urgent — within 6 hours</SelectItem>
                    <SelectItem value="standard">Standard — within 24 hours</SelectItem>
                  </SelectContent>
                </Select>
              </Field>

              {requesterType === "hospital" && (
                <div className="sm:col-span-2 grid gap-4 sm:grid-cols-2 rounded-xl border border-border bg-secondary/40 p-4">
                  <div className="sm:col-span-2 text-sm font-medium">Institution verification</div>
                  <Field label="Institution email" id="institution_email">
                    <Input id="institution_email" name="institution_email" type="email" maxLength={160} />
                  </Field>
                  <Field label="Access code" id="access_code">
                    <Input id="access_code" name="access_code" maxLength={16} placeholder="e.g. 8F2A91C4" />
                  </Field>
                  <p className="sm:col-span-2 text-xs text-muted-foreground">
                    Not registered yet?{" "}
                    <Link to="/institution" className="text-primary underline">
                      Register your hospital or clinic
                    </Link>{" "}
                    to get an access code and a 30-day free trial.
                  </p>
                </div>
              )}

              <div className="sm:col-span-2 pt-2">
                <Button type="submit" variant="hero" size="lg" disabled={submitting} className="w-full sm:w-auto">
                  {submitting
                    ? "Submitting…"
                    : requesterType === "individual"
                      ? `Continue to payment · ${formatNaira(REQUEST_FEE)}`
                      : "Submit request"}
                </Button>
              </div>
            </form>
          </div>
        )}
      </section>

      <PaymentDialog
        open={!!payment}
        onOpenChange={(open) => !open && setPayment(null)}
        amount={REQUEST_FEE}
        reference={payment?.reference}
        title="Pay request fee"
        description="Your request is saved. Complete the one-time fee to start geo-matching with nearby compatible donors."
        onPay={startPayment}
      />
      <Toaster richColors position="top-center" />
    </PageShell>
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
