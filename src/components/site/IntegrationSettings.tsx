import { useEffect, useState } from "react";
import { toast } from "sonner";
import { Save, Zap } from "lucide-react";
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
  );
}
