// Fiscalizacao do trabalho: o feitor repara, avisa, cobra e castiga. A pessoa se recompoe trabalhando; se cai, um companheiro ajuda.
// O jogador so existe do lado de quem sofre. Sem sangue, sem recompensa pelo castigo.
import { errado } from './missao.js';
import { J, C, THREE, Som, espera, fala, dica, palpebra, agindo, giraPara, acaoUI, solta, tecla, andar, lascas } from './jogo.js';
const $ = (id) => document.getElementById(id), livreFala = () => !$('leg').className.includes('on'), diz = (n, t) => { if (livreFala()) fala(n, t); }, suave = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const E = J.est = { n: 0, falta: 0, graca: 0, caiu: false, quedas: 0, golpes: 0, tranco: 0, avisou: false };
export const zeraEstado = () => { Object.assign(E, { n: 0, falta: 0, graca: 0, caiu: false, tranco: 0, golpes: 0, susp: 0 }); if (J.jog) J.jog.p.ferida = 0; pinta(); };
// quanto cada nivel atrapalha
export const FORCA = [1, .86, .72, .58], PASSO = [1, .93, .85, .76], AR = [1, .85, .7, .55];
// segundos sem trabalhar: ele olha, vem, grita, bate
const OLHA = 2.2, REPARA0 = 4.5, GRITA = 7.5, BATE0 = 12.5;

// ---------- chicote: corda com fisica (verlet) ----------
class Chicote {
  constructor(p) {
    this.p = p; this.n = 15; this.v = Array.from({ length: this.n }, () => ({ x: 0, y: 0, z: 0, a: 0, b: 0, c: 0 })); this.comp = .7; this.novo = true; const g = new THREE.CylinderGeometry(1, 1, 1, 5); g.translate(0, .5, 0);
    this.m = new THREE.InstancedMesh(g, new THREE.MeshLambertMaterial({ color: 0x2a1c12 }), this.n - 1); this.m.frustumCulled = false; this.m.castShadow = true; J.cena.s.add(this.m); const cabo = new THREE.Mesh(new THREE.CylinderGeometry(.016, .02, .26, 6), new THREE.MeshLambertMaterial({ color: 0x4a2f1c })); cabo.rotation.x = Math.PI / 2; cabo.position.z = .08; p.mao.add(cabo);
  }
  anda(dt, alvo, forca) {
    const o = this.p.osso.Mao_D; if (!o) return; o.getWorldPosition(A); const V = this.v, L = this.comp / (this.n - 1), h = J.cena.h ? J.cena.h(A.x, A.z) : 0; if (this.novo) { V.forEach((q, i) => { q.x = q.a = A.x; q.y = q.b = A.y - i * L; q.z = q.c = A.z; }); this.novo = false; }
    for (let i = 1; i < this.n; i++) { const q = V[i], x = q.x, y = q.y, z = q.z, k = .965; q.x += (x - q.a) * k; q.y += (y - q.b) * k - 9.8 * dt * dt; q.z += (z - q.c) * k; if (alvo && forca) { const w = forca * dt * dt * (i / this.n) ** 1.5; q.x += (alvo.x - x) * w; q.y += (alvo.y - y) * w; q.z += (alvo.z - z) * w; } q.a = x; q.b = y; q.c = z; if (q.y < h + .03) { q.y = h + .03; q.a = q.x - (q.x - q.a) * .5; q.c = q.z - (q.z - q.c) * .5; } }
    for (let r = 0; r < 9; r++) { V[0].x = A.x; V[0].y = A.y; V[0].z = A.z; for (let i = 1; i < this.n; i++) { const a = V[i - 1], b = V[i], dx = b.x - a.x, dy = b.y - a.y, dz = b.z - a.z, d = Math.hypot(dx, dy, dz) || 1e-4, k = (d - L) / d * (i === 1 ? 1 : .5); b.x -= dx * k; b.y -= dy * k; b.z -= dz * k; if (i > 1) { a.x += dx * k; a.y += dy * k; a.z += dz * k; } } }
    for (let i = 0; i < this.n - 1; i++) { const a = V[i], b = V[i + 1]; D.set(b.x - a.x, b.y - a.y, b.z - a.z); const l = D.length() || 1e-4, e = .015 * (1 - i / this.n * .75); this.m.setMatrixAt(i, M.compose(P.set(a.x, a.y, a.z), Q.setFromUnitVectors(UP, D.divideScalar(l)), S.set(e, l, e))); } this.m.instanceMatrix.needsUpdate = true;
  }
}
const A = new THREE.Vector3(), D = new THREE.Vector3(), P = new THREE.Vector3(), S = new THREE.Vector3(), Q = new THREE.Quaternion(), M = new THREE.Matrix4(), UP = new THREE.Vector3(0, 1, 0), AL = new THREE.Vector3();
let sinalT = null; const sinal = () => { if (!sinalT) { const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d'); x.fillStyle = '#d2451e'; x.beginPath(); x.arc(32, 32, 28, 0, 7); x.fill(); x.fillStyle = '#fff6e0'; x.font = '700 46px sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText('!', 32, 35); sinalT = new THREE.CanvasTexture(c); sinalT.colorSpace = THREE.SRGBColorSpace; } const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: sinalT, transparent: true, depthTest: false, fog: false })); s.position.y = 2.08; s.scale.setScalar(.25); s.renderOrder = 8; s.visible = false; return s; };

// ---------- interface ----------
let ultB = '', ultE = ''; const NOME = () => J.jog && J.jog.p.gravida ? ['', 'Com medo', 'Muito abalada', 'No limite'] : J.homem ? ['', 'Machucado', 'Muito machucado', 'No limite'] : ['', 'Machucada', 'Muito machucada', 'No limite'];
function barra(v, txt, cls) { const s = v > 0 ? `${cls}|${txt}` : ''; const c = $('cobra'); if (s !== ultB) { ultB = s; c.className = s ? 'on ' + cls : ''; if (s) c.firstElementChild.textContent = txt; } if (s) c.lastElementChild.firstElementChild.style.transform = `scaleX(${v})`; $('cerco').style.opacity = v > .5 ? (v - .5) * .95 : 0; }
export function pinta() { const e = $('estado'), t = J.tr, s = E.n && !E.caiu && J.jog ? [E.n, E.falta, t ? t.verbo : ''].join() : ''; if (s === ultE) return; ultE = s; if (!s) { e.className = ''; return; } const tot = E.n * por(), feito = tot - E.falta; e.className = 'on n' + E.n; e.innerHTML = `<b>${NOME()[E.n]}</b><span class="niv">${[1, 2, 3].map(i => `<i class="${i <= E.n ? 'f' : ''}"></i>`).join('')}</span><small>${['', 'O trabalho rende menos.', 'O corpo pesa. Tudo mais lento.', 'Mais um castigo e você cai.'][E.n]}</small><small class="q">Para se recompor: ${t ? (t.passos || 'trabalhe sem parar') : 'volte ao trabalho'}</small><div class="pips">${Array.from({ length: Math.min(24, tot) }, (_, i) => `<i class="${i < feito ? 'f' : ''}"></i>`).join('')}</div>`; }
const por = () => (J.tr && J.tr.porNivel) || J.porNivel || 3;
// cada tarefa cumprida aproxima da recuperacao; o tempo sozinho nao cura
J.aoFazer = () => { if (!E.n) return; J.porNivel = por(); E.falta = Math.max(0, E.falta - 1); const n = Math.ceil(E.falta / por()); if (n < E.n) { E.n = n; if (J.jog) { J.jog.p.ferida = n; J.jog.fol = Math.min(1, J.jog.fol + .25); } Som.toca('alivio'); if (!n) dica('O corpo voltou a obedecer.', 4); } pinta(); };

// ---------- castigo ----------
const FALA1 = ['O chicote não acerta só em quem ele pega. O eito inteiro apressa o passo.', 'De novo. Ninguém levanta a cabeça.', 'As pernas não querem mais.'];
function acerta(F) {
  const j = J.jog, g = j.p.gravida; E.golpes++; const cai = E.n >= 3; E.n = Math.min(3, E.n + 1); E.falta = E.n * por(); j.p.ferida = E.n; j.fol = Math.max(.3, Math.min(j.fol, .62 - E.n * .1)); j.exausto = false; E.susp *= .4; C.imp = 1; $('pancada').className = 'on'; setTimeout(() => { $('pancada').className = ''; }, 90); try { navigator.vibrate && navigator.vibrate(g ? 40 : 90); } catch (e) { }
  if (cai) { desmaia(F); return; } E.tranco = .95; j.p.fazer(g ? 'colo' : 'dor'); solta(); pinta();
  if (g && E.golpes === 1) diz(F.amigo ? F.amigo.nome : 'Tia Bernarda', 'Nela não! Quer bater, bate no chão.'); else diz('', FALA1[Math.min(2, E.n - 1)]); if (!E.avisou) { E.avisou = true; dica(`Quando a barra do feitor aparecer, volte ao trabalho antes que ela encha. Tomar fôlego por um instante não conta como parar.`, 11); }
}
async function desmaia(F) {
  const j = J.jog, c = J.cena, joelho = j.p.gravida || J.somPasso === 'agua'; E.caiu = true; E.quedas++; j.exausto = false; E.tranco = 1e9; E.graca = 1e9; solta(); acaoUI(''); pinta(); barra(0); j.p.toca('parado', .1); j.p.fazer(joelho ? 'joelhos' : 'caido'); j.p.k = 1; Som.toca('baque', joelho ? .3 : .55); F.modo = 'ronda'; let v = 0; const esc = (dt) => { v = Math.min(.8, v + dt * .55); palpebra(v); }; J.tics.add(esc);
  await espera(2.3); if (J.cena !== c) { J.tics.delete(esc); return; } let a = F.amigo && F.amigo.p; if (!a) { let d = 1e9; for (const q of c.vivos) if (q.solido && q !== F.p && q.altura > .9) { const e = q.obj.position.distanceTo(j.p.obj.position); if (e < d) { d = e; a = q; } } }
  const nome = (F.amigo && F.amigo.nome) || (J.homem ? 'Companheiro' : 'Companheira'); let casa = null, pose = null; if (a) { casa = a.obj.position.clone(); pose = a.pose; const lado = Math.sign(a.obj.position.x - j.x) || 1; if (a.obj.position.distanceTo(j.p.obj.position) > 9) a.obj.position.set(j.x + lado * 7, 0, j.z + 1); await andar(a, j.x + lado * .85, j.z + .25, 3, 'correr'); a.fazer('curvar'); a.obj.rotation.y = Math.atan2(j.x - a.obj.position.x, j.z - a.obj.position.z); }
  J.tics.delete(esc); const abre = (dt) => { v = Math.max(.34, v - dt * .5); palpebra(v); }; J.tics.add(abre); const dito = (F.amigo && F.amigo.fala) || (E.quedas > 1 ? 'Outra vez. Segura em mim.' : 'Bebe. Devagar. Levanta antes que ele volte.'), junto = !livreFala(); if (!junto) await fala(nome, dito);
  const u = $('esforco'); u.className = 'on'; u.querySelector('span').innerHTML = (junto ? `<em>${nome}: ${dito}</em>` : '') + `Segure ${tecla()} para levantar`; let k = 0, bt = 0;
  await new Promise(ok => { const f = (dt) => { const on = agindo(); k = Math.min(1, Math.max(0, k + (on ? dt / 1.7 : -dt * .12))); bt += dt; if (on && bt > .8) { bt = 0; Som.toca('coracao'); } j.p.k = 1 - k * k * (3 - 2 * k); palpebra(v * (1 - k)); u.style.setProperty('--k', k); u.classList.toggle('vai', on); if (k >= 1) { J.tics.delete(f); ok(); } }; J.tics.add(f); });
  J.tics.delete(abre); u.className = ''; palpebra(0); j.p.parar(); solta(); E.caiu = false; E.tranco = .25; E.graca = 11; E.n = 1; E.falta = por(); j.p.ferida = 1; j.fol = .6; j.ocio = 0; pinta(); Som.toca('alivio'); diz('', E.quedas > 1 ? 'Levantei de novo. Já não sei com que força.' : 'Quando abri os olhos, alguém já tinha feito a minha parte. Ninguém disse quem.'); if (a && casa) { await andar(a, casa.x, casa.z, 2); if (pose && J.cena === c) { a.fazer(pose); a.obj.rotation.y = Math.PI; } }
}

// ---------- comportamento ----------
const GRITOS = ['Anda! O dia não espera.', 'Tá parada por quê?', 'Quem mandou descansar?', 'Eu tô vendo.'], GRITOM = ['Anda! O dia não espera.', 'Tá parado por quê?', 'Quem mandou descansar?', 'Eu tô vendo.']; let gi = 0, pil = false;
// ele esta com os olhos em voce? perto, sempre; de longe, so se estiver virado para ca
export const visto = (F = J.feitor, j = J.jog) => { if (!F || !j) return false; const o = F.p.obj, dx = j.x - o.position.x, dz = j.z - o.position.z, d = Math.hypot(dx, dz); let a = Math.atan2(dx, dz) - o.rotation.y; a = Math.atan2(Math.sin(a), Math.cos(a)); return d < 3.2 || (d < 14 && Math.abs(a) < .95); };
// relogio de sol: a conta tem que fechar antes de escurecer
const sol = document.createElement('div'); sol.id = 'sol'; sol.innerHTML = '<div><i></i></div><span></span>'; J.solEl = sol; let ultS = '';
const pintaSol = (t) => { const on = t && t.sol && t.solT != null && !t.pronto, s = on ? Math.ceil(t.solT) + '|' + (t.solT < 12) : ''; if (s === ultS) return; ultS = s; sol.className = on ? 'on' + (t.solT < 12 ? ' pouco' : '') : ''; if (on) { sol.firstChild.firstChild.style.transform = `scaleX(${Math.max(0, t.solT / t.solM)})`; const q = Math.max(0, Math.ceil(t.solT)); sol.lastChild.textContent = `Até o sol baixar: ${Math.floor(q / 60)}:${String(q % 60).padStart(2, '0')}`; } };
const placa = (on, v) => { if (J.capitulo === 2) return; if (!on) { if (pil) { pil = false; $('olho').className = ''; } return; } pil = true; const c = v ? 'on ve' : 'on'; if ($('olho').className !== c) { $('olho').className = c; $('olho').textContent = v ? 'O feitor está olhando' : 'O feitor não está olhando'; } };
// zerou o folego: o corpo trava. Se ele viu, vem na hora; e fica de olho em quem ja travou antes
J.aoZerar = () => { const j = J.jog, F = J.feitor, v = visto(); if (F && !F.quieto && J.tr && !J.tr.pronto) { E.susp = Math.min(1, (E.susp || 0) + (v ? .6 : .45)); j.ocio += v ? 4.5 : 2.5; } errado(v ? 'Zerou o fôlego e o feitor viu! Espere a barra passar do meio.' : 'Zerou o fôlego! O corpo trava até a barra passar do meio.', 3.4); };
// proximo ponto da ronda: um companheiro no trabalho, perto do jogador ou o caminho de sempre
function destino(F, j) {
  F.v = (F.v || 0) + 1; const o = F.p.obj.position, seco = J.somPasso !== 'agua';
  if (E.susp > .35 || (seco && F.v % 3 === 2)) { // desconfiado: fica rondando perto
    const a = Math.atan2(o.x - j.x, o.z - j.z); return [j.x + Math.sin(a) * 3.2, j.z + Math.cos(a) * 3.2, j.x, j.z]; }
  if (seco && F.v % 3 === 1) { const l = J.cena.vivos.filter(q => q !== F.p && q !== j.p && q.obj.visible && q.pose && Math.hypot(q.obj.position.x - o.x, q.obj.position.z - o.z) < 13 && Math.abs(q.obj.position.x) < 15); if (l.length) { const q = l[F.v % l.length].obj.position, a = Math.atan2(o.x - q.x, o.z - q.z); return [q.x + Math.sin(a) * 1.7, q.z + Math.cos(a) * 1.7, q.x, q.z]; } }
  F.i = (F.i + 1) % F.rota.length; return F.rota[F.i];
}
J.fiscal = (dt) => {
  const F = J.feitor, j = J.jog, t = J.tr; E.tranco = Math.max(0, E.tranco - dt); if (j && !E.caiu && !E.tranco && (j.p.pose === 'dor' || (j.p.pose === 'colo' && !j.p.poseFim))) j.p.parar(); if (!F || F.quieto || !j) { barra(0); placa(false); pintaSol(null); return; } E.graca = Math.max(0, E.graca - dt); if (F.cena !== J.cena) { F.cena = J.cena; F.ch = new Chicote(F.p); F.si = sinal(); F.p.obj.add(F.si); F.g = 0; }
  // o que conta como parar: contexto antes do relogio
  const fal = $('leg').className.includes('on'), cobra = t && J.livre && !t.semFeitor && !t.pronto && !E.caiu && !E.graca && $('grao').className === '', viu = visto(F, j); placa(cobra, viu); E.susp = Math.max(0, (E.susp || 0) - dt / 45);
  if (t !== F.t) { F.t = t; F.prazo = t && !t.comecou ? 4 : 1.5; F.dm = null; F.rumo = 0; } // tempo de ler a tarefa nova
  // rumo: anda para o trabalho (ou para a entrega) ou anda a toa?
  if (cobra && j.andando > .5) { let dm = 1e9; const mk = t.trava ? J.marcas.filter(m => m.m.parent).at(-1) : null; if (mk) dm = Math.hypot(mk.m.position.x - j.x, mk.m.position.z - j.z); else for (const q of t.alvos) if (q.vivo) dm = Math.min(dm, Math.hypot(q.x - j.x, q.z - j.z)); const v = F.dm == null || Math.abs(dm - F.dm) > 1 ? 0 : (F.dm - dm) / Math.max(dt, 1e-3); F.dm = dm; F.rumo = (F.rumo || 0) + (v - (F.rumo || 0)) * Math.min(1, dt * 2.5); } else { F.dm = null; F.rumo = 0; }
  // folego: quem esgotou pode respirar uns segundos
  if (j.fazendo && t && t.prog > .4) F.resp = 4; if (j.fol < .6) F.folga = true; if (j.fol > j.fmax * .93 || F.resp <= 0) F.folga = false;
  let dv = 0; if (!cobra) dv = -4; else if (j.fazendo) { dv = F.modo === 'cobra' ? -1.7 : -6; F.prazo = 0; } else if (j.exausto) dv = viu ? 1.3 : .9; else if (F.prazo > 0) F.prazo -= dt; else if (j.andando > .5) dv = F.rumo > .5 ? (j.ocio > 3 ? -.25 : .1) : .7; else if (t.trava && !t.leva) dv = 0; else if (F.folga) { dv = !viu ? .2 : F.modo === 'cobra' ? 3.4 : 2.4; F.resp -= dt; } else dv = fal ? .8 : 1;
  if (dv > 0 && J.cfg.branda) dv *= .5; if (F.modo !== 'golpe') j.ocio = Math.min(BATE0 + 1, Math.max(0, j.ocio + dv * dt));
  if (t && t.sol && !F.so) { if (t.solT == null) t.solT = t.solM = t.sol * (J.cfg.branda ? 1.5 : 1); if (cobra && t.comecou) { const a = t.solT; t.solT = Math.max(0, a - dt); if (a > 12 && t.solT <= 12) { errado('O sol está baixando! Feche a conta.', 3); Som.toca('sino'); } if (a > 0 && !t.solT) { F.castigo = true; errado('O sol baixou e a conta não fechou.', 4); } } } pintaSol(t); if (F.castigo) { if (!cobra && !E.graca) F.castigo = false; else if (F.modo !== 'golpe') { j.ocio = BATE0 + 1; E.susp = 1; } }
  const oc = j.ocio, REPARA = REPARA0 - 1.3 * E.susp, BATE = BATE0 - 6 * E.susp, o = F.p.obj, dxj = j.x - o.position.x, dzj = j.z - o.position.z, dj = Math.hypot(dxj, dzj), encara = (k) => { F.p.vel = 1; F.p.toca('parado'); giraPara(o, Math.atan2(dxj, dzj), dt * k); }; let al = null, vel = 1.2;
  if (F.modo === 'golpe') { // preparo, golpe, volta
    const g0 = F.g; F.g += dt; giraPara(o, Math.atan2(dxj, dzj), dt * 9); if (!F.erra && !F.castigo && F.g < .5 && j.fazendo) F.erra = true; if (g0 < .42 && F.g >= .42) Som.toca('zunido'); AL.set(j.x, o.position.y + (F.erra || j.p.gravida ? .05 : 1.05), j.z); if (F.erra || j.p.gravida) AL.x += Math.cos(j.ang) * .75, AL.z -= Math.sin(j.ang) * .75;
    if (g0 < .64 && F.g >= .64) { Som.toca('chibata'); if (F.erra || j.p.gravida) lascas(AL.x, AL.y, AL.z, 0xb08a60, 9, { f: 1.8 }); if (F.erra) { j.ocio = 2.5; C.imp = .45; F.frase = 'Assim. Não para.'; F.fraseT = 2; } else acerta(F); if (F.castigo) { F.castigo = false; t && t.sol && (t.solT = t.solM = t.sol * .4); } } if (F.g > 1.3) { F.modo = 'cobra'; F.p.parar(); if (!F.erra) j.ocio = Math.min(j.ocio, REPARA + 1.2); F.erra = false; }
  } else {
    const era = F.modo; F.modo = !cobra ? 'ronda' : oc > REPARA || (era === 'cobra' && oc > 1.6) ? 'cobra' : oc > OLHA || (era === 'olho' && oc > .8) ? 'olho' : 'ronda'; if (F.modo === 'cobra' && era !== 'cobra') E.susp = Math.min(1, E.susp + .3); // teve que vir ate aqui: da proxima espera menos
    if (F.modo === 'cobra') { // vem para cima; quem foge e alcancado
      if (dj > 1.95) { al = [j.x, j.z]; vel = dj > 4 || F.corre ? 3.9 : 2.3; F.corre = dj > (F.corre ? 2.6 : 4); } else { F.corre = false; F.p.vel = 1; F.p.toca(oc > GRITA ? 'apontar' : 'parado'); giraPara(o, Math.atan2(dxj, dzj), dt * 7); if (dj < 1.35) { o.position.x -= dxj / (dj || 1) * dt * .8; o.position.z -= dzj / (dj || 1) * dt * .8; } }
      if (!F.gritou && oc > GRITA - (dj < 5 ? 1.2 : 0)) { F.gritou = true; F.frase = (J.homem ? GRITOM : GRITOS)[gi++ % 4]; F.fraseT = 3; Som.toca('grito'); if (!E.golpes && !E.avisou) dica(`O feitor está vindo. Volte ao trabalho antes que a barra encha: segure ${tecla()} perto do que está marcado.`, 6); }
      if (oc >= BATE && dj < 2.5) { if (F.so) { j.ocio = 0; F.modo = 'ronda'; F.esp = 0; if (!F.disse) { F.disse = 1; F.p.toca('parado', .12); F.p.fazer('ergue'); F.para = 1.6; espera(1.1).then(() => F.p.parar()); fala('Luzia', 'Ele levantou o braço. Olhou em volta. E baixou.'); } } else { F.modo = 'golpe'; F.g = 0; F.erra = false; F.p.toca('parado', .12); F.p.fazer('chicotear'); } } }
    else if (F.modo === 'olho') { // reparou: larga a ronda e chega mais perto, encarando
      if (dj > 4.6) { al = [j.x, j.z]; vel = 1.75; } else encara(5); F.pt = null; }
    else { // ronda: passa por quem trabalha, para, olha, segue
      F.corre = false; if (F.para > 0) { F.para -= dt; encara(5); } else {
        if (!F.pt) F.pt = destino(F, j); if (Math.hypot(F.pt[0] - o.position.x, F.pt[1] - o.position.z) > .35 && (F.ido = (F.ido || 0) + dt) < 22) al = F.pt; else { F.esp = (F.esp || 0) + dt; F.p.vel = 1; F.p.toca('parado'); if (F.pt[2] != null) giraPara(o, Math.atan2(F.pt[2] - o.position.x, F.pt[3] - o.position.z), dt * 4); if (F.esp > 1.9) { F.esp = F.ido = 0; F.pt = null; } } } if (oc < 1) F.gritou = false; }
    if (al) { const dx = al[0] - o.position.x, dz = al[1] - o.position.z, d = Math.hypot(dx, dz) || 1; F.vv = (F.vv || 0) + (vel - (F.vv || 0)) * Math.min(1, dt * 4); let ux = dx / d, uz = dz / d; const fx = ux, fz = uz;
      for (const q of J.cena.vivos) { if (q === F.p || !q.obj.visible) continue; const ex = o.position.x - q.obj.position.x, ez = o.position.z - q.obj.position.z, e = Math.hypot(ex, ez); if (e < 1 && e > .01 && q !== j.p) { ux += ex / e * (1 - e) * 1.6; uz += ez / e * (1 - e) * 1.6; } }
      F.fura = Math.max(0, (F.fura || 0) - dt); if (!F.fura) for (const q of J.obst) { const ex = q[0] - o.position.x, ez = q[1] - o.position.z, e = Math.hypot(ex, ez), r = q[2] + .55; if (e < r && ex * fx + ez * fz > 0) { const lado = (F.lado = F.ladoT > 0 ? F.lado : (ex * fz - ez * fx > 0 ? 1 : -1)), k = (r - e) / .55; F.ladoT = .8; ux += -ez / e * -lado * k * 1.5 - ex / e * k * .5; uz += ex / e * -lado * k * 1.5 - ez / e * k * .5; } } F.ladoT = (F.ladoT || 0) - dt;
      const n = Math.hypot(ux, uz) || 1, s = Math.min(d, F.vv * dt), x0 = o.position.x, z0 = o.position.z; o.position.x += ux / n * s; o.position.z += uz / n * s; if (!F.fura) for (const q of J.obst) { const ex = o.position.x - q[0], ez = o.position.z - q[1], e = Math.hypot(ex, ez); if (e < q[2] && e > .001) { o.position.x = q[0] + ex / e * q[2]; o.position.z = q[1] + ez / e * q[2]; } }
      F.preso = (o.position.x - x0) * fx + (o.position.z - z0) * fz < s * .2 ? (F.preso || 0) + dt : Math.max(0, (F.preso || 0) - dt * 2); if (F.preso > .9) { F.preso = 0; F.fura = 1.6; } // cercado de pes: abre caminho entre eles
      o.position.y = J.alturaEm(o.position.x, o.position.z); giraPara(o, Math.atan2(ux, uz), dt * 6); const cor = F.vv > 2.9; F.p.vel = cor ? F.vv / 3.3 : F.vv > 2 ? F.vv / 1.75 : F.vv / 1.37; F.p.toca(cor ? 'correr' : 'andar'); } else F.vv = 0;
  }
  const at = F.modo === 'golpe' && F.g > .1; F.ch.comp += ((at ? 2.5 : F.modo === 'cobra' ? 1.25 : .72) - F.ch.comp) * Math.min(1, dt * 7); if (dj < 30) F.ch.anda(Math.min(dt, .034), at && F.g > .5 && F.g < .72 ? AL : null, 900);
  F.fraseT = Math.max(0, (F.fraseT || 0) - dt); const b = F.modo === 'golpe' ? 1 : F.modo === 'cobra' ? Math.min(1, Math.max(0, (oc - REPARA + 1) / (BATE - REPARA + 1))) * .98 + .02 : 0; F.si.visible = b > 0; if (b) F.si.scale.setScalar(.25 + (b > .6 ? Math.sin(performance.now() / 90) * .04 : 0)); if (E.caiu) barra(0); else if (cobra || F.modo === 'golpe') barra(b, F.modo === 'golpe' ? 'Ele levantou o chicote' : F.fraseT > 0 ? '“' + F.frase + '”' : oc > GRITA ? 'Volte ao trabalho' : 'O feitor reparou em você', b > .62 ? 'q' : b > .3 ? 'm' : 'f'); else barra(0); pinta();
};
