import { useEffect, useState } from "react";
import { toast } from "sonner";
import { Mail, Save, Zap } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Card, CardContent } from "@/components/ui/card";
import { supabase } from "@/integrations/supabase/client";
import { callFunction } from "@/lib/api";

type Row = {
  id: string;
  provider: string;
  label: string | null;
  enabled: boolean;
  webhook_url: string | null;
  updated_at: string;
};

export function IntegrationSettings() {
  const [row, setRow] = useState<Row | null>(null);
  const [url, setUrl] = useState("");
  const [enabled, setEnabled] = useState(true);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [testing, setTesting] = useState(false);

  async function load() {
    setLoading(true);
    const { data, error } = await supabase
      .from("integration_settings")
      .select("*")
      .eq("provider", "n8n")
      .maybeSingle();
    if (error) toast.error(error.message);
    const r = (data ?? null) as Row | null;
    setRow(r);
    setUrl(r?.webhook_url ?? "");
    setEnabled(r?.enabled ?? true);
    setLoading(false);
  }

  useEffect(() => { void load(); }, []);

  async function save() {
    setBusy(true);
    const payload = {
      provider: "n8n",
      label: "Emergency blood request workflow",
      webhook_url: url.trim() || null,
      enabled,
    };
    const { error } = row
      ? await supabase.from("integration_settings").update(payload).eq("id", row.id)
      : await supabase.from("integration_settings").insert(payload);
    setBusy(false);
    if (error) return toast.error(error.message);
    toast.success("Webhook settings saved");
    void load();
  }

  async function sendTest() {
    setTesting(true);
    try {
      const res = await callFunction<{ ok: boolean; status: number | null; message: string }>("n8n-emergency", {
        action: "test",
      });
      if (res.ok) toast.success(`n8n answered: ${res.message}`);
      else toast.error(`n8n did not answer properly: ${res.message}`);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "The test could not be sent");
    } finally {
      setTesting(false);
    }
  }

  return (
    <div className="grid gap-6">
    <Card className="border-border/60 shadow-soft">
      <CardContent className="p-6 grid gap-4">
        <div className="flex items-center gap-2">
          <Zap className="h-5 w-5 text-primary" />
          <h2 className="text-lg font-semibold">Emergency matching workflow (n8n)</h2>
        </div>
        <p className="text-sm text-muted-foreground">
          This is the address DonorMatch calls when a paid emergency request needs donors. Swap between your n8n test
          address and the live one here — no code change needed.
        </p>

        <div className="grid gap-2">
          <Label htmlFor="webhook">Webhook address</Label>
          <Input
            id="webhook"
            value={url}
            disabled={loading}
            onChange={(e) => setUrl(e.target.value)}
            placeholder="https://donormatch.app.n8n.cloud/webhook/emergency-blood-request"
          />
          <p className="text-xs text-muted-foreground">
            Leave blank to keep using the address stored in your backend secrets.
          </p>
        </div>

        <label className="flex items-center gap-3 rounded-lg border border-border p-4 text-sm">
          <Switch checked={enabled} onCheckedChange={setEnabled} />
          <span>Send donor alerts to this workflow</span>
        </label>

        <div className="flex flex-wrap items-center gap-3">
          <Button variant="hero" onClick={save} disabled={busy || loading}>
            <Save className="h-4 w-4" /> {busy ? "Saving…" : "Save"}
          </Button>
          <Button variant="outline" onClick={sendTest} disabled={testing}>
            {testing ? "Testing…" : "Send test"}
          </Button>
          {row && (
            <span className="text-xs text-muted-foreground">
              Last updated {new Date(row.updated_at).toLocaleString()}
            </span>
          )}
        </div>
      </CardContent>
    </Card>
    <DonateNotificationSettings />
    </div>
  );
}

function DonateNotificationSettings() {
  const [rowId, setRowId] = useState<string | null>(null);
  const [notifyEmail, setNotifyEmail] = useState("team.donormatch@gmail.com");
  const [ccEmail, setCcEmail] = useState("hello@donormatch.ng");
  const [fromEmail, setFromEmail] = useState("DonorMatch.ng <hello@donormatch.ng>");
  const [slaHours, setSlaHours] = useState("24");
  const [webhookUrl, setWebhookUrl] = useState("");
  const [enabled, setEnabled] = useState(true);
  const [saving, setSaving] = useState(false);
  const [testing, setTesting] = useState(false);

  useEffect(() => {
    (async () => {
      const { data } = await supabase
        .from("integration_settings")
        .select("*")
        .eq("provider", "donate_notifications")
        .maybeSingle();
      if (!data) return;
      setRowId(data.id);
      setEnabled(Boolean(data.enabled));
      setWebhookUrl(data.webhook_url ?? "");
      const extra = (data.extra && typeof data.extra === "object" ? data.extra : {}) as Record<string, unknown>;
      if (typeof extra.notification_email === "string") setNotifyEmail(extra.notification_email);
      if (typeof extra.cc_email === "string") setCcEmail(extra.cc_email);
      if (typeof extra.from_email === "string") setFromEmail(extra.from_email);
      if (typeof extra.sla_hours === "number") setSlaHours(String(extra.sla_hours));
    })();
  }, []);

  async function save() {
    setSaving(true);
    const payload = {
      provider: "donate_notifications",
      label: "Donation booking notifications",
      enabled,
      webhook_url: webhookUrl.trim() || null,
      extra: {
        notification_email: notifyEmail.trim() || "team.donormatch@gmail.com",
        cc_email: ccEmail.trim() || "",
        from_email: fromEmail.trim() || "DonorMatch.ng <hello@donormatch.ng>",
        sla_hours: Math.max(1, Number(slaHours) || 24),
      },
    };
    const { error } = rowId
      ? await supabase.from("integration_settings").update(payload).eq("id", rowId)
      : await supabase.from("integration_settings").insert(payload);
    setSaving(false);
    if (error) return toast.error(error.message);
    toast.success("Donation notification settings saved");
  }

  async function testEmail() {
    setTesting(true);
    try {
      const res = await callFunction<{ ok: boolean; message: string }>("donate-appointment", {
        action: "test_email",
      });
      if (res.ok) toast.success(`Test email sent: ${res.message}`);
      else toast.error(`Test email failed: ${res.message}`);
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Test email failed");
    } finally {
      setTesting(false);
    }
  }

  return (
    <Card className="border-border/60 shadow-soft">
      <CardContent className="p-6 grid gap-4">
        <div className="flex items-center gap-2">
          <Mail className="h-5 w-5 text-primary" />
          <h2 className="text-lg font-semibold">Donation booking notifications</h2>
        </div>
        <p className="text-sm text-muted-foreground">
          Controls where new /donate appointment requests are emailed, the SLA overdue warning window, and an optional n8n webhook.
        </p>
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="grid gap-2">
            <Label htmlFor="notify-email">Official inbox (To)</Label>
            <Input id="notify-email" type="email" value={notifyEmail} onChange={(e) => setNotifyEmail(e.target.value)} />
          </div>
          <div className="grid gap-2">
            <Label htmlFor="cc-email">Secondary inbox (CC, optional)</Label>
            <Input id="cc-email" type="email" value={ccEmail} onChange={(e) => setCcEmail(e.target.value)} />
          </div>
          <div className="grid gap-2">
            <Label htmlFor="from-email">Sender (From)</Label>
            <Input id="from-email" value={fromEmail} onChange={(e) => setFromEmail(e.target.value)} />
          </div>
          <div className="grid gap-2">
            <Label htmlFor="sla-hours">Overdue SLA warning (hours)</Label>
            <Input id="sla-hours" type="number" min={1} max={168} value={slaHours} onChange={(e) => setSlaHours(e.target.value)} />
          </div>
          <div className="grid gap-2 sm:col-span-2">
            <Label htmlFor="donate-webhook">Optional n8n appointment webhook (POST JSON)</Label>
            <Input id="donate-webhook" value={webhookUrl} onChange={(e) => setWebhookUrl(e.target.value)} placeholder="https://..." />
          </div>
        </div>
        <label className="flex items-center gap-3 rounded-lg border border-border p-4 text-sm">
          <Switch checked={enabled} onCheckedChange={setEnabled} />
          <span>Send booking emails &amp; webhooks on new /donate submissions</span>
        </label>
        <div className="flex flex-wrap gap-3">
          <Button variant="hero" onClick={save} disabled={saving}>
            <Save className="h-4 w-4" /> {saving ? "Saving…" : "Save notification settings"}
          </Button>
          <Button variant="outline" onClick={testEmail} disabled={testing}>
            {testing ? "Sending…" : "Send test email"}
          </Button>
        </div>
      </CardContent>
    </Card>
  );
}
