// ═══════════════════════════════════════════════════════════════
// The character's brain. Runs in your Supabase project as an Edge Function
// called "companion", so your Anthropic key never reaches the app.
//
// It answers one person only: OWNER, your account's id. The app fills that in
// when you tap "Copy the code". It stores nothing and logs no messages.
//
// Needs one secret, ANTHROPIC_API_KEY, and "Verify JWT" switched off: that
// switch only knows older logins, so the check happens below instead.
// ═══════════════════════════════════════════════════════════════
import Anthropic from 'npm:@anthropic-ai/sdk@1.25.0';

const OWNER = 'YOUR_USER_ID';
const MODEL = 'claude-sonnet-5-6';
const MAX_BODY = 600_000;

const key = Deno.env.get('ANTHROPIC_API_KEY')?.trim();
const cors = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, apikey, content-type',
  'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
};
const reply = (status: number, body: unknown) =>
  new Response(JSON.stringify(body), { status, headers: { ...cors, 'Content-Type': 'application/json', 'Cache-Control': 'no-store' } });
const fail = (status: number, error: string) => reply(status, { error });

// Asks Supabase whose login this is. Null if it isn't a valid one.
async function userId(req: Request): Promise<string | null> {
  const authorization = req.headers.get('authorization'), apikey = req.headers.get('apikey');
  if (!authorization || !apikey) return null;
  const res = await fetch(`${Deno.env.get('SUPABASE_URL')}/auth/v1/user`, { headers: { authorization, apikey } });
  if (!res.ok) { await res.body?.cancel(); return null; }
  return (await res.json()).id ?? null;
}

function why(e: unknown): Response {
  if (e instanceof Anthropic.AuthenticationError || e instanceof Anthropic.PermissionDeniedError) return fail(502, 'bad_key');
  if (e instanceof Anthropic.RateLimitError) return fail(429, 'busy');
  if (e instanceof Anthropic.APIConnectionError) return fail(504, 'slow');
  if (e instanceof Anthropic.APIError) {
    if (e.status === 402 || /credit balance/i.test(e.message)) return fail(402, 'no_credit');
    if (/usage limits?/i.test(e.message)) return fail(402, 'limit');
    console.error('Anthropic', e.status, e.requestID);
    return fail(502, e.status && e.status >= 500 ? 'busy' : 'rejected');
  }
  console.error(e instanceof Error ? e.name : 'unknown error');
  return fail(500, 'broken');
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: cors });
  // Lets the app say which setup step is missing.
  if (req.method === 'GET') return reply(200, { key: !!key, owner: !OWNER.startsWith('YOUR_') });
  if (req.method !== 'POST') return fail(405, 'method');
  if (!key) return fail(503, 'no_key');

  try {
    const who = await userId(req);
    if (!who) return fail(401, 'signed_out');
    if (who !== OWNER) return fail(403, 'not_owner');

    const text = await req.text();
    if (text.length > MAX_BODY) return fail(413, 'too_long');
    let body;
    try { body = JSON.parse(text); } catch { return fail(400, 'rejected'); }
    if (typeof body?.system !== 'string' || !Array.isArray(body.tools) || !Array.isArray(body.messages) || !body.messages.length) return fail(400, 'rejected');

    // The model, the length and the effort are set here, not by the app: they decide the cost.
    const client = new Anthropic({ apiKey: key, maxRetries: 1, timeout: 60_000 });
    const message = await client.beta.messages.create({
      model: MODEL,
      max_tokens: 8000,
      output_config: { effort: 'medium' },
      cache_control: { type: 'ephemeral' },
      betas: ['server-side-fallback-2026-07-01'],
      fallbacks: 'default',
      system: body.system,
      tools: body.tools,
      messages: body.messages,
    });
    return reply(200, { content: message.content, stop: message.stop_reason, usage: message.usage });
  } catch (e) {
    return why(e);
  }
});
