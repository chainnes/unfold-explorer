const SYSTEM = `You design labeled exploded-view diagrams. Return JSON only, no markdown, with this shape:
{"name":"","summary":"","detail":"","parts":[{"name":"","summary":"","detail":"","shape":"box|sphere|cylinder|cone|torus|capsule|disc|fan|wheel","color":"#rrggbb","position":[0,0,0],"explode":[0,0,0],"size":[1,1,1],"children":[]}]}
Use 6 to 10 real sub-parts for the object. Positions are at rest, explode offsets separate them. Keep sizes between 0.05 and 2. One part may include up to 4 children for a deeper layer.`;

function json(data, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { 'content-type': 'application/json; charset=utf-8' },
  });
}

export async function onRequestGet(context) {
  const env = context.env || {};
  return json({
    ok: true,
    endpoint: '/api/generate',
    llmConfigured: Boolean(env.OPENAI_API_KEY || env.LLM_API_KEY),
    hint: 'POST { "query": "solar panel" }. Without a key, the browser synthesizer builds the model.',
  });
}

export async function onRequestPost(context) {
  const env = context.env || {};
  let body = {};
  try {
    body = await context.request.json();
  } catch {
    body = {};
  }
  const query = String(body.query || body.prompt || '').trim().slice(0, 400);
  if (!query) return json({ source: 'client', assembly: null, error: 'Missing query' }, 400);

  const key = env.OPENAI_API_KEY || env.LLM_API_KEY;
  if (!key) return json({ source: 'client', assembly: null });

  const base = (env.LLM_API_BASE || 'https://api.openai.com/v1').replace(/\/$/, '');
  const model = env.LLM_MODEL || 'gpt-4o-mini';
  try {
    const response = await fetch(`${base}/chat/completions`, {
      method: 'POST',
      headers: {
        authorization: `Bearer ${key}`,
        'content-type': 'application/json',
      },
      body: JSON.stringify({
        model,
        temperature: 0.4,
        response_format: { type: 'json_object' },
        messages: [
          { role: 'system', content: SYSTEM },
          { role: 'user', content: query },
        ],
      }),
    });
    if (!response.ok) return json({ source: 'client', assembly: null, upstream: response.status });
    const data = await response.json();
    const text = data?.choices?.[0]?.message?.content || '';
    const assembly = JSON.parse(text);
    if (!assembly || !Array.isArray(assembly.parts)) return json({ source: 'client', assembly: null });
    return json({ source: 'llm', assembly });
  } catch {
    return json({ source: 'client', assembly: null });
  }
}
