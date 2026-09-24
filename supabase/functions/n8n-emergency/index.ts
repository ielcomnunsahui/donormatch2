import { corsHeaders } from 'npm:@supabase/supabase-js@2/cors';
import { createClient } from 'npm:@supabase/supabase-js@2';
import { z } from 'npm:zod@3.23.8';
import { dispatchEmergency, resolveWebhook } from '../_shared/n8n.ts';

const BodySchema = z.union([
  z.object({ action: z.enum(['dispatch', 'retry']), request_id: z.string().uuid() }),
  z.object({ action: z.literal('test') }),
]);

function admin() {
  return createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!);
}

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, 'Content-Type': 'application/json' },
  });
}

async function requireAdmin(req: Request, supabase: ReturnType<typeof admin>) {
  const token = req.headers.get('Authorization')?.replace('Bearer ', '');
  if (!token) return 'Authentication required';
  const authed = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_ANON_KEY')!, {
    global: { headers: { Authorization: `Bearer ${token}` } },
  });
  const { data: userData } = await authed.auth.getUser();
  const userId = userData?.user?.id;
  if (!userId) return 'Authentication required';
  const { data: roles } = await supabase.from('user_roles').select('role').eq('user_id', userId).eq('role', 'admin');
  if (!roles?.length) return 'Admin access required';
  return null;
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders });

  try {
    const parsed = BodySchema.safeParse(await req.json().catch(() => null));
    if (!parsed.success) return json({ error: parsed.error.flatten().fieldErrors }, 400);
    const supabase = admin();

    if (parsed.data.action === 'test') {
      const denied = await requireAdmin(req, supabase);
      if (denied) return json({ error: denied }, denied === 'Admin access required' ? 403 : 401);

      const setting = await resolveWebhook(supabase);
      if (!setting.url) return json({ ok: false, status: null, message: 'No webhook address configured' });

      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 15000);
      try {
        const params = new URLSearchParams({ test: 'true', 'request-id': 'connection-test' });
        const res = await fetch(`${setting.url}?${params.toString()}`, {
          method: 'GET',
          headers: { Accept: 'application/json' },
          signal: controller.signal,
        });
        const text = (await res.text()).slice(0, 300);
        return json({ ok: res.ok, status: res.status, message: `${res.status} ${text || 'no body'}` });
      } catch (error) {
        return json({
          ok: false,
          status: null,
          message: error instanceof Error ? error.message : 'No response from the workflow',
        });
      } finally {
        clearTimeout(timer);
      }
    }

    const { action, request_id } = parsed.data;

    // Manual re-sends are admin-only.
    if (action === 'retry') {
      const denied = await requireAdmin(req, supabase);
      if (denied) return json({ error: denied }, denied === 'Admin access required' ? 403 : 401);
    }

    const result = await dispatchEmergency(supabase, request_id, { force: action === 'retry' });
    return json(result, result.ok ? 200 : 502);
  } catch (error) {
    return json({ error: error instanceof Error ? error.message : 'Workflow dispatch error' }, 500);
  }
});
