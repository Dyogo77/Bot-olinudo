const express = require('express');
const bedrock = require('bedrock-protocol');

const HOST = 'Dyogoooo.aternos.me';
const PORT = 19132;
const NICK = 'O Linudo';

let enabled = false, state = 'stopped', client = null;
let lastHB = 0, since = null, attempt = 0, rT = null, cT = null, wD = null;
const logs = [];
function log(m){ logs.push({ t: Date.now(), msg: m }); if (logs.length > 200) logs.shift(); console.log(m); }

function connect(){
  if (!enabled) return;
  if (client) { try { client.close(); } catch {} client = null; }
  state = 'connecting'; log('🔌 Conectando (tentativa ' + (attempt + 1) + ')');
  try {
    client = bedrock.createClient({
      host: HOST,
      port: PORT,
      username: NICK,
      offline: true,
      conLog: null,
      // SEM forçar raknetBackend nem transport → o bedrock-protocol descobre sozinho (RakNet ou Nethernet)
    });
  } catch (e) { log('❌ ' + e.message); return reconnect(); }
  lastHB = Date.now();
  if (cT) clearTimeout(cT);
  cT = setTimeout(() => { if (state !== 'online') { log('⏳ demorou, reiniciando'); if (client) { try { client.close(); } catch {} } drop(); } }, 30000);
  client.on('join', () => { state = 'online'; attempt = 0; since = Date.now(); lastHB = Date.now(); if (cT) { clearTimeout(cT); cT = null; } log('✅ ONLINE! AFK ativo'); });
  client.on('spawn', () => log('🌍 Spawnou'));
  client.on('heartbeat', () => { lastHB = Date.now(); });
  client.on('kick', () => { log('🦵 Caiu (kick)'); drop(); });
  client.on('close', () => { log('🔚 Caiu (close)'); drop(); });
  client.on('error', (e) => { log('💥 ' + (e && e.message || e)); drop(); });
}
function drop(){ if (!enabled || state === 'reconnecting') return; client = null; state = 'reconnecting'; reconnect(); }
function reconnect(){
  if (rT) clearTimeout(rT);
  const d = attempt === 0 ? 1500 : Math.min(8000, 1500 * attempt);
  attempt++; log('🔁 Voltando em ' + Math.round(d / 1000) + 's');
  rT = setTimeout(connect, d);
}
function start(){ if (enabled) return; enabled = true; attempt = 0; log('▶ LIGADO'); connect(); if (!wD) wD = setInterval(() => { if (enabled && state === 'online' && Date.now() - lastHB > 60000) { log('⏰ Watchdog'); if (client) { try { client.close(); } catch {} } drop(); } }, 10000); }
function stop(){ if (!enabled) return; enabled = false; if (rT) { clearTimeout(rT); rT = null; } if (cT) { clearTimeout(cT); cT = null; } if (wD) { clearInterval(wD); wD = null; } if (client) { try { client.disconnect('off'); } catch { try { client.close(); } catch {} } client = null; } state = 'stopped'; log('■ DESLIGADO'); }

const app = express();
app.use(express.json());
app.get('/api/keepalive', (q, r) => r.json({ ok: true, state }));
app.get('/api/status', (q, r) => r.json({ enabled, state, username: NICK, host: HOST, port: PORT, connectedAt: since, attempt, logs: logs.slice(-60) }));
app.post('/api/start', (q, r) => { start(); r.json({ ok: true }); });
app.post('/api/stop', (q, r) => { stop(); r.json({ ok: true }); });

const HTML = `<!doctype html><meta name=viewport content="width=device-width,initial-scale=1">
<style>body{font-family:system-ui;background:#0f1115;color:#eee;padding:20px;margin:0}h2{margin:0 0 12px}#s{padding:8px 14px;border-radius:999px;display:inline-block;font-weight:700;margin-bottom:12px}button{padding:14px;border:0;border-radius:10px;font-size:16px;font-weight:700;color:#fff;cursor:pointer;width:100%}pre{background:#0b0d11;padding:10px;border-radius:8px;height:240px;overflow:auto;font-size:12px;margin-top:12px}</style>
<h2>🤖 Bot — O Linudo</h2>
<div id=s>...</div>
<button id=b>Ligar bot</button>
<pre id=l></pre>
<script>
let en=false;
async function f(p,m){return(await fetch(p,{method:m||'GET'})).json()}
async function u(){const d=await f('/api/status');en=d.enabled;const s=document.getElementById('s');s.textContent=d.state;s.style.background=d.state=='online'?'#27ae60':d.state=='stopped'?'#7f1d1d':'#b45309';const b=document.getElementById('b');b.textContent=en?'🔴 Desligar':'🟢 Ligar bot';b.style.background=en?'#c0392b':'#27ae60';document.getElementById('l').textContent=(d.logs||[]).map(x=>new Date(x.t).toLocaleTimeString()+'  '+x.msg).join('\\n');const L=document.getElementById('l');L.scrollTop=1e9;}
async function tog(){await f(en?'/api/stop':'/api/start','POST');u();}
document.getElementById('b').onclick=tog;u();setInterval(u,2000);
</script>`;
app.get('/', (q, r) => r.send(HTML));

app.listen(process.env.PORT || 3000, '0.0.0.0', () => console.log('🌐 Painel rodando'));
