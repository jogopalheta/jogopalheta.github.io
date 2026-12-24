// Motor: jogador, camera, trabalho, feitor, legendas, livro e escolhas.
import * as THREE from 'three';
import * as Som from './som.js';
import { Pessoa } from './gente.js';
import { malha, caixa } from './mundo.js';

const $ = (id) => document.getElementById(id);
const esc = (s) => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
export const espera = (s) => new Promise(ok => { let t = 0; const f = (dt) => { t += dt; if (t >= s) { J.tics.delete(f); ok(); } }; J.tics.add(f); });
export const J = {
  cena: null, jog: null, livre: false, pausa: false, tics: new Set(), falas: {}, ger: 0, // ger: geracao, cancela capitulo antigo
  total: { feixes: 0, graos: 0, libras: 0, alqueires: 0 }, sab: {}, velocidade: 1
};
const calmo = matchMedia('(prefers-reduced-motion:reduce)').matches;

// ---------- video ----------
const tela = $('jogo'); let R, cam;
export function iniciarVideo() {
  R = new THREE.WebGLRenderer({ canvas: tela, antialias: true, powerPreference: 'high-performance' }); R.shadowMap.enabled = true; R.shadowMap.type = THREE.PCFSoftShadowMap; R.toneMapping = THREE.ACESFilmicToneMapping; R.toneMappingExposure = 1.02;
  cam = new THREE.PerspectiveCamera(48, 1, .1, 900); const aj = () => { const w = innerWidth, h = innerHeight; R.setPixelRatio(Math.min(devicePixelRatio || 1, J.escala || 1.6)); R.setSize(w, h, false); cam.aspect = w / h; cam.fov = w < h ? 62 : 48; cam.updateProjectionMatrix(); }; aj(); addEventListener('resize', aj); J.ajusta = aj; J.cam = cam; J.R = R;
}
const C = { yaw: 0, pit: .32, dist: 5.4, alvo: new THREE.Vector3(), fixa: null, mexeu: 0 }; J.C = C;

// ---------- entrada ----------
const T = {}, joy = { x: 0, y: 0, id: null }; let acao = false, acaoTq = false; J.apertos = new Set();
const jogavel = () => !J.pausa && $('modal').hidden && $('titulo').hidden && $('sala').hidden;
const aperta = () => { Som.ligar(); for (const f of [...J.apertos]) f(); };
addEventListener('keydown', (e) => {
  if (e.target.tagName === 'INPUT') return; const k = e.key.toLowerCase(); T[k] = true; if ([' ', 'arrowup', 'arrowdown', 'arrowleft', 'arrowright'].includes(k)) { if (e.target.tagName !== 'BUTTON' || k !== ' ') e.preventDefault(); }
  if ((k === 'e' || k === ' ') && !e.repeat && jogavel()) { acao = true; aperta(); if (!J.livre) J.pula && J.pula(); }
  if (k === 'enter' && !e.repeat && jogavel()) J.pula && J.pula(); if ((k === 'escape' || k === 'p') && $('titulo').hidden && $('sala').hidden) menu($('menu').hidden);
});
addEventListener('keyup', (e) => { const k = e.key.toLowerCase(); T[k] = false; if (k === 'e' || k === ' ') acao = false; }); addEventListener('blur', () => { for (const k in T) T[k] = false; acao = false; acaoTq = false; });
let arr = null;
tela.addEventListener('pointerdown', (e) => { Som.ligar(); arr = { id: e.pointerId, x: e.clientX, y: e.clientY, m: 0 }; try { tela.setPointerCapture(e.pointerId); } catch (x) { } if (!J.livre) J.pula && J.pula(); });
tela.addEventListener('pointermove', (e) => { if (!arr || arr.id !== e.pointerId) return; const dx = e.clientX - arr.x, dy = e.clientY - arr.y; arr.x = e.clientX; arr.y = e.clientY; C.yaw -= dx * .0052; C.pit = Math.min(.95, Math.max(.06, C.pit + dy * .0036)); C.mexeu = 2.2; });
for (const n of ['pointerup', 'pointercancel']) tela.addEventListener(n, () => { arr = null; });
const jo = $('joy'), bt = $('btacao'); jo.addEventListener('pointerdown', (e) => { joy.id = e.pointerId; jo.setPointerCapture(e.pointerId); mvj(e); Som.ligar(); }); const mvj = (e) => { if (joy.id !== e.pointerId) return; const r = jo.getBoundingClientRect(); let x = (e.clientX - r.left - r.width / 2) / (r.width / 2), y = (e.clientY - r.top - r.height / 2) / (r.height / 2); const m = Math.hypot(x, y); if (m > 1) { x /= m; y /= m; } joy.x = x; joy.y = y; jo.firstElementChild.style.transform = `translate(${x * 34}px,${y * 34}px)`; };
jo.addEventListener('pointermove', mvj); for (const n of ['pointerup', 'pointercancel']) jo.addEventListener(n, () => { joy.id = null; joy.x = joy.y = 0; jo.firstElementChild.style.transform = ''; });
bt.addEventListener('pointerdown', (e) => { e.preventDefault(); if (!jogavel()) return; acaoTq = true; bt.setPointerCapture(e.pointerId); aperta(); if (!J.livre) J.pula && J.pula(); }); for (const n of ['pointerup', 'pointercancel']) bt.addEventListener(n, () => { acaoTq = false; }); bt.addEventListener('contextmenu', e => e.preventDefault());
export const agindo = () => (acao || acaoTq) && jogavel();
if (matchMedia('(pointer:coarse)').matches) document.body.classList.add('toque'); addEventListener('touchstart', () => document.body.classList.add('toque'), { once: true, passive: true });

// ---------- interface ----------
export const preto = (on, s = .9) => { const p = $('preto'); p.style.transitionDuration = s + 's'; p.classList.toggle('on', on); return espera(s); };
export const palpebra = (k) => { $('palp').style.setProperty('--k', k); };
export function cartao(lugar, titulo, seg = 3.6) { const c = $('cartao'); c.innerHTML = `<p>${esc(lugar)}</p><h2>${esc(titulo)}</h2>`; c.classList.add('on'); return pulavel(espera(seg)).then(() => { c.classList.remove('on'); return espera(.8); }); }
export function pulavel(p) { return new Promise(ok => { let f = false; const fim = () => { if (f) return; f = true; if (J.pula === fim) J.pula = null; ok(); }; const t0 = performance.now(); J.pula = () => { if (performance.now() - t0 > 350) fim(); }; J.pula.fim = fim; p.then(fim); const o = J.pula; p.then(() => { if (J.pula === o) J.pula = null; }); }); }
let fila = Promise.resolve(); const naFila = (f) => { const p = fila.then(f); fila = p.catch(() => { }); return p; }; // uma voz de cada vez
let legN = 0; function legenda(nome, txt) { const l = $('leg'); legN++; l.innerHTML = (nome ? `<b>${esc(nome)}</b>` : '') + `<span>${esc(txt)}</span>`; l.className = nome ? 'fala on' : 'on'; return legN; }
const semLeg = (n) => { if (n === legN) $('leg').className = ''; };
$('leg').addEventListener('click', () => J.pula && J.pula());
export const narra = (k) => naFila(async () => { const n = legenda('', J.falas[k]); await pulavel(Som.narrar(k, J.falas[k])); Som.calar(); semLeg(n); await espera(.12); });
export const fala = (nome, txt) => naFila(async () => { const n = legenda(nome, txt); await pulavel(espera(1.3 + txt.length * .052)); semLeg(n); await espera(.12); });
let dicaT = 0; export function dica(txt, seg = 9) { const d = $('dica'), n = ++dicaT; if (!txt) { d.className = ''; return; } d.textContent = txt; d.className = 'on'; espera(seg).then(() => { if (n === dicaT) d.className = ''; }); }
export const tecla = () => document.body.classList.contains('toque') ? 'o botão' : 'E ou espaço';
function modal(html, cls) { const m = $('modal'); m.innerHTML = `<div class="${cls}">${html}</div>`; m.hidden = false; acao = false; acaoTq = false; for (const k in T) T[k] = false; const b = m.querySelector('button,input'); b && b.focus({ preventScroll: true }); m.scrollTop = 0; return m; }
const fechaModal = () => { $('modal').hidden = true; $('modal').innerHTML = ''; tela.focus({ preventScroll: true }); };
export function escolha(perg, ops) { return new Promise(ok => { const m = modal(`<h3>${esc(perg)}</h3>` + ops.map((o, i) => `<button data-i="${i}">${esc(o)}</button>`).join(''), 'escolha'); m.querySelectorAll('button').forEach(b => b.onclick = () => { Som.toca('toque'); fechaModal(); ok(+b.dataset.i); }); }); }
export function documento(tit, corpo, bot = 'Continuar') { Som.toca('vira'); return new Promise(ok => { const m = modal(`<h3>${esc(tit)}</h3>${corpo}<button>${esc(bot)}</button>`, 'papel'); m.querySelector('button').onclick = () => { fechaModal(); ok(); }; }); }
const LIVRO = []; J.LIVRO = LIVRO;
export const linhasLivro = (nova) => LIVRO.map((l, i) => `<tr class="${nova && i === LIVRO.length - 1 ? 'nova' : ''}"><td>${esc(l[0])}</td><td>${esc(l[1])}</td><td>${esc(l[2])}</td><td>${esc(l[3])}</td></tr>`).join('');
export function livro(l, nota = '') { LIVRO.push(l); Som.toca('vira'); Som.toca('pena', .5); return new Promise(ok => { const m = modal(`<table><thead><tr><th>Nome</th><th>Nação e idade</th><th>Serviço</th><th>Valor</th></tr></thead><tbody>${linhasLivro(true)}</tbody></table><p>${esc(nota)}</p><button>Fechar o livro</button>`, 'livro'); m.querySelector('button').onclick = () => { fechaModal(); ok(); }; }); }
export function escreverNome() { return new Promise(ok => { Som.toca('vira'); const m = modal(`<table><thead><tr><th>Nome</th><th>Nação e idade</th><th>Serviço</th><th>Valor</th></tr></thead><tbody>${linhasLivro()}<tr class="nova"><td colspan="3"><input id="nome" maxlength="40" autocomplete="off" aria-label="Escreva um nome" placeholder="um nome"></td><td><s>preço</s></td></tr></tbody></table><p>Pode ser o seu. Pode ser o de alguém da sua família que ninguém escreveu.</p><button>Assinar</button>`, 'livro'); const fim = () => { const v = m.querySelector('input').value.trim(); if (v) Som.toca('pena'); fechaModal(); ok(v); }; m.querySelector('button').onclick = fim; m.querySelector('input').onkeydown = (e) => { if (e.key === 'Enter') fim(); }; }); }
// contador do dia
export function conta(c) { const h = $('conta'); J.ct = c; if (!c) { h.className = ''; return; } h.className = 'on'; let m = ''; if (c.tipo === 'maos') { for (let i = 0; i < c.meta / 5; i++) { m += '<i class="mao">'; for (let k = 0; k < 5; k++) m += `<u class="${i * 5 + k < c.n ? 'f' : ''}"></u>`; m += '</i>'; } } else if (c.tipo === 'graos') { for (let i = 0; i < Math.max(c.meta, c.n); i++) m += `<em class="${i < c.n ? 'f' : ''}"></em>`; } else m = `<div class="barra"><b style="width:${Math.min(100, c.n / c.meta * 100)}%"></b></div>`; h.innerHTML = `<span>${esc(c.rotulo)}</span><div class="marcas">${m}</div>` + (c.extra ? `<small>${esc(c.extra)}</small>` : ''); }
const folegoUI = (v, on) => { $('folego').className = on ? 'on' : ''; $('folego').firstElementChild.style.transform = `scaleX(${v})`; };
export function menu(on) { const on_line = J.capitulo === 'online'; if (on_line) { J.pausa = false; $('menu').hidden = !on; } else { J.pausa = on; $('menu').hidden = !on; Som.pausarTudo(on); } if (on) { $('mSom').textContent = 'Som: ' + (Som.cfg.som ? 'ligado' : 'desligado'); $('mVoz').textContent = 'Narração: ' + (Som.cfg.voz ? 'ligada' : 'desligada'); $('mVolta').focus(); } }
export const golpe = async () => { Som.toca('chibata'); const p = $('preto'); p.style.transitionDuration = '0s'; p.classList.add('on'); await espera(1.1); p.style.transitionDuration = '1.2s'; p.classList.remove('on'); };

// ---------- jogador ----------
const v3 = new THREE.Vector3();
export function usarCena(c, quem, x, z, ang = Math.PI, op = {}) {
  if (J.cena && J.cena !== c) J.cena.fim(); J.cena = c; dica(''); J.tr = null; J.feitor = null; J.obst = op.obst || []; J.lim = op.lim || [-20, 20, -20, 20]; J.camLim = op.camLim || null; J.piso = op.piso || null; J.velBase = op.vel || 1; J.semCorrer = !!op.semCorrer; C.fixa = null; C.dist = op.dist || 5.4; C.pit = op.pit || .32; J.marcas.forEach(m => m.livra()); J.marcas.length = 0;
  if (quem) { const p = new Pessoa(quem, op); J.jog = { p, x, z, ang, fol: 1, ocio: 0 }; c.s.add(p.obj); c.vivos.push(p); C.yaw = ang + Math.PI; poeJog(); C.alvo.set(x, p.obj.position.y + 1.25, z); } else J.jog = null;
  c.s.add(anel); anel.visible = false; R.compile && c.update(0, cam);
}
const alturaEm = (x, z) => { let y = J.cena.h ? J.cena.h(x, z) : 0; if (J.piso) y = J.piso(x, z, y); return y; };
function poeJog() { const j = J.jog; j.p.obj.position.set(j.x, alturaEm(j.x, j.z), j.z); j.p.obj.rotation.y = j.ang; }
export function npc(quem, x, z, ang = 0, pose, op = {}) { const p = new Pessoa(quem, op); J.cena.s.add(p.obj); J.cena.vivos.push(p); p.obj.position.set(x, alturaEm(x, z), z); p.obj.rotation.y = ang; if (pose) p.fazer(pose); p.poseT = Math.random() * 6; if (op.clip) p.toca(op.clip, 0); return p; }
export function andar(p, x, z, vel = 1.35, clip = 'andar') { return new Promise(ok => { p.parar(); p.toca(clip); const f = (dt) => { const o = p.obj, dx = x - o.position.x, dz = z - o.position.z, d = Math.hypot(dx, dz); if (d < .1) { J.tics.delete(f); p.toca('parado'); ok(); return; } const s = Math.min(d, vel * dt); o.position.x += dx / d * s; o.position.z += dz / d * s; o.position.y = alturaEm(o.position.x, o.position.z); giraPara(o, Math.atan2(dx, dz), dt * 7); }; J.tics.add(f); p.parou = () => { J.tics.delete(f); p.toca('parado'); ok(); }; }); }
export function giraPara(o, a, k) { let d = (a - o.rotation.y) % (Math.PI * 2); if (d > Math.PI) d -= Math.PI * 2; if (d < -Math.PI) d += Math.PI * 2; o.rotation.y += d * Math.min(1, k); }
export const olhar = (p, q) => { const a = p.obj.position, b = q.obj ? q.obj.position : q; p.obj.rotation.y = Math.atan2(b.x - a.x, b.z - a.z); };
const anel = new THREE.Mesh(new THREE.RingGeometry(.3, .37, 28), new THREE.MeshBasicMaterial({ color: 0xfff2cf, transparent: true, opacity: .85, depthWrite: false })); anel.rotation.x = -Math.PI / 2;
// marca de destino no mundo
J.marcas = []; export function marca(x, z, y = 2.1) { const m = new THREE.Mesh(new THREE.ConeGeometry(.14, .3, 4), new THREE.MeshBasicMaterial({ color: 0xffe9b0 })); m.rotation.x = Math.PI; m.position.set(x, alturaEm(x, z) + y, z); const b = m.position.y; J.cena.s.add(m); const f = () => { m.position.y = b + Math.sin(performance.now() / 320) * .1; m.rotation.y += .02; }; J.tics.add(f); const o = { m, livra() { J.tics.delete(f); m.removeFromParent(); m.geometry.dispose(); } }; J.marcas.push(o); return o; }
export function irAte(x, z, raio = 1.4, y) { const m = marca(x, z, y); return new Promise(ok => { const f = () => { if (J.jog && Math.hypot(J.jog.x - x, J.jog.z - z) < raio) { J.tics.delete(f); m.livra(); ok(); } }; J.tics.add(f); }); }
export function apertarEm(x, z, raio, txt, y) { const m = marca(x, z, y); return new Promise(ok => { let perto = false; const f = () => { perto = Math.hypot(J.jog.x - x, J.jog.z - z) < raio; acaoUI(perto ? txt : ''); }; const g = () => { if (perto) { J.tics.delete(f); J.apertos.delete(g); acaoUI(''); m.livra(); ok(); } }; J.tics.add(f); J.apertos.add(g); }); }
export function apertar(txt) { acaoUI(txt); return new Promise(ok => { const g = () => { J.apertos.delete(g); acaoUI(''); ok(); }; J.apertos.add(g); }); }
let ultUI = ''; export function acaoUI(t, seg) { const s = t ? t + '|' + (seg ? 1 : 0) : ''; if (s === ultUI) return; ultUI = s; const a = $('acao'); a.className = t ? 'on' : ''; if (t) a.innerHTML = `<kbd>E</kbd><span>${esc(t)}</span>`; bt.classList.toggle('viva', !!t); }

// ---------- trabalho ----------
// op: alvos[{x,z,vivo}], raio, dur, pose, verbo, custo, feito(alvo), acabou()
export function trabalhar(op) { return new Promise(ok => { J.jog.ocio = 0; J.tr = { prog: 0, custo: .035, raio: 1.25, ...op, ok }; if (op.sinal) op.sinal(J.tr); }); }
export function parar() { const t = J.tr; J.tr = null; if (J.jog) J.jog.p.parar(); anel.visible = false; acaoUI(''); folegoUI(1, false); t && t.ok(); }
export function porFeitor(p, rota, op = {}) { J.feitor = { p, rota, i: 0, modo: 'ronda', av: 0, ...op }; }
const GRITOS = ['Anda! O dia não espera.', 'Tá parada por quê?', 'Quem mandou descansar?', 'Eu tô vendo.'], GRITOM = ['Anda! O dia não espera.', 'Tá parado por quê?', 'Quem mandou descansar?', 'Eu tô vendo.']; let gi = 0;
function feitorAnda(dt) {
  const F = J.feitor; if (!F || F.quieto) return; const o = F.p.obj, j = J.jog; let ax, az, vel = 1.15; const oc = j.ocio;
  if (J.tr && !J.tr.semFeitor && oc > 6.5 && !F.castigo) { F.modo = 'cobra'; ax = j.x; az = j.z; vel = 2.1; } else { F.modo = 'ronda'; [ax, az] = F.rota[F.i]; }
  const dx = ax - o.position.x, dz = az - o.position.z, d = Math.hypot(dx, dz), perto = F.modo === 'cobra' ? 2 : .3;
  if (d > perto) { const s = vel * dt; o.position.x += dx / d * s; o.position.z += dz / d * s; o.position.y = alturaEm(o.position.x, o.position.z); giraPara(o, Math.atan2(dx, dz), dt * 6); F.p.vel = vel / 1.37; F.p.toca('andar'); } else if (F.modo === 'ronda') { F.esp = (F.esp || 0) + dt; F.p.toca('parado'); if (F.esp > 2.2) { F.esp = 0; F.i = (F.i + 1) % F.rota.length; } } else { F.p.toca('apontar'); giraPara(o, Math.atan2(dx, dz), dt * 6); }
  if (F.modo === 'cobra' && !F.gritou && (d < 7 || oc > 8)) { F.gritou = true; fala('Feitor', (J.homem ? GRITOM : GRITOS)[gi++ % 4]); }
  if (F.modo === 'cobra' && oc > 13.5 && !F.castigo) { F.castigo = true; const g = J.ger; (async () => { await golpe(); if (g !== J.ger) return; j.fol = .45; j.ocio = 0; F.gritou = false; await fala('', F.vezes ? 'De novo. O eito inteiro apressa o passo.' : 'O chicote não acerta só em quem ele pega. O eito inteiro apressa o passo.'); F.vezes = 1; F.castigo = false; })(); }
  if (oc < 1) F.gritou = false;
}
let passoT = 0;
function jogador(dt) {
  const j = J.jog; if (!j) return; const t = J.tr; let ix = 0, iz = 0;
  if (J.livre && jogavel()) { ix = (T.d || T.arrowright ? 1 : 0) - (T.a || T.arrowleft ? 1 : 0) + joy.x; iz = (T.s || T.arrowdown ? 1 : 0) - (T.w || T.arrowup ? 1 : 0) + joy.y; }
  let m = Math.hypot(ix, iz), dirx = 0, dirz = 0; if (m > .12) { if (m > 1) { ix /= m; iz /= m; m = 1; } const s = Math.sin(C.yaw), c = Math.cos(C.yaw); dirx = ix * c + iz * s; dirz = iz * c - ix * s; } else m = 0;
  let alvo = null, da = 1e9; if (t && J.livre) { for (const a of t.alvos) { if (!a.vivo) continue; const d = Math.hypot(a.x - j.x, a.z - j.z); if (d < da) { da = d; alvo = a; } } }
  const alc = t ? t.raio : 0, age = J.livre && agindo(); let faz = false;
  if (t && alvo) {
    const on = da < 3.4; anel.visible = on; if (on) { anel.position.set(alvo.x, alturaEm(alvo.x, alvo.z) + .05 + (t.anelY || 0), alvo.z); anel.scale.setScalar(1 + Math.sin(performance.now() / 260) * .06); } acaoUI(on && !t.trava ? t.verbo : '');
    if (age && !t.trava && m < .2) { if (da <= alc) faz = true; else if (on) { dirx = (alvo.x - j.x) / da; dirz = (alvo.z - j.z) / da; m = .8; } }
  } else if (t) { anel.visible = false; acaoUI(''); }
  const cans = j.fol < .16; let vel = 0;
  if (faz) { const ang = Math.atan2(alvo.x - j.x, alvo.z - j.z); const o = { rotation: { y: j.ang } }; giraPara(o, ang, dt * 10); j.ang = o.rotation.y; j.p.fazer(t.pose); j.p.toca('parado'); t.prog += dt * (cans ? .42 : 1) / t.dur; j.ocio = 0; j.fol = Math.max(0, j.fol - dt * t.custo); if (t.durante) t.durante(alvo, t.prog, dt); if (t.prog >= 1) { t.prog = 0; t.comecou = true; alvo.vivo = false; t.feito(alvo); } }
  else {
    j.p.parar(); if (t) { t.prog = Math.max(0, t.prog - dt * .4); if (!t.trava) j.ocio += dt * (m > .2 ? .35 : 1); if (t && !t.comecou) j.ocio = Math.min(j.ocio, 6); } j.fol = Math.min(1, j.fol + dt * (m ? .035 : .11));
    if (m) { const cor = !J.semCorrer && (T.shift || (joy.id != null && m > .97 && !t)); vel = (cor && !cans ? 3.3 : 1.75) * m * J.velBase * (cans ? .6 : 1); const nx = j.x + dirx * vel * dt, nz = j.z + dirz * vel * dt; j.x = Math.min(J.lim[1], Math.max(J.lim[0], nx)); j.z = Math.min(J.lim[3], Math.max(J.lim[2], nz));
      for (const o of J.obst) { const dx = j.x - o[0], dz = j.z - o[1], d = Math.hypot(dx, dz); if (d < o[2] && d > .001) { j.x = o[0] + dx / d * o[2]; j.z = o[1] + dz / d * o[2]; } }
      const o = { rotation: { y: j.ang } }; giraPara(o, Math.atan2(dirx, dirz), dt * 9); j.ang = o.rotation.y; j.p.vel = vel > 2.4 ? vel / 3.3 : vel / 1.37; j.p.toca(vel > 2.4 ? 'correr' : 'andar'); passoT += vel * dt; if (passoT > .72) { passoT = 0; Som.toca(J.somPasso || 'passo'); } } else { j.p.vel = 1; j.p.toca(J.parado || 'parado'); }
  }
  j.andando = vel; folegoUI(j.fol, !!t && j.fol < .97); poeJog(); if (J.carga) J.carga(j);
}
function camera(dt) {
  const j = J.jog; if (C.fixa) { const f = C.fixa; f.t = Math.min(1, (f.t || 0) + dt / (f.dur || 8)); const k = f.t * f.t * (3 - 2 * f.t); cam.position.lerpVectors(f.de, f.para, calmo ? 1 : k); v3.lerpVectors(f.olha, f.olha2 || f.olha, calmo ? 1 : k); cam.lookAt(v3); J.cena.foco.copy(f.olha); return; } if (!j) return;
  C.mexeu -= dt; if (T.q) C.yaw += dt * 1.9; if (T.r) C.yaw -= dt * 1.9; if (j.andando > .3 && C.mexeu < 0 && !arr) { let d = (j.ang + Math.PI - C.yaw) % (Math.PI * 2); if (d > Math.PI) d -= Math.PI * 2; if (d < -Math.PI) d += Math.PI * 2; if (Math.abs(d) < 2.5) C.yaw += d * Math.min(1, dt * 1.1); }
  const y = alturaEm(j.x, j.z); v3.set(j.x, y + 1.25 * j.p.altura, j.z); C.alvo.lerp(v3, Math.min(1, dt * 8)); const cp = Math.cos(C.pit), D = C.dist * (cam.aspect < 1 ? 1.15 : 1); let cx = C.alvo.x + Math.sin(C.yaw) * cp * D, cz = C.alvo.z + Math.cos(C.yaw) * cp * D, cy = C.alvo.y + Math.sin(C.pit) * D;
  if (J.camLim) { cx = Math.min(J.camLim[1], Math.max(J.camLim[0], cx)); cz = Math.min(J.camLim[3], Math.max(J.camLim[2], cz)); } cy = Math.max(cy, (J.cena.h ? J.cena.h(cx, cz) : 0) + .5); cam.position.set(cx, cy, cz); cam.lookAt(C.alvo.x, C.alvo.y + .15, C.alvo.z); J.cena.foco.set(j.x, y, j.z);
}
let ant = 0, lento = 0, quad = 0;
export function quadro(dt) { if (!J.pausa) { for (const f of [...J.tics]) f(dt); if (J.cena) { jogador(dt); feitorAnda(dt); J.cena.update(dt, cam); camera(dt); } } if (J.cena && !J.semVideo) R.render(J.cena.s, cam); }
export function rodar() { const f = (t) => { requestAnimationFrame(f); if (J.manual) return; const dt = Math.min(.05, (t - ant) / 1000 || .016); ant = t; if (dt > .03) lento++; if (++quad === 90) { if (lento > 55 && (J.escala || 1.6) > .8) { J.escala = Math.max(.8, (J.escala || 1.6) - .4); J.ajusta(); if (J.escala < 1.2 && J.cena) { J.cena.sol.shadow.mapSize.set(1024, 1024); J.cena.sol.shadow.map && (J.cena.sol.shadow.map.dispose(), J.cena.sol.shadow.map = null); } } quad = lento = 0; } quadro(dt * J.velocidade); }; requestAnimationFrame(f); }
export { Som, THREE, cam, C };
