import { useEffect, useMemo, useState } from "react";
import { toast } from "sonner";
import { ExternalLink, MapPin, Pencil, Plus, RefreshCw, Save } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { STATE_NAMES } from "@/data/nigeria";
import { TIER_META, type AccessTier, type DonationCentre } from "@/lib/donateTypes";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";

interface CentreForm {
  id?: string;
  facility_name: string;
  state: string;
  city: string;
  lga_area: string;
  street_address: string;
  phone: string;
  email: string;
  hours_notes: string;
  access_tier: AccessTier;
  latitude: string;
  longitude: string;
  accepts_components: boolean;
  active: boolean;
  verification_notes: string;
}

const EMPTY_FORM: CentreForm = {
  facility_name: "",
  state: "Kwara",
  city: "",
  lga_area: "",
  street_address: "",
  phone: "",
  email: "",
  hours_notes: "",
  access_tier: "verified_partner",
  latitude: "",
  longitude: "",
  accepts_components: false,
  active: true,
  verification_notes: "",
};

function extractCoordsFromGoogleMapsUrl(text: string): { lat: string; lng: string } | null {
  const mAt = text.match(/@(-?\d+\.\d+),(-?\d+\.\d+)/);
  if (mAt) return { lat: mAt[1], lng: mAt[2] };
  const mQ = text.match(/[?&](?:q|ll|destination)=(-?\d+\.\d+),(-?\d+\.\d+)/);
  if (mQ) return { lat: mQ[1], lng: mQ[2] };
  return null;
}

export function DonationCentresAdmin() {
  const [centres, setCentres] = useState<DonationCentre[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [search, setSearch] = useState<string>("");
  const [stateFilter, setStateFilter] = useState<string>("all");
  const [tierFilter, setTierFilter] = useState<string>("all");
  const [dialogOpen, setDialogOpen] = useState<boolean>(false);
  const [form, setForm] = useState<CentreForm>(EMPTY_FORM);
  const [mapsPaste, setMapsPaste] = useState<string>("");
  const [saving, setSaving] = useState<boolean>(false);

  async function load() {
    setLoading(true);
    const { data, error } = await supabase
      .from("donation_centres" as never)
      .select("*")
      .order("state", { ascending: true })
      .order("facility_name", { ascending: true });

    if (error) toast.error(error.message);
    setCentres((data ?? []) as unknown as DonationCentre[]);
    setLoading(false);
  }

  useEffect(() => {
    void load();
  }, []);

  const visible = useMemo(() => {
    const q = search.trim().toLowerCase();
    return centres.filter((c) => {
      if (stateFilter !== "all" && c.state !== stateFilter) return false;
      if (tierFilter !== "all" && c.access_tier !== tierFilter) return false;
      if (!q) return true;
      return [c.facility_name, c.city, c.state, c.street_address, c.phone, c.record_id]
        .filter(Boolean)
        .some((v) => String(v).toLowerCase().includes(q));
    });
  }, [centres, search, stateFilter, tierFilter]);

  function openCreate() {
    setForm(EMPTY_FORM);
    setMapsPaste("");
    setDialogOpen(true);
  }

  function openEdit(c: DonationCentre) {
    setForm({
      id: c.id,
      facility_name: c.facility_name,
      state: c.state,
      city: c.city,
      lga_area: c.lga_area ?? "",
      street_address: c.street_address ?? "",
      phone: c.phone ?? "",
      email: c.email ?? "",
      hours_notes: c.hours_notes ?? "",
      access_tier: c.access_tier,
      latitude: c.latitude != null ? String(c.latitude) : "",
      longitude: c.longitude != null ? String(c.longitude) : "",
      accepts_components: c.accepts_components,
      active: c.active,
      verification_notes: c.verification_notes ?? "",
    });
    setMapsPaste("");
    setDialogOpen(true);
  }

  function applyMapsPaste() {
    const found = extractCoordsFromGoogleMapsUrl(mapsPaste);
    if (!found) {
      toast.error("Could not find coordinates in that Google Maps link");
      return;
    }
    setForm((prev) => ({ ...prev, latitude: found.lat, longitude: found.lng }));
    toast.success(`Extracted coordinates: ${found.lat}, ${found.lng}`);
  }

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    if (form.facility_name.trim().length < 2 || !form.city.trim()) {
      toast.error("Facility name and city are required");
      return;
    }
    const latNum = form.latitude.trim() ? Number(form.latitude) : null;
    const lngNum = form.longitude.trim() ? Number(form.longitude) : null;
    if ((latNum != null && !Number.isFinite(latNum)) || (lngNum != null && !Number.isFinite(lngNum))) {
      toast.error("Latitude and longitude must be valid numbers");
      return;
    }

    setSaving(true);
    const payload = {
      facility_name: form.facility_name.trim(),
      state: form.state,
      city: form.city.trim(),
      lga_area: form.lga_area.trim() || null,
      street_address: form.street_address.trim() || null,
      phone: form.phone.trim() || null,
      email: form.email.trim() || null,
      hours_notes: form.hours_notes.trim() || null,
      access_tier: form.access_tier,
      latitude: latNum,
      longitude: lngNum,
      geo_precision: latNum != null && lngNum != null ? "exact" : "missing",
      accepts_components: form.accepts_components,
      active: form.active,
      verification_notes: form.verification_notes.trim() || null,
      last_checked: new Date().toISOString().slice(0, 10),
    };

    const { error } = form.id
      ? await supabase.from("donation_centres" as never).update(payload as never).eq("id", form.id)
      : await supabase.from("donation_centres" as never).insert(payload as never);

    setSaving(false);
    if (error) return toast.error(error.message);
    toast.success(form.id ? "Blood bank updated" : "Partner blood bank added");
    setDialogOpen(false);
    await load();
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-bold">Nigeria Blood Bank Directory ({centres.length})</h2>
          <p className="text-xs text-muted-foreground">
            Add active DonorMatch partners (e.g. Bloodlinks Haematology Centre), update phone numbers, or promote centres to Verified Partner.
          </p>
        </div>
        <div className="flex gap-2">
          <Button variant="outline" size="sm" onClick={load}><RefreshCw className="h-4 w-4" /> Refresh</Button>
          <Button variant="hero" size="sm" onClick={openCreate}><Plus className="h-4 w-4" /> Add Partner Blood Bank</Button>
        </div>
      </div>

      <div className="flex flex-wrap gap-3">
        <Input
          placeholder="Search facility, city, phone…"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          className="max-w-xs"
        />
        <Select value={stateFilter} onValueChange={setStateFilter}>
          <SelectTrigger className="w-56"><SelectValue placeholder="All states" /></SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All 36 states + FCT</SelectItem>
            {STATE_NAMES.map((st) => (
              <SelectItem key={st} value={st}>{st}</SelectItem>
            ))}
          </SelectContent>
        </Select>
        <Select value={tierFilter} onValueChange={setTierFilter}>
          <SelectTrigger className="w-48"><SelectValue placeholder="All tiers" /></SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All trust tiers</SelectItem>
            {(Object.keys(TIER_META) as AccessTier[]).map((t) => (
              <SelectItem key={t} value={t}>{TIER_META[t].shortLabel}</SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      {loading ? (
        <div className="rounded-xl border border-dashed border-border p-12 text-center text-muted-foreground">
          Loading blood bank directory…
        </div>
      ) : visible.length === 0 ? (
        <div className="rounded-xl border border-dashed border-border p-12 text-center text-muted-foreground">
          No centres match your filter.
        </div>
      ) : (
        <div className="grid gap-3">
          {visible.slice(0, 100).map((c) => {
            const tier = TIER_META[c.access_tier];
            return (
              <Card key={c.id} className={c.active ? "border-border/60" : "border-dashed opacity-65"}>
                <CardContent className="flex flex-wrap items-center justify-between gap-3 p-4">
                  <div className="min-w-0 flex-1 space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-semibold text-sm">{c.facility_name}</span>
                      <Badge variant="outline" className={`border text-[11px] ${tier.badgeClass}`}>
                        {tier.shortLabel}
                      </Badge>
                      {!c.active && <Badge variant="secondary">Hidden</Badge>}
                    </div>
                    <div className="text-xs text-muted-foreground">
                      {c.city}, {c.state}
                      {c.phone ? ` · ${c.phone}` : ""}
                      {c.record_id ? ` · ${c.record_id}` : " · Admin-added"}
                    </div>
                  </div>
                  <Button variant="outline" size="sm" onClick={() => openEdit(c)}>
                    <Pencil className="h-3.5 w-3.5" /> Edit
                  </Button>
                </CardContent>
              </Card>
            );
          })}
          {visible.length > 100 && (
            <p className="text-center text-xs text-muted-foreground">
              Showing first 100 of {visible.length} matches. Filter by state or search to narrow further.
            </p>
          )}
        </div>
      )}

      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent className="max-h-[90vh] max-w-xl overflow-y-auto">
          <DialogHeader>
            <DialogTitle>{form.id ? "Edit blood donation centre" : "Add partner blood bank"}</DialogTitle>
          </DialogHeader>
          <form onSubmit={handleSave} className="grid gap-4 pt-2 sm:grid-cols-2">
            <div className="grid gap-1.5 sm:col-span-2">
              <Label>Facility name</Label>
              <Input
                value={form.facility_name}
                onChange={(e) => setForm({ ...form, facility_name: e.target.value })}
                placeholder="e.g. Bloodlinks Haematology Centre"
                required
              />
            </div>

            <div className="grid gap-1.5">
              <Label>State</Label>
              <Select value={form.state} onValueChange={(v) => setForm({ ...form, state: v })}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  {STATE_NAMES.map((s) => <SelectItem key={s} value={s}>{s}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
            <div className="grid gap-1.5">
              <Label>City / town</Label>
              <Input value={form.city} onChange={(e) => setForm({ ...form, city: e.target.value })} required />
            </div>

            <div className="grid gap-1.5 sm:col-span-2">
              <Label>Trust tier</Label>
              <Select value={form.access_tier} onValueChange={(v) => setForm({ ...form, access_tier: v as AccessTier })}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  {(Object.keys(TIER_META) as AccessTier[]).map((t) => (
                    <SelectItem key={t} value={t}>{TIER_META[t].label}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="grid gap-1.5 sm:col-span-2">
              <Label>Street address</Label>
              <Input value={form.street_address} onChange={(e) => setForm({ ...form, street_address: e.target.value })} />
            </div>
            <div className="grid gap-1.5">
              <Label>Phone</Label>
              <Input value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} placeholder="0803..." />
            </div>
            <div className="grid gap-1.5">
              <Label>Email</Label>
              <Input type="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} />
            </div>

            <div className="grid gap-1.5 sm:col-span-2 rounded-xl border border-border bg-secondary/40 p-3">
              <Label className="text-xs flex items-center gap-1.5">
                <MapPin className="h-3.5 w-3.5 text-primary" /> Paste Google Maps link to extract pin coordinates
              </Label>
              <div className="flex gap-2">
                <Input
                  value={mapsPaste}
                  onChange={(e) => setMapsPaste(e.target.value)}
                  placeholder="https://www.google.com/maps/place/.../@8.4966,4.5421,17z"
                  className="text-xs"
                />
                <Button type="button" variant="outline" size="sm" onClick={applyMapsPaste}>Extract</Button>
              </div>
              <div className="grid grid-cols-2 gap-2 pt-1">
                <Input placeholder="Latitude" value={form.latitude} onChange={(e) => setForm({ ...form, latitude: e.target.value })} className="text-xs" />
                <Input placeholder="Longitude" value={form.longitude} onChange={(e) => setForm({ ...form, longitude: e.target.value })} className="text-xs" />
              </div>
              {form.latitude && form.longitude && (
                <a
                  href={`https://www.google.com/maps?q=${encodeURIComponent(`${form.latitude},${form.longitude}`)}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 text-xs font-semibold text-accent-blue hover:underline pt-1"
                >
                  Preview pin on Google Maps <ExternalLink className="h-3 w-3" />
                </a>
              )}
            </div>

            <div className="grid gap-1.5 sm:col-span-2">
              <Label>Hours / access notes</Label>
              <Input value={form.hours_notes} onChange={(e) => setForm({ ...form, hours_notes: e.target.value })} placeholder="Mon–Sat, 8 AM – 4 PM" />
            </div>

            <div className="grid gap-1.5 sm:col-span-2">
              <Label>Verification notes</Label>
              <Textarea rows={2} value={form.verification_notes} onChange={(e) => setForm({ ...form, verification_notes: e.target.value })} />
            </div>

            <label className="flex items-center gap-2 text-sm">
              <Switch checked={form.accepts_components} onCheckedChange={(v) => setForm({ ...form, accepts_components: v })} />
              Component donations
            </label>
            <label className="flex items-center gap-2 text-sm">
              <Switch checked={form.active} onCheckedChange={(v) => setForm({ ...form, active: v })} />
              Visible on /donate
            </label>

            <div className="sm:col-span-2 flex justify-end gap-2 pt-2">
              <Button type="button" variant="outline" onClick={() => setDialogOpen(false)}>Cancel</Button>
              <Button type="submit" variant="hero" disabled={saving}>
                <Save className="h-4 w-4" /> {saving ? "Saving…" : "Save blood bank"}
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
