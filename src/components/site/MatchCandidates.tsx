import { useState } from "react";
import { toast } from "sonner";
import { ChevronDown, ChevronUp, LoaderCircle, MapPin, MessageCircle, Phone, RefreshCw, ShieldAlert, Users } from "lucide-react";
import { callFunction } from "@/lib/api";
import { supabase } from "@/integrations/supabase/client";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";

type Candidate = {
  id: string;
  score: number;
  distance_km: number | null;
  match_reason: Record<string, unknown>;
  status: string;
  contacted_at: string | null;
  donor: {
    full_name: string; donor_code: string; phone: string; blood_type: string;
    city: string; availability: string; last_donation_date: string | null;
  } | null;
  ambassador: {
    full_name: string; ambassador_code: string; phone: string; blood_group: string;
    state: string | null; lga: string | null; school: string | null; last_donation_date: string | null;
  } | null;
};

type MatchingResponse = { matches: Candidate[]; saved?: number };
type MatchRequest = { id: string; payment_status: string; blood_type: string; state: string | null; lga: string | null };

function whatsappPhone(phone: string) {
  const digits = phone.replace(/\D/g, "");
  return digits.startsWith("0") ? `234${digits.slice(1)}` : digits;
}

function statusVariant(status: string): "default" | "secondary" | "destructive" | "outline" {
  if (status === "accepted") return "default";
  if (status === "declined" || status === "unavailable") return "destructive";
  if (status === "contacted") return "secondary";
  return "outline";
}

export function MatchCandidates({ 
  request, 
  onPaymentUpdated 
}: { 
  request: MatchRequest;
  onPaymentUpdated?: (status: string) => void;
}) {
  const [expanded, setExpanded] = useState(false);
  const [matches, setMatches] = useState<Candidate[]>([]);
  const [includeAmbassadors, setIncludeAmbassadors] = useState(true);
  const [busy, setBusy] = useState(false);
  const [paymentStatus, setPaymentStatus] = useState(request.payment_status);

  const eligibleToRun = ["paid", "subscription"].includes(paymentStatus);

  async function loadMatches() {
    setBusy(true);
    try {
      const response = await callFunction<MatchingResponse>("donor-matching", {
        action: "list", request_id: request.id,
      });
      setMatches(response.matches ?? []);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not load matches");
    } finally {
      setBusy(false);
    }
  }

  async function toggleExpanded() {
    const next = !expanded;
    setExpanded(next);
    if (next) await loadMatches();
  }

  async function runMatching(isOverride = false) {
    setBusy(true);
    try {
      // If running an override on an unpaid request, update database payment status first
      if (isOverride || !eligibleToRun) {
        const { error: updateError } = await supabase
          .from("blood_requests")
          .update({ payment_status: "paid" })
          .eq("id", request.id);

        if (updateError) {
          throw new Error(`Failed to apply admin payment override: ${updateError.message}`);
        }

        setPaymentStatus("paid");
        onPaymentUpdated?.("paid");
        toast.info("Request marked as paid (Admin override)");
      }

      const response = await callFunction<MatchingResponse>("donor-matching", {
        action: "run",
        request_id: request.id,
        include_ambassadors: includeAmbassadors,
        limit: 10,
      });

      setMatches(response.matches ?? []);
      setExpanded(true);
      toast.success(`${response.matches?.length ?? response.saved ?? 0} candidates ranked and saved`);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not run donor matching");
    } finally {
      setBusy(false);
    }
  }

  async function updateStatus(matchId: string, status: string) {
    try {
      await callFunction("donor-matching", { action: "update", match_id: matchId, status });
      setMatches((current) => current.map((match) => match.id === matchId
        ? { ...match, status, contacted_at: status === "contacted" ? new Date().toISOString() : match.contacted_at }
        : match));
      if (status === "contacted") toast.success("Candidate marked as contacted");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not update candidate status");
    }
  }

  return (
    <div className="mt-4 rounded-xl border border-border/70 bg-muted/20 p-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <div className="flex items-center gap-2 font-semibold">
            <Users className="h-4 w-4 text-primary" /> Internal donor matches
          </div>
          <p className="mt-1 text-xs text-muted-foreground">
            Ranks the best 10 consenting, compatible candidates. Recent donations within 90 days are excluded.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button size="sm" variant="outline" onClick={toggleExpanded} disabled={busy}>
            {expanded ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
            {expanded ? "Hide matches" : "View matches"}
          </Button>

          {eligibleToRun ? (
            <Button size="sm" variant="hero" onClick={() => runMatching(false)} disabled={busy}>
              {busy ? <LoaderCircle className="h-4 w-4 animate-spin" /> : <RefreshCw className="h-4 w-4" />}
              {busy ? "Working…" : "Run matching"}
            </Button>
          ) : (
            <Button 
              size="sm" 
              variant="default" 
              className="bg-amber-600 hover:bg-amber-700 text-white" 
              onClick={() => runMatching(true)} 
              disabled={busy}
            >
              {busy ? <LoaderCircle className="h-4 w-4 animate-spin" /> : <ShieldAlert className="h-4 w-4" />}
              {busy ? "Overriding…" : "Override & Run Match"}
            </Button>
          )}
        </div>
      </div>

      {!eligibleToRun && (
        <p className="mt-2 text-xs text-amber-600 dark:text-amber-400">
          Unpaid request: Click "Override & Run Match" to mark as paid and immediately rank donors.
        </p>
      )}

      <div className="mt-3 flex items-center gap-2">
        <Checkbox 
          id={`include-ambassadors-${request.id}`} 
          checked={includeAmbassadors} 
          onCheckedChange={(checked) => setIncludeAmbassadors(checked === true)} 
        />
        <Label htmlFor={`include-ambassadors-${request.id}`} className="cursor-pointer text-sm font-normal">
          Include willing ambassadors with known blood groups
        </Label>
      </div>

      {expanded && (
        <div className="mt-4 grid gap-3">
          {busy && matches.length === 0 ? (
            <p className="text-sm text-muted-foreground">Loading matches…</p>
          ) : matches.length === 0 ? (
            <div className="rounded-lg border border-dashed border-border p-5 text-center text-sm text-muted-foreground">
              No matches saved yet. Run matching to rank registered candidates.
            </div>
          ) : matches.map((match) => {
            const person = match.donor ?? match.ambassador;
            if (!person) return null;
            const isAmbassador = Boolean(match.ambassador);
            const code = isAmbassador ? match.ambassador!.ambassador_code : match.donor!.donor_code;
            const bloodGroup = isAmbassador ? match.ambassador!.blood_group : match.donor!.blood_type;
            const location = isAmbassador
              ? [match.ambassador!.lga, match.ambassador!.state].filter(Boolean).join(", ")
              : match.donor!.city;
            const lastDonation = person.last_donation_date;
            const phone = person.phone;
            const message = `Hello ${person.full_name}, DonorMatch has a ${request.blood_type} blood request near ${[request.lga, request.state].filter(Boolean).join(", ")}. Are you available to help?`;
            const waUrl = `https://wa.me/${whatsappPhone(phone)}?text=${encodeURIComponent(message)}`;

            return (
              <Card key={match.id} className="border-border/70 bg-background">
                <CardContent className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-semibold">{person.full_name}</span>
                      <Badge variant="outline" className="font-mono">{code}</Badge>
                      <Badge variant="secondary">{bloodGroup}</Badge>
                      <Badge variant={statusVariant(match.status)} className="capitalize">{match.status}</Badge>
                      {isAmbassador && <Badge variant="outline">Ambassador</Badge>}
                    </div>
                    <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-muted-foreground">
                      <span>{phone}</span>
                      {location && <span className="inline-flex items-center gap-1"><MapPin className="h-3.5 w-3.5" />{location}</span>}
                      <span>{match.distance_km !== null ? `${Number(match.distance_km).toFixed(1)} km` : "Area match"}</span>
                      {lastDonation && <span>Last donated {lastDonation}</span>}
                    </div>
                    <div className="mt-2 flex flex-wrap gap-2 text-xs text-muted-foreground">
                      <span>Match score: {match.score}/100</span>
                      {match.match_reason?.availability !== undefined && <span>Availability: {String(match.match_reason.availability)}/15</span>}
                      {match.match_reason?.location !== undefined && <span>Location: {String(match.match_reason.location)}/40</span>}
                    </div>
                  </div>
                  <div className="flex shrink-0 flex-wrap gap-2">
                    <Button asChild size="sm" variant="outline" onClick={() => void updateStatus(match.id, "contacted")}>
                      <a href={`tel:${phone}`} aria-label={`Call ${person.full_name}`}><Phone className="h-4 w-4" />Call</a>
                    </Button>
                    <Button asChild size="sm" variant="outline" onClick={() => void updateStatus(match.id, "contacted")}>
                      <a href={waUrl} target="_blank" rel="noreferrer" aria-label={`WhatsApp ${person.full_name}`}><MessageCircle className="h-4 w-4" />WhatsApp</a>
                    </Button>
                    <Select value={match.status} onValueChange={(status) => void updateStatus(match.id, status)}>
                      <SelectTrigger aria-label={`Update status for ${person.full_name}`} className="w-36 capitalize">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        {["suggested", "contacted", "accepted", "declined", "unavailable"].map((status) => (
                          <SelectItem key={status} value={status} className="capitalize">{status}</SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
}
