// FlashDigest — minimal Node server (no dependencies, Node >= 18).
// Serves the static UI and proxies summarization to Fireworks Nexus Auto
// via its OpenAI-compatible chat completions endpoint, streaming tokens so
// the UI can show live TTFT + total latency.
//
// Env:
//   FIREWORKS_API_KEY  Nexus API key (from the 7-day Nexus Pro pass coupon).
//                      When unset, /api/summarize returns a clearly-marked
//                      STUB response so the UI works end-to-end offline.
//   NEXUS_MODEL        Model id. Default: an open-weight Llama instruct
//                      model on Fireworks. Nexus Auto picks the model when
//                      set to the Nexus Auto id — override after redeeming.
//   PORT               Default 3000.
const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');

const PORT = Number(process.env.PORT || 3000);
const API_KEY = process.env.FIREWORKS_API_KEY || '';
const MODEL = process.env.NEXUS_MODEL || 'accounts/fireworks/models/llama-v3p3-70b-instruct';
const NEXUS_URL = process.env.NEXUS_BASE_URL || 'https://api.fireworks.ai/inference/v1/chat/completions';

const PUBLIC = path.join(__dirname, 'public');
const MIME = { '.html': 'text/html', '.css': 'text/css', '.js': 'text/javascript', '.json': 'application/json', '.svg': 'image/svg+xml' };

function stubSummary(text, mode) {
  const words = text.split(/\s+/).filter(Boolean);
  const first = words.slice(0, 60).join(' ');
  const points = [];
  for (let i = 0; i < Math.min(3, Math.ceil(words.length / 40)); i++) {
    points.push(words.slice(i * 40, i * 40 + 12).join(' ') + '…');
  }
  return {
    stub: true,
    summary: `[STUB — Nexus belum tersambung] ${first}… (${words.length} kata diringkas ke mode ${mode}.)`,
    points: points.length ? points : ['Tempel teks lebih panjang untuk melihat poin kunci.'],
    model: MODEL,
    ttft_ms: null,
    total_ms: null,
  };
}

async function summarizeWithNexus(text, mode) {
  const lengthHint = { singkat: '1-2 kalimat', sedang: '3-5 kalimat', detail: 'satu paragraf padat plus daftar' }[mode] || '3-5 kalimat';
  const body = {
    model: MODEL,
    stream: true,
    messages: [
      { role: 'system', content: `Kamu peringkas yang cepat dan tepat. Ringkas teks berikut dalam ${lengthHint}. Lalu beri 3-5 poin kunci, masing-masing satu baris pendek. Jawab dalam bahasa yang sama dengan teks sumber. Format: ringkasan dulu, lalu baris "POIN:" diikuti poin-poin dengan tanda "- ".` },
      { role: 'user', content: text },
    ],
    max_tokens: 800,
    temperature: 0.3,
  };
  const started = Date.now();
  const res = await fetch(NEXUS_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${API_KEY}` },
    body: JSON.stringify(body),
  });
  if (!res.ok || !res.body) {
    const detail = await res.text().catch(() => '');
    throw new Error(`Nexus ${res.status}: ${detail.slice(0, 300)}`);
  }
  const reader = res.body.getReader();
  const decoder = new TextDecoder();
  let buf = '';
  let out = '';
  let ttft = null;
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    const chunk = decoder.decode(value, { stream: true });
    buf += chunk;
    let idx;
    while ((idx = buf.indexOf('\n')) >= 0) {
      const line = buf.slice(0, idx).trim();
      buf = buf.slice(idx + 1);
      if (!line.startsWith('data:')) continue;
      const data = line.slice(5).trim();
      if (data === '[DONE]') continue;
      try {
        const delta = JSON.parse(data).choices?.[0]?.delta?.content || '';
        if (delta && ttft === null) ttft = Date.now() - started;
        out += delta;
      } catch { /* abaikan baris parsial */ }
    }
  }
  const total = Date.now() - started;
  const [summaryPart, pointsPart] = out.split(/POIN:/i);
  const points = (pointsPart || '')
    .split('\n').map((s) => s.replace(/^[-•\s]+/, '').trim()).filter(Boolean);
  return { stub: false, summary: (summaryPart || out).trim(), points, model: MODEL, ttft_ms: ttft, total_ms: total };
}

function readBody(req) {
  return new Promise((resolve, reject) => {
    let data = '';
    req.on('data', (c) => { data += c; if (data.length > 500_000) req.destroy(); });
    req.on('end', () => resolve(data));
    req.on('error', reject);
  });
}

const server = http.createServer(async (req, res) => {
  try {
    if (req.method === 'POST' && req.url === '/api/summarize') {
      const { text = '', mode = 'sedang', url = '' } = JSON.parse(await readBody(req) || '{}');
      let input = String(text).trim();
      if (!input && url) {
        const r = await fetch(String(url), { headers: { 'User-Agent': 'FlashDigest/0.1' } });
        if (!r.ok) throw new Error(`Gagal mengambil URL (${r.status})`);
        const html = await r.text();
        input = html.replace(/<script[\s\S]*?<\/script>/gi, ' ').replace(/<style[\s\S]*?<\/style>/gi, ' ')
          .replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 20000);
        if (!input) throw new Error('URL tidak menghasilkan teks yang bisa dibaca.');
      }
      if (!input) { res.writeHead(400, { 'Content-Type': 'application/json' }); res.end(JSON.stringify({ error: 'Tempel teks atau isi URL dulu.' })); return; }
      const started = Date.now();
      const result = API_KEY ? await summarizeWithNexus(input, mode) : stubSummary(input, mode);
      if (result.stub) result.total_ms = Date.now() - started;
      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify(result));
      return;
    }
    if (req.method === 'GET' && req.url === '/api/status') {
      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ nexus_connected: Boolean(API_KEY), model: MODEL }));
      return;
    }
    let file = req.url === '/' ? '/index.html' : decodeURIComponent(req.url.split('?')[0]);
    const fp = path.join(PUBLIC, file);
    if (!fp.startsWith(PUBLIC) || !fs.existsSync(fp) || fs.statSync(fp).isDirectory()) {
      res.writeHead(404); res.end('Not found'); return;
    }
    res.writeHead(200, { 'Content-Type': MIME[path.extname(fp)] || 'application/octet-stream' });
    fs.createReadStream(fp).pipe(res);
  } catch (e) {
    res.writeHead(500, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ error: String(e.message || e) }));
  }
});

server.listen(PORT, () => console.log(`FlashDigest jalan di http://localhost:${PORT} — Nexus ${API_KEY ? 'tersambung' : 'STUB (set FIREWORKS_API_KEY)'}`));
