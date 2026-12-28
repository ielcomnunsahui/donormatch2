export type AccessTier =
  | "verified_partner"
  | "confirmed_donor_site"
  | "verify_before_visit"
  | "info_only";

export type GeoPrecision = "exact" | "street_approx" | "city_approx" | "missing";

export type DonationAppointmentStatus =
  | "new"
  | "contacting_centre"
  | "confirmed"
  | "completed"
  | "rescheduled"
  | "deferred"
  | "cancelled";

export interface DonationCentre {
  id: string;
  record_id: string | null;
  state: string;
  city: string;
  lga_area: string | null;
  geopolitical_zone: string | null;
  facility_name: string;
  facility_type: string | null;
  access_tier: AccessTier;
  donor_access_status: string | null;
  accreditation_status: string | null;
  evidence_date: string | null;
  last_checked: string | null;
  street_address: string | null;
  phone: string | null;
  email: string | null;
  website_or_booking_url: string | null;
  hours_notes: string | null;
  latitude: number | null;
  longitude: number | null;
  geo_precision: GeoPrecision;
  source_url: string | null;
  secondary_source_url: string | null;
  verification_notes: string | null;
  accepts_whole_blood: boolean;
  accepts_components: boolean;
  active: boolean;
  created_at: string;
  updated_at: string;
}

export interface DonationAppointment {
  id: string;
  booking_code: string;
  full_name: string;
  phone: string;
  phone_normalized: string;
  email: string;
  sex: "male" | "female" | "other" | null;
  age_confirmed_18_65: boolean;
  blood_group: string;
  last_donation_window: string;
  donation_type: string;
  recent_donation_warning: boolean;
  state: string;
  city: string | null;
  centre_id: string | null;
  preferred_centre_name: string;
  user_latitude: number | null;
  user_longitude: number | null;
  distance_km: number | null;
  preferred_date: string;
  preferred_time: "morning" | "afternoon";
  additional_info: string | null;
  consent_accepted: boolean;
  consent_timestamp: string;
  join_emergency_alerts: boolean;
  linked_donor_code: string | null;
  status: DonationAppointmentStatus;
  admin_notes: string | null;
  assigned_to: string | null;
  confirmed_at: string | null;
  completed_at: string | null;
  email_admin_status: "pending" | "sent" | "queued" | "failed";
  email_donor_status: "pending" | "sent" | "queued" | "failed";
  email_admin_error: string | null;
  email_donor_error: string | null;
  email_sent_at: string | null;
  n8n_status: string | null;
  n8n_error: string | null;
  created_at: string;
  updated_at: string;
}

export const TIER_META: Record<
  AccessTier,
  { label: string; shortLabel: string; rank: number; badgeClass: string; pinColor: string; hint: string }
> = {
  verified_partner: {
    label: "Verified DonorMatch Partner",
    shortLabel: "Verified Partner",
    rank: 0,
    badgeClass: "bg-emerald-100 text-emerald-900 border-emerald-300",
    pinColor: "#059669",
    hint: "Direct appointment coordination with DonorMatch.",
  },
  confirmed_donor_site: {
    label: "Confirmed Donor Site",
    shortLabel: "Confirmed Site",
    rank: 1,
    badgeClass: "bg-sky-100 text-sky-900 border-sky-300",
    pinColor: "#0284c7",
    hint: "Active donor listing — call or await confirmation before travel.",
  },
  verify_before_visit: {
    label: "Confirm Walk-In First",
    shortLabel: "Confirm First",
    rank: 2,
    badgeClass: "bg-amber-100 text-amber-900 border-amber-300",
    pinColor: "#d97706",
    hint: "Hospital bank or drive venue — confirm current walk-in hours first.",
  },
  info_only: {
    label: "NBSA / Screening Info",
    shortLabel: "Info Only",
    rank: 3,
    badgeClass: "bg-slate-100 text-slate-700 border-slate-300",
    pinColor: "#64748b",
    hint: "Administrative/screening centre — call to verify donor collection.",
  },
};

export const APPOINTMENT_STATUS_LABELS: Record<DonationAppointmentStatus, string> = {
  new: "New",
  contacting_centre: "Contacting centre",
  confirmed: "Confirmed",
  completed: "Completed",
  rescheduled: "Rescheduled",
  deferred: "Deferred",
  cancelled: "Cancelled",
};

export const BLOOD_GROUPS = ["A+", "A-", "B+", "B-", "AB+", "AB-", "O+", "O-", "unknown"] as const;

export const DONATION_WINDOW_OPTIONS = [
  { value: "never", label: "Never donated before", helper: "Welcome, first-time hero!" },
  { value: "under_3m", label: "Within the last 3 months", helper: "We'll double-check your 90-day recovery window" },
  { value: "3_to_6m", label: "3–6 months ago", helper: "Usually ready to donate again" },
  { value: "over_6m", label: "More than 6 months ago", helper: "Ready whenever you are" },
  { value: "not_sure", label: "Not sure", helper: "Facility staff will advise during screening" },
] as const;

export const CONSENT_DECLARATION_TEXT =
  "I consent to DonorMatch sharing the information I have provided with my selected partner blood bank for appointment coordination. I understand that submitting this form does not guarantee an appointment or establish my medical eligibility to donate blood. I agree to undergo the necessary medical assessment and screening at the selected blood bank.";

/**
 * Generates Google Calendar template URL using Africa/Lagos (WAT = UTC+1) fixed slot times.
 */
export function buildDonationGoogleCalendarUrl(opts: {
  bookingCode: string;
  centreName: string;
  address?: string | null;
  state: string;
  preferredDate: string; // YYYY-MM-DD
  preferredTime: "morning" | "afternoon";
}): string {
  // 09:00-12:00 WAT => 08:00-11:00 UTC | 13:00-16:00 WAT => 12:00-15:00 UTC
  const compactDate = opts.preferredDate.replace(/-/g, "");
  const dates =
    opts.preferredTime === "morning"
      ? `${compactDate}T080000Z/${compactDate}T110000Z`
      : `${compactDate}T120000Z/${compactDate}T150000Z`;
  const params = new URLSearchParams({
    action: "TEMPLATE",
    text: `Blood Donation Appointment (${opts.bookingCode}) — DonorMatch.ng`,
    dates,
    location: [opts.centreName, opts.address, opts.state, "Nigeria"].filter(Boolean).join(", "),
    details: [
      `DonorMatch Booking Reference: ${opts.bookingCode}`,
      `Preferred Centre: ${opts.centreName}`,
      "Remember: Eat a good meal, hydrate well, bring a valid photo ID, and confirm final slot with the centre/coordinator.",
    ].join("\n\n"),
  });
  return `https://calendar.google.com/calendar/render?${params.toString()}`;
}

export function downloadDonationIcs(opts: {
  bookingCode: string;
  centreName: string;
  address?: string | null;
  state: string;
  preferredDate: string;
  preferredTime: "morning" | "afternoon";
}) {
  const compactDate = opts.preferredDate.replace(/-/g, "");
  const dtStart = opts.preferredTime === "morning" ? `${compactDate}T080000Z` : `${compactDate}T120000Z`;
  const dtEnd = opts.preferredTime === "morning" ? `${compactDate}T110000Z` : `${compactDate}T150000Z`;
  const stamp = new Date().toISOString().replace(/[-:]/g, "").replace(/\.\d{3}Z$/, "Z");
  const esc = (s: string) => s.replace(/\\/g, "\\\\").replace(/;/g, "\\;").replace(/,/g, "\\,");
  const loc = [opts.centreName, opts.address, opts.state, "Nigeria"].filter(Boolean).join(", ");

  const ics = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//DonorMatch.ng//Donate Now//EN",
    "BEGIN:VEVENT",
    `UID:${opts.bookingCode}@donormatch.ng`,
    `DTSTAMP:${stamp}`,
    `DTSTART:${dtStart}`,
    `DTEND:${dtEnd}`,
    `SUMMARY:${esc(`Blood Donation (${opts.bookingCode}) — DonorMatch.ng`)}`,
    `LOCATION:${esc(loc)}`,
    "DESCRIPTION:Eat well, hydrate, bring valid photo ID, and confirm your final slot before travelling.",
    "BEGIN:VALARM",
    "TRIGGER:-PT60M",
    "ACTION:DISPLAY",
    "DESCRIPTION:Reminder: Your DonorMatch blood donation visit is coming up.",
    "END:VALARM",
    "END:VEVENT",
    "END:VCALENDAR",
  ].join("\r\n");

  const blob = new Blob([ics], { type: "text/calendar;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `donormatch-${opts.bookingCode.toLowerCase()}.ics`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

/** Excel formula-injection safe CSV cell wrapper */
export function csvSafeCell(value: unknown): string {
  const s = String(value ?? "");
  const neutralized = /^[=+\-@\t\r]/.test(s) ? `'${s}` : s;
  return `"${neutralized.replace(/"/g, '""')}"`;
}
