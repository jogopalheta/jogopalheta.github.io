// Som. Nucleo (ruido, tom, envelope, barramentos) copiado do projeto "Anjo de Tinta" (src/audio.js);
// eco (makeIR) copiado de bl4tcz/wheat (MIT, (c) 2026 Bryant Caballero). Tudo sintetizado, sem arquivos.
let ctx = null, mestre, musBus, sfxBus, ambBus, eco, ruidoBuf, compr;
export const cfg = { som: true, voz: true, vol: 1 }; try { const v = parseFloat(localStorage.getItem('arroba.vol')); if (v >= 0 && v <= 1) cfg.vol = v; } catch (e) { } try { cfg.som = localStorage.getItem('arroba.som') !== '0'; cfg.voz = localStorage.getItem('arroba.voz') !== '0'; } catch (e) { }
const guarda = () => { try { localStorage.setItem('arroba.som', cfg.som ? '1' : '0'); localStorage.setItem('arroba.voz', cfg.voz ? '1' : '0'); } catch (e) { } };
const agora = () => ctx.currentTime;
export function ligar() {
  if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return; }
  const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return; try { ctx = new AC(); } catch (e) { return; }
  mestre = ctx.createGain(); mestre.gain.value = cfg.som ? .8 * cfg.vol : 0; compr = ctx.createDynamicsCompressor(); compr.threshold.value = -14; compr.ratio.value = 3; mestre.connect(compr); compr.connect(ctx.destination);
  const bus = (v) => { const g = ctx.createGain(); g.gain.value = v; g.connect(mestre); return g; }; musBus = bus(.5); sfxBus = bus(.9); ambBus = bus(.55);
  ruidoBuf = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate); const d = ruidoBuf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  eco = ctx.createConvolver(); const n = Math.floor(ctx.sampleRate * 2.8), b = ctx.createBuffer(2, n, ctx.sampleRate); for (let c = 0; c < 2; c++) { const x = b.getChannelData(c); for (let i = 0; i < n; i++) x[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / n, 2.4); } eco.buffer = b; const eg = ctx.createGain(); eg.gain.value = .5; eco.connect(eg); eg.connect(mestre); amostras(); preparaDub().catch(() => { }); const pf = preparaFeitor(); pf && pf.catch(() => { });
}
const env = (g, t, a, pico, q) => { g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(pico, t + a); g.gain.exponentialRampToValueAtTime(.0001, t + a + q); };
function ruido(t, dur, f, q, pico, tipo = 'bandpass', bus = sfxBus, ate, rev = 0) { const s = ctx.createBufferSource(); s.buffer = ruidoBuf; s.playbackRate.value = .7 + Math.random() * .6; const k = ctx.createBiquadFilter(); k.type = tipo; k.frequency.setValueAtTime(f, t); if (ate) k.frequency.exponentialRampToValueAtTime(ate, t + dur); k.Q.value = q; const g = ctx.createGain(); env(g, t, .004, pico, dur); s.connect(k); k.connect(g); g.connect(bus); if (rev) { const r = ctx.createGain(); r.gain.value = rev; g.connect(r); r.connect(eco); } s.start(t, Math.random()); s.stop(t + dur + .05); }
function tom(t, f, dur, tipo, pico, bus = sfxBus, ate, rev = 0, at = .008) { const o = ctx.createOscillator(); o.type = tipo; o.frequency.setValueAtTime(f, t); if (ate) o.frequency.exponentialRampToValueAtTime(ate, t + dur); const g = ctx.createGain(); env(g, t, at, pico, dur); o.connect(g); g.connect(bus); if (rev) { const r = ctx.createGain(); r.gain.value = rev; g.connect(r); r.connect(eco); } o.start(t); o.stop(t + dur + at + .05); }
const AM = {}; const amostra = (n, t, v = 1, vel = 1) => { if (!AM[n]) return false; const s = ctx.createBufferSource(); s.buffer = AM[n]; s.playbackRate.value = vel; const g = ctx.createGain(); g.gain.value = v; s.connect(g); g.connect(sfxBus); s.start(t); return true; };
const SFX = {
  corte(t) { ruido(t, .09, 3200, 1.2, .42, 'bandpass', sfxBus, 900); tom(t, 190, .07, 'triangle', .16, sfxBus, 90); ruido(t + .1, .35, 2600, .7, .12, 'highpass'); },
  cai(t) { ruido(t, .5, 2300, .6, .17, 'highpass'); ruido(t + .16, .3, 700, .8, .2, 'lowpass'); },
  capulho(t) { ruido(t, .07, 1500 + Math.random() * 900, 1.6, .2); tom(t + .01, 340 + Math.random() * 120, .05, 'sine', .07); },
  cafe(t) { for (let i = 0; i < 6; i++) ruido(t + i * .035, .04, 1400 + Math.random() * 1600, 3, .16); },
  cesto(t) { for (let i = 0; i < 16; i++) ruido(t + i * .022, .05, 700 + Math.random() * 1200, 2, .16); tom(t, 110, .2, 'sine', .15, sfxBus, 70); },
  agua(t) { ruido(t, .5, 900, 1.2, .16, 'bandpass', sfxBus, 500, .2); tom(t + Math.random() * .2, 600 + Math.random() * 500, .1, 'sine', .04, sfxBus, 1100, .3); },
  grao(t) { tom(t, 1980, .5, 'sine', .06, sfxBus, 0, .6); tom(t + .03, 2960, .35, 'sine', .03, sfxBus, 0, .6); },
  ofego(t) { ruido(t, .26, 900, .9, .13, 'bandpass', sfxBus, 1700); ruido(t + .36, .34, 1100, .8, .17, 'bandpass', sfxBus, 480); },
  passo(t) { ruido(t, .07, 420 + Math.random() * 200, .8, .1, 'lowpass'); },
  chibata(t) { ruido(t, .05, 4200, .8, .75, 'highpass', sfxBus, 0, .9); ruido(t + .008, .16, 1300, .7, .5, 'bandpass', sfxBus, 300, .8); },
  baque(t) { tom(t, 85, .9, 'sine', .6, sfxBus, 34, .5); ruido(t, .4, 200, .7, .5, 'lowpass', sfxBus, 0, .5); },
  grito(t) { for (const [d, f] of [[0, 210], [.13, 250]]) { tom(t + d, f, .12, 'sawtooth', .05, sfxBus, f * .8, .3); ruido(t + d, .1, 1100, 2.5, .09, 'bandpass', sfxBus, 0, .3); } },
  zunido(t) { ruido(t, .2, 700, 1.6, .22, 'bandpass', sfxBus, 3600); },
  alivio(t) { tom(t, 294, .5, 'sine', .07, sfxBus, 0, .5, .05); tom(t + .11, 392, .7, 'sine', .07, sfxBus, 0, .6, .06); },
  encosta(t) { ruido(t, .16, 420, .7, .3, 'lowpass'); tom(t, 150, .22, 'sine', .2, sfxBus, 104, .2); },
  aperto(t) { tom(t, 196, 1.5, 'sine', .11, sfxBus, 0, .7, .12); tom(t + .05, 293.7, 1.4, 'sine', .08, sfxBus, 0, .7, .15); tom(t + .1, 392, 1.3, 'sine', .045, sfxBus, 0, .7, .2); },
  zona(t) { ruido(t, .04, 1900, 4, .16); tom(t, 660, .05, 'triangle', .05); },
  certo(t) { tom(t, 523, .12, 'triangle', .09); tom(t + .07, 784, .18, 'triangle', .08); },
  quase(t) { tom(t, 196, .16, 'triangle', .1, sfxBus, 165); },
  vira(t) { ruido(t, .5, 600, .6, .14, 'lowpass', sfxBus, 3500); },
  pena(t) { for (let i = 0; i < 5; i++) ruido(t + i * .1, .07, 3800, 2, .05); },
  toque(t) { tom(t, 520, .05, 'sine', .05); },
  sino(t) { for (const [f, v] of [[392, .2], [784, .1], [1046, .07], [1318, .05]]) tom(t, f, 2.6, 'sine', v, sfxBus, 0, .7); },
  tamborG(t) { if (amostra('grave', t, .9, .97 + Math.random() * .05)) return; tom(t, 92, .34, 'sine', .75, sfxBus, 52, .3); ruido(t, .05, 500, .8, .25, 'lowpass'); },
  tamborA(t) { if (amostra('agudo', t, .75, .98 + Math.random() * .06)) return; tom(t, 210, .16, 'sine', .4, sfxBus, 150, .3); ruido(t, .04, 1700, 1, .2); },
  madeira(t) { tom(t, 70 + Math.random() * 30, .5, 'sawtooth', .05, sfxBus, 55, .4); ruido(t, .4, 300, 3, .12, 'bandpass', sfxBus, 180, .3); },
  assobio(t) { tom(t, 1250, .22, 'sine', .22, sfxBus, 1900, .7); tom(t + .26, 1850, .4, 'sine', .22, sfxBus, 1150, .8); },
  coracao(t) { if (amostra('couro', t, .5, .7)) { amostra('couro', t + .24, .32, .66); return; } tom(t, 58, .15, 'sine', .55, sfxBus, 40); tom(t + .22, 54, .16, 'sine', .4, sfxBus, 38); },
  foguete(t) { ruido(t, .5, 900, 2, .1, 'bandpass', sfxBus, 3400, .4); ruido(t + .55, .35, 500, .6, .35, 'lowpass', sfxBus, 0, .9); }
};
export const toca = (n, atraso = 0) => { if (!ctx || !cfg.som) return; try { SFX[n] && SFX[n](agora() + atraso); } catch (e) { } };
export const relogio = () => ctx ? ctx.currentTime : performance.now() / 1000;

// ---------- ambiente ----------
let amb = null;
export function ambiente(tipo) {
  if (!ctx || (amb && amb.tipo === tipo)) return; if (amb) { const a = amb; a.g.gain.cancelScheduledValues(agora()); a.g.gain.setTargetAtTime(.0001, agora(), .6); clearInterval(a.i); setTimeout(() => { a.n.forEach(x => { try { x.stop(); } catch (e) { } }); a.g.disconnect(); }, 3500); amb = null; }
  if (!tipo) return; const g = ctx.createGain(); g.gain.value = .0001; g.gain.setTargetAtTime(1, agora(), 1.2); g.connect(ambBus); const n = [];
  const leito = (f, q, v, lfo, prof, tp = 'lowpass') => { const s = ctx.createBufferSource(); s.buffer = ruidoBuf; s.loop = true; const k = ctx.createBiquadFilter(); k.type = tp; k.frequency.value = f; k.Q.value = q; const h = ctx.createGain(); h.gain.value = v; const o = ctx.createOscillator(); o.frequency.value = lfo; const og = ctx.createGain(); og.gain.value = v * prof; o.connect(og); og.connect(h.gain); s.connect(k); k.connect(h); h.connect(g); s.start(); o.start(); n.push(s, o); };
  let f = () => { }, ms = 400; const T = () => agora() + Math.random() * .3;
  const ave = () => { const t = T(), b = 1900 + Math.random() * 1400; for (let i = 0; i < 2 + Math.random() * 3; i++) tom(t + i * .13, b, .09, 'sine', .035, g, b * (1.15 + Math.random() * .3), .5); };
  const grilo = () => { const t = T(), b = 4100 + Math.random() * 300; for (let i = 0; i < 4; i++) tom(t + i * .045, b, .03, 'sine', .022, g); };
  if (tipo === 'mar') { leito(260, .6, .5, .11, .75); leito(900, .5, .09, .17, .9); f = () => { if (Math.random() < .35) toca('madeira'); }; ms = 1500; }
  if (tipo === 'campo') { leito(700, .4, .07, .09, .7); leito(5200, 2, .01, .4, .5, 'bandpass'); f = () => { if (Math.random() < .28) ave(); }; ms = 900; }
  if (tipo === 'rio') { leito(1300, .5, .2, .23, .2, 'bandpass'); leito(420, .6, .22, .13, .3); f = () => { if (Math.random() < .12) ave(); }; ms = 1000; }
  if (tipo === 'noite') { leito(500, .4, .045, .07, .6); f = grilo; ms = 520; }
  if (tipo === 'fogo') { leito(420, .5, .1, .6, .5); f = () => { if (Math.random() < .7) ruido(T(), .03, 2200 + Math.random() * 2500, 2, .1, 'bandpass', g); grilo(); }; ms = 380; }
  if (tipo === 'moenda') { leito(150, 1.5, .55, .42, .5); leito(700, 3, .05, .84, .9, 'bandpass'); f = () => { if (Math.random() < .5) toca('madeira'); if (Math.random() < .5) ruido(T(), .03, 2600, 2, .07, 'bandpass', g); }; ms = 1190; }
  amb = { tipo, g, n, i: setInterval(() => { if (ctx.state === 'running' && cfg.som && !document.hidden) f(); }, ms) };
}
// ---------- musica ----------
const PENTA = [0, 3, 5, 7, 10]; let mus = null;
// Trilha montada com instrumentos gravados (tools/trilha.py): nyunga nyunga de Mocambique, congas, agogo, palmas e chocalho da VCSL (CC0) e berimbau do pacote Roda (CC0).
const bufs = {}; let dur = null; const carrega = (u) => bufs[u] || (bufs[u] = fetch(u).then(r => { if (!r.ok) throw Error(u); return r.arrayBuffer(); }).then(b => ctx.decodeAudioData(b)));
export function amostras() { if (!ctx) return; for (const n of ['grave', 'agudo', 'palma', 'agogo', 'berimbau', 'couro']) carrega('sons/' + n + '.mp3').then(b => { AM[n] = b; }).catch(() => { }); }
const GANHO = { trabalho: .75, luto: 1, calma: 1, livre: .95, tensao: 1.05, madrugada: .7, canto: .6 };
const nota = (g) => 146.83 * Math.pow(2, (PENTA[((g % 5) + 5) % 5] + 12 * Math.floor(g / 5)) / 12);
export function musica(tipo) {
  if (!ctx || (mus && mus.tipo === tipo)) return; if (mus) { const m = mus; clearInterval(m.i); m.g.gain.setTargetAtTime(.0001, agora(), .9); setTimeout(() => { m.n.forEach(x => { try { x.stop(); } catch (e) { } }); m.g.disconnect(); }, 5000); mus = null; }
  if (!tipo) return; const g = ctx.createGain(); g.gain.value = .0001; g.gain.setTargetAtTime(1, agora(), 1.5); g.connect(musBus); const n = [];
  if (GANHO[tipo]) { const eu = mus = { tipo, g, n, i: 0 }; const reserva = () => { if (mus === eu) { mus = null; if (tipo === 'canto') musica('calma'); else sintetica(tipo); } }; (dur ? Promise.resolve(dur) : fetch('dados/musica.json').then(r => r.json()).then(d => (dur = d))).then(d => (tipo === 'canto' ? preparaDub().then(q => carrega(q.cfg.canto)) : carrega('musica/' + tipo + '.mp3')).then(b => { if (mus !== eu) return; const s = ctx.createBufferSource(); s.buffer = b; if (d[tipo]) { s.loop = true; s.loopStart = .08; s.loopEnd = .08 + d[tipo]; } else s.onended = () => { if (mus === eu) musica('calma'); }; const v = ctx.createGain(); v.gain.value = GANHO[tipo] * 1.5; s.connect(v); v.connect(g); s.start(); n.push(s); })).catch(reserva); return; }
  sintetica(tipo, g, n);
}
function sintetica(tipo, g, n) {
  if (!g) { g = ctx.createGain(); g.gain.value = 1; g.connect(musBus); n = []; }
  const bordao = (f, v, corte) => { for (const [k, w, tp] of [[1, 1, 'sawtooth'], [1.004, .8, 'sawtooth'], [1.5, .5, 'triangle'], [.5, .9, 'sine']]) { const o = ctx.createOscillator(); o.type = tp; o.frequency.value = f * k; const q = ctx.createBiquadFilter(); q.type = 'lowpass'; q.frequency.value = corte; const h = ctx.createGain(); h.gain.value = v * w; o.connect(q); q.connect(h); h.connect(g); o.start(); n.push(o); } };
  const pluc = (t, gr, v = .16) => { const f = nota(gr); tom(t, f, 1.5, 'triangle', v, g, 0, .6); tom(t, f * 2.01, .5, 'sine', v * .35, g, 0, .5); };
  let b = 0, bpm = 60, f = () => { }; const frase = [0, 2, 3, 2, 5, 3, 2, 0, -1, 0, 2, 5, 7, 5, 3, 2];
  if (tipo === 'trabalho') { bordao(73.4, .035, 260); bpm = 74; f = (t) => { if (b % 4 === 0) SFX.tamborG(t); if (b % 2 === 0 && Math.random() < .75) pluc(t, frase[(b / 2) % 16], .1); }; }
  if (tipo === 'luto') { bordao(65.4, .06, 240); bpm = 40; f = (t) => { if (b % 3 === 0 && Math.random() < .8) pluc(t, frase[(b / 3 | 0) % 16] - 5, .12); }; }
  if (tipo === 'tensao') { bordao(61.7, .07, 200); bpm = 66; f = (t) => { if (b % 2 === 0) SFX.coracao(t); }; }
  if (tipo === 'calma') { bordao(73.4, .028, 380); bpm = 66; f = (t) => { if (Math.random() < .7) pluc(t, frase[b % 16], .12); if (b % 8 === 0) pluc(t + .02, frase[b % 16] - 5, .1); }; }
  if (tipo === 'livre') { bordao(73.4, .035, 700); bpm = 84; f = (t) => { pluc(t, frase[b % 16] + (b % 32 > 15 ? 5 : 0), .13); if (b % 2 === 0) pluc(t, frase[(b + 4) % 16] - 5, .08); if (b % 4 === 0) SFX.tamborG(t); if (b % 4 === 3) SFX.tamborA(t); }; }
  const ms = 60000 / bpm; mus = { tipo, g, n, i: setInterval(() => { if (ctx.state !== 'running' || !cfg.som || document.hidden) return; f(agora() + .04); b++; }, ms) };
}
// ---------- narracao (ideia do voice.js do Anjo de Tinta: grava primeiro, voz do navegador se faltar) ----------
let voz = null;
// Dublagem: um audio so, com o tempo de cada fala em dados/dub.json. Se nao abrir, entram as gravacoes de voz/.
let dub = null; const noClaude = () => !!(window.claude && window.claude.use);
const dubs = []; export function preparaDub(n = 0) { // n: 0 a historia principal; 1 em diante, os arquivos de cfg.mais
  if (dubs[n]) return dubs[n]; if (!ctx || noClaude()) return Promise.reject(Error('sem dublagem'));
  dub = dub || fetch('dados/dub.json?e9d7e809').then(r => r.json()); dub.catch(() => { dub = null; });
  const p = dubs[n] = dub.then(c => { const cfg = n ? c.mais[n - 1] : c, a = new Audio(); a.crossOrigin = 'anonymous'; a.preload = 'auto'; a.src = cfg.voz; const g = ctx.createGain(); g.gain.value = 0; ctx.createMediaElementSource(a).connect(g); g.connect(mestre); return { cfg, a, g }; });
  p.catch(() => { dubs[n] = null; }); return p;
}
const ondeDub = (k) => /^z\d/.test(k) ? 2 : /^[swy]\d/.test(k) ? 1 : 0;
function falaDub(chave, fim) { // devolve false se a dublagem nao estiver disponivel
  return preparaDub(ondeDub(chave)).then(({ cfg, a, g }) => new Promise((ok, no) => {
    const t = cfg.t[chave]; if (!t || a.error) return no(Error('sem fala')); const lim = setTimeout(() => sai(Error('demorou')), 7000);
    const sai = (e) => { clearTimeout(lim); a.removeEventListener('seeked', toca); a.removeEventListener('error', erro); if (e) { a.pause(); no(e); } };
    const erro = () => sai(Error('audio'));
    const toca = () => a.play().then(() => { sai(); g.gain.cancelScheduledValues(0); g.gain.setTargetAtTime(t[2], agora(), .015); ok({ a, g, ate: t[1] }); }, sai);
    a.addEventListener('error', erro); a.addEventListener('seeked', toca); g.gain.cancelScheduledValues(0); g.gain.value = 0; a.pause(); const vai = () => { a.currentTime = t[0]; }; a.readyState ? vai() : a.addEventListener('loadedmetadata', vai, { once: true });
  }));
}
// ---------- voz do feitor: um audio so, ja carregado, para sair na hora em que ele fala ----------
let fv = null, fvS = null, fvFim = 0;
export function preparaFeitor() {
  if (fv || !ctx) return fv; const pega = (u) => fetch(u).then(r => { if (!r.ok) throw Error(u); return r.arrayBuffer(); }).then(b => ctx.decodeAudioData(b));
  fv = fetch('dados/feitor.json?e9d7e809').then(r => r.json()).then(c => { const reserva = () => pega('voz/feitor.mp3?e9d7e809').then(b => ({ b, t: c.local, v: 1 })); return c.voz && !noClaude() ? pega(c.voz).then(b => ({ b, t: c.t, v: c.v || 1 }), reserva) : reserva(); }).then(o => { fv.pronto = o; return o; }); fv.catch(() => { fv = null; }); return fv;
}
export const calaFeitor = () => { if (fvS) { try { fvS.g.gain.setTargetAtTime(0, agora(), .03); fvS.s.stop(agora() + .15); } catch (e) { } fvS = null; } fvFim = 0; };
// k: qual fala; v: volume (distancia); pan: lado; op.fraca: nao interrompe quem ja esta falando. Devolve quantos segundos dura, ou 0 se nao falou
export function feitor(k, v = 1, pan = 0, op = {}) {
  if (!ctx || !cfg.som || !cfg.voz) return 0; const o = (preparaFeitor() || {}).pronto; if (!o || !o.t[k]) return 0; if (op.fraca && agora() < fvFim + .6) return 0; calaFeitor();
  const [a, z, gk = 1] = o.t[k], d = z - a, s = ctx.createBufferSource(); s.buffer = o.b; const g = ctx.createGain(), n = agora(), V = Math.max(.12, v) * o.v * gk; g.gain.setValueAtTime(0, n); g.gain.linearRampToValueAtTime(V, n + .012); g.gain.setValueAtTime(V, n + d - .04); g.gain.linearRampToValueAtTime(0, n + d);
  const b = ctx.createBiquadFilter(); b.type = 'lowshelf'; b.frequency.value = 170; b.gain.value = 5; const p = ctx.createStereoPanner ? ctx.createStereoPanner() : ctx.createGain(); if (p.pan) p.pan.value = Math.max(-.8, Math.min(.8, pan)); s.connect(b); b.connect(g); g.connect(p); p.connect(mestre); const r = ctx.createGain(); r.gain.value = .1 + .25 * (1 - Math.min(1, v)); p.connect(r); r.connect(eco);
  s.start(n, a, d); fvS = { s, g }; fvFim = n + d; if (musBus && !voz) { musBus.gain.setTargetAtTime(.22, n, .08); musBus.gain.setTargetAtTime(.5, n + d, .4); } return d;
}
export function calar() { if (voz) { voz.pause(); voz.fim && voz.fim(); voz = null; } if (musBus) musBus.gain.setTargetAtTime(.5, agora(), .4); }
export function narrar(chave, texto) { // promessa: termina com a fala (ou no tempo de leitura)
  calar(); const leitura = 1600 + texto.length * 62;
  if (!cfg.voz || !cfg.som) return new Promise(ok => setTimeout(ok, leitura));
  return new Promise(ok => {
    let feito = false; const fim = () => { if (feito) return; feito = true; if (musBus) musBus.gain.setTargetAtTime(.5, agora(), .6); ok(); };
    const vez = voz = { pause() { this.fora = true; }, play: () => Promise.resolve(), fim }; if (musBus) musBus.gain.setTargetAtTime(.2, agora(), .2);
    falaDub(chave).then(({ a, g, ate }) => {
      if (voz !== vez || feito) { a.pause(); return; } const eu = voz = { pause: () => a.pause(), play: () => a.play(), fim: () => { clearInterval(iv); fim(); } };
      const iv = setInterval(() => { if (voz !== eu) { clearInterval(iv); return; } if (a.currentTime >= ate - .05 || a.ended) { clearInterval(iv); g.gain.setTargetAtTime(0, agora(), .02); setTimeout(() => { if (voz === eu) a.pause(); }, 90); setTimeout(fim, 350); } }, 30);
    }, () => {
      if (voz !== vez || feito) return; const a = new Audio('voz/' + chave + '.mp3'); voz = a; a.fim = fim; a.volume = cfg.vol;
      a.onended = () => setTimeout(fim, 450); a.onerror = () => setTimeout(fim, leitura); a.play().catch(() => setTimeout(fim, leitura));
    });
  });
}
export function pausarTudo(p) { if (ctx) p ? ctx.suspend() : ctx.resume(); if (voz) p ? voz.pause() : voz.play().catch(() => { }); }
export function alternaSom() { cfg.som = !cfg.som; guarda(); if (mestre) mestre.gain.setTargetAtTime(cfg.som ? .8 * cfg.vol : 0, agora(), .05); if (!cfg.som) calar(); return cfg.som; }
export function alternaVoz() { cfg.voz = !cfg.voz; guarda(); if (!cfg.voz) { calar(); calaFeitor(); } return cfg.voz; }

export function volume(v) { cfg.vol = Math.min(1, Math.max(0, +v || 0)); try { localStorage.setItem('arroba.vol', cfg.vol); } catch (e) { } if (mestre && cfg.som) mestre.gain.setTargetAtTime(.8 * cfg.vol, agora(), .05); if (voz && 'volume' in voz) voz.volume = cfg.vol; }
