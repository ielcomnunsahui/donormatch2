import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { z } from "zod";
import { toast } from "sonner";
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  Building2,
  Calendar,
  CheckCircle2,
  Clock,
  Droplet,
  Heart,
  LoaderCircle,
  MapPin,
  Navigation,
  Phone,
  RefreshCw,
  Share2,
  ShieldCheck,
  Sparkles,
} from "lucide-react";
import { PageShell } from "@/components/site/SiteHeader";
import { Toaster } from "@/components/ui/sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Checkbox } from "@/components/ui/checkbox";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { StatePicker } from "@/components/site/LocationPickers";
import { DonationMap } from "@/components/donate/DonationMap";
import { CentreCard } from "@/components/donate/CentreCard";
import { supabase } from "@/integrations/supabase/client";
import { callFunction } from "@/lib/api";
import {
  BLOOD_GROUPS,
  CONSENT_DECLARATION_TEXT,
  DONATION_WINDOW_OPTIONS,
  TIER_META,
  buildDonationGoogleCalendarUrl,
  downloadDonationIcs,
  type DonationCentre,
} from "@/lib/donateTypes";
import { isValidNgPhone, parsePhoneList } from "@/lib/phone";
import {
  findNearestState,
  getTodayWat,
  googleMapsDirectionsUrl,
  haversineKm,
  isWithinNigeriaRadius,
} from "@/data/nigeriaCentroids";

const submitSchema = z.object({
  full_name: z.string().trim().min(2, "Please enter your full name").max(100),
  phone: z
    .string()
    .trim()
    .refine(isValidNgPhone, "Please enter a valid Nigerian phone number (e.g. 0803 123 4567)"),
  email: z.string().trim().email("Please enter a valid email address").max(160),
  sex: z.enum(["male", "female", "other"]).optional(),
  age_confirmed_18_65: z.literal(true, {
    errorMap: () => ({ message: "Please confirm you are between 18 and 65 years old" }),
  }),
  blood_group: z.enum(["A+", "A-", "B+", "B-", "AB+", "AB-", "O+", "O-", "unknown"]),
  last_donation_window: z.enum(["never", "under_3m", "3_to_6m", "over_6m", "not_sure"]),
  state: z.string().trim().min(2, "Please select your state"),
  preferred_centre_name: z.string().trim().min(2, "Please choose or enter a blood donation centre").max(200),
  preferred_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Please pick a preferred donation date"),
  preferred_time: z.enum(["morning", "afternoon"]),
  additional_info: z.string().trim().max(600).optional(),
  consent_accepted: z.literal(true, {
    errorMap: () => ({ message: "Please agree to the consent declaration to continue" }),
  }),
});

interface BookingConfirmation {
  appointment_id: string;
  booking_code: string;
  centre: DonationCentre | null;
  preferred_centre_name: string;
  distance_km: number | null;
  donor_code: string | null;
  email_admin_status: string;
  email_donor_status: string;
  state: string;
  preferred_date: string;
  preferred_time: "morning" | "afternoon";
  full_name: string;
}

const OTHER_CENTRE_ID = "__other__";

export default function DonatePage() {
  const [step, setStep] = useState<1 | 2 | 3>(1);
  const todayWat = useMemo(() => getTodayWat(), []);

  // Step 1: Location, Map, Centre & Date
  const [state, setState] = useState<string>("");
  const [cityFilter, setCityFilter] = useState<string>("all");
  const [centres, setCentres] = useState<DonationCentre[]>([]);
  const [loadingCentres, setLoadingCentres] = useState<boolean>(false);
  const [centresError, setCentresError] = useState<string | null>(null);
  const [selectedCentreId, setSelectedCentreId] = useState<string>("");
  const [customCentreName, setCustomCentreName] = useState<string>("");
  const [preferredDate, setPreferredDate] = useState<string>(todayWat);
  const [preferredTime, setPreferredTime] = useState<"morning" | "afternoon">("morning");

  // Geolocation
  const [userCoords, setUserCoords] = useState<{ lat: number; lng: number } | null>(null);
  const [locating, setLocating] = useState<boolean>(false);
  const [geoNotice, setGeoNotice] = useState<string>("");

  // Step 2: Quick Donor Check
  const [bloodGroup, setBloodGroup] = useState<string>("");
  const [lastWindow, setLastWindow] = useState<string>("");
  const [ageConfirmed, setAgeConfirmed] = useState<boolean>(false);

  // Step 3: Contact & Consent
  const [fullName, setFullName] = useState<string>("");
  const [phone, setPhone] = useState<string>("");
  const [email, setEmail] = useState<string>("");
  const [sex, setSex] = useState<"male" | "female" | "other">("other");
  const [additionalInfo, setAdditionalInfo] = useState<string>("");
  const [joinAlerts, setJoinAlerts] = useState<boolean>(false);
  const [consentAccepted, setConsentAccepted] = useState<boolean>(false);
  const [honeypot, setHoneypot] = useState<string>("");

  const [submitting, setSubmitting] = useState<boolean>(false);
  const [confirmation, setConfirmation] = useState<BookingConfirmation | null>(null);

  async function fetchStateCentres(selectedState: string) {
    if (!selectedState) {
      setCentres([]);
      return;
    }
    setLoadingCentres(true);
    setCentresError(null);
    const { data, error } = await supabase
      .from("donation_centres" as never)
      .select("*")
      .eq("state", selectedState)
      .eq("active", true)
      .order("facility_name", { ascending: true });

    setLoadingCentres(false);
    if (error) {
      setCentresError(error.message);
      setCentres([]);
      return;
    }
    const rows = (data ?? []) as unknown as DonationCentre[];
    setCentres(rows);
    if (rows.length === 0) {
      setSelectedCentreId(OTHER_CENTRE_ID);
    } else {
      setSelectedCentreId("");
    }
  }

  useEffect(() => {
    setCityFilter("all");
    void fetchStateCentres(state);
  }, [state]);

  const availableCities = useMemo(() => {
    const unique = Array.from(new Set(centres.map((c) => c.city).filter(Boolean))).sort();
    return unique;
  }, [centres]);

  const sortedCentres = useMemo(() => {
    const list = cityFilter === "all" ? centres : centres.filter((c) => c.city === cityFilter);
    return list
      .map((c) => ({
        centre: c,
        distanceKm:
          userCoords && c.latitude != null && c.longitude != null
            ? haversineKm(userCoords.lat, userCoords.lng, Number(c.latitude), Number(c.longitude))
            : null,
      }))
      .sort((a, b) => {
        const rankA = TIER_META[a.centre.access_tier].rank;
        const rankB = TIER_META[b.centre.access_tier].rank;
        if (a.distanceKm != null && b.distanceKm != null) {
          if (Math.abs(a.distanceKm - b.distanceKm) > 0.2) return a.distanceKm - b.distanceKm;
          return rankA - rankB;
        }
        if (rankA !== rankB) return rankA - rankB;
        return a.centre.facility_name.localeCompare(b.centre.facility_name);
      });
  }, [centres, cityFilter, userCoords]);

  const selectedCentre = useMemo(
    () => centres.find((c) => c.id === selectedCentreId) ?? null,
    [centres, selectedCentreId],
  );

  function useLiveLocation() {
    if (!navigator.geolocation) {
      setGeoNotice("Your browser cannot share location. Select your state below to browse centres.");
      toast.error("Location is unavailable in this browser");
      return;
    }
    setLocating(true);
    setGeoNotice("");
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setLocating(false);
        const lat = pos.coords.latitude;
        const lng = pos.coords.longitude;
        if (!isWithinNigeriaRadius(lat, lng)) {
          setGeoNotice("Your GPS appears outside Nigeria. Choose your target Nigerian state below.");
          toast.info("Choose the Nigerian state where you plan to donate");
          return;
        }
        setUserCoords({ lat, lng });
        const nearest = findNearestState(lat, lng);
        if (nearest && !state) {
          setState(nearest.state);
          toast.success(`Live location detected — showing centres in ${nearest.state}`);
        } else {
          toast.success("Live distances updated on the map");
        }
      },
      () => {
        setLocating(false);
        setGeoNotice("Location permission skipped. Pick your state to explore centres.");
      },
      { enableHighAccuracy: true, timeout: 10000 },
    );
  }

  function validateStep1(): boolean {
    if (!state) {
      toast.error("Please select your state first");
      return false;
    }
    if (selectedCentreId === OTHER_CENTRE_ID && customCentreName.trim().length < 2) {
      toast.error("Please enter the name or area of your preferred centre");
      return false;
    }
    if (!selectedCentreId) {
      toast.error("Please select a blood donation centre (or choose 'Other participating blood bank')");
      return false;
    }
    if (!preferredDate || preferredDate < todayWat) {
      toast.error("Please pick today or a future donation date");
      return false;
    }
    return true;
  }

  function validateStep2(): boolean {
    if (!bloodGroup) {
      toast.error("Please select your blood group (or 'I don't know')");
      return false;
    }
    if (!lastWindow) {
      toast.error("Please tell us when you last donated blood");
      return false;
    }
    if (!ageConfirmed) {
      toast.error("Please confirm you are between 18 and 65 years old");
      return false;
    }
    return true;
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!validateStep1() || !validateStep2()) return;

    const centreName =
      selectedCentreId === OTHER_CENTRE_ID
        ? customCentreName.trim()
        : selectedCentre?.facility_name ?? "";

    const parsed = submitSchema.safeParse({
      full_name: fullName,
      phone,
      email,
      sex,
      age_confirmed_18_65: ageConfirmed,
      blood_group: bloodGroup,
      last_donation_window: lastWindow,
      state,
      preferred_centre_name: centreName,
      preferred_date: preferredDate,
      preferred_time: preferredTime,
      additional_info: additionalInfo || undefined,
      consent_accepted: consentAccepted,
    });

    if (!parsed.success) {
      toast.error(parsed.error.issues[0].message);
      return;
    }

    setSubmitting(true);
    try {
      const res = await callFunction<Omit<BookingConfirmation, "state" | "preferred_date" | "preferred_time" | "full_name">>(
        "donate-appointment",
        {
          action: "submit",
          website_url: honeypot,
          full_name: parsed.data.full_name,
          phone: parsed.data.phone,
          email: parsed.data.email,
          sex: parsed.data.sex,
          age_confirmed_18_65: true,
          blood_group: parsed.data.blood_group,
          last_donation_window: parsed.data.last_donation_window,
          donation_type: "whole_blood",
          state: parsed.data.state,
          city: selectedCentre?.city || (cityFilter !== "all" ? cityFilter : undefined),
          centre_id: selectedCentre?.id ?? null,
          preferred_centre_name: parsed.data.preferred_centre_name,
          preferred_date: parsed.data.preferred_date,
          preferred_time: parsed.data.preferred_time,
          additional_info: parsed.data.additional_info || null,
          consent_accepted: true,
          join_emergency_alerts: joinAlerts,
          user_latitude: userCoords?.lat ?? null,
          user_longitude: userCoords?.lng ?? null,
        },
      );

      setConfirmation({
        ...res,
        state: parsed.data.state,
        preferred_date: parsed.data.preferred_date,
        preferred_time: parsed.data.preferred_time,
        full_name: parsed.data.full_name,
      });
      toast.success(`Booking received! Reference: ${res.booking_code}`);
      window.scrollTo({ top: 0, behavior: "smooth" });
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not submit your booking. Please try again.");
    } finally {
      setSubmitting(false);
    }
  }

  function resetAll() {
    setConfirmation(null);
    setStep(1);
    setFullName("");
    setPhone("");
    setEmail("");
    setAdditionalInfo("");
    setConsentAccepted(false);
    setJoinAlerts(false);
  }

  if (confirmation) {
    const centre = confirmation.centre;
    const mapsUrl = googleMapsDirectionsUrl(
      {
        lat: centre?.latitude,
        lng: centre?.longitude,
        address: centre?.street_address,
        name: confirmation.preferred_centre_name,
        city: centre?.city,
        state: confirmation.state,
      },
      userCoords,
    );
    const calUrl = buildDonationGoogleCalendarUrl({
      bookingCode: confirmation.booking_code,
      centreName: confirmation.preferred_centre_name,
      address: centre?.street_address,
      state: confirmation.state,
      preferredDate: confirmation.preferred_date,
      preferredTime: confirmation.preferred_time,
    });
    const centrePhones = parsePhoneList(centre?.phone);
    const waShareUrl = `https://wa.me/?text=${encodeURIComponent(
      `I just booked a blood donation through DonorMatch.ng to help save up to 3 lives!\n\nBook yours at a centre near you: ${window.location.origin}/donate`,
    )}`;

    return (
      <PageShell>
        <Toaster richColors position="top-center" />
        <section className="gradient-hero py-14 sm:py-20">
          <div className="container mx-auto max-w-2xl px-4">
            <Card className="overflow-hidden rounded-3xl border-border shadow-soft">
              <div className="bg-gradient-to-br from-primary to-primary-glow px-6 py-8 text-center text-primary-foreground sm:px-10">
                <div className="mx-auto mb-4 grid h-14 w-14 place-items-center rounded-2xl bg-white/15 backdrop-blur">
                  <Heart className="h-7 w-7" fill="currentColor" />
                </div>
                <h1 className="text-2xl font-bold sm:text-3xl">Thank you, {confirmation.full_name}!</h1>
                <p className="mt-2 text-sm text-primary-foreground/90">
                  One blood donation can help save up to <strong>3 lives</strong>. Our coordinator has your request.
                </p>
                <div className="mt-5 inline-flex flex-col items-center rounded-2xl bg-white px-6 py-3 text-foreground shadow-lg">
                  <span className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                    Booking Reference
                  </span>
                  <span className="font-mono text-2xl font-extrabold tracking-widest text-primary sm:text-3xl">
                    {confirmation.booking_code}
                  </span>
                </div>
              </div>

              <CardContent className="space-y-5 p-6 sm:p-8">
                <div className="rounded-2xl border border-border bg-secondary/40 p-4 text-sm space-y-2">
                  <div className="font-bold text-foreground">{confirmation.preferred_centre_name}</div>
                  <div className="text-muted-foreground">
                    {centre?.street_address ? `${centre.street_address}, ` : ""}
                    {centre?.city ? `${centre.city}, ` : ""}
                    {confirmation.state}
                  </div>
                  <div className="flex flex-wrap items-center gap-3 text-xs font-medium text-foreground pt-1">
                    <span className="inline-flex items-center gap-1">
                      <Calendar className="h-3.5 w-3.5 text-primary" />
                      {confirmation.preferred_date}
                    </span>
                    <span className="inline-flex items-center gap-1">
                      <Clock className="h-3.5 w-3.5 text-primary" />
                      {confirmation.preferred_time === "morning" ? "Morning (09:00–12:00 WAT)" : "Afternoon (13:00–16:00 WAT)"}
                    </span>
                  </div>
                  {centrePhones.length > 0 && (
                    <div className="flex flex-wrap gap-3 pt-1 text-xs">
                      {centrePhones.map((p) => (
                        <a key={p.telHref} href={p.telHref} className="inline-flex items-center gap-1 font-semibold text-primary hover:underline">
                          <Phone className="h-3.5 w-3.5" /> {p.display}
                        </a>
                      ))}
                    </div>
                  )}
                </div>

                {centre?.access_tier !== "verified_partner" && (
                  <div className="flex items-start gap-2.5 rounded-xl border border-amber-300 bg-amber-50 p-3.5 text-xs text-amber-950">
                    <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
                    <span>
                      Please wait for confirmation from our team or call the blood bank directly before travelling to
                      confirm current walk-in hours and appointment availability.
                    </span>
                  </div>
                )}

                {confirmation.donor_code && (
                  <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-emerald-300 bg-emerald-50 p-3.5 text-xs text-emerald-950">
                    <span>
                      You are also on the emergency alert network! Donor ID:{" "}
                      <strong className="font-mono">{confirmation.donor_code}</strong>
                    </span>
                    <Link to="/donor/dashboard" className="font-bold underline">
                      Open dashboard →
                    </Link>
                  </div>
                )}

                <div className="grid gap-2.5 sm:grid-cols-2">
                  <Button asChild variant="hero">
                    <a href={mapsUrl} target="_blank" rel="noopener noreferrer">
                      <Navigation className="h-4 w-4" /> Get Directions
                    </a>
                  </Button>
                  <Button asChild variant="outline">
                    <a href={calUrl} target="_blank" rel="noopener noreferrer">
                      <Calendar className="h-4 w-4" /> Add to Google Calendar
                    </a>
                  </Button>
                  <Button
                    variant="outline"
                    onClick={() =>
                      downloadDonationIcs({
                        bookingCode: confirmation.booking_code,
                        centreName: confirmation.preferred_centre_name,
                        address: centre?.street_address,
                        state: confirmation.state,
                        preferredDate: confirmation.preferred_date,
                        preferredTime: confirmation.preferred_time,
                      })
                    }
                  >
                    Download .ics Reminder
                  </Button>
                  <Button asChild variant="navy">
                    <a href={waShareUrl} target="_blank" rel="noopener noreferrer">
                      <Share2 className="h-4 w-4" /> Inspire Friends on WhatsApp
                    </a>
                  </Button>
                </div>

                <div className="pt-2 text-center">
                  <Button variant="ghost" size="sm" onClick={resetAll}>
                    Book another donation visit
                  </Button>
                </div>
              </CardContent>
            </Card>
          </div>
        </section>
      </PageShell>
    );
  }

  return (
    <PageShell>
      <Toaster richColors position="top-center" />

      {/* Engaging Hero Strip */}
      <section className="gradient-hero border-b border-border/60 py-10 sm:py-14">
        <div className="container mx-auto max-w-6xl px-4">
          <div className="flex flex-col items-start justify-between gap-6 md:flex-row md:items-end">
            <div className="max-w-2xl">
              <Badge variant="secondary" className="mb-3 rounded-full border-0 bg-accent px-3 py-1 text-accent-foreground">
                <Sparkles className="mr-1.5 h-3.5 w-3.5" /> Takes ~60 seconds · Save up to 3 lives
              </Badge>
              <h1 className="text-3xl font-bold tracking-tight sm:text-5xl">
                Donate blood near you, <span className="text-gradient-brand">today.</span>
              </h1>
              <p className="mt-3 text-base text-muted-foreground sm:text-lg">
                Pick your state to compare real-time distances to nearby blood donation centres across Nigeria, then
                request a morning or afternoon visit.
              </p>
            </div>
            <Button
              type="button"
              variant="outline"
              size="lg"
              onClick={useLiveLocation}
              disabled={locating}
              className="shrink-0"
            >
              {locating ? <LoaderCircle className="h-4 w-4 animate-spin" /> : <MapPin className="h-4 w-4 text-primary" />}
              {locating ? "Finding you…" : userCoords ? "Refresh live location" : "Use my live location"}
            </Button>
          </div>

          {geoNotice && (
            <p className="mt-3 text-xs text-muted-foreground">{geoNotice}</p>
          )}

          {/* Clean 3-Step Indicator */}
          <div className="mt-8 grid grid-cols-3 gap-2 sm:max-w-xl">
            {[
              { n: 1, title: "Centre & Date" },
              { n: 2, title: "Quick Check" },
              { n: 3, title: "Details & Consent" },
            ].map((s) => (
              <button
                key={s.n}
                type="button"
                onClick={() => {
                  if (s.n === 1) setStep(1);
                  else if (s.n === 2 && validateStep1()) setStep(2);
                  else if (s.n === 3 && validateStep1() && validateStep2()) setStep(3);
                }}
                className={`flex items-center gap-2 rounded-xl border px-3 py-2.5 text-left text-xs font-semibold transition sm:text-sm ${
                  step === s.n
                    ? "border-primary bg-primary text-primary-foreground shadow-soft"
                    : step > s.n
                    ? "border-emerald-300 bg-emerald-50 text-emerald-900"
                    : "border-border bg-card text-muted-foreground hover:border-primary/40"
                }`}
              >
                <span className="grid h-6 w-6 shrink-0 place-items-center rounded-full bg-black/10 text-xs font-bold">
                  {step > s.n ? <CheckCircle2 className="h-4 w-4" /> : s.n}
                </span>
                <span className="truncate">{s.title}</span>
              </button>
            ))}
          </div>
        </div>
      </section>

      {/* Main Split-Screen Workspace */}
      <section className="container mx-auto max-w-6xl px-4 py-10 sm:py-14">
        <form onSubmit={handleSubmit} className="grid gap-8 lg:grid-cols-12">
          {/* Left Form Column */}
          <div className="lg:col-span-7">
            {/* STEP 1 */}
            {step === 1 && (
              <Card className="rounded-3xl border-border shadow-card">
                <CardContent className="space-y-6 p-6 sm:p-8">
                  <div>
                    <h2 className="text-xl font-bold sm:text-2xl">1. Select your state &amp; blood bank</h2>
                    <p className="mt-1 text-sm text-muted-foreground">
                      You only see centres in the state you choose, ranked by distance when location is enabled.
                    </p>
                  </div>

                  <div className="grid gap-4 sm:grid-cols-2">
                    <StatePicker value={state} onChange={setState} />
                    <div className="grid gap-2">
                      <Label htmlFor="city-filter">City / location filter</Label>
                      <Select
                        value={cityFilter}
                        onValueChange={setCityFilter}
                        disabled={!state || availableCities.length === 0}
                      >
                        <SelectTrigger id="city-filter">
                          <SelectValue placeholder={state ? "All towns in state" : "Select a state first"} />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="all">All towns in {state || "state"}</SelectItem>
                          {availableCities.map((c) => (
                            <SelectItem key={c} value={c}>
                              {c}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>
                  </div>

                  {/* Directory List */}
                  {!state ? (
                    <div className="rounded-2xl border border-dashed border-border bg-secondary/40 p-8 text-center">
                      <Building2 className="mx-auto h-8 w-8 text-primary/70" />
                      <p className="mt-2 text-sm font-semibold">Select a state above (or tap &ldquo;Use my live location&rdquo;)</p>
                      <p className="mt-1 text-xs text-muted-foreground">
                        We&apos;ll load verified partner centres and nearby blood banks across all 36 states + FCT.
                      </p>
                    </div>
                  ) : loadingCentres ? (
                    <div className="flex items-center justify-center gap-2 rounded-2xl border border-border p-10 text-sm text-muted-foreground">
                      <LoaderCircle className="h-4 w-4 animate-spin text-primary" /> Loading centres in {state}…
                    </div>
                  ) : centresError ? (
                    <div className="rounded-2xl border border-destructive/40 bg-destructive/5 p-5 text-sm">
                      <p className="font-semibold text-destructive">Could not load directory right now.</p>
                      <p className="mt-1 text-xs text-muted-foreground">{centresError}</p>
                      <Button type="button" variant="outline" size="sm" className="mt-3" onClick={() => fetchStateCentres(state)}>
                        <RefreshCw className="h-3.5 w-3.5" /> Retry
                      </Button>
                    </div>
                  ) : (
                    <div className="space-y-3" role="radiogroup" aria-label="Choose a blood donation centre">
                      {!userCoords && sortedCentres.length > 0 && (
                        <div className="flex items-center justify-between gap-2 rounded-xl bg-accent/60 px-3.5 py-2 text-xs text-accent-foreground">
                          <span>Enable live location to sort centres by exact km distance.</span>
                          <button type="button" onClick={useLiveLocation} className="shrink-0 font-bold underline">
                            Enable
                          </button>
                        </div>
                      )}

                      {sortedCentres.length === 0 ? (
                        <div className="rounded-2xl border border-amber-300 bg-amber-50 p-5 text-sm text-amber-950">
                          <div className="font-bold">We&apos;re still verifying walk-in centres in {state}.</div>
                          <p className="mt-1 text-xs">
                            Enter your preferred hospital or area below and our coordinator will locate the nearest
                            accredited blood bank for you — or{" "}
                            <Link to="/donor" className="font-bold underline">
                              join our emergency alert network
                            </Link>
                            .
                          </p>
                        </div>
                      ) : (
                        <div className="grid max-h-[390px] gap-3 overflow-y-auto pr-1">
                          {sortedCentres.map(({ centre, distanceKm }) => (
                            <CentreCard
                              key={centre.id}
                              centre={centre}
                              selected={selectedCentreId === centre.id}
                              distanceKm={distanceKm}
                              userCoords={userCoords}
                              onSelect={() => setSelectedCentreId(centre.id)}
                            />
                          ))}
                        </div>
                      )}

                      {/* Always offer Other participating centre */}
                      <div
                        role="radio"
                        aria-checked={selectedCentreId === OTHER_CENTRE_ID}
                        tabIndex={0}
                        onClick={() => setSelectedCentreId(OTHER_CENTRE_ID)}
                        onKeyDown={(e) => {
                          if (e.key === "Enter" || e.key === " ") {
                            e.preventDefault();
                            setSelectedCentreId(OTHER_CENTRE_ID);
                          }
                        }}
                        className={`cursor-pointer rounded-2xl border border-dashed p-4 transition ${
                          selectedCentreId === OTHER_CENTRE_ID
                            ? "border-primary bg-accent/60"
                            : "border-border hover:border-primary/40"
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2 text-sm font-semibold">
                          <span>Other participating blood bank in {state}</span>
                          <span
                            className={`grid h-5 w-5 place-items-center rounded-full border-2 ${
                              selectedCentreId === OTHER_CENTRE_ID ? "border-primary bg-primary" : "border-muted-foreground/40"
                            }`}
                          >
                            {selectedCentreId === OTHER_CENTRE_ID && <span className="h-2 w-2 rounded-full bg-white" />}
                          </span>
                        </div>
                        {selectedCentreId === OTHER_CENTRE_ID && (
                          <div className="mt-3" onClick={(e) => e.stopPropagation()}>
                            <Label htmlFor="other-centre" className="text-xs">
                              Facility name or neighbourhood
                            </Label>
                            <Input
                              id="other-centre"
                              className="mt-1"
                              value={customCentreName}
                              onChange={(e) => setCustomCentreName(e.target.value)}
                              placeholder="e.g. Bloodlinks Haematology Centre or nearest teaching hospital"
                              maxLength={200}
                            />
                          </div>
                        )}
                      </div>
                    </div>
                  )}

                  {/* Date + Time */}
                  <div className="grid gap-4 border-t border-border pt-6">
                    <div className="grid gap-4 sm:grid-cols-2">
                      <div className="grid gap-2">
                        <Label htmlFor="pref-date">Preferred donation date</Label>
                        <Input
                          id="pref-date"
                          type="date"
                          min={todayWat}
                          value={preferredDate}
                          onChange={(e) => setPreferredDate(e.target.value)}
                          required
                        />
                      </div>
                      <div className="grid gap-2">
                        <Label>Preferred time</Label>
                        <div className="grid grid-cols-2 gap-2">
                          {[
                            { v: "morning" as const, l: "Morning", sub: "9 AM – 12 PM" },
                            { v: "afternoon" as const, l: "Afternoon", sub: "1 PM – 4 PM" },
                          ].map((t) => (
                            <button
                              key={t.v}
                              type="button"
                              onClick={() => setPreferredTime(t.v)}
                              className={`rounded-xl border px-3 py-2 text-center transition ${
                                preferredTime === t.v
                                  ? "border-primary bg-primary text-primary-foreground"
                                  : "border-border bg-card hover:border-primary/40"
                              }`}
                            >
                              <div className="text-xs font-bold">{t.l}</div>
                              <div className="text-[10px] opacity-80">{t.sub}</div>
                            </button>
                          ))}
                        </div>
                      </div>
                    </div>
                  </div>

                  <div className="flex justify-end pt-2">
                    <Button
                      type="button"
                      variant="hero"
                      size="lg"
                      onClick={() => {
                        if (validateStep1()) setStep(2);
                      }}
                    >
                      Continue to Quick Check <ArrowRight className="h-4 w-4" />
                    </Button>
                  </div>
                </CardContent>
              </Card>
            )}

            {/* STEP 2 */}
            {step === 2 && (
              <Card className="rounded-3xl border-border shadow-card">
                <CardContent className="space-y-6 p-6 sm:p-8">
                  <div>
                    <h2 className="text-xl font-bold sm:text-2xl">2. Quick donor check</h2>
                    <p className="mt-1 text-sm text-muted-foreground">
                      Helps the blood bank prepare safely. Final medical screening happens on-site.
                    </p>
                  </div>

                  <div className="grid gap-2">
                    <Label>Blood group</Label>
                    <div className="grid grid-cols-3 gap-2 sm:grid-cols-5">
                      {BLOOD_GROUPS.map((bg) => (
                        <button
                          key={bg}
                          type="button"
                          onClick={() => setBloodGroup(bg)}
                          className={`rounded-xl border py-3 text-sm font-bold transition ${
                            bloodGroup === bg
                              ? "border-primary bg-primary text-primary-foreground shadow-soft"
                              : "border-border bg-card text-foreground hover:border-primary/40"
                          }`}
                        >
                          {bg === "unknown" ? "I don't know" : bg}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="grid gap-2">
                    <Label>When did you last donate blood?</Label>
                    <div className="grid gap-2">
                      {DONATION_WINDOW_OPTIONS.map((opt) => (
                        <button
                          key={opt.value}
                          type="button"
                          onClick={() => setLastWindow(opt.value)}
                          className={`flex items-center justify-between gap-2 rounded-xl border px-4 py-3 text-left transition ${
                            lastWindow === opt.value
                              ? "border-primary bg-accent/70 shadow-soft"
                              : "border-border bg-card hover:border-primary/40"
                          }`}
                        >
                          <div>
                            <div className="text-sm font-semibold">{opt.label}</div>
                            <div className="text-xs text-muted-foreground">{opt.helper}</div>
                          </div>
                          <span
                            className={`h-4 w-4 shrink-0 rounded-full border-2 ${
                              lastWindow === opt.value ? "border-primary bg-primary" : "border-muted-foreground/40"
                            }`}
                          />
                        </button>
                      ))}
                    </div>
                  </div>

                  {lastWindow === "under_3m" && (
                    <div className="flex items-start gap-2.5 rounded-2xl border border-amber-300 bg-amber-50 p-4 text-xs leading-relaxed text-amber-950">
                      <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
                      <div>
                        <strong>90-day recovery heads-up:</strong> Most Nigerian blood banks wait at least 3 months
                        between whole-blood donations. You can still request a future date after recovery — we&apos;ll
                        flag this clearly for our coordinator.
                      </div>
                    </div>
                  )}

                  <label className="flex items-start gap-3 rounded-2xl border border-border bg-secondary/40 p-4 text-sm cursor-pointer">
                    <Checkbox
                      checked={ageConfirmed}
                      onCheckedChange={(v) => setAgeConfirmed(v === true)}
                    />
                    <span>
                      I am between <strong>18 and 65 years old</strong> (final medical eligibility screening takes place
                      at the selected blood bank).
                    </span>
                  </label>

                  <div className="flex items-center justify-between gap-3 pt-2">
                    <Button type="button" variant="outline" onClick={() => setStep(1)}>
                      <ArrowLeft className="h-4 w-4" /> Back
                    </Button>
                    <Button
                      type="button"
                      variant="hero"
                      size="lg"
                      onClick={() => {
                        if (validateStep2()) setStep(3);
                      }}
                    >
                      Almost Done <ArrowRight className="h-4 w-4" />
                    </Button>
                  </div>
                </CardContent>
              </Card>
            )}

            {/* STEP 3 */}
            {step === 3 && (
              <Card className="rounded-3xl border-border shadow-card">
                <CardContent className="space-y-5 p-6 sm:p-8">
                  <div>
                    <h2 className="text-xl font-bold sm:text-2xl">3. Your contact details &amp; consent</h2>
                    <p className="mt-1 text-sm text-muted-foreground">
                      We send your booking code right away and notify our coordinator immediately.
                    </p>
                  </div>

                  {/* Hidden honeypot */}
                  <input
                    type="text"
                    tabIndex={-1}
                    autoComplete="off"
                    value={honeypot}
                    onChange={(e) => setHoneypot(e.target.value)}
                    className="hidden"
                    aria-hidden="true"
                  />

                  <div className="grid gap-4 sm:grid-cols-2">
                    <div className="grid gap-2 sm:col-span-2">
                      <Label htmlFor="full_name">Full name</Label>
                      <Input
                        id="full_name"
                        value={fullName}
                        onChange={(e) => setFullName(e.target.value)}
                        placeholder="Enter your full name"
                        maxLength={100}
                        required
                      />
                    </div>
                    <div className="grid gap-2">
                      <Label htmlFor="phone">Phone number (WhatsApp preferred)</Label>
                      <Input
                        id="phone"
                        type="tel"
                        value={phone}
                        onChange={(e) => setPhone(e.target.value)}
                        placeholder="0803 123 4567"
                        maxLength={24}
                        required
                      />
                    </div>
                    <div className="grid gap-2">
                      <Label htmlFor="email">Email address</Label>
                      <Input
                        id="email"
                        type="email"
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        placeholder="you@example.com"
                        maxLength={160}
                        required
                      />
                    </div>
                    <div className="grid gap-2 sm:col-span-2">
                      <Label htmlFor="sex">Sex (optional)</Label>
                      <Select value={sex} onValueChange={(v) => setSex(v as "male" | "female" | "other")}>
                        <SelectTrigger id="sex">
                          <SelectValue placeholder="Prefer not to say" />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="other">Prefer not to say</SelectItem>
                          <SelectItem value="female">Female</SelectItem>
                          <SelectItem value="male">Male</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>
                    <div className="grid gap-2 sm:col-span-2">
                      <Label htmlFor="notes">Additional information (optional)</Label>
                      <Textarea
                        id="notes"
                        value={additionalInfo}
                        onChange={(e) => setAdditionalInfo(e.target.value)}
                        placeholder="Preferred time to reach you, accessibility needs, or questions…"
                        rows={3}
                        maxLength={600}
                      />
                    </div>
                  </div>

                  {/* Emergency alert flywheel opt-in */}
                  <label className="flex items-start gap-3 rounded-2xl border border-emerald-200 bg-emerald-50/70 p-4 text-sm text-emerald-950 cursor-pointer">
                    <Checkbox
                      checked={joinAlerts}
                      onCheckedChange={(v) => setJoinAlerts(v === true)}
                    />
                    <span>
                      <strong>Also alert me for nearby emergency blood requests</strong>{" "}
                      <span className="text-xs text-emerald-900/80">(Optional — adds you to the DonorMatch Donor Network.)</span>
                    </span>
                  </label>

                  {/* Verbatim Section 5 Consent Declaration */}
                  <label className="flex items-start gap-3 rounded-2xl border border-border bg-secondary/40 p-4 text-xs leading-relaxed text-foreground cursor-pointer sm:text-sm">
                    <Checkbox
                      checked={consentAccepted}
                      onCheckedChange={(v) => setConsentAccepted(v === true)}
                    />
                    <span>
                      &ldquo;{CONSENT_DECLARATION_TEXT}&rdquo;
                      <span className="mt-1.5 block font-semibold">
                        I agree to the above declaration and consent to the processing of my information for this purpose.
                      </span>
                    </span>
                  </label>

                  <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
                    <Button type="button" variant="outline" onClick={() => setStep(2)}>
                      <ArrowLeft className="h-4 w-4" /> Back
                    </Button>
                    <Button type="submit" variant="hero" size="lg" disabled={submitting} className="w-full sm:w-auto">
                      {submitting ? (
                        <>
                          <LoaderCircle className="h-4 w-4 animate-spin" /> Confirming Request…
                        </>
                      ) : (
                        <>
                          <Droplet className="h-4 w-4" fill="currentColor" /> Request Donation Appointment
                        </>
                      )}
                    </Button>
                  </div>
                </CardContent>
              </Card>
            )}
          </div>

          {/* Right Sticky Map & Summary Sidebar */}
          <div className="lg:col-span-5 space-y-5 lg:sticky lg:top-24 lg:self-start">
            <DonationMap
              state={state}
              centres={cityFilter === "all" ? centres : centres.filter((c) => c.city === cityFilter)}
              selectedCentreId={selectedCentreId === OTHER_CENTRE_ID ? null : selectedCentreId}
              onSelectCentre={(c) => {
                setSelectedCentreId(c.id);
                toast.success(`Selected: ${c.facility_name}`);
              }}
              userCoords={userCoords}
            />

            <Card className="rounded-2xl border-border bg-card shadow-card">
              <CardContent className="space-y-3 p-5 text-sm">
                <div className="flex items-center gap-2 font-bold text-foreground">
                  <ShieldCheck className="h-4 w-4 text-primary" />
                  <span>Safe, Voluntary &amp; Free</span>
                </div>
                <ul className="space-y-2 text-xs text-muted-foreground">
                  <li>• Never pay an individual or intermediary to donate blood.</li>
                  <li>• Eat a healthy meal and hydrate before your appointment.</li>
                  <li>• Qualified clinical staff perform all health screenings at the blood bank.</li>
                </ul>
                {state && selectedCentreId && (
                  <div className="mt-3 rounded-xl bg-accent/60 p-3 text-xs">
                    <div className="font-semibold text-accent-foreground">Selected visit</div>
                    <div className="mt-0.5 font-bold text-foreground">
                      {selectedCentreId === OTHER_CENTRE_ID
                        ? customCentreName || `Other centre in ${state}`
                        : selectedCentre?.facility_name}
                    </div>
                    <div className="text-muted-foreground">
                      {preferredDate} · {preferredTime === "morning" ? "Morning" : "Afternoon"}
                    </div>
                  </div>
                )}
              </CardContent>
            </Card>
          </div>
        </form>
      </section>
    </PageShell>
  );
}
