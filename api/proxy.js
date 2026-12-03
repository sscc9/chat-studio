export const maxDuration = 60;

export default async function handler(req, res) {
  // Handle CORS preflight
  if (req.method === 'OPTIONS') {
    res.setHeader('Access-Control-Allow-Origin', '*');
    res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS');
    res.setHeader('Access-Control-Allow-Headers', '*');
    return res.status(204).end();
  }

  const targetUrl = req.headers['x-target-url'];
  const apiKey = req.headers['x-api-key'];
  const googApiKey = req.headers['x-goog-api-key'];
  const authMode = req.headers['x-auth-mode'];
  const anthropicVersion = req.headers['anthropic-version'];
  const anthropicBeta = req.headers['anthropic-beta'];

  if (!targetUrl) {
    return res.status(400).json({ error: 'Missing x-target-url header' });
  }

  try {
    const headers = { 'Content-Type': 'application/json' };
    if (authMode === 'anthropic') {
      if (apiKey) {
        headers['x-api-key'] = apiKey;
      }
      headers['anthropic-version'] = anthropicVersion || '2023-06-01';
      if (anthropicBeta) {
        headers['anthropic-beta'] = anthropicBeta;
      }
    } else {
      if (apiKey) {
        headers['Authorization'] = `Bearer ${apiKey}`;
      }
      if (googApiKey) {
        headers['x-goog-api-key'] = googApiKey;
      }
    }

    const upstream = await fetch(targetUrl, {
      method: 'POST',
      headers,
      body: JSON.stringify(req.body),
    });

    // Set response headers
    res.setHeader('Access-Control-Allow-Origin', '*');
    const ct = upstream.headers.get('Content-Type');
    if (ct) res.setHeader('Content-Type', ct);
    res.status(upstream.status);

    // Stream the response body
    if (!upstream.body) {
      return res.end();
    }
    const reader = upstream.body.getReader();
    try {
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        res.write(value);
      }
    } finally {
      res.end();
    }
  } catch (err) {
    res.setHeader('Access-Control-Allow-Origin', '*');
    res.status(502).json({ error: `Proxy error: ${err.message}` });
  }
}
