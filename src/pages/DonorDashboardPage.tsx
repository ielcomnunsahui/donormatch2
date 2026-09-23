import { useEffect, useState } from "react";
import { toast } from "sonner";
import { HandHeart, LogOut, Save } from "lucide-react";
import { PageShell } from "@/components/site/SiteHeader";
import { Toaster } from "@/components/ui/sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { supabase } from "@/integrations/supabase/client";

type DonorProfile = {
  donor_code: string;
  full_name: string;
  phone: string;
  email: string | null;
  blood_type: string;
  city: string;
  availability: string;
  last_donation_date: string | null;
  created_at: string;
};

const STORAGE_KEY = "donormatch.donor.session";

function daysUntilEligible(last: string | null) {
  if (!last) return 0;
  const next = new Date(last).getTime() + 90 * 86400000;
  return Math.max(0, Math.ceil((next - Date.now()) / 86400000));
}

export default function DonorDashboardPage() {
  const [creds, setCreds] = useState<{ code: string; phone: string } | null>(null);
  const [profile, setProfile] = useState<DonorProfile | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return;
    try {
      const saved = JSON.parse(raw) as { code: string; phone: string };
      void signIn(saved.code, saved.phone, true);
    } catch {
      localStorage.removeItem(STORAGE_KEY);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function signIn(code: string, phone: string, silent = false) {
    setBusy(true);
    const { data, error } = await supabase.rpc("donor_login", { p_code: code, p_phone: phone } as never);
    setBusy(false);
    const row = (Array.isArray(data) ? data[0] : data) as DonorProfile | undefined;
    if (error || !row) {
      localStorage.removeItem(STORAGE_KEY);
      if (!silent) toast.error("We couldn't match that DonorMatch ID and phone number.");
      return;
    }
    setCreds({ code, phone });
    setProfile(row);
    localStorage.setItem(STORAGE_KEY, JSON.stringify({ code, phone }));
  }

  function signOut() {
    localStorage.removeItem(STORAGE_KEY);
    setCreds(null);
    setProfile(null);
  }

  async function save(update: {
    phone?: string;
    city?: string;
    availability?: string;
    last_donation_date?: string | null;
  }) {
    if (!creds) return;
    setBusy(true);
    const { data, error } = await supabase.rpc("donor_update_profile", {
      p_code: creds.code,
      p_phone: creds.phone,
      p_new_phone: update.phone ?? null,
      p_city: update.city ?? null,
      p_availability: update.availability ?? null,
      p_last_donation_date: update.last_donation_date ?? null,
    } as never);
    setBusy(false);
    if (error) {
      toast.error(error.message);
      return;
    }
    const row = (Array.isArray(data) ? data[0] : data) as DonorProfile | undefined;
    if (row) {
      setProfile(row);
      setCreds({ code: creds.code, phone: row.phone });
      localStorage.setItem(STORAGE_KEY, JSON.stringify({ code: creds.code, phone: row.phone }));
    }
    toast.success("Your details were updated");
  }

  return (
    <PageShell>
      <section className="container mx-auto px-4 py-16">
        {!profile ? (
          <div className="mx-auto max-w-md rounded-2xl border border-border bg-card p-8 shadow-soft">
            <div className="mb-6 flex items-center gap-3">
              <span className="grid h-10 w-10 place-items-center rounded-xl bg-primary/10 text-primary">
                <HandHeart className="h-5 w-5" />
              </span>
              <div>
                <h1 className="text-2xl font-bold">Donor dashboard</h1>
                <p className="text-sm text-muted-foreground">Sign in with your DonorMatch ID.</p>
              </div>
            </div>
            <form
              className="grid gap-4"
              onSubmit={(e) => {
                e.preventDefault();
                const fd = new FormData(e.currentTarget);
                void signIn(String(fd.get("code") ?? "").trim(), String(fd.get("phone") ?? "").trim());
              }}
            >
              <div className="grid gap-2">
                <Label htmlFor="code">DonorMatch ID</Label>
                <Input id="code" name="code" required placeholder="DNR-000001" maxLength={20} />
              </div>
              <div className="grid gap-2">
                <Label htmlFor="phone">Phone number used at sign-up</Label>
                <Input id="phone" name="phone" type="tel" required maxLength={20} />
              </div>
              <Button type="submit" variant="hero" disabled={busy}>
                {busy ? "Checking…" : "Open my dashboard"}
              </Button>
              <p className="text-center text-xs text-muted-foreground">
                Not registered yet? <a href="/donor" className="text-primary hover:underline">Become a donor</a>
              </p>
            </form>
          </div>
        ) : (
          <div className="mx-auto max-w-3xl grid gap-6">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div>
                <h1 className="text-3xl font-bold tracking-tight">Hello, {profile.full_name.split(" ")[0]}</h1>
                <p className="text-muted-foreground">Thank you for standing by for someone who needs you.</p>
              </div>
              <Button variant="ghost" onClick={signOut}><LogOut className="h-4 w-4" /> Sign out</Button>
            </div>

            <div className="grid gap-4 sm:grid-cols-3">
              <Card className="border-border/60 shadow-soft">
                <CardContent className="p-5">
                  <div className="text-xs uppercase tracking-wide text-muted-foreground">DonorMatch ID</div>
                  <div className="mt-1 font-mono text-lg font-bold text-primary">{profile.donor_code}</div>
                </CardContent>
              </Card>
              <Card className="border-border/60 shadow-soft">
                <CardContent className="p-5">
                  <div className="text-xs uppercase tracking-wide text-muted-foreground">Blood type</div>
                  <div className="mt-1 text-lg font-bold">{profile.blood_type}</div>
                </CardContent>
              </Card>
              <Card className="border-border/60 shadow-soft">
                <CardContent className="p-5">
                  <div className="text-xs uppercase tracking-wide text-muted-foreground">Eligible to donate</div>
                  <div className="mt-1 text-lg font-bold">
                    {daysUntilEligible(profile.last_donation_date) === 0
                      ? "Now"
                      : `In ${daysUntilEligible(profile.last_donation_date)} days`}
                  </div>
                </CardContent>
              </Card>
            </div>

            <Card className="border-border/60 shadow-soft">
              <CardContent className="p-6">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <h2 className="text-lg font-semibold">My details</h2>
                  <Badge variant={profile.availability === "paused" ? "outline" : "default"} className="capitalize">
                    {profile.availability === "paused" ? "Paused" : profile.availability}
                  </Badge>
                </div>
                <form
                  className="mt-4 grid gap-4 sm:grid-cols-2"
                  onSubmit={(e) => {
                    e.preventDefault();
                    const fd = new FormData(e.currentTarget);
                    void save({
                      phone: String(fd.get("phone") ?? ""),
                      city: String(fd.get("city") ?? ""),
                      last_donation_date: String(fd.get("last_donation_date") ?? "") || null,
                    });
                  }}
                >
                  <div className="grid gap-2">
                    <Label htmlFor="d_phone">Phone number</Label>
                    <Input id="d_phone" name="phone" defaultValue={profile.phone} maxLength={20} />
                  </div>
                  <div className="grid gap-2">
                    <Label htmlFor="d_city">City / area</Label>
                    <Input id="d_city" name="city" defaultValue={profile.city} maxLength={120} />
                  </div>
                  <div className="grid gap-2">
                    <Label htmlFor="d_last">Last donation date</Label>
                    <Input
                      id="d_last"
                      name="last_donation_date"
                      type="date"
                      defaultValue={profile.last_donation_date ?? ""}
                    />
                  </div>
                  <div className="grid gap-2">
                    <Label htmlFor="d_avail">Availability</Label>
                    <Select
                      value={profile.availability}
                      onValueChange={(v) => void save({ availability: v })}
                    >
                      <SelectTrigger id="d_avail"><SelectValue /></SelectTrigger>
                      <SelectContent>
                        <SelectItem value="available">Available now</SelectItem>
                        <SelectItem value="weekends">Weekends only</SelectItem>
                        <SelectItem value="emergencies">Emergencies only</SelectItem>
                        <SelectItem value="paused">Paused — do not alert me</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="sm:col-span-2">
                    <Button type="submit" variant="hero" disabled={busy}>
                      <Save className="h-4 w-4" /> {busy ? "Saving…" : "Save changes"}
                    </Button>
                  </div>
                </form>
                <p className="mt-4 text-xs text-muted-foreground">
                  Member since {new Date(profile.created_at).toLocaleDateString()}
                  {profile.email && ` · ${profile.email}`}
                </p>
              </CardContent>
            </Card>
          </div>
        )}
      </section>
      <Toaster richColors position="top-center" />
    </PageShell>
  );
}
