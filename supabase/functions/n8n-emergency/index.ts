import { corsHeaders } from 'npm:@supabase/supabase-js@2/cors';
import { createClient } from 'npm:@supabase/supabase-js@2';
import { z } from 'npm:zod@3.23.8';
import { dispatchEmergency } from '../_shared/n8n.ts';

const BodySchema = z.object({
  action: z.enum(['dispatch', 'retry']),
  request_id: z.string().uuid(),
});

function admin() {
  return createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!);
}

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, 'Content-Type': 'application/json' },
  });
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders });

  try {
    const parsed = BodySchema.safeParse(await req.json().catch(() => null));
    if (!parsed.success) return json({ error: parsed.error.flatten().fieldErrors }, 400);
    const { action, request_id } = parsed.data;

    const supabase = admin();

    // Manual re-sends are admin-only.
    if (action === 'retry') {
      const token = req.headers.get('Authorization')?.replace('Bearer ', '');
      if (!token) return json({ error: 'Authentication required' }, 401);
      const authed = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_ANON_KEY')!, {
        global: { headers: { Authorization: `Bearer ${token}` } },
      });
      const { data: userData } = await authed.auth.getUser();
      const userId = userData?.user?.id;
      if (!userId) return json({ error: 'Authentication required' }, 401);
      const { data: roles } = await supabase.from('user_roles').select('role').eq('user_id', userId).eq('role', 'admin');
      if (!roles?.length) return json({ error: 'Admin access required' }, 403);
    }

    const result = await dispatchEmergency(supabase, request_id, { force: action === 'retry' });
    return json(result, result.ok ? 200 : 502);
  } catch (error) {
    return json({ error: error instanceof Error ? error.message : 'Workflow dispatch error' }, 500);
  }
});
