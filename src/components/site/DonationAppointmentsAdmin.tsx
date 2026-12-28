import { useEffect, useMemo, useState } from "react";
import { toast } from "sonner";
import {
  AlertTriangle,
  CheckCircle2,
  Clock,
  Download,
  Mail,
  MessageCircle,
  Phone,
  RefreshCw,
  Save,
  Send,
} from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { callFunction } from "@/lib/api";
import {
  APPOINTMENT_STATUS_LABELS,
  csvSafeCell,
  type DonationAppointment,
  type DonationAppointmentStatus,
} from "@/lib/donateTypes";
import { parsePhoneList, whatsappPhone } from "@/lib/phone";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";

const STATUSES = Object.keys(APPOINTMENT_STATUS_LABELS) as DonationAppointmentStatus[];

function isOverdue(appt: DonationAppointment, slaHours = 24): boolean {
  if (appt.status !== "new" && appt.status !== "contacting_centre") return false;
  const ageMs = Date.now() - new Date(appt.created_at).getTime();
  return ageMs > slaHours * 60 * 60 * 1000;
}

function statusBadgeClass(status: DonationAppointmentStatus): string {
  switch (status) {
    case "confirmed":
      return "bg-sky-600 text-white";
    case "completed":
      return "bg-emerald-600 text-white";
    case "cancelled":
    case "deferred":
      return "bg-muted text-muted-foreground";
    case "contacting_centre":
    case "rescheduled":
      return "bg-amber-500 text-white";
    default:
      return "bg-primary text-primary-foreground";
  }
}

export function DonationAppointmentsAdmin() {
  const [rows, setRows] = useState<DonationAppointment[]>([]);
  const [centrePhones, setCentrePhones] = useState<Map<string, string>>(new Map());
  const [slaHours, setSlaHours] = useState<number>(24);
  const [loading, setLoading] = useState<boolean>(true);
  const [search, setSearch] = useState<string>("");
  const [statusFilter, setStatusFilter] = useState<string>("all");
  const [stateFilter, setStateFilter] = useState<string>("all");
  const [notesDraft, setNotesDraft] = useState<Record<string, string>>({});
  const [busyId, setBusyId] = useState<string | null>(null);
  const [resendingId, setResendingId] = useState<string | null>(null);

  async function load() {
    setLoading(true);
    const [apptRes, centreRes, settingRes] = await Promise.all([
      supabase
        .from("donation_appointments" as never)
        .select("*")
        .order("created_at", { ascending: false }),
      supabase
        .from("donation_centres" as never)
        .select("id, phone"),
      supabase
        .from("integration_settings")
        .select("extra")
        .eq("provider", "donate_notifications")
        .maybeSingle(),
    ]);

    if (apptRes.error) toast.error(apptRes.error.message);
    const list = (apptRes.data ?? []) as unknown as DonationAppointment[];
    setRows(list);
    setNotesDraft(Object.fromEntries(list.map((r) => [r.id, r.admin_notes ?? ""])));

    const cMap = new Map<string, string>();
    for (const c of (centreRes.data ?? []) as unknown as Array<{ id: string; phone: string | null }>) {
      if (c.phone) cMap.set(c.id, c.phone);
    }
    setCentrePhones(cMap);

    const extra = (settingRes.data?.extra ?? {}) as Record<string, unknown>;
    if (typeof extra.sla_hours === "number" && extra.sla_hours > 0) {
      setSlaHours(extra.sla_hours);
    }

    setLoading(false);
  }

  useEffect(() => {
    void load();
  }, []);

  const stateOptions = useMemo(
    () => Array.from(new Set(rows.map((r) => r.state))).sort(),
    [rows],
  );

  const visible = useMemo(() => {
    const q = search.trim().toLowerCase();
    return rows.filter((r) => {
      if (statusFilter === "overdue") {
        if (!isOverdue(r, slaHours)) return false;
      } else if (statusFilter !== "all" && r.status !== statusFilter) {
        return false;
      }
      if (stateFilter !== "all" && r.state !== stateFilter) return false;
      if (!q) return true;
      return [r.booking_code, r.full_name, r.phone, r.email, r.preferred_centre_name, r.state, r.blood_group]
        .filter(Boolean)
        .some((v) => String(v).toLowerCase().includes(q));
    });
  }, [rows, search, statusFilter, stateFilter, slaHours]);

  const metrics = useMemo(() => ({
    newCount: rows.filter((r) => r.status === "new").length,
    overdueCount: rows.filter((r) => isOverdue(r, slaHours)).length,
    confirmedCount: rows.filter((r) => r.status === "confirmed").length,
    completedCount: rows.filter((r) => r.status === "completed").length,
  }), [rows, slaHours]);

  async function updateStatus(appt: DonationAppointment, next: DonationAppointmentStatus) {
    setBusyId(appt.id);
    const patch: Record<string, unknown> = { status: next };
    if (next === "confirmed" && !appt.confirmed_at) patch.confirmed_at = new Date().toISOString();
    if (next === "completed" && !appt.completed_at) patch.completed_at = new Date().toISOString();

    const { error } = await supabase
      .from("donation_appointments" as never)
      .update(patch as never)
      .eq("id", appt.id);

    setBusyId(null);
    if (error) return toast.error(error.message);
    toast.success(`${appt.booking_code} updated to ${APPOINTMENT_STATUS_LABELS[next]}`);
    setRows((prev) =>
      prev.map((r) => (r.id === appt.id ? { ...r, ...(patch as Partial<DonationAppointment>) } : r)),
    );
  }

  async function saveNotes(appt: DonationAppointment) {
    setBusyId(appt.id);
    const text = (notesDraft[appt.id] ?? "").trim() || null;
    const { error } = await supabase
      .from("donation_appointments" as never)
      .update({ admin_notes: text } as never)
      .eq("id", appt.id);

    setBusyId(null);
    if (error) return toast.error(error.message);
    toast.success("Coordinator notes saved");
    setRows((prev) => prev.map((r) => (r.id === appt.id ? { ...r, admin_notes: text } : r)));
  }

  async function resendEmail(appt: DonationAppointment, target: "admin" | "donor" | "both") {
    setResendingId(appt.id);
    try {
      const res = await callFunction<{ ok: boolean; admin_status: string; donor_status: string; error?: string }>(
        "donate-appointment",
        { action: "resend_email", appointment_id: appt.id, target },
      );
      if (res.ok) {
        toast.success(`Email resent (Admin: ${res.admin_status} · Donor: ${res.donor_status})`);
      } else {
        toast.error(res.error || "Email resend failed");
      }
      await load();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Could not resend email");
    } finally {
      setResendingId(null);
    }
  }

  function exportCsv() {
    const header = [
      "Booking Code", "Status", "Full Name", "Phone", "Email", "Blood Group",
      "Last Donation", "90-Day Flag", "State", "City",
      "Preferred Centre", "Distance (km)", "Preferred Date", "Preferred Time",
      "Admin Email", "Donor Email", "Alert Donor Code", "Admin Notes", "Submitted At",
    ];
    const body = visible.map((r) => [
      r.booking_code, r.status, r.full_name, r.phone, r.email, r.blood_group,
      r.last_donation_window, r.recent_donation_warning ? "Yes" : "No",
      r.state, r.city ?? "", r.preferred_centre_name, r.distance_km ?? "",
      r.preferred_date, r.preferred_time, r.email_admin_status, r.email_donor_status,
      r.linked_donor_code ?? "", r.admin_notes ?? "", new Date(r.created_at).toLocaleString(),
    ]);
    const csv = [header, ...body].map((row) => row.map(csvSafeCell).join(",")).join("\n");
    const url = URL.createObjectURL(new Blob([csv], { type: "text/csv;charset=utf-8" }));
    const a = document.createElement("a");
    a.href = url;
    a.download = `donormatch-donations-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  }

  return (
    <div className="space-y-6">
      {/* KPI Strip */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <Card className="border-border/60">
          <CardContent className="p-4 flex items-center gap-3">
            <Clock className="h-5 w-5 text-primary" />
            <div>
              <div className="text-2xl font-bold">{metrics.newCount}</div>
              <div className="text-xs text-muted-foreground">New Requests</div>
            </div>
          </CardContent>
        </Card>
        <Card className={metrics.overdueCount > 0 ? "border-destructive/60 bg-destructive/5" : "border-border/60"}>
          <CardContent className="p-4 flex items-center gap-3">
            <AlertTriangle className={`h-5 w-5 ${metrics.overdueCount > 0 ? "text-destructive" : "text-muted-foreground"}`} />
            <div>
              <div className={`text-2xl font-bold ${metrics.overdueCount > 0 ? "text-destructive" : ""}`}>
                {metrics.overdueCount}
              </div>
              <div className="text-xs text-muted-foreground">Waiting &gt;{slaHours}h</div>
            </div>
          </CardContent>
        </Card>
        <Card className="border-border/60">
          <CardContent className="p-4 flex items-center gap-3">
            <CheckCircle2 className="h-5 w-5 text-sky-600" />
            <div>
              <div className="text-2xl font-bold">{metrics.confirmedCount}</div>
              <div className="text-xs text-muted-foreground">Confirmed</div>
            </div>
          </CardContent>
        </Card>
        <Card className="border-border/60">
          <CardContent className="p-4 flex items-center gap-3">
            <CheckCircle2 className="h-5 w-5 text-emerald-600" />
            <div>
              <div className="text-2xl font-bold">{metrics.completedCount}</div>
              <div className="text-xs text-muted-foreground">Completed</div>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Filters & Export */}
      <div className="flex flex-wrap items-center gap-3">
        <Input
          placeholder="Search code, donor, phone, centre…"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          className="max-w-xs"
        />
        <Select value={statusFilter} onValueChange={setStatusFilter}>
          <SelectTrigger className="w-48"><SelectValue placeholder="All statuses" /></SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All statuses</SelectItem>
            <SelectItem value="overdue">Overdue (&gt;{slaHours}h)</SelectItem>
            {STATUSES.map((s) => (
              <SelectItem key={s} value={s}>{APPOINTMENT_STATUS_LABELS[s]}</SelectItem>
            ))}
          </SelectContent>
        </Select>
        <Select value={stateFilter} onValueChange={setStateFilter}>
          <SelectTrigger className="w-52"><SelectValue placeholder="All states" /></SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All states</SelectItem>
            {stateOptions.map((st) => (
              <SelectItem key={st} value={st}>{st}</SelectItem>
            ))}
          </SelectContent>
        </Select>
        <div className="ml-auto flex gap-2">
          <Button variant="outline" size="sm" onClick={exportCsv} disabled={visible.length === 0}>
            <Download className="h-4 w-4" /> Export CSV
          </Button>
          <Button variant="outline" size="sm" onClick={load}>
            <RefreshCw className="h-4 w-4" /> Refresh
          </Button>
        </div>
      </div>

      {/* Queue List */}
      {loading ? (
        <div className="rounded-xl border border-dashed border-border p-12 text-center text-muted-foreground">
          Loading donation appointments…
        </div>
      ) : visible.length === 0 ? (
        <div className="rounded-xl border border-dashed border-border p-12 text-center text-muted-foreground">
          No donation appointments match your filter yet.
        </div>
      ) : (
        <div className="grid gap-4">
          {visible.map((appt) => {
            const overdue = isOverdue(appt, slaHours);
            const waNum = whatsappPhone(appt.phone_normalized || appt.phone);
            const waHref = `https://wa.me/${waNum}?text=${encodeURIComponent(
              `Hello ${appt.full_name}, this is DonorMatch.ng following up on your blood donation booking ${appt.booking_code} for ${appt.preferred_centre_name} (${appt.preferred_date}, ${appt.preferred_time}).`,
            )}`;
            const cPhones = appt.centre_id ? parsePhoneList(centrePhones.get(appt.centre_id)) : [];

            return (
              <Card
                key={appt.id}
                className={overdue ? "border-destructive/60 shadow-soft" : "border-border/60"}
              >
                <CardContent className="grid gap-4 p-5 lg:grid-cols-[1fr_240px]">
                  <div className="space-y-2.5">
                    <div className="flex flex-wrap items-center gap-2">
                      <Badge variant="outline" className="font-mono font-bold">{appt.booking_code}</Badge>
                      <span className="font-bold">{appt.full_name}</span>
                      <Badge variant="secondary">{appt.blood_group === "unknown" ? "BG unknown" : appt.blood_group}</Badge>
                      <Badge className={statusBadgeClass(appt.status)}>
                        {APPOINTMENT_STATUS_LABELS[appt.status]}
                      </Badge>
                      {overdue && (
                        <Badge variant="destructive">
                          <AlertTriangle className="mr-1 h-3 w-3" /> Overdue &gt;{slaHours}h
                        </Badge>
                      )}
                      {appt.recent_donation_warning && (
                        <Badge className="bg-amber-100 text-amber-900 border border-amber-300">
                          90-day flag
                        </Badge>
                      )}
                    </div>

                    <div className="text-sm text-muted-foreground">
                      <strong className="text-foreground">{appt.preferred_centre_name}</strong> · {appt.state}
                      {appt.distance_km != null && ` · ~${appt.distance_km} km`}
                    </div>

                    <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-muted-foreground">
                      <span>Date: <strong className="text-foreground">{appt.preferred_date}</strong> ({appt.preferred_time})</span>
                      <span>Submitted: {new Date(appt.created_at).toLocaleString()}</span>
                      {appt.linked_donor_code && (
                        <span className="font-mono text-emerald-700">Alert ID: {appt.linked_donor_code}</span>
                      )}
                    </div>

                    {appt.additional_info && (
                      <p className="rounded-lg bg-secondary/60 px-3 py-2 text-xs text-foreground">
                        <strong>Donor note:</strong> {appt.additional_info}
                      </p>
                    )}

                    {/* Quick Outreach Actions */}
                    <div className="flex flex-wrap items-center gap-2 pt-1">
                      <Button asChild variant="outline" size="sm">
                        <a href={`tel:${appt.phone_normalized || appt.phone}`}>
                          <Phone className="h-3.5 w-3.5" /> Call Donor
                        </a>
                      </Button>
                      <Button asChild variant="outline" size="sm">
                        <a href={waHref} target="_blank" rel="noopener noreferrer">
                          <MessageCircle className="h-3.5 w-3.5 text-emerald-600" /> WhatsApp Donor
                        </a>
                      </Button>
                      {cPhones[0] && (
                        <Button asChild variant="outline" size="sm">
                          <a href={cPhones[0].telHref}>
                            <Phone className="h-3.5 w-3.5 text-primary" /> Call Centre
                          </a>
                        </Button>
                      )}
                    </div>

                    {/* Email Audit Badges */}
                    <div className="flex flex-wrap items-center gap-2 pt-1 text-[11px]">
                      <Badge variant={appt.email_admin_status === "sent" ? "default" : appt.email_admin_status === "failed" ? "destructive" : "outline"}>
                        <Mail className="mr-1 h-3 w-3" /> Team email: {appt.email_admin_status}
                      </Badge>
                      <Badge variant={appt.email_donor_status === "sent" ? "default" : appt.email_donor_status === "failed" ? "destructive" : "outline"}>
                        <Mail className="mr-1 h-3 w-3" /> Donor receipt: {appt.email_donor_status}
                      </Badge>
                      <Button
                        variant="ghost"
                        size="sm"
                        className="h-6 px-2 text-[11px]"
                        disabled={resendingId === appt.id}
                        onClick={() => resendEmail(appt, "both")}
                      >
                        <Send className="mr-1 h-3 w-3" />
                        {resendingId === appt.id ? "Resending…" : "Resend emails"}
                      </Button>
                    </div>
                    {(appt.email_admin_error || appt.email_donor_error) && (
                      <p className="text-[11px] text-destructive">
                        {appt.email_admin_error || appt.email_donor_error}
                      </p>
                    )}
                  </div>

                  {/* Right Status & Coordinator Notes */}
                  <div className="space-y-2.5">
                    <Select
                      value={appt.status}
                      disabled={busyId === appt.id}
                      onValueChange={(v) => updateStatus(appt, v as DonationAppointmentStatus)}
                    >
                      <SelectTrigger><SelectValue /></SelectTrigger>
                      <SelectContent>
                        {STATUSES.map((s) => (
                          <SelectItem key={s} value={s}>{APPOINTMENT_STATUS_LABELS[s]}</SelectItem>
                        ))}
                      </SelectContent>
                    </Select>

                    <Textarea
                      rows={3}
                      placeholder="Coordinator notes (slot confirmed with Nurse X, etc.)"
                      value={notesDraft[appt.id] ?? ""}
                      onChange={(e) => setNotesDraft((prev) => ({ ...prev, [appt.id]: e.target.value }))}
                      className="text-xs"
                    />
                    <Button
                      variant="outline"
                      size="sm"
                      className="w-full"
                      disabled={busyId === appt.id}
                      onClick={() => saveNotes(appt)}
                    >
                      <Save className="h-3.5 w-3.5" /> Save note
                    </Button>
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
