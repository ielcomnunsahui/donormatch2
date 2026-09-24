import { useEffect, useMemo, useState } from "react";
import { toast } from "sonner";
import { Download, Plus, Save, Trash2, RefreshCw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { supabase } from "@/integrations/supabase/client";

type Community = {
  id: string;
  name: string;
  kind: string;
  whatsapp_url: string | null;
  state: string | null;
  active: boolean;
};

type Ambassador = {
  id: string;
  ambassador_code: string;
  full_name: string;
  phone: string;
  email: string | null;
  state: string | null;
  lga: string | null;
  school: string | null;
  registering_under: string;
  community_id: string | null;
  blood_group: string | null;
  donated_before: boolean;
  willing_to_donate: boolean;
  last_donation_date: string | null;
  preferred_donation_state: string | null;
  created_at: string;
};

export function AmbassadorAdmin() {
  const [ambassadors, setAmbassadors] = useState<Ambassador[]>([]);
  const [communities, setCommunities] = useState<Community[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState("all");

  async function load() {
    setLoading(true);
    const [a, c] = await Promise.all([
      supabase.from("ambassadors").select("*").order("created_at", { ascending: false }),
      supabase.from("ambassador_communities").select("*").order("name"),
    ]);
    for (const res of [a, c]) if (res.error) toast.error(res.error.message);
    setAmbassadors((a.data ?? []) as Ambassador[]);
    setCommunities((c.data ?? []) as Community[]);
    setLoading(false);
  }

  useEffect(() => { void load(); }, []);

  const byId = useMemo(() => new Map(communities.map((c) => [c.id, c])), [communities]);

  const visible = useMemo(() => {
    const q = search.trim().toLowerCase();
    return ambassadors.filter((a) => {
      if (filter !== "all" && a.community_id !== filter) return false;
      if (!q) return true;
      return [a.full_name, a.ambassador_code, a.phone, a.email, a.school, a.state, a.lga]
        .filter(Boolean)
        .some((v) => String(v).toLowerCase().includes(q));
    });
  }, [ambassadors, search, filter]);

  function exportCsv() {
    const header = [
      "Ambassador ID", "Name", "Phone", "Email", "State", "LGA", "School", "Registering under",
      "Community", "Blood group", "Donated before", "Willing to donate", "Last donation",
      "Preferred state", "Registered",
    ];
    const rows = visible.map((a) => [
      a.ambassador_code, a.full_name, a.phone, a.email ?? "", a.state ?? "", a.lga ?? "", a.school ?? "",
      a.registering_under, a.community_id ? byId.get(a.community_id)?.name ?? "" : "",
      a.blood_group ?? "", a.donated_before ? "Yes" : "No", a.willing_to_donate ? "Yes" : "No",
      a.last_donation_date ?? "", a.preferred_donation_state ?? "", new Date(a.created_at).toLocaleString(),
    ]);
    const csv = [header, ...rows]
      .map((r) => r.map((v) => `"${String(v).replace(/"/g, '""')}"`).join(","))
      .join("\n");
    const url = URL.createObjectURL(new Blob([csv], { type: "text/csv;charset=utf-8" }));
    const link = document.createElement("a");
    link.href = url;
    link.download = `donormatch-ambassadors-${new Date().toISOString().slice(0, 10)}.csv`;
    link.click();
    URL.revokeObjectURL(url);
  }

  return (
    <Tabs defaultValue="people">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <TabsList>
          <TabsTrigger value="people">Ambassadors ({ambassadors.length})</TabsTrigger>
          <TabsTrigger value="communities">Schools & communities ({communities.length})</TabsTrigger>
        </TabsList>
        <Button variant="outline" size="sm" onClick={load}><RefreshCw className="h-4 w-4" /> Refresh</Button>
      </div>

      <TabsContent value="people" className="mt-6 grid gap-4">
        <div className="flex flex-wrap gap-3">
          <Input
            placeholder="Search name, ID, phone, school…"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="max-w-xs"
          />
          <Select value={filter} onValueChange={setFilter}>
            <SelectTrigger className="w-64"><SelectValue placeholder="All communities" /></SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All communities</SelectItem>
              {communities.map((c) => <SelectItem key={c.id} value={c.id}>{c.name}</SelectItem>)}
            </SelectContent>
          </Select>
          <Button variant="outline" onClick={exportCsv} disabled={!visible.length}>
            <Download className="h-4 w-4" /> Export CSV
          </Button>
        </div>

        {loading ? (
          <Empty text="Loading…" />
        ) : visible.length === 0 ? (
          <Empty text="No ambassadors yet." />
        ) : (
          visible.map((a) => (
            <Card key={a.id} className="border-border/60">
              <CardContent className="p-5">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-semibold">{a.full_name}</span>
                  <Badge variant="outline" className="font-mono">{a.ambassador_code}</Badge>
                  {a.blood_group && <Badge variant="secondary">{a.blood_group}</Badge>}
                  <Badge className="capitalize">{a.registering_under}</Badge>
                  {a.community_id && <Badge variant="outline">{byId.get(a.community_id)?.name ?? "—"}</Badge>}
                  {a.willing_to_donate && <Badge className="bg-emerald-600 text-white">Willing to donate</Badge>}
                </div>
                <div className="mt-2 text-sm text-muted-foreground">
                  {a.phone}
                  {a.email && ` · ${a.email}`}
                  {(a.lga || a.state) && ` · ${[a.lga, a.state].filter(Boolean).join(", ")}`}
                  {a.school && ` · ${a.school}`}
                </div>
                <div className="mt-1 text-xs text-muted-foreground">
                  Donated before: {a.donated_before ? "Yes" : "No"}
                  {a.last_donation_date && ` · Last donated ${a.last_donation_date}`}
                  {a.preferred_donation_state && ` · Prefers ${a.preferred_donation_state}`}
                  {" · "}
                  {new Date(a.created_at).toLocaleString()}
                </div>
              </CardContent>
            </Card>
          ))
        )}
      </TabsContent>

      <TabsContent value="communities" className="mt-6 grid gap-4">
        <NewCommunity onCreated={load} />
        {communities.map((c) => (
          <CommunityRow key={c.id} community={c} onChanged={load} />
        ))}
      </TabsContent>
    </Tabs>
  );
}

function NewCommunity({ onCreated }: { onCreated: () => void }) {
  const [kind, setKind] = useState("campus");
  const [busy, setBusy] = useState(false);

  async function add(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = e.currentTarget;
    const fd = new FormData(form);
    setBusy(true);
    const { error } = await supabase.from("ambassador_communities").insert({
      name: String(fd.get("name") ?? "").trim(),
      whatsapp_url: String(fd.get("whatsapp_url") ?? "").trim() || null,
      kind,
      active: true,
    });
    setBusy(false);
    if (error) return toast.error(error.message);
    toast.success("Community added");
    form.reset();
    onCreated();
  }

  return (
    <Card className="border-dashed border-border/60">
      <CardContent className="p-5">
        <form onSubmit={add} className="grid gap-3 sm:grid-cols-[1fr_1fr_140px_auto] sm:items-end">
          <div className="grid gap-2">
            <Label htmlFor="new_name">School or state name</Label>
            <Input id="new_name" name="name" required maxLength={160} placeholder="e.g. University of Lagos" />
          </div>
          <div className="grid gap-2">
            <Label htmlFor="new_url">WhatsApp group link</Label>
            <Input id="new_url" name="whatsapp_url" placeholder="https://chat.whatsapp.com/…" />
          </div>
          <div className="grid gap-2">
            <Label htmlFor="new_kind">Type</Label>
            <Select value={kind} onValueChange={setKind}>
              <SelectTrigger id="new_kind"><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="campus">Campus</SelectItem>
                <SelectItem value="state">State</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <Button type="submit" variant="hero" disabled={busy}><Plus className="h-4 w-4" /> Add</Button>
        </form>
      </CardContent>
    </Card>
  );
}

function CommunityRow({ community, onChanged }: { community: Community; onChanged: () => void }) {
  const [name, setName] = useState(community.name);
  const [url, setUrl] = useState(community.whatsapp_url ?? "");
  const [kind, setKind] = useState(community.kind);
  const [busy, setBusy] = useState(false);

  async function save() {
    setBusy(true);
    const { error } = await supabase
      .from("ambassador_communities")
      .update({ name: name.trim(), whatsapp_url: url.trim() || null, kind })
      .eq("id", community.id);
    setBusy(false);
    if (error) return toast.error(error.message);
    toast.success("Saved");
    onChanged();
  }

  async function toggleActive() {
    const { error } = await supabase
      .from("ambassador_communities")
      .update({ active: !community.active })
      .eq("id", community.id);
    if (error) return toast.error(error.message);
    onChanged();
  }

  async function remove() {
    if (!confirm(`Delete "${community.name}"? Ambassadors already registered keep their records.`)) return;
    const { error } = await supabase.from("ambassador_communities").delete().eq("id", community.id);
    if (error) return toast.error(error.message);
    toast.success("Community deleted");
    onChanged();
  }

  return (
    <Card className="border-border/60">
      <CardContent className="p-5 grid gap-3 sm:grid-cols-[1fr_1.4fr_140px_auto] sm:items-end">
        <div className="grid gap-2">
          <Label>Name</Label>
          <Input value={name} onChange={(e) => setName(e.target.value)} maxLength={160} />
        </div>
        <div className="grid gap-2">
          <Label>WhatsApp link</Label>
          <Input value={url} onChange={(e) => setUrl(e.target.value)} placeholder="https://chat.whatsapp.com/…" />
        </div>
        <div className="grid gap-2">
          <Label>Type</Label>
          <Select value={kind} onValueChange={setKind}>
            <SelectTrigger><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value="campus">Campus</SelectItem>
              <SelectItem value="state">State</SelectItem>
            </SelectContent>
          </Select>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button size="sm" variant="hero" onClick={save} disabled={busy}><Save className="h-4 w-4" /> Save</Button>
          <Button size="sm" variant="outline" onClick={toggleActive}>
            {community.active ? "Hide" : "Show"}
          </Button>
          <Button size="sm" variant="ghost" onClick={remove}><Trash2 className="h-4 w-4" /></Button>
        </div>
      </CardContent>
    </Card>
  );
}

function Empty({ text }: { text: string }) {
  return <div className="rounded-xl border border-dashed border-border p-12 text-center text-muted-foreground">{text}</div>;
}
