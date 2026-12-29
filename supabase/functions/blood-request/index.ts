import { corsHeaders } from 'npm:@supabase/supabase-js@2/cors';
import { createClient } from 'npm:@supabase/supabase-js@2';
import { z } from 'npm:zod@3.23.8';
import { dispatchEmergency } from '../_shared/n8n.ts';

const REQUEST_FEE_NGN = 10000;

const bloodTypes = ['A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-'] as const;

const canReceiveFrom: Record<string, string[]> = {
  'A+': ['A+', 'A-', 'O+', 'O-'],
  'A-': ['A-', 'O-'],
  'B+': ['B+', 'B-', 'O+', 'O-'],
  'B-': ['B-', 'O-'],
  'AB+': ['A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-'],
  'AB-': ['A-', 'B-', 'AB-', 'O-'],
  'O+': ['O+', 'O-'],
  'O-': ['O-'],
};

const STATE_CENTROIDS: Record<string, [number, number]> = {
  Abia: [5.4527, 7.5248],
  Adamawa: [9.3265, 12.3984],
  'Akwa Ibom': [5.0077, 7.8536],
  Anambra: [6.2209, 7.0722],
  Bauchi: [10.3158, 9.8442],
  Bayelsa: [4.9267, 6.2676],
  Benue: [7.7322, 8.5391],
  Borno: [11.8333, 13.15],
  'Cross River': [4.9757, 8.3417],
  Delta: [5.532, 5.8987],
  Ebonyi: [6.3249, 8.1137],
  Edo: [6.335, 5.6037],
  Ekiti: [7.6233, 5.2209],
  Enugu: [6.4584, 7.5464],
  'Federal Capital Territory': [9.0765, 7.3986],
  FCT: [9.0765, 7.3986],
  Abuja: [9.0765, 7.3986],
  Gombe: [10.2897, 11.1673],
  Imo: [5.4836, 7.0333],
  Jigawa: [11.7564, 9.3382],
  Kaduna: [10.5105, 7.4165],
  Kano: [12.0022, 8.592],
  Katsina: [12.9908, 7.6018],
  Kebbi: [12.4539, 4.1975],
  Kogi: [7.8023, 6.7333],
  Kwara: [8.4966, 4.5421],
  Lagos: [6.5244, 3.3792],
  Nasarawa: [8.4998, 8.5167],
  Niger: [9.6139, 6.5569],
  Ogun: [7.1475, 3.3619],
  Ondo: [7.2571, 5.2058],
  Osun: [7.7827, 4.5418],
  Oyo: [7.3775, 3.947],
  Plateau: [9.8965, 8.8583],
  Rivers: [4.8156, 7.0498],
  Sokoto: [13.0059, 5.2476],
  Taraba: [8.8937, 11.3596],
  Yobe: [11.748, 11.966],
  Zamfara: [12.1702, 6.6641],
};

const CreateSchema = z.object({
  action: z.literal('create'),
  requester_type: z.enum(['individual', 'hospital']),
  hospital_name: z.string().trim().min(2).max(160),
  patient_name: z.string().trim().max(120).optional().nullable(),
  contact_person: z.string().trim().min(2).max(80),
  phone: z.string().trim().min(7).max(20),
  state: z.string().trim().min(2).max(80),
  lga: z.string().trim().min(2).max(80),
  blood_type: z.enum(bloodTypes),
  units: z.coerce.number().int().min(1).max(100),
  urgency: z.enum(['critical', 'urgent', 'standard']),
  latitude: z.number().finite().min(-90).max(90).optional().nullable(),
  longitude: z.number().finite().min(-180).max(180).optional().nullable(),
  institution_email: z.string().trim().email().max(160).optional().nullable(),
  access_code: z.string().trim().max(16).optional().nullable(),
});

type Client = ReturnType<typeof createClient>;

function admin() {
  return createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!);
}

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, 'Content-Type': 'application/json' },
  });
}

function cleanStateName(state: string): string {
  return state.replace(/\s*\(.*?\)\s*/g, '').trim();
}

async function resolveRequestCoords(
  supabase: Client,
  hospitalName: string,
  state: string,
  clientLat?: number | null,
  clientLng?: number | null,
): Promise<{ latitude: number | null; longitude: number | null }> {
  if (typeof clientLat === 'number' && typeof clientLng === 'number') {
    return { latitude: clientLat, longitude: clientLng };
  }

  try {
    const { data: centre } = await supabase
      .from('donation_centres')
      .select('latitude, longitude')
      .ilike('facility_name', `%${hospitalName}%`)
      .not('latitude', 'is', null)
      .not('longitude', 'is', null)
      .limit(1)
      .maybeSingle();

    if (centre?.latitude != null && centre?.longitude != null) {
      return { latitude: Number(centre.latitude), longitude: Number(centre.longitude) };
    }
  } catch {
    /* fall through to state centroid */
  }

  const clean = cleanStateName(state);
  const centroid = STATE_CENTROIDS[state] ?? STATE_CENTROIDS[clean];
  if (centroid) {
    return { latitude: centroid[0], longitude: centroid[1] };
  }
  return { latitude: null, longitude: null };
}

async function matchDonors(supabase: Client, bloodType: string, state: string | null) {
  const compatible = canReceiveFrom[bloodType] ?? [bloodType];
  const stateTerm = state ? cleanStateName(state) : '';
  const donorQuery = supabase
    .from('donor_registrations')
    .select('id', { count: 'exact', head: true })
    .eq('consent', true)
    .neq('availability', 'paused')
    .in('blood_type', compatible);
  if (stateTerm) donorQuery.ilike('city', `%${stateTerm}%`);

  const ambQuery = supabase
    .from('ambassadors')
    .select('id', { count: 'exact', head: true })
    .eq('consent', true)
    .eq('willing_to_donate', true)
    .in('blood_group', compatible);
  if (stateTerm) ambQuery.ilike('state', `%${stateTerm}%`);

  const [{ count: donorCount }, { count: ambCount }] = await Promise.all([donorQuery, ambQuery]);
  return { compatible, matched: (donorCount ?? 0) + (ambCount ?? 0) };
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders });

  try {
    const body = await req.json().catch(() => null);
    if (!body || typeof body !== 'object') return json({ error: 'Invalid request body' }, 400);

    const supabase = admin();

    if (body.action === 'create') {
      const parsed = CreateSchema.safeParse(body);
      if (!parsed.success) return json({ error: parsed.error.flatten().fieldErrors }, 400);
      const d = parsed.data;
      const coords = await resolveRequestCoords(supabase, d.hospital_name, d.state, d.latitude, d.longitude);

      // Hospitals / institutions request under their subscription instead of paying per request.
      if (d.requester_type === 'hospital') {
        if (!d.institution_email || !d.access_code) {
          return json({ error: 'Institution email and access code are required.' }, 400);
        }
        const { data: account } = await supabase
          .from('institution_accounts')
          .select('id, institution_name, status, trial_ends_at, next_billing_at, plan_code, mobilisations_used')
          .ilike('email', d.institution_email)
          .eq('access_code', d.access_code.toUpperCase())
          .maybeSingle();
        if (!account) {
          return json({ error: 'No institution found for that email and access code.' }, 404);
        }
        if (!['trial', 'active'].includes(String(account.status))) {
          return json({ error: 'Your institution subscription is not active. Please renew to continue.' }, 402);
        }

        const nowMs = Date.now();
        if (account.status === 'trial' && account.trial_ends_at && new Date(account.trial_ends_at).getTime() < nowMs) {
          return json(
            { error: 'Your 30-day free trial has ended. Please activate your monthly subscription on the Institutions page to continue.' },
            402,
          );
        }
        if (account.status === 'active' && account.next_billing_at && new Date(account.next_billing_at).getTime() < nowMs) {
          return json(
            { error: 'Your monthly subscription billing period has expired. Please renew on the Institutions page to continue.' },
            402,
          );
        }

        const { data: plan } = await supabase
          .from('subscription_plans')
          .select('label, mobilisations')
          .eq('code', account.plan_code ?? 'essential')
          .maybeSingle();
        const allowance = Number(plan?.mobilisations ?? 15);
        const used = Number(account.mobilisations_used ?? 0);
        if (used >= allowance) {
          return json(
            {
              error: `Your ${plan?.label ?? 'current'} plan includes ${allowance} donor mobilisations this month and they have all been used. Upgrade your plan to continue.`,
            },
            402,
          );
        }
        const { data: request, error } = await supabase
          .from('blood_requests')
          .insert({
            requester_type: 'hospital',
            hospital_name: d.hospital_name,
            patient_name: d.patient_name || null,
            contact_person: d.contact_person,
            phone: d.phone,
            state: d.state,
            lga: d.lga,
            location: `${d.lga}, ${d.state}`,
            latitude: coords.latitude,
            longitude: coords.longitude,
            blood_type: d.blood_type,
            units: d.units,
            urgency: d.urgency,
            status: 'matching',
            payment_status: 'subscription',
            payment_amount_ngn: 0,
          })
          .select('id')
          .single();
        if (error) return json({ error: error.message }, 400);

        const { compatible, matched } = await matchDonors(supabase, d.blood_type, d.state);
        const alert = await dispatchEmergency(supabase, String(request.id));
        await supabase
          .from('institution_accounts')
          .update({ mobilisations_used: used + 1 })
          .eq('id', account.id);
        return json({
          request_id: request.id,
          payment_required: false,
          institution_name: account.institution_name,
          matched_donors: alert.matched_donors ?? matched,
          compatible_types: compatible,
          alert_status: alert.status,
          alert_error: alert.error ?? null,
          mobilisations_remaining: Math.max(0, allowance - (used + 1)),
        });
      }

      const reference = `DM-${Date.now().toString(36).toUpperCase()}-${crypto.randomUUID().slice(0, 6).toUpperCase()}`;
      const { data: request, error } = await supabase
        .from('blood_requests')
        .insert({
          requester_type: 'individual',
          hospital_name: d.hospital_name,
          patient_name: d.patient_name || null,
          contact_person: d.contact_person,
          phone: d.phone,
          state: d.state,
          lga: d.lga,
          location: `${d.lga}, ${d.state}`,
          latitude: coords.latitude,
          longitude: coords.longitude,
          blood_type: d.blood_type,
          units: d.units,
          urgency: d.urgency,
          status: 'awaiting_payment',
          payment_status: 'unpaid',
          payment_reference: reference,
          payment_amount_ngn: REQUEST_FEE_NGN,
        })
        .select('id')
        .single();
      if (error) return json({ error: error.message }, 400);

      const { error: payError } = await supabase.from('payments').insert({
        purpose: 'blood_request',
        reference,
        amount_ngn: REQUEST_FEE_NGN,
        status: 'pending',
        provider: 'flutterwave',
        payer_name: d.contact_person,
        payer_contact: d.phone,
        blood_request_id: request.id,
      });
      if (payError) return json({ error: payError.message }, 400);

      return json({
        request_id: request.id,
        payment_required: true,
        reference,
        amount_ngn: REQUEST_FEE_NGN,
      });
    }

    return json({ error: 'Unknown action' }, 400);
  } catch (e) {
    return json({ error: e instanceof Error ? e.message : 'Unexpected error' }, 500);
  }
});
