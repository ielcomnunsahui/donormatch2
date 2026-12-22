import { createClient } from 'npm:@supabase/supabase-js@2';

type Client = ReturnType<typeof createClient>;

const TIMEOUT_MS = 25_000;

function countDonors(payload: unknown): number | null {
  if (Array.isArray(payload)) return payload.length;
  if (payload && typeof payload === 'object') {
    const obj = payload as Record<string, unknown>;
    for (const key of ['donors', 'matched_donors', 'results', 'data', 'items']) {
      const value = obj[key];
      if (Array.isArray(value)) return value.length;
      if (typeof value === 'number') return value;
    }
  }
  return null;
}

/**
 * Sends a paid / subscription-covered emergency blood request to the n8n
 * "Emergency Intake" workflow and records the ranked-donor reply.
 * Never throws — a workflow failure must not affect the payment flow.
 */
/** Admin-managed webhook address wins; the stored secret is the fallback. */
export async function resolveWebhook(supabase: Client): Promise<{ url: string | null; enabled: boolean }> {
  const { data } = await supabase
    .from('integration_settings')
    .select('webhook_url, enabled')
    .eq('provider', 'n8n')
    .maybeSingle();
  const saved = (data?.webhook_url as string | null)?.trim() || null;
  const enabled = data ? Boolean(data.enabled) : true;
  return { url: saved ?? Deno.env.get('N8N_EMERGENCY_WEBHOOK_URL') ?? null, enabled };
}

export async function dispatchEmergency(
  supabase: Client,
  requestId: string,
  options: { force?: boolean } = {},
): Promise<{ ok: boolean; status: string; matched_donors: number | null; error?: string }> {
  const setting = await resolveWebhook(supabase);
  const webhookUrl = setting.enabled ? setting.url : null;


  const { data: request } = await supabase
    .from('blood_requests')
    .select(
      'id, hospital_name, contact_person, phone, location, state, lga, blood_type, units, urgency, status, payment_status, latitude, longitude, n8n_hospital_id, n8n_status',
    )
    .eq('id', requestId)
    .maybeSingle();

  if (!request) return { ok: false, status: 'failed', matched_donors: null, error: 'Request not found' };
  if (!['paid', 'subscription'].includes(String(request.payment_status))) {
    return { ok: false, status: 'skipped', matched_donors: null, error: 'Request is not paid for yet' };
  }
  if (request.n8n_status === 'sent' && !options.force) {
    return { ok: true, status: 'sent', matched_donors: null };
  }

  // Save DonorMatch's ranked local results before n8n runs; n8n receives the
  // same candidate list and can handle downstream messaging without re-matching.
  const { error: matchingError } = await supabase.rpc('match_request_donors_for_system', {
    p_request_id: requestId,
    p_limit: 10,
    p_include_ambassadors: true,
  });
  if (matchingError) console.error('Internal donor matching failed:', matchingError.message);

  const { data: internalMatches, error: matchesError } = await supabase
    .from('blood_request_matches')
    .select(`
      score, distance_km, status, donor_id, ambassador_id,
      donor:donor_registrations(donor_code, full_name, phone, blood_type, city),
      ambassador:ambassadors(ambassador_code, full_name, phone, blood_group, state, lga, school)
    `)
    .eq('request_id', requestId)
    .order('score', { ascending: false })
    .limit(10);
  if (matchesError) console.error('Could not load internal match results:', matchesError.message);
  if (!webhookUrl) {
    const reason = setting.enabled
      ? 'No emergency webhook address is configured'
      : 'Donor alerts are switched off in admin settings';
    await supabase
      .from('blood_requests')
      .update({ n8n_status: 'failed', n8n_error: reason })
      .eq('id', requestId);
    return { ok: false, status: 'failed', matched_donors: null, error: reason };
  }

  // Fall back to the mapped n8n hospital id stored against the facility, if any.
  let hospitalId = request.n8n_hospital_id as string | null;
  if (!hospitalId && request.hospital_name) {
    const { data: hospital } = await supabase
      .from('hospitals')
      .select('n8n_hospital_id')
      .eq('name', request.hospital_name)
      .not('n8n_hospital_id', 'is', null)
      .limit(1)
      .maybeSingle();
    hospitalId = (hospital?.n8n_hospital_id as string | null) ?? null;
  }

  const params = new URLSearchParams();
  const put = (key: string, value: unknown) => {
    if (value !== null && value !== undefined && String(value) !== '') params.set(key, String(value));
  };
  put('request-id', request.id);
  put('hospital-id', hospitalId);
  put('blood-group', request.blood_type);
  put('request_status', request.status);
  put('location', request.location);
  put('latitude', request.latitude);
  put('longitude', request.longitude);
  put('units', request.units);
  put('urgency', request.urgency);
  put('contact_person', request.contact_person);
  put('phone', request.phone);
  put('hospital_name', request.hospital_name);
  put('state', request.state);
  put('lga', request.lga);
  if (internalMatches?.length) put('matches', JSON.stringify(internalMatches));

  const sentAt = new Date().toISOString();
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);

  try {
    const response = await fetch(`${webhookUrl}?${params.toString()}`, {
      method: 'GET',
      headers: { Accept: 'application/json' },
      signal: controller.signal,
    });
    const text = await response.text();
    let parsed: unknown = text;
    try {
      parsed = JSON.parse(text);
    } catch {
      /* keep raw text */
    }

    if (!response.ok) {
      const message = `n8n responded ${response.status}: ${text.slice(0, 400)}`;
      await supabase
        .from('blood_requests')
        .update({ n8n_status: 'failed', n8n_sent_at: sentAt, n8n_error: message, n8n_response: { raw: parsed } })
        .eq('id', requestId);
      return { ok: false, status: 'failed', matched_donors: null, error: message };
    }

    const matched = countDonors(parsed);
    await supabase
      .from('blood_requests')
      .update({
        n8n_status: 'sent',
        n8n_sent_at: sentAt,
        n8n_error: null,
        n8n_matched_count: matched,
        n8n_response: typeof parsed === 'object' && parsed !== null ? parsed : { raw: parsed },
        n8n_hospital_id: hospitalId,
      })
      .eq('id', requestId);

    return { ok: true, status: 'sent', matched_donors: matched };
  } catch (error) {
    const message =
      error instanceof Error
        ? error.name === 'AbortError'
          ? 'The automation workflow did not respond in time'
          : error.message
        : 'Unknown workflow error';
    await supabase
      .from('blood_requests')
      .update({ n8n_status: 'failed', n8n_sent_at: sentAt, n8n_error: message })
      .eq('id', requestId);
    return { ok: false, status: 'failed', matched_donors: null, error: message };
  } finally {
    clearTimeout(timer);
  }
}
