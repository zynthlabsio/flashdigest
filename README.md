# ⚡ FlashDigest

Paste long text or a URL → instant summary + key points, powered by an
open-weight model on **Fireworks Nexus Auto** — with a live latency meter
(TTFT + total time) that shows off Nexus speed.

Built for the **Fireworks Ultra-fast Buildathon 2026** (Indie track, Zynth Labs).
Build week 14–20 Dec 2026 · submissions via HackerSquad, due 21 Dec 2026 14:59 WIB.

## How it works

- Frontend: static HTML/CSS/JS (`public/`).
- Backend: tiny dependency-free Node server (`server.js`) that serves the UI
  and calls the Fireworks Nexus OpenAI-compatible chat completions endpoint
  with streaming, so the UI can report time-to-first-token (TTFT) and total
  latency per request.
- URL mode: the server fetches the page, strips scripts/styles/tags, and
  summarizes the extracted text (max ~20k chars).

## Run locally

```bash
cp .env.example .env   # isi FIREWORKS_API_KEY dari Nexus Pro pass 7 hari
node server.js         # http://localhost:3000
```

Tanpa `FIREWORKS_API_KEY`, server berjalan dalam **mode stub** (ringkasan
placeholder yang jelas ditandai) supaya UI bisa dites end-to-end sebelum
kupon Nexus mendarat.

## Config

| Env var | Default | Keterangan |
|---|---|---|
| `FIREWORKS_API_KEY` | — | API key Nexus (wajib untuk ringkasan asli) |
| `NEXUS_MODEL` | `accounts/fireworks/models/llama-v3p3-70b-instruct` | Model open-weight di Nexus Auto |
| `NEXUS_BASE_URL` | `https://api.fireworks.ai/inference/v1/chat/completions` | Endpoint OpenAI-compatible Nexus |
| `PORT` | `3000` | Port server |

## Deploy

Gratis: Vercel / Cloudflare / Render — server Node kecil tanpa dependensi,
atau jalankan `node server.js` di VPS mana pun. Set `FIREWORKS_API_KEY` di
environment hosting (jangan commit `.env`).

## Nexus usage (bukti untuk juri)

- Model: open-weight via Nexus Auto (lihat `NEXUS_MODEL`).
- Bukti privat (tidak di repo): screenshot dashboard Nexus teredaksi + agent
  config Nexus Auto — dilampirkan di formulir HackerSquad.
