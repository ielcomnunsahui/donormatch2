import { useState } from "react";
import { z } from "zod";
import { toast } from "sonner";
import { HandHeart, BellRing, Gift, MapPin } from "lucide-react";
import { PageShell } from "@/components/site/SiteHeader";
import { Toaster } from "@/components/ui/sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Checkbox } from "@/components/ui/checkbox";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Card, CardContent } from "@/components/ui/card";
import { SuccessState } from "@/components/site/SuccessState";
import { StatePicker, LgaPicker } from "@/components/site/LocationPickers";
import { supabase } from "@/integrations/supabase/client";

const bloodTypes = ["A+", "A-", "B+", "B-", "AB+", "AB-", "O+", "O-"];

const schema = z.object({
  full_name: z.string().trim().min(2, "Full name is required").max(80),
  phone: z.string().trim().min(7, "Valid phone required").max(20),
  email: z.string().trim().email("Valid email required").max(160),
  gender: z.string().min(1, "Select gender"),
  blood_type: z.string().min(1, "Select blood type"),
  state: z.string().trim().min(2, "Select your state"),
  lga: z.string().trim().min(2, "Select your local government / town"),
  address: z.string().trim().max(200).optional().or(z.literal("")),
  last_donation_date: z.string().optional().or(z.literal("")),
  availability: z.string().min(1, "Select availability"),
  consent: z.literal(true, { errorMap: () => ({ message: "Consent is required" }) }),
});

export default function DonorPage() {
  const [submitting, setSubmitting] = useState(false);
  const [done, setDone] = useState(false);
  const [state, setState] = useState("");
  const [lga, setLga] = useState("");
  const [coords, setCoords] = useState<{ lat: number; lng: number } | null>(null);
  const [locating, setLocating] = useState(false);
  const [donorCode, setDonorCode] = useState<string | null>(null);

  function useMyLocation() {
    if (!navigator.geolocation) {
      toast.error("Your browser cannot share a location");
      return;
    }
    setLocating(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setCoords({ lat: pos.coords.latitude, lng: pos.coords.longitude });
        setLocating(false);
        toast.success("Location added — we can match you to nearby emergencies");
      },
      () => {
        setLocating(false);
        toast.error("We could not read your location. We'll use your state and area instead.");
      },
      { enableHighAccuracy: true, timeout: 10000 },
    );
  }

  async function resolveCoords(stateName: string, lgaName: string) {
    try {
      const res = await fetch(
        `https://nominatim.openstreetmap.org/search?format=json&limit=1&country=Nigeria&state=${encodeURIComponent(
          stateName,
        )}&city=${encodeURIComponent(lgaName)}`,
      );
      const rows = (await res.json()) as Array<{ lat: string; lon: string }>;
      if (!rows?.length) return null;
      return { lat: Number(rows[0].lat), lng: Number(rows[0].lon) };
    } catch {
      return null;
    }
  }

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    const data = {
      ...Object.fromEntries(fd.entries()),
      consent: fd.get("consent") === "on",
      state,
      lga,
    };
    const parsed = schema.safeParse(data);
    if (!parsed.success) {
      toast.error(parsed.error.issues[0].message);
      return;
    }
    setSubmitting(true);
    const point = coords ?? (await resolveCoords(parsed.data.state, parsed.data.lga));
    const payload = {
      full_name: parsed.data.full_name,
      phone: parsed.data.phone,
      email: parsed.data.email,
      gender: parsed.data.gender,
      address: parsed.data.address || null,
      blood_type: parsed.data.blood_type,
      availability: parsed.data.availability,
      consent: true,
      city: `${parsed.data.lga}, ${parsed.data.state}`,
      latitude: point?.lat ?? null,
      longitude: point?.lng ?? null,
      last_donation_date: parsed.data.last_donation_date || null,
    };
    const { data: code, error } = await supabase.rpc("register_donor", {
      p_full_name: payload.full_name,
      p_phone: payload.phone,
      p_email: payload.email,
      p_gender: payload.gender,
      p_address: payload.address,
      p_blood_type: payload.blood_type,
      p_availability: payload.availability,
      p_city: payload.city,
      p_latitude: payload.latitude,
      p_longitude: payload.longitude,
      p_last_donation_date: payload.last_donation_date,
    } as never);
    setSubmitting(false);
    if (error) {
      toast.error(error.message);
      return;
    }
    setDonorCode(code as string | null);
    setDone(true);
  }

  return (
    <PageShell>
      <section className="gradient-hero">
        <div className="container mx-auto px-4 py-16 sm:py-20" id="register">
          <div className="mx-auto max-w-3xl text-center">
            <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-xl bg-primary/10 text-primary">
              <HandHeart className="h-6 w-6" />
            </div>
            <h1 className="text-3xl sm:text-5xl font-bold tracking-tight">Become a donor</h1>
            <p className="mt-4 text-lg text-muted-foreground">
              Join thousands of donors saving lives across Nigeria. We only contact you when you're truly needed.
            </p>
          </div>

          <div className="mt-12 grid lg:grid-cols-3 gap-6">
            {[
              { icon: HandHeart, title: "1. Register", text: "Tell us your blood type and area." },
              { icon: BellRing, title: "2. Get matched alerts", text: "We notify you only when you're a match nearby." },
              { icon: Gift, title: "3. Receive impact", text: "Get a thank-you message after your donation saves a life." },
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
        {done ? (
          <div className="mx-auto max-w-2xl">
            <SuccessState
              title="Welcome to the network!"
              message="You're now part of the DonorMatch.ng community. We'll reach out when there's a matched request nearby."
              onReset={() => {
                setDone(false);
                setDonorCode(null);
              }}
              resetLabel="Register someone else"
            />
            {donorCode && (
              <Card className="mt-6 border-border/60 shadow-soft">
                <CardContent className="p-6 text-center">
                  <p className="text-sm text-muted-foreground">Your DonorMatch ID</p>
                  <p className="mt-2 text-3xl font-bold tracking-widest text-primary">{donorCode}</p>
                  <p className="mt-2 text-sm text-muted-foreground">
                    Keep this ID — quote it whenever you contact us or arrive at a donation centre.
                  </p>
                  <Button asChild variant="outline" className="mt-4">
                    <a href="/donor/dashboard">Open my donor dashboard</a>
                  </Button>
                </CardContent>
              </Card>
            )}
          </div>
        ) : (
          <div className="mx-auto max-w-2xl rounded-2xl border border-border bg-card p-8 shadow-soft">
            <h2 className="text-2xl font-bold">Donor registration</h2>
            <p className="text-muted-foreground mt-1">Your data stays private and is only used for blood matching.</p>
            <form onSubmit={handleSubmit} className="mt-6 grid gap-4 sm:grid-cols-2">
              <Field label="Full name" id="full_name"><Input id="full_name" name="full_name" required maxLength={80} /></Field>
              <Field label="Phone number" id="phone"><Input id="phone" name="phone" type="tel" required maxLength={20} /></Field>
              <Field label="Email address" id="email">
                <Input id="email" name="email" type="email" required maxLength={160} />
              </Field>
              <Field label="Gender" id="gender">
                <Select name="gender" required>
                  <SelectTrigger><SelectValue placeholder="Select" /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="female">Female</SelectItem>
                    <SelectItem value="male">Male</SelectItem>
                    <SelectItem value="other">Prefer not to say</SelectItem>
                  </SelectContent>
                </Select>
              </Field>
              <Field label="Blood type" id="blood_type">
                <Select name="blood_type" required>
                  <SelectTrigger><SelectValue placeholder="Select" /></SelectTrigger>
                  <SelectContent>{bloodTypes.map((b) => <SelectItem key={b} value={b}>{b}</SelectItem>)}</SelectContent>
                </Select>
              </Field>
              <Field label="Availability" id="availability">
                <Select name="availability" required>
                  <SelectTrigger><SelectValue placeholder="Select" /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="available">Available now</SelectItem>
                    <SelectItem value="weekends">Weekends only</SelectItem>
                    <SelectItem value="emergencies">Emergencies only</SelectItem>
                  </SelectContent>
                </Select>
              </Field>
              <div className="sm:col-span-2 grid gap-4 sm:grid-cols-2">
                <StatePicker value={state} onChange={(v) => { setState(v); setLga(""); }} />
                <LgaPicker state={state} value={lga} onChange={setLga} />
              </div>
              <Field label="Street address (optional)" id="address">
                <Input id="address" name="address" maxLength={200} placeholder="House number and street" />
              </Field>
              <Field label="Last donation date (optional)" id="last_donation_date">
                <Input id="last_donation_date" name="last_donation_date" type="date" />
              </Field>
              <div className="sm:col-span-2 flex flex-wrap items-center gap-3 rounded-lg border border-border p-4">
                <Button type="button" variant="outline" size="sm" onClick={useMyLocation} disabled={locating}>
                  <MapPin className="h-4 w-4" /> {locating ? "Getting location…" : "Use my location"}
                </Button>
                <span className="text-sm text-muted-foreground">
                  {coords
                    ? "Location added — you'll be matched to the closest emergencies."
                    : "Optional. Helps us alert you only for emergencies near you."}
                </span>
              </div>
              <label className="sm:col-span-2 flex items-start gap-3 text-sm text-muted-foreground rounded-lg border border-border p-4">
                <Checkbox name="consent" id="consent" />
                <span>I consent to being contacted by DonorMatch.ng for matched blood requests in my area. My data will be kept private.</span>
              </label>
              <div className="sm:col-span-2 pt-2">
                <Button type="submit" variant="hero" size="lg" disabled={submitting} className="w-full sm:w-auto">
                  {submitting ? "Registering…" : "Register as donor"}
                </Button>
              </div>
            </form>
          </div>
        )}
      </section>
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
