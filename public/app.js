const $ = (id) => document.getElementById(id);
const textEl = $('text'), urlEl = $('url'), goBtn = $('go');

async function refreshStatus() {
  try {
    const r = await fetch('/api/status');
    const s = await r.json();
    const el = $('status');
    if (s.nexus_connected) { el.textContent = '● Nexus tersambung — ' + s.model; el.classList.remove('off'); }
    else { el.textContent = '○ Mode stub — Nexus belum tersambung (menunggu kupon 7 hari)'; el.classList.add('off'); }
  } catch { $('status').textContent = '○ Status server tidak bisa dibaca'; }
}
refreshStatus();

$('tabText').onclick = () => { $('tabText').classList.add('active'); $('tabUrl').classList.remove('active'); textEl.hidden = false; urlEl.hidden = true; };
$('tabUrl').onclick = () => { $('tabUrl').classList.add('active'); $('tabText').classList.remove('active'); textEl.hidden = true; urlEl.hidden = false; };

goBtn.onclick = async () => {
  const text = textEl.value.trim(), url = urlEl.value.trim(), mode = $('mode').value;
  if (!text && !url) { showError('Tempel teks atau isi URL dulu.'); return; }
  $('error').hidden = true; $('result').hidden = true; $('meter').hidden = true;
  goBtn.disabled = true; goBtn.textContent = '⏳ Meringkas…';
  const t0 = performance.now();
  try {
    const r = await fetch('/api/summarize', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ text, url, mode }) });
    const d = await r.json();
    if (!r.ok) throw new Error(d.error || 'Server error');
    const wall = Math.round(performance.now() - t0);
    $('meter').hidden = false;
    $('ttft').textContent = d.ttft_ms != null ? d.ttft_ms + ' ms' : '—';
    $('total').textContent = (d.total_ms ?? wall) + ' ms';
    $('model').textContent = d.model;
    $('summary').textContent = d.summary;
    $('points').innerHTML = d.points.map((p) => `<li></li>`).join('');
    [...$('points').children].forEach((li, i) => li.textContent = d.points[i]);
    $('stubNote').hidden = !d.stub;
    $('result').hidden = false;
  } catch (e) { showError(e.message); }
  goBtn.disabled = false; goBtn.textContent = '⚡ Ringkas sekarang';
};

function showError(msg) { const el = $('error'); el.textContent = msg; el.hidden = false; }
