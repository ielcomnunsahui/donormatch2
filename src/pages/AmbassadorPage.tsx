import { useEffect, useMemo, useState } from "react";
import { z } from "zod";
import { toast } from "sonner";
import { Users, MessageCircle, HeartHandshake, Megaphone } from "lucide-react";
import { PageShell } from "@/components/site/SiteHeader";
import { Toaster } from "@/components/ui/sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Checkbox } from "@/components/ui/checkbox";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Card, CardContent } from "@/components/ui/card";
import { StatePicker, LgaPicker, STATE_NAMES } from "@/components/site/LocationPickers";
import { supabase } from "@/integrations/supabase/client";

const bloodGroups = ["A+", "A-", "B+", "B-", "AB+", "AB-", "O+", "O-", "I don't know"];

type Community = { id: string; name: string; kind: string; whatsapp_url: string | null };

const schema = z.object({
  full_name: z.string().trim().min(2, "Full name is required").max(80),
  phone: z.string().trim().min(7, "Valid phone / WhatsApp number required").max(20),
  email: z.string().trim().email("Valid email required").max(160),
  state: z.string().trim().min(2, "Select your state"),
  lga: z.string().trim().min(2, "Select your local government / town"),
  school: z.string().trim().max(160).optional().or(z.literal("")),
  registering_under: z.enum(["campus", "state"]),
  community_id: z.string().uuid("Select your school or state community"),
  blood_group: z.string().min(1, "Select your blood group"),
  donated_before: z.enum(["yes", "no"]),
  willing_to_donate: z.enum(["yes", "no"]),
  last_donation_date: z.string().optional().or(z.literal("")),
  preferred_donation_state: z.string().optional().or(z.literal("")),
  consent: z.literal(true, { errorMap: () => ({ message: "Consent is required to join" }) }),
});

type Result = { ambassador_code: string; community_name: string | null; whatsapp_url: string | null };

export default function AmbassadorPage() {
  const [communities, setCommunities] = useState<Community[]>([]);
  const [under, setUnder] = useState<"campus" | "state">("campus");
  const [communityId, setCommunityId] = useState("");
  const [state, setState] = useState("");
  const [lga, setLga] = useState("");
  const [preferredState, setPreferredState] = useState("");
  const [bloodGroup, setBloodGroup] = useState("");
  const [donatedBefore, setDonatedBefore] = useState("no");
  const [willing, setWilling] = useState("yes");
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<Result | null>(null);

  useEffect(() => {
    supabase
      .from("ambassador_communities")
      .select("id, name, kind, whatsapp_url")
      .eq("active", true)
      .order("name")
      .then(({ data, error }) => {
        if (error) toast.error(error.message);
        setCommunities((data ?? []) as Community[]);
      });
  }, []);

  const options = useMemo(() => communities.filter((c) => c.kind === under), [communities, under]);

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    const parsed = schema.safeParse({
      ...Object.fromEntries(fd.entries()),
      state,
      lga,
      registering_under: under,
      community_id: communityId,
      blood_group: bloodGroup,
      donated_before: donatedBefore,
      willing_to_donate: willing,
      preferred_donation_state: preferredState,
      consent: fd.get("consent") === "on",
    });
    if (!parsed.success) {
      toast.error(parsed.error.issues[0].message);
      return;
    }
    const d = parsed.data;
    setBusy(true);
    const { data, error } = await supabase.rpc("register_ambassador", {
      p_full_name: d.full_name,
      p_phone: d.phone,
      p_email: d.email,
      p_state: d.state,
      p_lga: d.lga,
      p_school: d.school || null,
      p_registering_under: d.registering_under,
      p_community_id: d.community_id,
      p_blood_group: d.blood_group,
      p_donated_before: d.donated_before === "yes",
      p_willing_to_donate: d.willing_to_donate === "yes",
      p_last_donation_date: d.last_donation_date || null,
      p_preferred_donation_state: d.preferred_donation_state || null,
      p_consent: true,
    } as never);
    setBusy(false);
    if (error) {
      toast.error(error.message);
      return;
    }
    const row = (Array.isArray(data) ? data[0] : data) as Result | undefined;
    if (!row) {
      toast.error("Registration could not be completed. Please try again.");
      return;
    }
    setResult(row);
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  return (
    <PageShell>
      <section className="gradient-hero">
        <div className="container mx-auto px-4 py-16 sm:py-20">
          <div className="mx-auto max-w-3xl text-center">
            <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-xl bg-primary/10 text-primary">
              <Megaphone className="h-6 w-6" />
            </div>
            <h1 className="text-3xl sm:text-5xl font-bold tracking-tight">Become a DonorMatch Ambassador</h1>
            <p className="mt-4 text-lg text-muted-foreground">
              One link • All states • All campuses • One DonorMatch community.
            </p>
          </div>
          <div className="mt-12 grid gap-6 md:grid-cols-3">
            {[
              { icon: Users, title: "Lead your campus or state", text: "Represent DonorMatch where you live or study." },
              { icon: MessageCircle, title: "Join your WhatsApp group", text: "Get your community link the moment you register." },
              { icon: HeartHandshake, title: "Save lives nearby", text: "Mobilise donors when an emergency happens close to you." },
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

      <section className="container mx-auto px-4 py-16">
        <div className="mx-auto max-w-2xl">
          {result ? (
            <Card className="border-border/60 shadow-soft">
              <CardContent className="p-8 text-center">
                <h2 className="text-2xl font-bold">You're in! 🎉</h2>
                <p className="mt-2 text-sm text-muted-foreground">Your DonorMatch Ambassador ID</p>
                <p className="mt-1 text-3xl font-bold tracking-widest text-primary">{result.ambassador_code}</p>
                {result.community_name && (
                  <p className="mt-4 text-sm text-muted-foreground">
                    Community: <strong className="text-foreground">{result.community_name}</strong>
                  </p>
                )}
                {result.whatsapp_url ? (
                  <Button asChild variant="hero" size="lg" className="mt-6 w-full sm:w-auto">
                    <a href={result.whatsapp_url} target="_blank" rel="noopener noreferrer">
                      <MessageCircle className="h-4 w-4" /> Join the WhatsApp community
                    </a>
                  </Button>
                ) : (
                  <p className="mt-6 rounded-xl border border-border bg-secondary/40 p-4 text-sm">
                    Your community group link isn't ready yet — we'll send it to you on WhatsApp shortly.
                  </p>
                )}
                <Button variant="ghost" className="mt-4" onClick={() => setResult(null)}>
                  Register someone else
                </Button>
              </CardContent>
            </Card>
          ) : (
            <div className="rounded-2xl border border-border bg-card p-8 shadow-soft">
              <h2 className="text-2xl font-bold">Ambassador & prospective donor registration</h2>
              <p className="text-muted-foreground mt-1 text-sm">
                After you submit, your community WhatsApp link appears right away.
              </p>

              <form onSubmit={handleSubmit} className="mt-6 grid gap-6">
                <Section title="Personal information">
                  <div className="grid gap-4 sm:grid-cols-2">
                    <Field label="Full name" id="full_name">
                      <Input id="full_name" name="full_name" required maxLength={80} />
                    </Field>
                    <Field label="Phone / WhatsApp number" id="phone">
                      <Input id="phone" name="phone" type="tel" required maxLength={20} />
                    </Field>
                    <Field label="Email address" id="email">
                      <Input id="email" name="email" type="email" required maxLength={160} />
                    </Field>
                    <Field label="School / institution (optional)" id="school">
                      <Input id="school" name="school" maxLength={160} placeholder="For campus ambassadors" />
                    </Field>
                    <StatePicker value={state} onChange={(v) => { setState(v); setLga(""); }} />
                    <LgaPicker state={state} value={lga} onChange={setLga} />
                  </div>
                </Section>

                <Section title="Ambassador community">
                  <div className="grid gap-4 sm:grid-cols-2">
                    <Field label="Registering under" id="registering_under">
                      <Select
                        value={under}
                        onValueChange={(v) => { setUnder(v as "campus" | "state"); setCommunityId(""); }}
                      >
                        <SelectTrigger id="registering_under"><SelectValue /></SelectTrigger>
                        <SelectContent>
                          <SelectItem value="campus">Campus</SelectItem>
                          <SelectItem value="state">State</SelectItem>
                        </SelectContent>
                      </Select>
                    </Field>
                    <Field label={under === "campus" ? "Select your school" : "Select your state community"} id="community_id">
                      <Select value={communityId} onValueChange={setCommunityId}>
                        <SelectTrigger id="community_id">
                          <SelectValue placeholder={options.length ? "Select" : "No community listed yet"} />
                        </SelectTrigger>
                        <SelectContent>
                          {options.map((c) => (
                            <SelectItem key={c.id} value={c.id}>{c.name}</SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </Field>
                  </div>
                </Section>

                <Section title="Blood donor information">
                  <div className="grid gap-4 sm:grid-cols-2">
                    <Field label="Blood group" id="blood_group">
                      <Select value={bloodGroup} onValueChange={setBloodGroup}>
                        <SelectTrigger id="blood_group"><SelectValue placeholder="Select" /></SelectTrigger>
                        <SelectContent>
                          {bloodGroups.map((b) => <SelectItem key={b} value={b}>{b}</SelectItem>)}
                        </SelectContent>
                      </Select>
                    </Field>
                    <Field label="Have you donated blood before?" id="donated_before">
                      <Select value={donatedBefore} onValueChange={setDonatedBefore}>
                        <SelectTrigger id="donated_before"><SelectValue /></SelectTrigger>
                        <SelectContent>
                          <SelectItem value="yes">Yes</SelectItem>
                          <SelectItem value="no">No</SelectItem>
                        </SelectContent>
                      </Select>
                    </Field>
                    <Field label="Willing to donate voluntarily when needed?" id="willing_to_donate">
                      <Select value={willing} onValueChange={setWilling}>
                        <SelectTrigger id="willing_to_donate"><SelectValue /></SelectTrigger>
                        <SelectContent>
                          <SelectItem value="yes">Yes</SelectItem>
                          <SelectItem value="no">No</SelectItem>
                        </SelectContent>
                      </Select>
                    </Field>
                    <Field label="Last donation date (if applicable)" id="last_donation_date">
                      <Input id="last_donation_date" name="last_donation_date" type="date" />
                    </Field>
                    <div className="sm:col-span-2">
                      <Field label="Preferred donation location (state)" id="preferred_donation_state">
                        <Select value={preferredState} onValueChange={setPreferredState}>
                          <SelectTrigger id="preferred_donation_state"><SelectValue placeholder="Select state" /></SelectTrigger>
                          <SelectContent className="max-h-72">
                            {STATE_NAMES.map((s) => <SelectItem key={s} value={s}>{s}</SelectItem>)}
                          </SelectContent>
                        </Select>
                      </Field>
                    </div>
                  </div>
                </Section>

                <label className="flex items-start gap-3 rounded-lg border border-border p-4 text-sm text-muted-foreground">
                  <Checkbox name="consent" id="consent" />
                  <span>
                    I consent to joining the DonorMatch Ambassador Community and being contacted regarding Ambassador
                    activities and voluntary blood-donation opportunities.
                  </span>
                </label>

                <div>
                  <Button type="submit" variant="hero" size="lg" disabled={busy} className="w-full sm:w-auto">
                    {busy ? "Submitting…" : "Join the community"}
                  </Button>
                </div>
              </form>
            </div>
          )}
        </div>
      </section>
      <Toaster richColors position="top-center" />
    </PageShell>
  );
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="grid gap-4">
      <h3 className="text-sm font-semibold uppercase tracking-wide text-muted-foreground">{title}</h3>
      {children}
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
