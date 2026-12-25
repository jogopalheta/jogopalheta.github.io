// Motor: jogador, camera, trabalho, feitor, legendas, livro e escolhas.
import * as THREE from 'three';
import * as Som from './som.js';
import { Pessoa, mola } from './gente.js';
import { malha, caixa, visao } from './mundo.js';

const $ = (id) => document.getElementById(id);
const esc = (s) => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
export const espera = (s) => new Promise(ok => { let t = 0; const f = (dt) => { t += dt; if (t >= s) { J.tics.delete(f); ok(); } }; J.tics.add(f); });
export const J = {
  cena: null, jog: null, livre: false, pausa: false, tics: new Set(), falas: {}, ger: 0, // ger: geracao, cancela capitulo antigo
  total: { feixes: 0, graos: 0, libras: 0, alqueires: 0 }, sab: {}, velocidade: 1, nPreto: 0, escuro: false, obj: ''
};
const calmo = matchMedia('(prefers-reduced-motion:reduce)').matches;
// ajustes do jogador, guardados no aparelho
J.cfg = { sens: 1, inv: false, segue: true, alterna: false, branda: false, qual: 'auto' }; try { Object.assign(J.cfg, JSON.parse(localStorage.getItem('arroba.ajustes')) || {}); } catch (e) { }
export const guardaCfg = () => { try { localStorage.setItem('arroba.ajustes', JSON.stringify(J.cfg)); } catch (e) { } };
const lim = (v, a, b) => Math.min(b, Math.max(a, v)), volta = (a) => Math.atan2(Math.sin(a), Math.cos(a));
// amortecimento critico: smoothDamp de yomotsu/camera-controls (MIT, (c) 2017 @yomotsu)
function amortece(o, k, alvo, tempo, dt) {
  const w = 2 / Math.max(1e-4, tempo), x = w * dt, e = 1 / (1 + x + .48 * x * x + .235 * x * x * x), v = o['v_' + k] || 0, d = o[k] - alvo, t = (v + w * d) * dt; o['v_' + k] = (v - w * t) * e; let r = alvo + (d + t) * e;
  if ((alvo - o[k] > 0) === (r > alvo)) { r = alvo; o['v_' + k] = 0; } return o[k] = r;
}

// ---------- video ----------
const tela = $('jogo'); let R, cam;
// [nitidez, mapa de sombra, sombra das plantas]. A sombra das pessoas atualiza em todo quadro, em qualquer nivel
const NIV = [[1.8, 2048, 1], [1.4, 2048, 1], [1.15, 1024, 1], [1, 1024, 0], [.8, 1024, 0], [.62, 512, 0]]; J.niv = 1;
export function iniciarVideo() {
  R = new THREE.WebGLRenderer({ canvas: tela, antialias: true, powerPreference: 'high-performance' }); R.shadowMap.enabled = true; R.shadowMap.type = matchMedia('(pointer:coarse)').matches ? THREE.PCFShadowMap : THREE.PCFSoftShadowMap; R.toneMapping = THREE.ACESFilmicToneMapping; R.toneMappingExposure = 1.02;
  cam = new THREE.PerspectiveCamera(48, 1, .1, 900); const aj = () => { const w = innerWidth || 1, h = innerHeight || 1, n = NIV[J.niv]; R.setPixelRatio(Math.min(devicePixelRatio || 1, n[0])); R.setSize(w, h, false); cam.aspect = w / h; cam.fov = w < h ? 62 : 48; cam.updateProjectionMatrix(); sombra(); }; J.ajusta = aj; J.cam = cam; J.R = R; qualidade(); addEventListener('resize', aj);
}
const sombra = () => { const c = J.cena; if (!c) return; const t = NIV[J.niv][1], h = c.sol.shadow; if (h.mapSize.x !== t) { h.mapSize.set(t, t); if (h.map) { h.map.dispose(); h.map = null; } } const pl = !!NIV[J.niv][2]; c.campos.forEach(k => { k.a.castShadow = k.sombra && pl; k.sujo = true; }); };
export function qualidade() { J.niv = J.cfg.qual === 'alta' ? 0 : J.cfg.qual === 'leve' ? 4 : (matchMedia('(pointer:coarse)').matches ? 2 : 1); J.niv0 = J.niv; J.ajusta(); }
const C = { yaw: 0, pit: .32, dist: 5.4, zoom: 1, alvo: new THREE.Vector3(), fixa: null, mexeu: 0, ox: 0, oy: 0, corta: true, y: 0, p: .32, d: 5.4, ax: 0, ay: 0, az: 0, sx: 0, sy: 0, sz: 1 }; J.C = C;
export const girar = (dy, dp) => { if (J.cfg.inv) dp = -dp; if (C.fixa) { C.ox = lim(C.ox + dy, -1.05, 1.05); C.oy = lim(C.oy + dp, -.3, .6); } else { C.yaw += dy; C.pit = lim(C.pit + dp, -.06, 1.22); } C.mexeu = 2.8; }, aproxima = (k) => { C.zoom = lim(C.zoom * k, .48, 1.75); };

// ---------- entrada ----------
const T = {}, joy = { x: 0, y: 0, id: null }, pad = { x: 0, y: 0, rx: 0, ry: 0, b: [] }; let acao = false, acaoTq = false, ligada = false; J.apertos = new Set();
const jogavel = () => !J.pausa && $('modal').hidden && $('titulo').hidden && $('sala').hidden && $('menu').hidden;
const aperta = () => { Som.ligar(); if (J.cfg.alterna) ligada = !ligada; for (const f of [...J.apertos]) f(); };
export const solta = () => { acao = acaoTq = ligada = false; };
const limpaTeclas = () => { for (const k in T) T[k] = false; solta(); };
addEventListener('keydown', (e) => {
  if (e.target.tagName === 'INPUT' && e.target.type !== 'range' && e.target.type !== 'checkbox') return; const k = e.key.toLowerCase(), noBotao = e.target.tagName === 'BUTTON' || e.target.tagName === 'INPUT'; T[k] = true; if ([' ', 'arrowup', 'arrowdown', 'arrowleft', 'arrowright'].includes(k) && !noBotao) e.preventDefault();
  if ((k === 'e' || k === ' ') && !e.repeat && jogavel()) { if (noBotao && k === ' ') e.preventDefault(); acao = true; aperta(); if (!J.livre) J.pula && J.pula(); }
  if (k === 'enter' && !e.repeat && jogavel()) J.pula && J.pula(); if (k === 'h' && !e.repeat && jogavel() && !reveMissao() && J.obj) dica(J.obj, 7); if (jogavel() && (k === '+' || k === '=')) aproxima(.88); if (jogavel() && (k === '-' || k === '_')) aproxima(1.14);
  if ((k === 'escape' || k === 'p') && !e.repeat && $('titulo').hidden && $('sala').hidden && $('final').hidden && $('notas').hidden) menu($('menu').hidden);
});
addEventListener('keyup', (e) => { const k = e.key.toLowerCase(); T[k] = false; if (k === 'e' || k === ' ') acao = false; }); addEventListener('blur', () => { limpaTeclas(); pts.clear(); });
// camera: um dedo ou o mouse gira, dois dedos ou a roda aproximam; toque curto pula a fala
// o cartao da missao fica por cima da tela: arrastar e rolar nele tambem mexem na camera, so o toque curto abre a missao
const pts = new Map(); let pinca = 0, arrastou = false; const alvos = [tela, $('conta')], em = (n, f, o) => { for (const a of alvos) a.addEventListener(n, f, o); };
const meio = () => { const [a, b] = [...pts.values()]; return Math.hypot(a.x - b.x, a.y - b.y); };
em('pointerdown', (e) => { Som.ligar(); arrastou = false; pts.set(e.pointerId, { x: e.clientX, y: e.clientY, m: 0, t: e.timeStamp }); if (pts.size === 2) pinca = meio(); try { e.currentTarget.setPointerCapture(e.pointerId); } catch (x) { } tela.classList.add('gira'); });
em('pointermove', (e) => { const p = pts.get(e.pointerId); if (!p) return; const dx = e.clientX - p.x, dy = e.clientY - p.y; p.x = e.clientX; p.y = e.clientY; p.m += Math.abs(dx) + Math.abs(dy); if (p.m < 5) return; if (p.m > 10) arrastou = true; const v = (e.pointerType === 'touch' ? .0068 : .0046) * J.cfg.sens / (pts.size > 1 ? 2 : 1); girar(-dx * v, dy * v * .78); if (pts.size === 2) { const d = meio(); if (pinca > 10 && d > 10) aproxima(pinca / d); pinca = d; } });
for (const n of ['pointerup', 'pointercancel']) em(n, (e) => { const p = pts.get(e.pointerId); pts.delete(e.pointerId); if (!pts.size) tela.classList.remove('gira'); if (n === 'pointerup' && e.currentTarget === tela && p && p.m < 10 && e.timeStamp - p.t < 400 && !J.livre) J.pula && J.pula(); });
em('wheel', (e) => { e.preventDefault(); aproxima(Math.exp(lim(e.deltaY * (e.deltaMode ? 30 : 1), -240, 240) * .0011)); }, { passive: false }); tela.addEventListener('contextmenu', (e) => e.preventDefault());
const jo = $('joy'), bt = $('btacao'); jo.addEventListener('pointerdown', (e) => { joy.id = e.pointerId; jo.setPointerCapture(e.pointerId); mvj(e); Som.ligar(); }); const mvj = (e) => { if (joy.id !== e.pointerId) return; const r = jo.getBoundingClientRect(); let x = (e.clientX - r.left - r.width / 2) / (r.width / 2), y = (e.clientY - r.top - r.height / 2) / (r.height / 2); const m = Math.hypot(x, y); if (m > 1) { x /= m; y /= m; } joy.x = x; joy.y = y; jo.firstElementChild.style.transform = `translate(${x * 34}px,${y * 34}px)`; };
jo.addEventListener('pointermove', mvj); for (const n of ['pointerup', 'pointercancel']) jo.addEventListener(n, () => { joy.id = null; joy.x = joy.y = 0; jo.firstElementChild.style.transform = ''; });
bt.addEventListener('pointerdown', (e) => { e.preventDefault(); if (!jogavel()) return; acaoTq = true; bt.classList.add('segura'); try { bt.setPointerCapture(e.pointerId); } catch (x) { } aperta(); if (!J.livre) J.pula && J.pula(); }); for (const n of ['pointerup', 'pointercancel']) bt.addEventListener(n, () => { acaoTq = false; bt.classList.remove('segura'); }); bt.addEventListener('contextmenu', e => e.preventDefault());
export const agindo = () => (J.cfg.alterna ? ligada : acao || acaoTq) && jogavel();
// controle (gamepad): direcional ou analogico anda, o outro gira a camera, A age, B pula fala, Start pausa
function controle() {
  let g = null; try { g = [...navigator.getGamepads()].find(q => q && q.connected && q.axes.length > 1); } catch (e) { } if (!g) { if (pad.on) Object.assign(pad, { on: false, x: 0, y: 0, rx: 0, ry: 0, b: [] }); return; }
  const zona = (v) => Math.abs(v || 0) < .16 ? 0 : v, B = g.buttons.map(q => q.pressed), foi = (i) => B[i] && !pad.b[i], sai = (i) => !B[i] && pad.b[i]; pad.on = true; pad.x = zona(g.axes[0]) || (B[15] ? 1 : 0) - (B[14] ? 1 : 0); pad.y = zona(g.axes[1]) || (B[13] ? 1 : 0) - (B[12] ? 1 : 0); pad.rx = zona(g.axes[2]); pad.ry = zona(g.axes[3]); pad.corre = B[7] || B[10];
  const tl = ['notas', 'menu', 'modal', 'ficha', 'final', 'sala', 'titulo'].map($).find(q => !q.hidden); if (tl && tl.id !== 'ficha') { const it = [...tl.querySelectorAll('button,input,select')].filter(q => !q.disabled && q.offsetParent); const dir = (foi(13) || foi(15) ? 1 : 0) - (foi(12) || foi(14) ? 1 : 0) || (Math.abs(pad.y) > .6 && !pad.an ? Math.sign(pad.y) : 0); pad.an = Math.abs(pad.y) > .4; if (dir && it.length) { const i = it.indexOf(document.activeElement); it[(i + dir + it.length) % it.length].focus(); } if (foi(0) && it.length) { Som.ligar(); (it.includes(document.activeElement) ? document.activeElement : it[0]).click(); } }
  else if (jogavel()) { if (foi(0)) { acao = true; aperta(); if (!J.livre) J.pula && J.pula(); } if (foi(1)) J.pula && J.pula(); if (foi(2) && !J.mando) dispatchEvent(new KeyboardEvent('keydown', { key: 'f' })); if (J.mando) for (const [b, k] of [[2, 1], [3, 2], [1, 3], [6, 4]]) if (foi(b)) J.mando(k); if (B[4]) aproxima(1.012); if (B[5]) aproxima(.988); }
  if (sai(0)) acao = false; if (foi(9) && $('titulo').hidden && $('sala').hidden && $('final').hidden) menu($('menu').hidden); pad.b = B;
}
if (matchMedia('(pointer:coarse)').matches) document.body.classList.add('toque'); addEventListener('touchstart', () => document.body.classList.add('toque'), { once: true, passive: true });

// ---------- interface ----------
export const preto = (on, s = .9) => { const p = $('preto'); if (on) { const n = ++J.nPreto; espera(s + .05).then(() => { if (n === J.nPreto) J.escuro = true; }); } else { J.nPreto++; if (J.escuro) { J.escuro = false; C.corta = true; if (J.cena) { camera(.016); try { R.compile(J.cena.s, cam); } catch (e) { } } desenha(); rt.calma = 1.5; } } p.style.transitionDuration = s + 's'; p.classList.toggle('on', on); return espera(s); };
export const palpebra = (k) => { $('palp').style.setProperty('--k', k); };
export function cartao(lugar, titulo, seg = 3.6) { const c = $('cartao'); c.innerHTML = `<p>${esc(lugar)}</p><h2>${esc(titulo)}</h2>`; c.classList.add('on'); return pulavel(espera(seg)).then(() => { c.classList.remove('on'); return espera(.8); }); }
export function pulavel(p) { return new Promise(ok => { let f = false; const fim = () => { if (f) return; f = true; if (J.pula === fim) J.pula = null; ok(); }; const t0 = performance.now(); J.pula = () => { if (performance.now() - t0 > 350) fim(); }; J.pula.fim = fim; p.then(fim); const o = J.pula; p.then(() => { if (J.pula === o) J.pula = null; }); }); }
let fila = Promise.resolve(); const naFila = (f) => { const p = fila.then(f); fila = p.catch(() => { }); return p; }; // uma voz de cada vez
let legN = 0; function legenda(nome, txt) { const l = $('leg'); legN++; l.innerHTML = (nome ? `<b>${esc(nome)}</b>` : '') + `<span>${esc(txt)}</span>`; l.className = nome ? 'fala on' : 'on'; return legN; }
const semLeg = (n) => { if (n === legN) $('leg').className = ''; };
$('leg').addEventListener('click', () => J.pula && J.pula());
export const narra = (k) => naFila(async () => { const n = legenda('', J.falas[k]); await pulavel(Som.narrar(k, J.falas[k])); Som.calar(); semLeg(n); await espera(.12); });
export const fala = (nome, txt, voz) => naFila(async () => { const n = legenda(nome, txt), d = voz ? Som.feitor(voz) : 0; await pulavel(espera(Math.max(1.3 + txt.length * .052, d + .45))); if (voz) Som.calaFeitor(); semLeg(n); await espera(.12); });
// fala de personagem com gravacao propria (dub.json); sem voz, fica o tempo de leitura
export const falaVoz = (nome, txt, k) => !k ? fala(nome, txt) : naFila(async () => { const n = legenda(nome, txt); await pulavel(Som.narrar(k, txt)); Som.calar(); semLeg(n); await espera(.12); });
let dicaT = 0; export function dica(txt, seg = 9) { const d = $('dica'), n = ++dicaT; if (txt && seg >= 6) J.obj = txt; if (!txt) { d.className = ''; return; } d.textContent = txt; d.className = 'on'; espera(seg).then(() => { if (n === dicaT) d.className = ''; }); }
export const tecla = () => document.body.classList.contains('toque') ? 'o botão' : pad.on ? 'A' : 'E ou espaço';
export function modal(html, cls) { const m = $('modal'); m.innerHTML = `<div class="${cls}">${html}</div>`; m.hidden = false; limpaTeclas(); pts.clear(); const b = m.querySelector('button,input'); b && b.focus({ preventScroll: true }); m.scrollTop = 0; return m; }
export const fechaModal = () => { $('modal').hidden = true; $('modal').innerHTML = ''; tela.focus({ preventScroll: true }); };
export function escolha(perg, ops) { return new Promise(ok => { const m = modal(`<h3>${esc(perg)}</h3>` + ops.map((o, i) => `<button data-i="${i}">${esc(o)}</button>`).join(''), 'escolha'); m.querySelectorAll('button').forEach(b => b.onclick = () => { Som.toca('toque'); fechaModal(); ok(+b.dataset.i); }); }); }
export function documento(tit, corpo, bot = 'Continuar') { Som.toca('vira'); return new Promise(ok => { const m = modal(`<h3>${esc(tit)}</h3>${corpo}<button>${esc(bot)}</button>`, 'papel'); m.querySelector('button').onclick = () => { fechaModal(); ok(); }; }); }
const LIVRO = []; J.LIVRO = LIVRO;
export const linhasLivro = (nova) => LIVRO.map((l, i) => `<tr class="${nova && i === LIVRO.length - 1 ? 'nova' : ''}"><td>${esc(l[0])}</td><td>${esc(l[1])}</td><td>${esc(l[2])}</td><td>${esc(l[3])}</td></tr>`).join('');
export function livro(l, nota = '') { LIVRO.push(l); Som.toca('vira'); Som.toca('pena', .5); return new Promise(ok => { const m = modal(`<table><thead><tr><th>Nome</th><th>Nação e idade</th><th>Serviço</th><th>Valor</th></tr></thead><tbody>${linhasLivro(true)}</tbody></table><p>${esc(nota)}</p><button>Fechar o livro</button>`, 'livro'); m.querySelector('button').onclick = () => { fechaModal(); ok(); }; }); }
export function escreverNome() { return new Promise(ok => { Som.toca('vira'); const m = modal(`<table><thead><tr><th>Nome</th><th>Nação e idade</th><th>Serviço</th><th>Valor</th></tr></thead><tbody>${linhasLivro()}<tr class="nova"><td colspan="3"><input id="nome" maxlength="40" autocomplete="off" aria-label="Escreva um nome" placeholder="um nome"></td><td><s>preço</s></td></tr></tbody></table><p>Pode ser o seu. Pode ser o de alguém da sua família que ninguém escreveu.</p><button>Assinar</button>`, 'livro'); const fim = () => { const v = m.querySelector('input').value.trim(); if (v) Som.toca('pena'); fechaModal(); ok(v); }; m.querySelector('button').onclick = fim; m.querySelector('input').onkeydown = (e) => { if (e.key === 'Enter') fim(); }; }); }
// contador do dia
export function conta(c) { const h = $('conta'); J.ct = c; if (!c) { h.className = ''; return; } h.className = 'on'; let m = ''; if (c.tipo === 'maos') { for (let i = 0; i < c.meta / 5; i++) { m += '<i class="mao">'; for (let k = 0; k < 5; k++) m += `<u class="${i * 5 + k < c.n ? 'f' : ''}"></u>`; m += '</i>'; } } else if (c.tipo === 'graos') { for (let i = 0; i < Math.max(c.meta, c.n); i++) m += `<em class="${i < c.n ? 'f' : ''}"></em>`; } else if (c.tipo === 'barra') m = `<div class="barra"><b style="width:${Math.min(100, c.n / c.meta * 100)}%"></b></div>`; h.innerHTML = `<span>${esc(c.rotulo)}</span>` + (m ? `<div class="marcas">${m}</div>` : '') + (c.extra ? `<small>${esc(c.extra)}</small>` : ''); if (J.solEl) h.append(J.solEl); if (J.agEl) h.append(J.agEl); }
// cartao da missao: passos, o que e certo, o que e errado
export function abreMissao(c, total, volta) { return new Promise(ok => { const m = modal(`${c.solta ? "" : `<p class="n">Missão ${c.n} de ${c.total || total}</p>`}<h3>${esc(c.tit)}</h3><ol>${c.passos.map(p => `<li>${esc(p)}</li>`).join('')}</ol>${c.folego ? `<p class="ce f"><i></i><span><b>Fôlego</b> ${esc(c.folego)}</span></p>` : ''}<p class="ce v"><i>✓</i><span><b>Certo</b> ${esc(c.certo)}</span></p><p class="ce x"><i>✗</i><span><b>Errado</b> ${esc(c.errado)}</span></p><button>${volta ? 'Voltar ao jogo' : 'Começar'}</button>`, 'missao'); m.querySelector('button').onclick = () => { Som.toca('toque'); fechaModal(); ok(); }; }); }
export const reveMissao = () => { if (!J.ms || !J.livre || J.pausa || !$('modal').hidden || $('grao').className) return false; J.pausa = true; abreMissao(J.ms, 12, true).then(() => { J.pausa = false; }); return true; };
$('conta').addEventListener('click', () => { if (!arrastou) reveMissao(); });
const folegoUI = (v, on, j) => { const f = $('folego'), z = j && j.exausto; f.className = (on ? 'on' : '') + (z ? ' zerou' : v < .3 ? ' cansa' : v < .55 ? ' meio' : ''); const b = f.lastElementChild; b.firstElementChild.style.transform = `scaleX(${v})`; b.lastElementChild.style.width = (1 - (j && j.fmax || 1)) * 100 + '%'; const tx = z ? 'Sem fôlego' : v < .3 ? 'Respire' : 'Fôlego'; if (f.firstElementChild.textContent !== tx) f.firstElementChild.textContent = tx; };
export function menu(on, soAjustes) {
  const online = J.capitulo === 'online', M = $('menu'); M.hidden = !on; limpaTeclas(); pts.clear(); if (!online && !soAjustes) { J.pausa = on; Som.pausarTudo(on); } if (!on) { if (J.focoMenu) { J.focoMenu.focus({ preventScroll: true }); J.focoMenu = null; } return; }
  M.classList.toggle('so', !!soAjustes); if (soAjustes) J.focoMenu = document.activeElement; $('mTit').textContent = soAjustes ? 'Ajustes' : online ? 'Menu' : 'Pausa'; $('mObj').textContent = !soAjustes && !online && J.obj && J.jog ? J.obj : ''; $('mObj').hidden = !$('mObj').textContent; $('mRe').hidden = soAjustes || online; $('mNotas').hidden = $('mSai').hidden = !!soAjustes; mostraCfg(); $('mVolta').textContent = soAjustes ? 'Pronto' : 'Continuar'; M.scrollTop = 0; $('mVolta').focus({ preventScroll: true });
}
const QU = { auto: 'automática', alta: 'alta', leve: 'leve' };
export function mostraCfg() { $('mSom').textContent = 'Som: ' + (Som.cfg.som ? 'ligado' : 'desligado'); $('mVoz').textContent = 'Narração: ' + (Som.cfg.voz ? 'ligada' : 'desligada'); $('mVol').value = Som.cfg.vol; $('mSens').value = J.cfg.sens; $('mSegue').textContent = 'Câmera acompanha: ' + (J.cfg.segue ? 'sim' : 'não'); $('mInv').textContent = 'Inverter cima e baixo: ' + (J.cfg.inv ? 'sim' : 'não'); $('mAlt').textContent = 'Ação: ' + (J.cfg.alterna ? 'apertar uma vez' : 'segurar'); $('mBrand').textContent = 'Dificuldade: ' + (J.cfg.branda ? 'mais leve' : 'normal'); $('mQual').textContent = 'Imagem: ' + QU[J.cfg.qual]; $('mFps').textContent = 'Mostrar quadros por segundo: ' + (J.cfg.fps ? 'sim' : 'não'); $('fps').hidden = !J.cfg.fps; }
export const golpe = async () => { Som.toca('chibata'); const p = $('preto'); p.style.transitionDuration = '0s'; p.classList.add('on'); await espera(1.1); p.style.transitionDuration = '1.2s'; p.classList.remove('on'); };

// ---------- jogador ----------
const v3 = new THREE.Vector3();
export function usarCena(c, quem, x, z, ang = Math.PI, op = {}) {
  if (J.cena && J.cena !== c) J.cena.fim(); J.cena = c; dica(''); J.tr = null; J.feitor = null; J.entrega = false; J.ms = null; J.obst = op.obst || []; J.lim = op.lim || [-20, 20, -20, 20]; J.camLim = op.camLim || null; J.piso = op.piso || null; J.velBase = op.vel || 1; J.semCorrer = !!op.semCorrer; C.fixa = null; C.ox = C.oy = 0; C.corta = true; C.dist = op.dist || 5.4; C.pit = op.pit || .32; solta(); J.pd = null; J.marcas.forEach(m => m.livra()); J.marcas.length = 0;
  if (quem) { const p = new Pessoa(quem, op); p.principal = true; J.jog = { p, x, z, ang, fol: 1, ocio: 0, vx: 0, vz: 0, ax: 0, az: 0, va: 0, andando: 0 }; c.s.add(p.obj); c.vivos.push(p); C.yaw = ang + Math.PI; poeJog(); C.alvo.set(x, p.obj.position.y + 1.25, z); } else J.jog = null;
  c.s.add(anel, arco, onda, verde); anel.visible = arco.visible = onda.visible = verde.visible = false; sombra(); c.update(0, cam);
}
const alturaEm = (x, z) => { let y = J.cena.h ? J.cena.h(x, z) : 0; if (J.piso) y = J.piso(x, z, y); return y; };
J.alturaEm = alturaEm;
function poeJog() { const j = J.jog; j.p.obj.position.set(j.x, alturaEm(j.x, j.z), j.z); j.p.obj.rotation.y = j.ang; }
export function npc(quem, x, z, ang = 0, pose, op = {}) { const p = new Pessoa(quem, op); J.cena.s.add(p.obj); J.cena.vivos.push(p); p.solido = true; p.obj.position.set(x, alturaEm(x, z), z); p.obj.rotation.y = ang; if (pose) p.fazer(pose); p.poseT = Math.random() * 6; if (op.clip) p.toca(op.clip, 0); return p; }
export function andar(p, x, z, vel = 1.35, clip = 'andar') { return new Promise(ok => { p.parar(); p.toca(clip); const f = (dt) => { const o = p.obj, dx = x - o.position.x, dz = z - o.position.z, d = Math.hypot(dx, dz); if (d < .1) { J.tics.delete(f); p.toca('parado'); ok(); return; } const s = Math.min(d, vel * dt); o.position.x += dx / d * s; o.position.z += dz / d * s; o.position.y = alturaEm(o.position.x, o.position.z); giraPara(o, Math.atan2(dx, dz), dt * 7); }; J.tics.add(f); p.parou = () => { J.tics.delete(f); p.toca('parado'); ok(); }; }); }
export function giraPara(o, a, k) { let d = (a - o.rotation.y) % (Math.PI * 2); if (d > Math.PI) d -= Math.PI * 2; if (d < -Math.PI) d += Math.PI * 2; o.rotation.y += d * Math.min(1, k); }
export const olhar = (p, q) => { const a = p.obj.position, b = q.obj ? q.obj.position : q; p.obj.rotation.y = Math.atan2(b.x - a.x, b.z - a.z); };
const chapa = (a, b, cor, op, n = 48) => { const m = new THREE.Mesh(new THREE.RingGeometry(a, b, n, 1, Math.PI / 2, -Math.PI * 2), new THREE.MeshBasicMaterial({ color: cor, transparent: true, opacity: op, depthWrite: false, side: THREE.DoubleSide, fog: false })); m.rotation.x = -Math.PI / 2; m.renderOrder = 5; return m; };
const anel = chapa(.4, .46, 0xfff2cf, .6), arco = chapa(.385, .5, 0xffc84a, .98), onda = chapa(.42, .47, 0xffe3a0, 0); const verde = chapa(.385, .5, 0x7fbf3a, .85); verde.renderOrder = 5; let ondaT = 9, noVerde = false; arco.renderOrder = 6;
// lascas de planta, terra ou agua: retorno de cada golpe
export function lascas(x, y, z, cor, n = 7, op = {}) {
  let P = J.pd; if (!P) { const g = new THREE.TetrahedronGeometry(.036, 0); P = J.pd = { m: new THREE.InstancedMesh(g, new THREE.MeshLambertMaterial({ side: THREE.DoubleSide }), 72), v: [], i: 0 }; P.m.frustumCulled = false; P.m.count = 72; const M = new THREE.Matrix4().makeScale(0, 0, 0); for (let i = 0; i < 72; i++) { P.m.setMatrixAt(i, M); P.m.setColorAt(i, new THREE.Color(1, 1, 1)); } J.cena.s.add(P.m); }
  for (let k = 0; k < n; k++) { const i = P.i++ % 72, a = Math.random() * 6.28, f = (op.f || 1.5) * (.5 + Math.random() * .7); P.v[i] = { x, y, z, a: Math.cos(a) * f * .6, b: f * (op.sobe || 1.1), c: Math.sin(a) * f * .6, t: 0, d: .5 + Math.random() * .35, e: (op.e || 1) * (.6 + Math.random() * .8), r: Math.random() * 6 }; P.m.setColorAt(i, new THREE.Color(Array.isArray(cor) ? cor[k % cor.length] : cor)); } P.m.instanceColor.needsUpdate = true;
}
const mL = new THREE.Matrix4(), qL = new THREE.Quaternion(), eL = new THREE.Euler(), pL = new THREE.Vector3(), sL = new THREE.Vector3();
function andaLascas(dt) { const P = J.pd; if (!P) return; let u = false; P.v.forEach((q, i) => { if (!q) return; u = true; q.t += dt; if (q.t > q.d) { P.v[i] = null; P.m.setMatrixAt(i, mL.makeScale(0, 0, 0)); return; } q.b -= 6.5 * dt; q.x += q.a * dt; q.y += q.b * dt; q.z += q.c * dt; q.r += dt * 9; P.m.setMatrixAt(i, mL.compose(pL.set(q.x, q.y, q.z), qL.setFromEuler(eL.set(q.r, q.r * .7, 0)), sL.setScalar(q.e * Math.min(1, (q.d - q.t) * 5)))); }); if (u) P.m.instanceMatrix.needsUpdate = true; }
// marca de destino no mundo
J.marcas = []; export function marca(x, z, y = 2.1) { const m = new THREE.Mesh(new THREE.ConeGeometry(.14, .3, 4), new THREE.MeshBasicMaterial({ color: 0xffe9b0 })); m.rotation.x = Math.PI; m.position.set(x, alturaEm(x, z) + y, z); const b = m.position.y; J.cena.s.add(m); m.renderOrder = 7; m.material.depthTest = false; m.material.fog = false; m.material.transparent = true; let tt = 0; const f = (dt) => { tt += dt; m.position.y = b + Math.sin(tt * 3.1) * .1; m.rotation.y += dt * 1.3; const e = m.position.distanceTo(cam.position); m.scale.setScalar((o.esc || 1) * lim(e / 7, 1, 4)); }; J.tics.add(f); const o = { m, esc: 1, livra() { J.tics.delete(f); m.removeFromParent(); m.geometry.dispose(); } }; J.marcas.push(o); return o; }
export function irAte(x, z, raio = 1.4, y) { const m = marca(x, z, y); return new Promise(ok => { const f = () => { if (J.jog && Math.hypot(J.jog.x - x, J.jog.z - z) < raio) { J.tics.delete(f); m.livra(); ok(); } }; J.tics.add(f); }); }
export function apertarEm(x, z, raio, txt, y) { const m = marca(x, z, y); return new Promise(ok => { let perto = false; const f = () => { const p = Math.hypot(J.jog.x - x, J.jog.z - z) < raio; if (p) acaoUI(txt); else if (perto) acaoUI(''); J.entrega = perto = p; }; const g = () => { if (perto && J.livre) { J.entrega = false; J.tics.delete(f); J.apertos.delete(g); acaoUI(''); m.livra(); ok(); } }; J.tics.add(f); J.apertos.add(g); }); }
export function apertar(txt) { solta(); acaoUI(txt); return new Promise(ok => { const g = () => { J.apertos.delete(g); acaoUI(''); ok(); }; J.apertos.add(g); }); }
let ultUI = ''; export function acaoUI(t, seg) { const s = t ? t + '|' + (seg ? 1 : 0) : ''; if (s === ultUI) return; ultUI = s; const a = $('acao'); a.className = t ? 'on' : ''; if (t) a.innerHTML = `<kbd>${pad.on ? 'A' : 'E'}</kbd><span>${esc(t)}</span>`; bt.classList.toggle('viva', !!t); }

// ---------- trabalho ----------
// op: alvos[{x,z,vivo}], raio, dur, pose, verbo, custo, feito(alvo), acabou()
export function trabalhar(op) { return new Promise(ok => { J.jog.ocio = 0; J.tr = { prog: 0, custo: .035, raio: 1.25, ...op, ok }; if (op.sinal) op.sinal(J.tr); }); }
export function parar() { const t = J.tr; J.tr = null; if (J.jog) J.jog.p.parar(); solta(); anel.visible = arco.visible = verde.visible = false; acaoUI(''); folegoUI(1, false); t && t.ok(); }
export function porFeitor(p, rota, op = {}) { J.feitor = { p, rota, i: 0, modo: 'ronda', ...op }; }
// true uma vez por ciclo do movimento, para o som cair junto com o gesto
export const batida = (w, fase = 0) => { const p = J.jog.p, n = Math.floor((p.poseT * w + fase) / (Math.PI * 2)); if (n !== p.bat) { p.bat = n; return true; } return false; };
let passoT = 0;
function jogador(dt) {
  const j = J.jog; if (!j) return; const t = J.tr; let ix = 0, iz = 0;
  const preso = J.est && J.est.tranco > 0, nv = J.est ? J.est.n : 0; if (J.livre && jogavel() && !preso) { ix = (T.d || T.arrowright ? 1 : 0) - (T.a || T.arrowleft ? 1 : 0) + joy.x + pad.x; iz = (T.s || T.arrowdown ? 1 : 0) - (T.w || T.arrowup ? 1 : 0) + joy.y + pad.y; }
  let m = Math.hypot(ix, iz), dirx = 0, dirz = 0; if (m > .12) { if (m > 1) { ix /= m; iz /= m; m = 1; } const s = Math.sin(C.y), c = Math.cos(C.y); dirx = ix * c + iz * s; dirz = iz * c - ix * s; } else m = 0;
  let alvo = null, da = 1e9; if (t && J.livre) { for (const a of t.alvos) { if (!a.vivo) continue; const d = Math.hypot(a.x - j.x, a.z - j.z); if (d < da) { da = d; alvo = a; } } }
  const faz0 = t && t.prog > .02 && j.fazendo; const alc = t ? t.raio : 0, age = J.livre && !preso && agindo(); let faz = false;
  if (t && alvo) {
    const on = da < 7 && !t.trava && !preso && !J.entrega; anel.visible = on; if (on) { anel.position.set(alvo.x, alturaEm(alvo.x, alvo.z) + .05 + (t.anelY || 0), alvo.z); anel.scale.setScalar(faz0 ? 1.12 : 1 + Math.sin(j.p.poseT * 3.8) * .05); } arco.visible = on && t.prog > .02; if (arco.visible) { arco.position.copy(anel.position); arco.scale.copy(anel.scale); arco.geometry.setDrawRange(0, Math.ceil(Math.min(1, t.prog) * 48) * 6); } if (!J.entrega) acaoUI(on && !j.exausto ? t.verbo : '');
    if (age && !t.trava && m < .2) { if (da <= alc) faz = true; else if (on) { dirx = (alvo.x - j.x) / da; dirz = (alvo.z - j.z) / da; m = .95; } }
  } else if (t) { anel.visible = arco.visible = false; if (!J.entrega) acaoUI(''); } j.fazendo = faz; j.dAlvo = da;
  const cans = j.fol < .16; let vel = 0; const conta0 = J.capitulo !== 'online' || J.corGasta, fila = J.corGasta ? J.fila || 0 : 0, peso = J.cfg.branda ? .7 : 1;
  // folego: trabalhar e correr gastam; parado recupera depressa. Zerou, trava ate a barra passar do meio (como em Zelda e Dark Souls)
  j.fmax = j.fmax || 1; if (j.exausto && j.fol >= Math.min(.5, j.fmax * .6)) { j.exausto = false; if (j.p.pose === 'ofega') j.p.parar(); } if (j.exausto && !preso) { faz = j.fazendo = false; if (J.livre && !m && !J.corGasta) j.p.fazer('ofega'); if ((j.ofe = (j.ofe || 0) - dt) <= 0) { j.ofe = .82; Som.toca('ofego'); } }
  const zera = () => { if (j.exausto || !conta0) return; j.exausto = true; j.ofe = 0; j.fmax = Math.max(.7, j.fmax - .08); solta(); J.aoZerar && J.aoZerar(); };
  // golpe limpo: soltar na parte verde do circulo termina o servico e poupa folego; passar do ponto cansa mais
  const lv = t && t.dur > .5 ? Math.max(.55, 1 - (.27 - .08 * (J.ct && J.ct.meta ? Math.min(1, J.ct.n / J.ct.meta) : 0)) * (J.cfg.branda ? 1.5 : 1) / t.dur) : 2; if (t) t.lv = lv;
  const fecha = (limpo) => { t.prog = 0; t.comecou = true; alvo.vivo = false; onda.position.copy(anel.position); ondaT = 0; if (lv < 1) { j.fol = limpo ? Math.min(j.fmax, j.fol + t.custo * t.dur * peso * .5) : Math.max(0, j.fol - .05 * peso); J.limpo = limpo; if (limpo) { Som.toca('certo'); j.fmax = Math.min(1, j.fmax + .012); } } t.feito(alvo); J.limpo = null; J.aoFazer && J.aoFazer(); };
  verde.visible = !!(t && alvo && anel.visible && lv < 1); if (verde.visible) { verde.position.copy(anel.position); verde.position.y -= .004; verde.scale.copy(anel.scale); const i0 = Math.round(lv * 48); verde.geometry.setDrawRange(i0 * 6, (48 - i0) * 6); const nz = faz && t.prog >= lv; if (nz !== noVerde) { noVerde = nz; arco.material.color.set(nz ? 0xc8f06a : 0xffc84a); if (nz) Som.toca('zona'); } }
  if (!faz && faz0 && alvo && lv < 1 && t.prog >= lv && !preso && !j.exausto && J.livre) fecha(true);
  if (faz) { const ang = Math.atan2(alvo.x - j.x, alvo.z - j.z); const o = { rotation: { y: j.ang } }; giraPara(o, ang, dt * 10); j.ang = o.rotation.y; j.p.fazer(t.pose); j.p.toca('parado'); t.prog += dt * (cans ? .42 : 1) * [1, .86, .72, .58][nv] / t.dur; j.fol = Math.max(0, j.fol - dt * t.custo * peso * (1 + .3 * (J.ct && J.ct.meta ? Math.min(1, J.ct.n / J.ct.meta) : 0))); j.para = 0; if (t.durante) t.durante(alvo, t.prog, dt); if (t.prog >= 1) fecha(false); if (j.fol <= 0) zera(); }
  else {
    if (!preso && !j.exausto) j.p.parar(); if (t) t.prog = Math.max(0, t.prog - dt * .4); j.para = m ? 0 : (j.para || 0) + dt; const leva = t && t.leva; j.fol = Math.min(j.fmax, j.fol + dt * (m ? (leva ? (j.fol > .15 ? -.018 : 0) : Math.max(0, .045 - .011 * fila)) : j.para < .3 ? .05 : j.exausto ? .115 : .27) * [1, .85, .7, .55][nv]);
    const cor = !J.semCorrer && (T.shift || pad.corre || (joy.id != null && m > .97 && !t)) && !j.exausto; if (cor && m && conta0 && (t || J.corGasta || J.ms && J.ms.n === 7)) { j.fol = Math.max(0, j.fol - (J.semCusto ? 0 : dt * (.17 + .02 * fila) * peso)); if (j.fol <= 0) zera(); } vel = m ? (cor && !cans ? 3.5 : 2) * m * J.velBase * (j.exausto ? .5 : cans ? .75 : 1) * [1, .93, .85, .76][nv] : 0;
  }
  if (vel) { const df = Math.cos(Math.atan2(dirx, dirz) - j.ang); vel *= Math.max(.3, .5 + .5 * df); } j.ax = j.ax || 0; j.az = j.az || 0; mola(j, 'vx', 'ax', dirx * vel, vel ? .07 : .05, dt); mola(j, 'vz', 'az', dirz * vel, vel ? .07 : .05, dt); // gira primeiro, acelera depois (ideia do Sketchbook)
  if (faz) j.vx = j.vz = j.ax = j.az = 0; let rv = Math.hypot(j.vx, j.vz);
  if (rv > .04) {
    const x0 = j.x, z0 = j.z; j.x += j.vx * dt; j.z += j.vz * dt;
    for (const o of J.obst) { const dx = j.x - o[0], dz = j.z - o[1], d = Math.hypot(dx, dz); if (d < o[2] && d > .001) { j.x = o[0] + dx / d * o[2]; j.z = o[1] + dz / d * o[2]; } }
    if (J.capitulo !== 'online') for (const p of J.cena.vivos) { if (!p.solido || !p.obj.visible) continue; const q = p.obj.position, dx = j.x - q.x, dz = j.z - q.z, d = Math.hypot(dx, dz); if (d < .52 && d > .001) { const k = (.52 - d) * Math.min(1, dt * 14); j.x += dx / d * k; j.z += dz / d * k; } }
    j.x = lim(j.x, J.lim[0], J.lim[1]); j.z = lim(j.z, J.lim[2], J.lim[3]); rv = Math.min(rv, Math.hypot(j.x - x0, j.z - z0) / Math.max(dt, 1e-6) + .01);
  } else rv = 0;
  if (!faz) {
    if (vel > 0) { let al = Math.atan2(dirx, dirz); al = j.ang + Math.atan2(Math.sin(al - j.ang), Math.cos(al - j.ang)); mola(j, 'ang', 'va', al, .075, dt); } else j.va = 0;
    if (preso) { } else if (rv > .3) { j.p.vel = rv > 2.65 ? rv / 3.3 : Math.max(.55, rv / 1.37); j.p.toca(rv > 2.65 ? 'correr' : 'andar', .16); const pe = Math.floor(j.p.fase * 2); if (pe !== passoT) { passoT = pe; Som.toca(J.somPasso || 'passo'); } } else { j.p.vel = 1; j.p.toca(J.parado || 'parado', .18); }
  } vel = rv;
  j.andando = vel; ondaT += dt; onda.visible = ondaT < .4; if (onda.visible) { onda.scale.setScalar(1 + ondaT * 3.4); onda.material.opacity = .9 * (1 - ondaT / .4); } folegoUI(j.fol, J.livre && conta0 && (!!t && !t.pronto || !!(J.ms && J.ms.n === 7) || !!J.corGasta), j); poeJog(); if (J.carga) J.carga(j);
}
const pb = new THREE.Vector3(), lb = new THREE.Vector3(), dv = new THREE.Vector3(); C.ox_ = C.oy_ = 0; C.z = 1;
function camera(dt) {
  const j = J.jog; C.mexeu -= dt; const kx = (T.q ? 1 : 0) - (T.r ? 1 : 0); if (jogavel() && (kx || pad.rx || pad.ry)) girar((kx * 2 - pad.rx * 2.7 * J.cfg.sens) * dt, pad.ry * 1.7 * J.cfg.sens * dt);
  const mao = pts.size > 0, tr = mao ? .055 : .11; if (C.corta) { C.z = C.zoom; } else amortece(C, 'z', C.zoom, .14, dt);
  if (C.fixa) { // plano de cena: a pessoa ainda pode olhar em volta
    const f = C.fixa; f.t = Math.min(1, (f.t || 0) + dt / (f.dur || 8)); const k = calmo ? 1 : f.t * f.t * (3 - 2 * f.t); pb.lerpVectors(f.de, f.para, k); lb.lerpVectors(f.olha, f.olha2 || f.olha, k); if (C.corta) { C.ox_ = C.ox; C.oy_ = C.oy; } else { amortece(C, 'ox_', C.ox, tr, dt); amortece(C, 'oy_', C.oy, tr, dt); }
    dv.subVectors(pb, lb); const D = dv.length() * lim(C.z, .55, 1.35), y = Math.atan2(dv.x, dv.z) + C.ox_, p = lim(Math.asin(dv.y / dv.length()) + C.oy_, .02, 1.25); cam.position.set(lb.x + Math.sin(y) * Math.cos(p) * D, lb.y + Math.sin(p) * D, lb.z + Math.cos(y) * Math.cos(p) * D); cam.position.y = Math.max(cam.position.y, (J.cena.h ? J.cena.h(cam.position.x, cam.position.z) : 0) + .45); cam.lookAt(lb); J.cena.foco.copy(f.olha); visao.perto.value = 0; C.corta = false; return;
  }
  if (!j) return;
  if (J.cfg.segue && j.andando > .5 && C.mexeu < 0 && !mao) { const d = volta(j.ang + Math.PI - C.yaw); if (Math.abs(d) < 2.4) C.yaw += Math.sign(d) * Math.min(Math.abs(d), .55) * dt * 1.25; }
  const y = alturaEm(j.x, j.z), ty = y + 1.25 * j.p.altura; if (Math.abs(C.yaw - C.y) > Math.PI) C.y += Math.round((C.yaw - C.y) / (Math.PI * 2)) * Math.PI * 2; const longe = Math.hypot(C.ax - j.x, C.az - j.z) > 5;
  if (C.corta || longe) { C.ax = j.x; C.ay = ty; C.az = j.z; C.v_ax = C.v_ay = C.v_az = 0; } else { amortece(C, 'ax', j.x, .1, dt); amortece(C, 'ay', ty, .2, dt); amortece(C, 'az', j.z, .1, dt); }
  if (C.corta) { C.y = C.yaw; C.p = C.pit; C.v_y = C.v_p = 0; } else { amortece(C, 'y', C.yaw, tr, dt); amortece(C, 'p', C.pit, tr, dt); }
  const cp = Math.cos(C.p), ux = Math.sin(C.y) * cp, uz = Math.cos(C.y) * cp, uy = Math.sin(C.p); C.imp = Math.max(0, (C.imp || 0) - dt * 2.4); let D = C.dist * C.z * (cam.aspect < 1 ? 1.15 : 1) * (1 - (calmo ? 0 : .13) * C.imp * C.imp);
  if (J.camLim) { const L = J.camLim, t = (u, o, a, b) => u > .001 ? (b - o) / u : u < -.001 ? (a - o) / u : 1e9; D = Math.min(D, Math.max(2.3, Math.min(t(ux, C.ax, L[0], L[1]), t(uz, C.az, L[2], L[3])))); } // encurta em vez de escorregar de lado
  if (C.corta) { C.d = D; C.v_d = 0; } else amortece(C, 'd', D, D < C.d ? .08 : .3, dt);
  let cy = C.ay + uy * C.d; const cx = C.ax + ux * C.d, cz = C.az + uz * C.d; if (J.cena.h) cy = Math.max(cy, J.cena.h(cx, cz) + .4, J.cena.h(C.ax + ux * C.d * .6, C.az + uz * C.d * .6) + .3); cam.position.set(cx, cy, cz); C.alvo.set(C.ax, C.ay, C.az); cam.lookAt(C.ax, C.ay + .15, C.az); J.cena.foco.set(j.x, y, j.z); visao.perto.value = C.d; C.corta = false;
}
// seta na borda da tela: para onde ir quando o destino esta fora de vista
const pr = new THREE.Vector3(); let semAlvo = 0;
function seta(dt) {
  const s = $('seta'), j = J.jog; let q = null; if (j && J.livre && jogavel() && !C.fixa) { const m = J.marcas.filter(k => k.m.parent && k.m.visible).at(-1); if (m) q = m.m.position; else if (J.tr && !J.tr.trava) { let d = 1e9, b = null; for (const a of J.tr.alvos) if (a.vivo) { const e = Math.hypot(a.x - j.x, a.z - j.z); if (e < d) { d = e; b = a; } } semAlvo = d > 4 ? semAlvo + dt : 0; if (b && semAlvo > 1.2) q = pr.clone().set(b.x, alturaEm(b.x, b.z) + 1, b.z); } }
  if (!q) { if (s.className) s.className = ''; return; } const d = Math.hypot(q.x - j.x, q.z - j.z); pr.copy(q).applyMatrix4(cam.matrixWorldInverse); const tras = pr.z > 0; pr.applyMatrix4(cam.projectionMatrix); let x = pr.x, y = pr.y; if (tras) { x = -x; y = -Math.abs(y) - .4; }
  if (!tras && Math.abs(x) < .9 && y < .86 && y > -.9) { if (s.className) s.className = ''; return; } const k = 1 / Math.max(Math.abs(x) / .86, Math.abs(y) / .62), sx = x * k, sy = y * k; s.className = 'on'; s.style.transform = `translate(${(sx * .5 + .5) * innerWidth}px,${(-sy * .5 + .5) * innerHeight}px)`; s.firstElementChild.style.transform = `rotate(${Math.atan2(x * cam.aspect, y)}rad)`; s.lastElementChild.textContent = Math.max(1, Math.round(d)) + ' m';
}
let ant = 0, nq = 0; const pintaFps = () => { $('fps').textContent = `${Math.round(rt.fps)} fps · tela ${Math.round(1 / rt.per)} Hz · nível ${J.niv}`; };
export function passo(dt, fim = true, tudo = dt) { if (J.pausa) return; for (const f of [...J.tics]) f(dt); if (J.cena) { jogador(dt); J.fiscal && J.fiscal(dt); J.missaoAnda && J.missaoAnda(dt); andaLascas(dt); if (fim) { J.cena.update(tudo, cam); camera(tudo); seta(tudo); } } }
export function desenha() { if (!J.cena || J.semVideo || J.escuro || !R) return; nq++; rt.fez = true; J.cena.antes(cam); R.render(J.cena.s, cam); }
export function quadro(dt) { passo(dt); desenha(); }
// Ritmo: o que da sensacao de travado e quadro saindo fora de hora. Conta os atrasados (ideia do PerformanceMonitor do pmndrs/drei, MIT) e ajusta sozinho:
// primeiro a qualidade; em tela rapida (acima de 85 Hz) que nao sustenta, desenha um quadro sim, um nao, sempre no mesmo compasso.
const rt = { per: 1 / 60, d: [], div: 1, n: 0, ac: 0, resto: 0, tarde: 0, cont: 0, bons: 0, trava: false, calma: 2, fps: 0, tela: 0, v: [], vazio: 0, fez: false, sonda: .7, onde: '' }; J.ritmo = rt;
const zera = (s) => { rt.tarde = rt.cont = 0; rt.calma = Math.max(rt.calma, s); };
function mede(dt) {
  rt.fps += (1 / Math.max(dt, .001) - rt.fps) * .06; if (J.escuro || J.pausa || dt > .24 || document.hidden) return zera(.6); if (rt.calma > 0) { rt.calma -= dt; return; }
  const alvo = rt.per * rt.div; rt.cont++; if (dt > alvo * 1.45) rt.tarde++; if (rt.cont * alvo < 1.1) return; const k = rt.tarde / rt.cont; rt.tarde = rt.cont = 0;
  const rapida = rt.per < .0117, auto = J.cfg.qual === 'auto';
  if (k > .09) { rt.bons = 0; rt.trava = true; if (rapida && rt.div === 1 && (!auto || J.niv >= 2)) { rt.div = 2; if (auto && J.niv > J.niv0) { J.niv = J.niv0; J.ajusta(); } zera(1); } else if (auto && J.niv < 5) { J.niv += k > .6 && J.niv < 4 && !rapida ? 2 : 1; J.ajusta(); zera(1); } }
  else if (k < .012) { if (++rt.bons > 9 && auto && !rt.trava && J.niv > 1) { rt.bons = 0; J.niv--; J.ajusta(); zera(1); } } else rt.bons = 0;
}
// tempo do quadro encaixado na batida da tela: o relogio do navegador oscila um pouco, e isso aparecia como tremor ao andar
// a velocidade da tela so se le de verdade quando nada esta sendo desenhado (abertura, tela preta, pausa): com a placa no limite, a batida medida e a da placa, nao a da tela
const lerTela = (z) => { z.sort((a, b) => a - b); const p = z[z.length * .3 | 0], q = z.filter(x => Math.abs(x - p) < p * .12); return Math.min(1 / 58, Math.max(1 / 250, q.reduce((a, b) => a + b) / q.length)); };
function compasso(cru) {
  rt.vazio = rt.fez ? 0 : rt.vazio + 1; rt.fez = false; if (cru <= .002 || cru >= .05) return;
  if (rt.vazio > 1) { rt.v.push(cru); if (rt.v.length >= 24) { rt.per = rt.tela = lerTela(rt.v.splice(0)); rt.d.length = 0; if (rt.per > .0117) rt.div = 1; } return; }
  const d = rt.d; d.push(cru); if (d.length <= 80) return; const p = lerTela(d.splice(0, 60)), onde = screen.width + 'x' + screen.height + ',' + (screen.availLeft || 0);
  if (onde !== rt.onde) { if (rt.onde) rt.tela = 0; rt.onde = onde; } if (rt.tela && p > rt.tela * .85) return; if (rt.tela) rt.tela = p;
  rt.per += (p - rt.per) * (Math.abs(p - rt.per) > rt.per * .15 ? 1 : .3); if (rt.per > .0117 && rt.div > 1) rt.div = 1;
}
function encaixa(real) { const a = rt.per * rt.div, m = Math.round(real / a); if (m < 1 || m > 3 || Math.abs(real - m * a) > a * .3) { rt.resto = 0; return real; } rt.resto += real - m * a; let r = m * a; if (Math.abs(rt.resto) > a * .5) { r += rt.resto; rt.resto = 0; } return Math.max(.001, r); }
const anda = (real) => { const v = real * J.velocidade, n = Math.max(1, Math.ceil(v / .034)); for (let i = 0; i < n; i++) passo(v / n, i === n - 1, v); };
export function rodar() {
  const f = (t) => { requestAnimationFrame(f); const cru = Math.min(.25, Math.max(0, (t - ant) / 1000)) || .016; ant = t; compasso(cru); if (nq && rt.sonda > 0 && !rt.tela) { rt.sonda -= cru; rt.ac = 0; return; } rt.ac += cru; if (rt.div > 1 && rt.ac < rt.per * (rt.div - .5)) return; const real = encaixa(rt.ac); rt.ac = 0; controle(); if (J.manual) return; anda(real); if (!J.pausa || nq % 8 === 0) desenha(); else nq++; mede(real); if (J.cfg.fps && nq % 20 === 0) pintaFps(); }; requestAnimationFrame(f);
  // com amigos, a partida continua mesmo com a aba escondida
  let w = null, u = 0; const bate = () => { if (!document.hidden || J.capitulo !== 'online' || J.manual) return; const n = performance.now(), d = Math.min(1.2, (n - u) / 1000); u = n; anda(d); };
  document.addEventListener('visibilitychange', () => { if (document.hidden && J.capitulo === 'online') { u = performance.now(); if (!w) try { w = new Worker(URL.createObjectURL(new Blob(['setInterval(()=>postMessage(0),100)'], { type: 'text/javascript' }))); w.onmessage = bate; w.onerror = () => { w = { terminate() { } }; setInterval(bate, 250); }; } catch (e) { w = { terminate() { } }; setInterval(bate, 250); } } else { ant = performance.now(); if (w && w.terminate) { w.terminate(); if (w instanceof Worker) w = null; } } });
}
export { Som, THREE, cam, C };
