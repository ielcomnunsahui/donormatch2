import { corsHeaders } from 'npm:@supabase/supabase-js@2/cors';
import { createClient } from 'npm:@supabase/supabase-js@2';
import { z } from 'npm:zod@3.23.8';

const RequestSchema = z.discriminatedUnion('action', [
  z.object({ action: z.literal('run'), request_id: z.string().uuid(), include_ambassadors: z.boolean().default(true), limit: z.number().int().min(1).max(30).default(10) }),
  z.object({ action: z.literal('list'), request_id: z.string().uuid() }),
  z.object({ action: z.literal('update'), match_id: z.string().uuid(), status: z.enum(['suggested', 'contacted', 'accepted', 'declined', 'unavailable']) }),
]);

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), { status, headers: { ...corsHeaders, 'Content-Type': 'application/json' } });
}

function adminClient() {
  return createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, {
    auth: { autoRefreshToken: false, persistSession: false },
  });
}

async function requireAdmin(req: Request, supabase: ReturnType<typeof adminClient>) {
  const authorization = req.headers.get('Authorization');
  if (!authorization?.startsWith('Bearer ')) return { userId: null, status: 401, error: 'Authentication required' };

  const caller = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_ANON_KEY')!, {
    global: { headers: { Authorization: authorization } },
    auth: { autoRefreshToken: false, persistSession: false },
  });
  const { data: userData, error: userError } = await caller.auth.getUser();
  if (userError || !userData.user) return { userId: null, status: 401, error: 'Authentication required' };

  const { data: role, error: roleError } = await supabase
    .from('user_roles')
    .select('role')
    .eq('user_id', userData.user.id)
    .eq('role', 'admin')
    .maybeSingle();
  if (roleError || !role) return { userId: null, status: 403, error: 'Administrator access required' };
  return { userId: userData.user.id, status: 200, error: null };
}

async function listMatches(supabase: ReturnType<typeof adminClient>, requestId: string) {
  return await supabase
    .from('blood_request_matches')
    .select(`
      id, request_id, donor_id, ambassador_id, score, distance_km, match_reason,
      status, contacted_at, created_at,
      donor:donor_registrations(id, full_name, donor_code, phone, blood_type, city, availability, last_donation_date),
      ambassador:ambassadors(id, full_name, ambassador_code, phone, blood_group, state, lga, school, last_donation_date)
    `)
    .eq('request_id', requestId)
    .order('score', { ascending: false })
    .order('distance_km', { ascending: true, nullsFirst: false });
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders });
  if (req.method !== 'POST') return json({ error: 'POST required' }, 405);

  try {
    const supabase = adminClient();
    const auth = await requireAdmin(req, supabase);
    if (!auth.userId) return json({ error: auth.error }, auth.status);

    const parsed = RequestSchema.safeParse(await req.json().catch(() => null));
    if (!parsed.success) return json({ error: parsed.error.flatten().fieldErrors }, 400);

    if (parsed.data.action === 'run') {
      const { data: saved, error: matchError } = await supabase.rpc('match_request_donors_for_admin', {
        p_admin_id: auth.userId,
        p_request_id: parsed.data.request_id,
        p_limit: parsed.data.limit,
        p_include_ambassadors: parsed.data.include_ambassadors,
      });
      if (matchError) return json({ error: matchError.message }, 400);
      const { data, error } = await listMatches(supabase, parsed.data.request_id);
      if (error) return json({ error: error.message }, 500);
      return json({ saved: Number(saved ?? 0), matches: data ?? [] });
    }

    if (parsed.data.action === 'list') {
      const { data, error } = await listMatches(supabase, parsed.data.request_id);
      if (error) return json({ error: error.message }, 500);
      return json({ matches: data ?? [] });
    }

    const { data: current, error: currentError } = await supabase
      .from('blood_request_matches')
      .select('id, contacted_at')
      .eq('id', parsed.data.match_id)
      .maybeSingle();
    if (currentError) return json({ error: currentError.message }, 500);
    if (!current) return json({ error: 'Match not found' }, 404);

    const contactedAt = parsed.data.status === 'suggested'
      ? null
      : parsed.data.status === 'contacted' || parsed.data.status === 'accepted'
        || parsed.data.status === 'declined' || parsed.data.status === 'unavailable'
        ? current.contacted_at ?? new Date().toISOString()
        : current.contacted_at;
    const { error: updateError } = await supabase
      .from('blood_request_matches')
      .update({ status: parsed.data.status, contacted_at: contactedAt })
      .eq('id', parsed.data.match_id);
    if (updateError) return json({ error: updateError.message }, 500);
    return json({ ok: true });
  } catch (error) {
    return json({ error: error instanceof Error ? error.message : 'Matching service error' }, 500);
  }
});
