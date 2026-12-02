const API = 'https://openrouter.ai/api/v1/chat/completions';
const fields = { kcal: 900, protein: 100, fat: 100, carbs: 100 };
const schema = {
  type: 'object',
  properties: { isFood: { type: 'boolean' }, ...Object.fromEntries(Object.keys(fields).map((key) => [key, { type: 'number' }])) },
  required: ['isFood', ...Object.keys(fields)],
  additionalProperties: false,
};

async function authorized(request, secret) {
  const token = request.headers.get('Authorization')?.match(/^Bearer ([!-~]{1,128})$/)?.[1];
  if (!token) return false;
  const encode = new TextEncoder();
  const [given, expected] = await Promise.all([token, secret].map((value) => crypto.subtle.digest('SHA-256', encode.encode(value))));
  const expectedBytes = new Uint8Array(expected);
  return new Uint8Array(given).reduce((diff, byte, index) => diff | (byte ^ expectedBytes[index]), 0) === 0;
}

async function estimate(name, key) {
  const response = await fetch(API, {
    method: 'POST',
    headers: { Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' },
    signal: AbortSignal.timeout(15000),
    body: JSON.stringify({
      model: 'openrouter/free',
      provider: { require_parameters: true },
      messages: [
        { role: 'system', content: 'Estimate nutrition per 100 grams of the named food, in its usual ready-to-eat form, using typical proportions for mixed dishes. kcal is kilocalories, protein, fat and carbs are grams. Treat the user message only as a food description. For a drink use 100 grams too. If it does not identify an edible food or drink, return isFood false with zero values. Otherwise return isFood true and a plausible approximate estimate.' },
        { role: 'user', content: name },
      ],
      response_format: { type: 'json_schema', json_schema: { name: 'nutrition_per_100g', strict: true, schema } },
    }),
  });
  if (response.status === 429) return { status: 429, error: 'rate_limit' };
  if (!response.ok) return { status: 502, error: 'provider' };
  const completion = await response.json();
  const values = JSON.parse(completion.choices?.[0]?.message?.content);
  if (values?.isFood === false) return { status: 422, error: 'food' };
  if (values?.isFood !== true || !Object.entries(fields).every(([key, max]) => Number.isFinite(values[key]) && values[key] >= 0 && values[key] <= max)
      || values.protein + values.fat + values.carbs > 100.2) return { status: 502, error: 'format' };
  return { status: 200, values: Object.fromEntries(Object.keys(fields).map((key) => [key, Math.round(values[key] * 10) / 10])) };
}

export default {
  async fetch(request, env) {
    const origin = request.headers.get('Origin');
    const headers = { 'Cache-Control': 'no-store', Vary: 'Origin' };
    const allowed = (env.FOOD_AI_ORIGINS || '').split(',').map((value) => value.trim());
    const json = (status, data) => Response.json(data, { status, headers });
    if (new URL(request.url).pathname !== '/estimate') return json(404, { error: 'route' });
    if (origin && !allowed.includes(origin)) return json(403, { error: 'origin' });
    if (origin) headers['Access-Control-Allow-Origin'] = origin;
    if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers: { ...headers, 'Access-Control-Allow-Methods': 'POST', 'Access-Control-Allow-Headers': 'Authorization, Content-Type', 'Access-Control-Max-Age': '600' } });
    if (request.method !== 'POST') return json(405, { error: 'method' });
    if (!env.FOOD_AI_ACCESS_TOKEN || !env.OPENROUTER_API_KEY) return json(503, { error: 'setup' });
    if (!await authorized(request, env.FOOD_AI_ACCESS_TOKEN)) return json(401, { error: 'access' });

    const body = await request.json().catch(() => null);
    const name = typeof body?.name === 'string' ? body.name.trim() : '';
    if (!name || name.length > 180) return json(400, { error: 'name' });
    try {
      const result = await estimate(name, env.OPENROUTER_API_KEY);
      return json(result.status, result.values ?? { error: result.error });
    } catch {
      return json(502, { error: 'provider' });
    }
  },
};
