import { corsHeaders } from 'npm:@supabase/supabase-js@2/cors';
import { createClient } from 'npm:@supabase/supabase-js@2';
import { z } from 'npm:zod@3.23.8';

interface EmailPayload {
  to: string | string[];
  cc?: string | string[];
  from?: string;
  subject: string;
  text: string;
  html?: string;
  replyTo?: string;
}

async function sendTransactionalEmail(payload: EmailPayload): Promise<{ status: 'sent' | 'queued' | 'failed'; error: string | null }> {
  const apiKey = Deno.env.get('RESEND_API_KEY')?.trim();
  if (!apiKey) return { status: 'queued', error: 'No RESEND_API_KEY configured in Edge Function secrets' };

  const toList = Array.isArray(payload.to) ? payload.to : [payload.to];
  const ccList = payload.cc ? (Array.isArray(payload.cc) ? payload.cc : [payload.cc]).filter(Boolean) : [];
  const from = payload.from?.trim() || Deno.env.get('RESEND_FROM_EMAIL')?.trim() || 'DonorMatch.ng <hello@donormatch.ng>';

  const body: Record<string, unknown> = { from, to: toList, subject: payload.subject, text: payload.text };
  if (payload.html) body.html = payload.html;
  if (ccList.length > 0) body.cc = ccList;
  if (payload.replyTo) body.reply_to = payload.replyTo;

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 15_000);
  try {
    const res = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: { Authorization: `Bearer ${apiKey}`, 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
      signal: controller.signal,
    });
    if (!res.ok) return { status: 'failed', error: `${res.status} ${(await res.text()).slice(0, 400)}` };
    return { status: 'sent', error: null };
  } catch (e) {
    return { status: 'failed', error: e instanceof Error ? (e.name === 'AbortError' ? 'Email request timed out' : e.message) : 'Send error' };
  } finally {
    clearTimeout(timer);
  }
}

function escapeHtml(str: string): string {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

const SubmitSchema = z.object({
  action: z.literal('submit'),
  website_url: z.string().max(0, 'Bot detected').optional().or(z.literal('')),
  full_name: z.string().trim().min(2, 'Full name is required').max(100),
  phone: z.string().trim().min(7, 'Valid Nigerian phone number required').max(24),
  email: z.string().trim().email('Valid email address required').max(160),
  sex: z.enum(['male', 'female', 'other']).optional().nullable(),
  age_confirmed_18_65: z.literal(true),
  blood_group: z.enum(['A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-', 'unknown']),
  last_donation_window: z.enum(['never', 'under_3m', '3_to_6m', 'over_6m', 'not_sure']),
  donation_type: z.enum(['whole_blood', 'component', 'unsure']).optional().default('whole_blood'),
  state: z.string().trim().min(2, 'State is required').max(80),
  city: z.string().trim().max(100).optional().nullable(),
  centre_id: z.string().uuid().optional().nullable(),
  preferred_centre_name: z.string().trim().min(2, 'Preferred blood bank is required').max(200),
  preferred_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Use YYYY-MM-DD date format'),
  preferred_time: z.enum(['morning', 'afternoon']),
  additional_info: z.string().trim().max(600).optional().nullable(),
  consent_accepted: z.literal(true),
  join_emergency_alerts: z.boolean().optional().default(false),
  user_latitude: z.number().finite().min(-90).max(90).optional().nullable(),
  user_longitude: z.number().finite().min(-180).max(180).optional().nullable(),
});

const ResendSchema = z.object({
  action: z.literal('resend_email'),
  appointment_id: z.string().uuid(),
  target: z.enum(['admin', 'donor', 'both']).default('both'),
});

const TestEmailSchema = z.object({
  action: z.literal('test_email'),
});

const BodySchema = z.discriminatedUnion('action', [SubmitSchema, ResendSchema, TestEmailSchema]);

type AdminClient = ReturnType<typeof makeAdminClient>;

function makeAdminClient() {
  return createClient(
    Deno.env.get('SUPABASE_URL')!,
    Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!,
    { auth: { autoRefreshToken: false, persistSession: false } },
  );
}

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, 'Content-Type': 'application/json' },
  });
}

async function requireAdmin(req: Request, supabase: AdminClient): Promise<{ error: string; status: number } | null> {
  const token = req.headers.get('Authorization')?.replace(/^Bearer\s+/i, '');
  if (!token) return { error: 'Authentication required', status: 401 };
  const authed = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_ANON_KEY')!, {
    global: { headers: { Authorization: `Bearer ${token}` } },
    auth: { autoRefreshToken: false, persistSession: false },
  });
  const { data: userData } = await authed.auth.getUser();
  const userId = userData?.user?.id;
  if (!userId) return { error: 'Authentication required', status: 401 };
  const { data: roles } = await supabase
    .from('user_roles')
    .select('role')
    .eq('user_id', userId)
    .eq('role', 'admin');
  if (!roles?.length) return { error: 'Admin access required', status: 403 };
  return null;
}

function normalizeNgPhone(raw: string): string {
  let digits = raw.replace(/\D/g, '');
  if (digits.startsWith('2340') && digits.length >= 13) digits = `234${digits.slice(4)}`;
  else if (digits.startsWith('0') && digits.length >= 10 && digits.length <= 11) digits = `234${digits.slice(1)}`;
  else if (!digits.startsWith('234') && digits.length === 10 && /^[789]/.test(digits)) digits = `234${digits}`;
  return digits ? `+${digits}` : raw.trim();
}

function haversineKm(lat1: number, lng1: number, lat2: number, lng2: number): number {
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) ** 2;
  return 6371 * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

function todayWat(): string {
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'Africa/Lagos' }).format(new Date());
}

const WINDOW_LABELS: Record<string, string> = {
  never: 'Never donated before (First-time donor)',
  under_3m: 'Within the last 3 months (90-day recovery flag)',
  '3_to_6m': '3–6 months ago',
  over_6m: 'More than 6 months ago',
  not_sure: 'Not sure',
};

const TIME_LABELS: Record<string, string> = {
  morning: 'Morning (09:00–12:00 WAT)',
  afternoon: 'Afternoon (13:00–16:00 WAT)',
};

interface NotifySettings {
  notificationEmail: string;
  ccEmail: string | null;
  fromEmail: string;
  webhookUrl: string | null;
  enabled: boolean;
  siteUrl: string;
}

async function resolveNotifySettings(supabase: AdminClient): Promise<NotifySettings> {
  const { data } = await supabase
    .from('integration_settings')
    .select('enabled, webhook_url, extra')
    .eq('provider', 'donate_notifications')
    .maybeSingle();

  const extra = (data?.extra && typeof data.extra === 'object' ? data.extra : {}) as Record<string, unknown>;
  const siteUrl = (Deno.env.get('PUBLIC_SITE_URL') || 'https://www.donormatch.ng').replace(/\/+$/, '');
  return {
    notificationEmail:
      (typeof extra.notification_email === 'string' && extra.notification_email.trim()) ||
      'team.donormatch@gmail.com',
    ccEmail:
      typeof extra.cc_email === 'string' && extra.cc_email.trim() ? extra.cc_email.trim() : null,
    fromEmail:
      (typeof extra.from_email === 'string' && extra.from_email.trim()) ||
      'DonorMatch.ng <hello@donormatch.ng>',
    webhookUrl: (data?.webhook_url as string | null)?.trim() || null,
    enabled: data ? Boolean(data.enabled) : true,
    siteUrl,
  };
}

function buildAdminEmail(appt: Record<string, unknown>, centre: Record<string, unknown> | null, siteUrl: string) {
  const code = String(appt.booking_code);
  const bg = appt.blood_group === 'unknown' ? "Doesn't know yet" : String(appt.blood_group);
  const adminUrl = `${siteUrl}/admin?tab=donations`;
  const warningLine = appt.recent_donation_warning
    ? '⚠ NOTE: Donor reported donating within the last 3 months — confirm 90-day eligibility window before booking.\n\n'
    : '';
  const tier = centre?.access_tier ? String(centre.access_tier) : 'manual_other';

  const text = [
    `New Blood Donation Appointment Request: ${code}`,
    '',
    warningLine.trim(),
    `Donor Name: ${appt.full_name}`,
    `Phone: ${appt.phone}`,
    `Email: ${appt.email}`,
    `Blood Group: ${bg}`,
    `Last Donation: ${WINDOW_LABELS[String(appt.last_donation_window)] ?? appt.last_donation_window}`,
    '',
    `State: ${appt.state}`,
    `City/Area: ${appt.city || 'Not specified'}`,
    `Preferred Centre: ${appt.preferred_centre_name} (${tier})`,
    centre?.phone ? `Centre Phone: ${centre.phone}` : null,
    centre?.street_address ? `Centre Address: ${centre.street_address}` : null,
    appt.distance_km != null ? `Distance from Donor: ~${appt.distance_km} km` : null,
    '',
    `Preferred Date: ${appt.preferred_date}`,
    `Preferred Time: ${TIME_LABELS[String(appt.preferred_time)] ?? appt.preferred_time}`,
    appt.additional_info ? `Additional Info: ${appt.additional_info}` : null,
    appt.linked_donor_code ? `Emergency Donor Alert ID: ${appt.linked_donor_code}` : null,
    '',
    `Manage this request in Admin: ${adminUrl}`,
  ]
    .filter((l) => l !== null && l !== '')
    .join('\n');

  const html = `
  <div style="font-family:system-ui,-apple-system,sans-serif;max-width:600px;margin:0 auto;color:#1f2937">
    <div style="background:#b91c1c;color:#fff;padding:18px 24px;border-radius:12px 12px 0 0">
      <h2 style="margin:0;font-size:18px">New Donation Booking · ${escapeHtml(code)}</h2>
      <p style="margin:4px 0 0;font-size:13px;opacity:0.9">DonorMatch.ng Concierge Queue</p>
    </div>
    <div style="border:1px solid #e5e7eb;border-top:0;padding:20px 24px;border-radius:0 0 12px 12px">
      ${
        appt.recent_donation_warning
          ? '<p style="background:#fef3c7;border:1px solid #f59e0b;padding:10px 12px;border-radius:8px;font-size:13px"><strong>90-day recovery flag:</strong> Donor reported donating within the last 3 months. Confirm eligibility window during call.</p>'
          : ''
      }
      <table style="width:100%;font-size:14px;border-collapse:collapse">
        <tr><td style="padding:6px 0;color:#6b7280;width:150px">Donor</td><td><strong>${escapeHtml(String(appt.full_name))}</strong></td></tr>
        <tr><td style="padding:6px 0;color:#6b7280">Phone</td><td>${escapeHtml(String(appt.phone))}</td></tr>
        <tr><td style="padding:6px 0;color:#6b7280">Email</td><td>${escapeHtml(String(appt.email))}</td></tr>
        <tr><td style="padding:6px 0;color:#6b7280">Blood Group</td><td><strong>${escapeHtml(bg)}</strong></td></tr>
        <tr><td style="padding:6px 0;color:#6b7280">Donation History</td><td>${escapeHtml(WINDOW_LABELS[String(appt.last_donation_window)] ?? String(appt.last_donation_window))}</td></tr>
        <tr><td style="padding:6px 0;color:#6b7280">State / City</td><td>${escapeHtml(String(appt.state))}${appt.city ? `, ${escapeHtml(String(appt.city))}` : ''}</td></tr>
        <tr><td style="padding:6px 0;color:#6b7280">Preferred Centre</td><td><strong>${escapeHtml(String(appt.preferred_centre_name))}</strong></td></tr>
        <tr><td style="padding:6px 0;color:#6b7280">Date & Time</td><td>${escapeHtml(String(appt.preferred_date))} · ${escapeHtml(TIME_LABELS[String(appt.preferred_time)] ?? String(appt.preferred_time))}</td></tr>
        ${appt.additional_info ? `<tr><td style="padding:6px 0;color:#6b7280">Notes</td><td>${escapeHtml(String(appt.additional_info))}</td></tr>` : ''}
        ${appt.linked_donor_code ? `<tr><td style="padding:6px 0;color:#6b7280">Alert Network ID</td><td>${escapeHtml(String(appt.linked_donor_code))}</td></tr>` : ''}
      </table>
      <p style="margin-top:20px">
        <a href="${escapeHtml(adminUrl)}" style="background:#b91c1c;color:#fff;text-decoration:none;padding:10px 18px;border-radius:8px;font-weight:600;font-size:14px">Open Donations Queue →</a>
      </p>
    </div>
  </div>`;

  return {
    subject: `[DonorMatch ${code}] New donation request — ${appt.state} (${bg})`,
    text,
    html,
  };
}

function buildDonorEmail(appt: Record<string, unknown>, centre: Record<string, unknown> | null) {
  const code = String(appt.booking_code);
  const destQuery =
    centre?.latitude != null && centre?.longitude != null
      ? `${centre.latitude},${centre.longitude}`
      : [appt.preferred_centre_name, centre?.street_address, appt.city, appt.state, 'Nigeria']
          .filter(Boolean)
          .join(', ');
  const mapsUrl = `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(destQuery)}`;
  const isVerifiedPartner = centre?.access_tier === 'verified_partner';

  const text = [
    `Thank you for stepping up to save a life, ${appt.full_name}!`,
    '',
    `Your DonorMatch booking reference is: ${code}`,
    '',
    `Preferred Centre: ${appt.preferred_centre_name}`,
    centre?.street_address ? `Address: ${centre.street_address}` : null,
    centre?.phone ? `Centre Phone: ${centre.phone}` : null,
    `State: ${appt.state}`,
    `Requested Date: ${appt.preferred_date} (${TIME_LABELS[String(appt.preferred_time)] ?? appt.preferred_time})`,
    `Directions: ${mapsUrl}`,
    '',
    isVerifiedPartner
      ? 'Our team is coordinating your request with this partner blood bank and will confirm shortly.'
      : 'Important: Please wait for our confirmation or call the centre directly before visiting to confirm walk-in hours and appointment availability.',
    '',
    'Before you donate:',
    '- Eat a good meal and drink plenty of water beforehand.',
    '- Bring a valid photo ID.',
    '- Final medical eligibility screening happens at the blood bank.',
    '',
    'Warm regards,',
    'The DonorMatch.ng Team',
    'hello@donormatch.ng',
  ]
    .filter((l) => l !== null && l !== '')
    .join('\n');

  const html = `
  <div style="font-family:system-ui,-apple-system,sans-serif;max-width:600px;margin:0 auto;color:#1f2937">
    <div style="background:#b91c1c;color:#fff;padding:20px 24px;border-radius:12px 12px 0 0">
      <h2 style="margin:0;font-size:20px">Thank you for saving lives, ${escapeHtml(String(appt.full_name))}!</h2>
      <p style="margin:6px 0 0;font-size:14px">Booking Reference: <strong>${escapeHtml(code)}</strong></p>
    </div>
    <div style="border:1px solid #e5e7eb;border-top:0;padding:20px 24px;border-radius:0 0 12px 12px;font-size:14px;line-height:1.6">
      <p>We received your blood donation appointment request. ${
        isVerifiedPartner
          ? 'Our coordinator is confirming your slot with this partner blood bank and will contact you shortly.'
          : 'Please wait for our team’s confirmation or call the facility directly before travelling to verify walk-in hours.'
      }</p>
      <div style="background:#f9fafb;border:1px solid #e5e7eb;border-radius:10px;padding:14px;margin:16px 0">
        <div><strong>Centre:</strong> ${escapeHtml(String(appt.preferred_centre_name))}</div>
        ${centre?.street_address ? `<div><strong>Address:</strong> ${escapeHtml(String(centre.street_address))}</div>` : ''}
        ${centre?.phone ? `<div><strong>Phone:</strong> ${escapeHtml(String(centre.phone))}</div>` : ''}
        <div><strong>Date:</strong> ${escapeHtml(String(appt.preferred_date))} · ${escapeHtml(TIME_LABELS[String(appt.preferred_time)] ?? String(appt.preferred_time))}</div>
      </div>
      <p><a href="${escapeHtml(mapsUrl)}" style="background:#0f172a;color:#fff;text-decoration:none;padding:10px 16px;border-radius:8px;font-weight:600;display:inline-block">Open Directions in Google Maps</a></p>
      <p style="font-size:13px;color:#4b5563;margin-top:18px"><strong>Quick prep:</strong> Eat a healthy meal, drink plenty of water, bring valid photo ID, and remember final medical screening takes place at the blood bank.</p>
    </div>
  </div>`;

  return {
    subject: `DonorMatch Booking Received (${code}) — ${appt.preferred_centre_name}`,
    text,
    html,
  };
}

async function dispatchNotifications(
  supabase: AdminClient,
  appt: Record<string, unknown>,
  centre: Record<string, unknown> | null,
  settings: NotifySettings,
  target: 'admin' | 'donor' | 'both' = 'both',
) {
  let adminStatus = String(appt.email_admin_status || 'pending');
  let adminError: string | null = (appt.email_admin_error as string | null) ?? null;
  let donorStatus = String(appt.email_donor_status || 'pending');
  let donorError: string | null = (appt.email_donor_error as string | null) ?? null;

  if (settings.enabled && (target === 'admin' || target === 'both')) {
    const mail = buildAdminEmail(appt, centre, settings.siteUrl);
    const res = await sendTransactionalEmail({
      to: settings.notificationEmail,
      cc: settings.ccEmail && settings.ccEmail !== settings.notificationEmail ? settings.ccEmail : undefined,
      from: settings.fromEmail,
      replyTo: String(appt.email),
      subject: mail.subject,
      text: mail.text,
      html: mail.html,
    });
    adminStatus = res.status;
    adminError = res.error;
  }

  if (settings.enabled && (target === 'donor' || target === 'both')) {
    const mail = buildDonorEmail(appt, centre);
    const res = await sendTransactionalEmail({
      to: String(appt.email),
      from: settings.fromEmail,
      subject: mail.subject,
      text: mail.text,
      html: mail.html,
    });
    donorStatus = res.status;
    donorError = res.error;
  }

  let n8nStatus: string | null = (appt.n8n_status as string | null) ?? null;
  let n8nError: string | null = (appt.n8n_error as string | null) ?? null;

  if (settings.enabled && settings.webhookUrl && target === 'both') {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 12_000);
    try {
      const res = await fetch(settings.webhookUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          event: 'donation_appointment_created',
          appointment: appt,
          centre,
        }),
        signal: controller.signal,
      });
      n8nStatus = res.ok ? 'sent' : 'failed';
      n8nError = res.ok ? null : `n8n HTTP ${res.status}`;
    } catch (e) {
      n8nStatus = 'failed';
      n8nError = e instanceof Error ? e.message : 'n8n webhook error';
    } finally {
      clearTimeout(timer);
    }
  }

  await supabase
    .from('donation_appointments')
    .update({
      email_admin_status: adminStatus,
      email_donor_status: donorStatus,
      email_admin_error: adminError,
      email_donor_error: donorError,
      email_sent_at: adminStatus === 'sent' || donorStatus === 'sent' ? new Date().toISOString() : appt.email_sent_at,
      n8n_status: n8nStatus,
      n8n_error: n8nError,
    })
    .eq('id', String(appt.id));

  return { adminStatus, adminError, donorStatus, donorError, n8nStatus };
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders });
  if (req.method !== 'POST') return json({ error: 'Method not allowed' }, 405);

  try {
    const parsed = BodySchema.safeParse(await req.json().catch(() => null));
    if (!parsed.success) return json({ error: parsed.error.flatten().fieldErrors }, 400);
    const supabase = makeAdminClient();
    const settings = await resolveNotifySettings(supabase);

    // Admin test email
    if (parsed.data.action === 'test_email') {
      const denied = await requireAdmin(req, supabase);
      if (denied) return json({ error: denied.error }, denied.status);

      const res = await sendTransactionalEmail({
        to: settings.notificationEmail,
        cc: settings.ccEmail && settings.ccEmail !== settings.notificationEmail ? settings.ccEmail : undefined,
        from: settings.fromEmail,
        subject: '[DonorMatch Test] Donation Booking Notifications Active',
        text: 'This is a test notification from DonorMatch.ng Admin Settings confirming donation appointment emails are connected.',
      });
      return json({ ok: res.status === 'sent', status: res.status, message: res.error ?? `Sent to ${settings.notificationEmail}` });
    }

    // Admin resend email
    if (parsed.data.action === 'resend_email') {
      const denied = await requireAdmin(req, supabase);
      if (denied) return json({ error: denied.error }, denied.status);

      const { data: appt, error } = await supabase
        .from('donation_appointments')
        .select('*')
        .eq('id', parsed.data.appointment_id)
        .maybeSingle();
      if (error || !appt) return json({ error: 'Appointment not found' }, 404);

      let centre: Record<string, unknown> | null = null;
      if (appt.centre_id) {
        const { data: c } = await supabase
          .from('donation_centres')
          .select('*')
          .eq('id', appt.centre_id)
          .maybeSingle();
        centre = (c ?? null) as Record<string, unknown> | null;
      }

      const result = await dispatchNotifications(
        supabase,
        appt as Record<string, unknown>,
        centre,
        settings,
        parsed.data.target,
      );
      return json({
        ok: result.adminStatus === 'sent' || result.donorStatus === 'sent',
        admin_status: result.adminStatus,
        donor_status: result.donorStatus,
        error: result.adminError || result.donorError,
      });
    }

    // Public booking submission (save-first!)
    const input = parsed.data;
    if (input.preferred_date < todayWat()) {
      return json({ error: 'Please choose today or a future date (WAT).' }, 400);
    }

    const phoneNormalized = normalizeNgPhone(input.phone);
    const tenMinAgo = new Date(Date.now() - 10 * 60 * 1000).toISOString();

    const [{ count: emailCount }, { count: phoneCount }] = await Promise.all([
      supabase
        .from('donation_appointments')
        .select('id', { count: 'exact', head: true })
        .ilike('email', input.email)
        .gte('created_at', tenMinAgo),
      supabase
        .from('donation_appointments')
        .select('id', { count: 'exact', head: true })
        .eq('phone_normalized', phoneNormalized)
        .gte('created_at', tenMinAgo),
    ]);

    if ((emailCount ?? 0) >= 3 || (phoneCount ?? 0) >= 3) {
      return json(
        { error: 'We already received multiple requests from your details recently. Please wait 10 minutes or contact hello@donormatch.ng.' },
        429,
      );
    }

    let centre: Record<string, unknown> | null = null;
    if (input.centre_id) {
      const { data: c } = await supabase
        .from('donation_centres')
        .select('*')
        .eq('id', input.centre_id)
        .maybeSingle();
      centre = (c ?? null) as Record<string, unknown> | null;
    }

    let distanceKm: number | null = null;
    if (
      input.user_latitude != null &&
      input.user_longitude != null &&
      centre?.latitude != null &&
      centre?.longitude != null
    ) {
      distanceKm = Number(
        haversineKm(
          input.user_latitude,
          input.user_longitude,
          Number(centre.latitude),
          Number(centre.longitude),
        ).toFixed(2),
      );
    }

    const recentWarning = input.last_donation_window === 'under_3m';

    // Optional deduplicated enrollment in DonorMatch emergency alert network
    let linkedDonorCode: string | null = null;
    if (input.join_emergency_alerts && input.blood_group !== 'unknown') {
      try {
        const { data: existing } = await supabase
          .from('donor_registrations')
          .select('donor_code')
          .or(`email.ilike.${input.email},phone.eq.${phoneNormalized},phone.eq.${input.phone}`)
          .limit(1)
          .maybeSingle();

        if (existing?.donor_code) {
          linkedDonorCode = String(existing.donor_code);
        } else {
          const { data: code } = await supabase.rpc('register_donor', {
            p_full_name: input.full_name,
            p_phone: phoneNormalized,
            p_email: input.email,
            p_gender: input.sex ?? 'other',
            p_address: null,
            p_blood_type: input.blood_group,
            p_availability: 'available',
            p_city: input.city ? `${input.city}, ${input.state}` : input.state,
            p_latitude: input.user_latitude ?? null,
            p_longitude: input.user_longitude ?? null,
            p_last_donation_date: null,
          });
          if (code) linkedDonorCode = String(code);
        }
      } catch (err) {
        console.error('Optional donor enrollment skipped:', err);
      }
    }

    const { data: inserted, error: insertError } = await supabase
      .from('donation_appointments')
      .insert({
        full_name: input.full_name,
        phone: input.phone,
        phone_normalized: phoneNormalized,
        email: input.email,
        sex: input.sex ?? null,
        age_confirmed_18_65: true,
        blood_group: input.blood_group,
        last_donation_window: input.last_donation_window,
        donation_type: input.donation_type,
        recent_donation_warning: recentWarning,
        state: input.state,
        city: input.city || null,
        centre_id: centre ? String(centre.id) : null,
        preferred_centre_name: centre ? String(centre.facility_name) : input.preferred_centre_name,
        user_latitude: input.user_latitude ?? null,
        user_longitude: input.user_longitude ?? null,
        distance_km: distanceKm,
        preferred_date: input.preferred_date,
        preferred_time: input.preferred_time,
        additional_info: input.additional_info || null,
        consent_accepted: true,
        join_emergency_alerts: Boolean(input.join_emergency_alerts),
        linked_donor_code: linkedDonorCode,
      })
      .select('*')
      .single();

    if (insertError || !inserted) {
      return json({ error: insertError?.message || 'Could not save appointment request' }, 500);
    }

    const notifyResult = await dispatchNotifications(
      supabase,
      inserted as Record<string, unknown>,
      centre,
      settings,
      'both',
    );

    return json({
      appointment_id: inserted.id,
      booking_code: inserted.booking_code,
      centre,
      preferred_centre_name: inserted.preferred_centre_name,
      distance_km: inserted.distance_km,
      donor_code: linkedDonorCode,
      email_admin_status: notifyResult.adminStatus,
      email_donor_status: notifyResult.donorStatus,
    });
  } catch (error) {
    return json({ error: error instanceof Error ? error.message : 'Unexpected server error' }, 500);
  }
});
