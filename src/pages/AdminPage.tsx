import { useEffect, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { toast } from "sonner";
import { ShieldCheck, LogOut, Droplet, HandHeart, Building2, RefreshCw, Send } from "lucide-react";
import { callFunction } from "@/lib/api";
import { PageShell } from "@/components/site/SiteHeader";
import { BrandLogo } from "@/components/site/BrandLogo";
import { NewsAdmin } from "@/components/site/NewsAdmin";
import { AmbassadorAdmin } from "@/components/site/AmbassadorAdmin";
import { DonationAppointmentsAdmin } from "@/components/site/DonationAppointmentsAdmin";
import { DonationCentresAdmin } from "@/components/site/DonationCentresAdmin";
import { IntegrationSettings } from "@/components/site/IntegrationSettings";
import { MatchCandidates } from "@/components/site/MatchCandidates";
import { Toaster } from "@/components/ui/sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Badge } from "@/components/ui/badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { supabase } from "@/integrations/supabase/client";
import type { Session } from "@supabase/supabase-js";

export default function AdminPage() {
  const [session, setSession] = useState<Session | null>(null);
  const [isAdmin, setIsAdmin] = useState(false);
  const [checking, setChecking] = useState(true);

  useEffect(() => {
    let active = true;

    async function resolve(next: Session | null) {
      if (!active) return;
      setSession(next);
      if (!next) {
        setIsAdmin(false);
        setChecking(false);
        return;
      }
      const { data, error } = await supabase
        .from("user_roles")
        .select("role")
        .eq("user_id", next.user.id)
        .eq("role", "admin")
        .maybeSingle();
      if (!active) return;
      if (error) toast.error(error.message);
      setIsAdmin(!!data);
      setChecking(false);
    }

    const { data: sub } = supabase.auth.onAuthStateChange((_e, s) => {
      setChecking(true);
      void resolve(s);
    });
    supabase.auth.getSession().then(({ data }) => resolve(data.session));

    return () => {
      active = false;
      sub.subscription.unsubscribe();
    };
  }, []);

  return (
    <PageShell>
      <Toaster richColors position="top-center" />
      {checking ? (
        <div className="container mx-auto px-4 py-20 text-center text-muted-foreground">Loading…</div>
      ) : !session ? (
        <LoginCard />
      ) : isAdmin ? (
        <Dashboard onLogout={() => supabase.auth.signOut()} />
      ) : (
        <NoAccessCard onLogout={() => supabase.auth.signOut()} email={session.user.email ?? ""} />
      )}
    </PageShell>
  );
}

function NoAccessCard({ onLogout, email }: { onLogout: () => void; email: string }) {
  return (
    <section className="container mx-auto px-4 py-20">
      <div className="mx-auto max-w-md rounded-2xl border border-border bg-card p-8 text-center shadow-soft">
        <span className="mx-auto grid h-12 w-12 place-items-center rounded-xl bg-destructive/10 text-destructive">
          <ShieldCheck className="h-6 w-6" />
        </span>
        <h1 className="mt-4 text-2xl font-bold">No admin access</h1>
        <p className="mt-2 text-sm text-muted-foreground">
          {email} is signed in, but this account has not been granted the admin role. Ask an existing
          admin to grant access.
        </p>
        <Button variant="outline" className="mt-6" onClick={onLogout}>
          <LogOut className="h-4 w-4" /> Sign out
        </Button>
      </div>
    </section>
  );
}

function LoginCard() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);

  async function handleLogin(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    const { error } = await supabase.auth.signInWithPassword({ email, password });
    setBusy(false);
    if (error) toast.error(error.message);
  }

  return (
    <section className="container mx-auto px-4 py-20">
      <div className="mx-auto max-w-md rounded-2xl border border-border bg-card p-8 shadow-soft">
        <div className="mb-5">
          <BrandLogo size="sm" />
        </div>
        <div className="mb-6 flex items-center gap-3">
          <span className="grid h-10 w-10 place-items-center rounded-xl bg-primary/10 text-primary">
            <ShieldCheck className="h-5 w-5" />
          </span>
          <div>
            <h1 className="text-2xl font-bold">Admin login</h1>
            <p className="text-sm text-muted-foreground">Restricted to authorized staff.</p>
          </div>
        </div>
        <form onSubmit={handleLogin} className="grid gap-4">
          <div className="grid gap-2">
            <Label htmlFor="email">Email</Label>
            <Input id="email" type="email" value={email} onChange={(e) => setEmail(e.target.value)} required />
          </div>
          <div className="grid gap-2">
            <Label htmlFor="password">Password</Label>
            <Input id="password" type="password" value={password} onChange={(e) => setPassword(e.target.value)} required />
          </div>
          <Button type="submit" variant="hero" disabled={busy}>
            {busy ? "Signing in…" : "Sign in"}
          </Button>
          <p className="text-xs text-muted-foreground text-center">
            Admin accounts are provisioned manually. Contact your administrator if you need access.
          </p>
        </form>
      </div>
    </section>
  );
}

type BloodRequest = {
  id: string; hospital_name: string; contact_person: string; phone: string; location: string;
  blood_type: string; units: number; urgency: string; status: string; payment_status: string;
  state: string | null; lga: string | null; created_at: string;
  n8n_status: string | null; n8n_sent_at: string | null; n8n_matched_count: number | null;
  n8n_error: string | null;
};
type DonorRegistration = {
  id: string; full_name: string; phone: string; blood_type: string; city: string;
  availability: string; last_donation_date: string | null; created_at: string;
  email: string | null; gender: string | null; donor_code: string | null;
};
type PartnerInquiry = {
  id: string; organization: string; contact_person: string; email: string; phone: string;
  partnership_type: string; message: string | null; created_at: string;
};
type Institution = {
  id: string; institution_name: string; institution_type: string; contact_person: string; email: string;
  phone: string; state: string; lga: string; status: string; trial_ends_at: string | null;
  next_billing_at: string | null; monthly_fee_ngn: number; access_code: string; created_at: string;
};
type Payment = {
  id: string; purpose: string; reference: string; amount_ngn: number; status: string;
  payer_name: string | null; payer_contact: string | null; created_at: string;
};

function Dashboard({ onLogout }: { onLogout: () => void }) {
  const [searchParams, setSearchParams] = useSearchParams();
  const activeTab = searchParams.get("tab") || "requests";
  const [requests, setRequests] = useState<BloodRequest[]>([]);
  const [donors, setDonors] = useState<DonorRegistration[]>([]);
  const [partners, setPartners] = useState<PartnerInquiry[]>([]);
  const [institutions, setInstitutions] = useState<Institution[]>([]);
  const [payments, setPayments] = useState<Payment[]>([]);
  const [loading, setLoading] = useState(true);
  const [resending, setResending] = useState<string | null>(null);

  async function load() {
    setLoading(true);
    const [r, d, p, i, pay] = await Promise.all([
      supabase.from("blood_requests").select("*").order("created_at", { ascending: false }),
      supabase.from("donor_registrations").select("*").order("created_at", { ascending: false }),
      supabase.from("partner_inquiries").select("*").order("created_at", { ascending: false }),
      supabase.from("institution_accounts").select("*").order("created_at", { ascending: false }),
      supabase.from("payments").select("*").order("created_at", { ascending: false }),
    ]);
    for (const res of [r, d, p, i, pay]) if (res.error) toast.error(res.error.message);
    setRequests((r.data ?? []) as BloodRequest[]);
    setDonors((d.data ?? []) as DonorRegistration[]);
    setPartners((p.data ?? []) as PartnerInquiry[]);
    setInstitutions((i.data ?? []) as Institution[]);
    setPayments((pay.data ?? []) as Payment[]);
    setLoading(false);
  }

  useEffect(() => { load(); }, []);

  async function resendAlert(id: string) {
    setResending(id);
    try {
      const res = await callFunction<{ status: string; matched_donors: number | null }>("n8n-emergency", {
        action: "retry",
        request_id: id,
      });
      toast.success(
        res.matched_donors === null
          ? "Emergency alert sent to the matching workflow"
          : `Emergency alert sent — ${res.matched_donors} donors contacted`,
      );
      await load();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "The alert could not be sent");
    } finally {
      setResending(null);
    }
  }

  async function updateStatus(id: string, status: string) {
    const { error } = await supabase.from("blood_requests").update({ status }).eq("id", id);
    if (error) return toast.error(error.message);
    toast.success("Status updated");
    setRequests((prev) => prev.map((r) => (r.id === id ? { ...r, status } : r)));
  }

  return (
    <section className="container mx-auto px-4 py-12">
      <div className="flex flex-wrap items-center justify-between gap-4 mb-8">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Admin dashboard</h1>
          <p className="text-muted-foreground">Submissions from across the platform.</p>
        </div>
        <div className="flex gap-2">
          <Button variant="outline" onClick={load}><RefreshCw className="h-4 w-4" /> Refresh</Button>
          <Button variant="ghost" onClick={onLogout}><LogOut className="h-4 w-4" /> Logout</Button>
        </div>
      </div>

      <div className="grid sm:grid-cols-3 lg:grid-cols-5 gap-4 mb-8">
        <Stat icon={Droplet} label="Blood requests" value={requests.length} />
        <Stat icon={HandHeart} label="Registered donors" value={donors.length} />
        <Stat icon={Building2} label="Partner inquiries" value={partners.length} />
        <Stat icon={Building2} label="Institutions" value={institutions.length} />
        <Stat
          icon={Droplet}
          label="Revenue collected (₦)"
          value={payments.filter((p) => p.status === "succeeded").reduce((sum, p) => sum + p.amount_ngn, 0)}
        />
      </div>

      <Tabs
        value={activeTab}
        onValueChange={(next) => {
          const params = new URLSearchParams(searchParams);
          params.set("tab", next);
          setSearchParams(params, { replace: true });
        }}
      >
        <TabsList className="flex-wrap h-auto">
          <TabsTrigger value="requests">Blood Requests</TabsTrigger>
          <TabsTrigger value="donations">Donations</TabsTrigger>
          <TabsTrigger value="centres">Blood Banks</TabsTrigger>
          <TabsTrigger value="donors">Donors</TabsTrigger>
          <TabsTrigger value="institutions">Institutions</TabsTrigger>
          <TabsTrigger value="payments">Payments</TabsTrigger>
          <TabsTrigger value="partners">Partners</TabsTrigger>
          <TabsTrigger value="ambassadors">Ambassadors</TabsTrigger>
          <TabsTrigger value="newsroom">Newsroom</TabsTrigger>
          <TabsTrigger value="settings">Settings</TabsTrigger>
        </TabsList>

        <TabsContent value="donations" className="mt-6">
          <DonationAppointmentsAdmin />
        </TabsContent>
        <TabsContent value="centres" className="mt-6">
          <DonationCentresAdmin />
        </TabsContent>

        <TabsContent value="requests" className="mt-6">
          {loading ? <Empty text="Loading…" /> : requests.length === 0 ? <Empty text="No blood requests yet." /> : (
            <div className="grid gap-3">
              {requests.map((r) => (
                <Card key={r.id} className="border-border/60">
                  <CardContent className="p-5 grid sm:grid-cols-[1fr_auto] gap-4 items-start">
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-semibold">{r.hospital_name}</span>
                        <Badge variant="secondary">{r.blood_type}</Badge>
                        <Badge>{r.units} units</Badge>
                        <UrgencyBadge urgency={r.urgency} />
                      </div>
                      <div className="text-sm text-muted-foreground mt-2">
                        {r.contact_person} · {r.phone} · {r.location}
                      </div>
                      <div className="text-xs text-muted-foreground mt-1">{new Date(r.created_at).toLocaleString()}</div>
                      <div className="mt-3 flex flex-wrap items-center gap-2 text-xs">
                        <Badge
                          variant={r.n8n_status === "sent" ? "default" : r.n8n_status === "failed" ? "destructive" : "outline"}
                        >
                          {r.n8n_status === "sent"
                            ? "Donor alert sent"
                            : r.n8n_status === "failed"
                              ? "Donor alert failed"
                              : "Donor alert not sent"}
                        </Badge>
                        {r.n8n_sent_at && (
                          <span className="text-muted-foreground">{new Date(r.n8n_sent_at).toLocaleString()}</span>
                        )}
                        {typeof r.n8n_matched_count === "number" && (
                          <span className="text-muted-foreground">{r.n8n_matched_count} donors contacted</span>
                        )}
                      </div>
                      {r.n8n_error && <p className="mt-1 text-xs text-destructive">{r.n8n_error}</p>}
                      <MatchCandidates request={{
                        id: r.id,
                        payment_status: r.payment_status,
                        blood_type: r.blood_type,
                        state: r.state,
                        lga: r.lga,
                      }} />
                    </div>
                    <div className="grid gap-2 justify-items-stretch">
                      <Select value={r.status} onValueChange={(v) => updateStatus(r.id, v)}>
                        <SelectTrigger className="w-40"><SelectValue /></SelectTrigger>
                        <SelectContent>
                          <SelectItem value="pending">Pending</SelectItem>
                          <SelectItem value="matched">Matched</SelectItem>
                          <SelectItem value="fulfilled">Fulfilled</SelectItem>
                          <SelectItem value="cancelled">Cancelled</SelectItem>
                        </SelectContent>
                      </Select>
                      <Button
                        variant="outline"
                        size="sm"
                        disabled={resending === r.id}
                        onClick={() => resendAlert(r.id)}
                      >
                        <Send className="h-4 w-4" /> {resending === r.id ? "Sending…" : "Resend alert"}
                      </Button>
                    </div>
                  </CardContent>
                </Card>
              ))}
            </div>
          )}
        </TabsContent>

        <TabsContent value="donors" className="mt-6">
          {loading ? <Empty text="Loading…" /> : donors.length === 0 ? <Empty text="No donor registrations yet." /> : (
            <div className="grid gap-3">
              {donors.map((d) => (
                <Card key={d.id} className="border-border/60">
                  <CardContent className="p-5">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-semibold">{d.full_name}</span>
                      {d.donor_code && <Badge variant="outline" className="font-mono">{d.donor_code}</Badge>}
                      <Badge variant="secondary">{d.blood_type}</Badge>
                      <Badge>{d.availability}</Badge>
                    </div>
                    <div className="text-sm text-muted-foreground mt-2">
                      {d.phone}
                      {d.email && ` · ${d.email}`} · {d.city}
                      {d.gender && ` · ${d.gender}`}
                      {d.last_donation_date && ` · Last donated ${d.last_donation_date}`}
                    </div>
                    <div className="text-xs text-muted-foreground mt-1">{new Date(d.created_at).toLocaleString()}</div>
                  </CardContent>
                </Card>
              ))}
            </div>
          )}
        </TabsContent>

        <TabsContent value="partners" className="mt-6">
          {loading ? <Empty text="Loading…" /> : partners.length === 0 ? <Empty text="No partner inquiries yet." /> : (
            <div className="grid gap-3">
              {partners.map((p) => (
                <Card key={p.id} className="border-border/60">
                  <CardContent className="p-5">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-semibold">{p.organization}</span>
                      <Badge variant="secondary">{p.partnership_type}</Badge>
                    </div>
                    <div className="text-sm text-muted-foreground mt-2">
                      {p.contact_person} · {p.email} · {p.phone}
                    </div>
                    {p.message && <p className="mt-3 text-sm">{p.message}</p>}
                    <div className="text-xs text-muted-foreground mt-2">{new Date(p.created_at).toLocaleString()}</div>
                  </CardContent>
                </Card>
              ))}
            </div>
          )}
        </TabsContent>

        <TabsContent value="institutions" className="mt-6">
          {loading ? <Empty text="Loading…" /> : institutions.length === 0 ? <Empty text="No institution registrations yet." /> : (
            <div className="grid gap-3">
              {institutions.map((i) => (
                <Card key={i.id} className="border-border/60">
                  <CardContent className="p-5">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-semibold">{i.institution_name}</span>
                      <Badge variant="secondary" className="capitalize">{i.institution_type.replace("_", " ")}</Badge>
                      <Badge className="capitalize">{i.status === "trial" ? "free trial" : i.status}</Badge>
                      <Badge variant="outline" className="font-mono">{i.access_code}</Badge>
                    </div>
                    <div className="text-sm text-muted-foreground mt-2">
                      {i.contact_person} · {i.email} · {i.phone} · {i.lga}, {i.state}
                    </div>
                    <div className="text-sm mt-2">
                      Trial ends {i.trial_ends_at ? new Date(i.trial_ends_at).toLocaleDateString() : "—"} · Next billing{" "}
                      {i.next_billing_at ? new Date(i.next_billing_at).toLocaleDateString() : "—"} · ₦
                      {i.monthly_fee_ngn.toLocaleString()}/month
                    </div>
                    <div className="text-xs text-muted-foreground mt-1">{new Date(i.created_at).toLocaleString()}</div>
                  </CardContent>
                </Card>
              ))}
            </div>
          )}
        </TabsContent>

        <TabsContent value="payments" className="mt-6">
          {loading ? <Empty text="Loading…" /> : payments.length === 0 ? <Empty text="No payments yet." /> : (
            <div className="grid gap-3">
              {payments.map((p) => (
                <Card key={p.id} className="border-border/60">
                  <CardContent className="p-5 flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-semibold">₦{p.amount_ngn.toLocaleString()}</span>
                        <Badge variant="secondary">
                          {p.purpose === "blood_request" ? "Blood request fee" : "Monthly subscription"}
                        </Badge>
                        <Badge className={p.status === "succeeded" ? "bg-emerald-600 text-white" : ""}>{p.status}</Badge>
                      </div>
                      <div className="text-sm text-muted-foreground mt-2">
                        {p.payer_name} {p.payer_contact && `· ${p.payer_contact}`}
                      </div>
                      <div className="text-xs text-muted-foreground mt-1">{new Date(p.created_at).toLocaleString()}</div>
                    </div>
                    <span className="font-mono text-xs text-muted-foreground">{p.reference}</span>
                  </CardContent>
                </Card>
              ))}
            </div>
          )}
        </TabsContent>
        <TabsContent value="ambassadors" className="mt-6">
          <AmbassadorAdmin />
        </TabsContent>
        <TabsContent value="newsroom" className="mt-6">
          <NewsAdmin />
        </TabsContent>
        <TabsContent value="settings" className="mt-6">
          <IntegrationSettings />
        </TabsContent>
      </Tabs>
    </section>
  );
}

function Stat({ icon: Icon, label, value }: { icon: React.ComponentType<{ className?: string }>; label: string; value: number }) {
  return (
    <Card className="border-border/60 shadow-soft">
      <CardContent className="p-5 flex items-center gap-4">
        <span className="grid h-12 w-12 place-items-center rounded-xl bg-primary/10 text-primary">
          <Icon className="h-5 w-5" />
        </span>
        <div>
          <div className="text-2xl font-bold">{value}</div>
          <div className="text-sm text-muted-foreground">{label}</div>
        </div>
      </CardContent>
    </Card>
  );
}

function UrgencyBadge({ urgency }: { urgency: string }) {
  const map: Record<string, string> = {
    critical: "bg-destructive text-destructive-foreground",
    urgent: "bg-amber-500 text-white",
    standard: "bg-muted text-foreground",
  };
  return <Badge className={map[urgency] ?? ""}>{urgency}</Badge>;
}

function Empty({ text }: { text: string }) {
  return <div className="rounded-xl border border-dashed border-border p-12 text-center text-muted-foreground">{text}</div>;
}
