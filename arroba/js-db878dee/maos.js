// Duas maos no escuro do porao. Resposta imediata: segurar aproxima, encostar avisa, manter completa.
import { J, Som, espera, agindo, solta } from './jogo.js';
const $ = (id) => document.getElementById(id), lim = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v)), mist = (a, b, t) => a + (b - a) * t, suave = (t) => t * t * (3 - 2 * t);
const W = 1000, H = 520;
const PELE = { a: ['#8a5838', '#6d4229', '#4a2a19', '#a87350', '#c79a78'], b: ['#6a4029', '#4f2d1c', '#331b10', '#84543a', '#b08568'] };

function dedo(x, C, base, comp, larg, a0, dob, pele, unha) { // tres falanges em arco
  const p = [[base[0], base[1]]]; let a = a0; for (const f of [.42, .33, .25]) { const u = p.at(-1); p.push([u[0] + Math.cos(a) * comp * f, u[1] + Math.sin(a) * comp * f]); a += dob; }
  const risca = (w, c) => { x.strokeStyle = c; x.lineWidth = w; x.beginPath(); x.moveTo(...p[0]); x.quadraticCurveTo(...p[1], (p[1][0] + p[2][0]) / 2, (p[1][1] + p[2][1]) / 2); x.quadraticCurveTo(...p[2], ...p[3]); x.stroke(); };
  x.lineCap = 'round'; x.lineJoin = 'round'; risca(larg + 7, pele[2]); risca(larg, pele[0]); x.save(); x.translate(0, -larg * .2); x.globalAlpha *= .55; risca(larg * .34, pele[3]); x.restore();
  for (const i of [1, 2]) { x.strokeStyle = pele[1]; x.lineWidth = 2.4; const q = p[i], b = Math.atan2(p[i + 1][1] - p[i - 1][1], p[i + 1][0] - p[i - 1][0]) + Math.PI / 2; x.beginPath(); x.moveTo(q[0] + Math.cos(b) * larg * .28, q[1] + Math.sin(b) * larg * .28); x.lineTo(q[0] - Math.cos(b) * larg * .28, q[1] - Math.sin(b) * larg * .28); x.stroke(); }
  if (unha) { const u = p[3], b = Math.atan2(p[3][1] - p[2][1], p[3][0] - p[2][0]); x.save(); x.translate(u[0], u[1]); x.rotate(b); x.fillStyle = pele[4]; x.globalAlpha *= .8; x.beginPath(); x.ellipse(larg * .1, -larg * .06, larg * .3, larg * .25, 0, 0, 7); x.fill(); x.restore(); }
}
function braco(x, pele) { // antebraco e palma, virados para +x
  const forma = (e) => { x.beginPath(); x.moveTo(-560, -74 - e); x.bezierCurveTo(-380, -70 - e, -210, -52 - e, -118, -44 - e); x.bezierCurveTo(-80, -46 - e, -50, -66 - e, -6, -66 - e); x.bezierCurveTo(36, -66 - e, 56 + e, -46, 58 + e, -4); x.bezierCurveTo(58 + e, 40, 34, 66 + e, -14, 66 + e); x.bezierCurveTo(-60, 66 + e, -86, 52 + e, -122, 46 + e); x.bezierCurveTo(-220, 58 + e, -390, 78 + e, -560, 84 + e); x.closePath(); };
  x.fillStyle = pele[2]; forma(5); x.fill(); const g = x.createLinearGradient(0, -70, 0, 80); g.addColorStop(0, pele[3]); g.addColorStop(.38, pele[0]); g.addColorStop(1, pele[1]); x.fillStyle = g; forma(0); x.fill();
  x.strokeStyle = pele[1]; x.lineWidth = 2.5; x.globalAlpha *= .7; for (const y of [-26, 4]) { x.beginPath(); x.moveTo(-108, y - 6); x.quadraticCurveTo(-40, y - 14, 26, y); x.stroke(); } x.globalAlpha /= .7;
}
// c: 0 aberta, 1 fechada em volta da outra mao
function mao(x, pele, c, parte) {
  const B = [[42, -47], [55, -17], [54, 14], [40, 43]], L = [104, 118, 110, 86];
  if (parte !== 'frente') { if (parte !== 'dedos') braco(x, pele); if (parte !== 'braco') for (let i = 3; i >= 0; i--) dedo(x, null, B[i], mist(L[i], L[i] * .8, c), 27 - (i === 3 ? 4 : 0), mist(-.2 + i * .13, .1 + i * .03, c), mist(.05, .62, c), pele, true); }
  if (parte !== 'braco' && parte !== 'dedos') dedo(x, null, [-20, -50], mist(98, 92, c), 31, mist(-.72, -.36, c), mist(.16, .5, c), pele, true);
}
export async function segurar({ tempo = 2, perde = false, conta = false } = {}) {
  const h = $('mao'), cv = h.querySelector('canvas'), x = cv.getContext('2d'), tx = h.querySelector('b'), sb = h.querySelector('span'), toque = document.body.classList.contains('toque'); cv.width = W; cv.height = H; h.className = 'on'; solta();
  const s = { k: 0, v: 0, c: 0, cb: 0, p: 0, t: 0, bat: 0, pul: 9, toc: false, solto: 0, sx: 0, sy: 0, mx: 0, my: 0, parado: 0, brilho: 0, fim: 0, saida: 0, volta: 0 }; let rato = null;
  const pega = (e) => { if (e.target.closest && e.target.closest('button') && e.target.id !== 'btacao') return; rato = { x: e.clientX, y: e.clientY }; s.mx = s.my = 0; Som.ligar(); }, larga = () => { rato = null; }, move = (e) => { if (rato) { s.mx = e.clientX - rato.x; s.my = e.clientY - rato.y; } }; addEventListener('pointerdown', pega); addEventListener('pointerup', larga); addEventListener('pointercancel', larga); addEventListener('pointermove', move);
  const diz = (a, b = '', cls = '') => { if (tx.textContent !== a) tx.textContent = a; if (sb.innerHTML !== b) sb.innerHTML = b; h.dataset.e = cls; }; const como = toque ? 'Toque na tela e segure' : 'Segure <kbd>E</kbd>, <kbd>espaço</kbd> ou o mouse';
  const pinta = () => {
    x.clearRect(0, 0, W, H); const cx = W / 2, cy = H / 2 + 6, ba = Math.sin(s.t * .9) * 7, bb = Math.sin(s.t * .9 + 1.4) * 7, K = suave(s.k), dist = 176 * (1 - K), ap = s.toc ? Math.max(0, 1 - s.pul * 3) : 0;
    const g = x.createRadialGradient(cx, cy, 10, cx, cy, 330); const f = .1 + .26 * K + .42 * s.brilho; g.addColorStop(0, `rgba(226,142,66,${f})`); g.addColorStop(.5, `rgba(160,80,34,${f * .42})`); g.addColorStop(1, 'rgba(0,0,0,0)'); x.fillStyle = g; x.fillRect(0, 0, W, H);
    const lado = (inv, dx, dy, rot, fn) => { x.save(); x.translate(cx + dx, cy + dy); x.scale(inv ? -1 : 1, 1); x.rotate(rot); fn(); x.restore(); }; const ax = -66 - dist + s.sx * .5, ay = 14 + ba + s.sy * .5, foge = suave(s.solto), bx = 66 + dist * .82 + foge * 170, by = -10 + bb * (1 - s.solto) + foge * 120, rb = .1 - foge * .5;
    x.globalAlpha = 1 - foge * .75; lado(true, bx, by, rb, () => mao(x, PELE.b, s.cb, 'braco')); lado(true, bx, by, rb, () => mao(x, PELE.b, s.cb * .9, 'dedos')); x.globalAlpha = 1;
    lado(false, ax, ay, -.07 + ap * .02, () => mao(x, PELE.a, s.c, 'braco'));
    if (conta) { const qx = cx - 24 - dist * .72 + s.sx * .5, qy = cy + 6 + ba, r = 21; const q = x.createRadialGradient(qx - 7, qy - 8, 2, qx, qy, r); q.addColorStop(0, '#b9e6ff'); q.addColorStop(.35, '#2f86cf'); q.addColorStop(1, '#0c2656'); x.save(); x.shadowColor = '#4fa8ea'; x.shadowBlur = 26; x.fillStyle = q; x.beginPath(); x.arc(qx, qy, r, 0, 7); x.fill(); x.restore(); x.fillStyle = '#0a1b3d'; x.beginPath(); x.ellipse(qx + 1, qy, 5.5, 7, 0, 0, 7); x.fill(); }
    lado(false, ax, ay, -.07, () => mao(x, PELE.a, s.c, 'dedos')); x.globalAlpha = 1 - foge * .75; lado(true, bx, by, rb, () => mao(x, PELE.b, s.cb, 'frente')); x.globalAlpha = 1; lado(false, ax, ay, -.07, () => mao(x, PELE.a, s.c, 'frente'));
    const m = x.createLinearGradient(0, 0, W, 0); m.addColorStop(0, 'rgba(0,0,0,0)'); m.addColorStop(.24, '#000'); m.addColorStop(.76, '#000'); m.addColorStop(1, 'rgba(0,0,0,0)'); x.globalCompositeOperation = 'destination-in'; x.fillStyle = m; x.fillRect(0, 0, W, H); x.globalCompositeOperation = 'source-over';
    x.lineCap = 'round'; if (!s.toc && s.solto === 0) { x.setLineDash([3, 13]); x.lineWidth = 3; x.strokeStyle = `rgba(255,226,170,${.2 + .3 * K})`; x.beginPath(); x.arc(cx, cy, 208 - 26 * K, 0, 7); x.stroke(); x.setLineDash([]); }
    if (s.toc || s.p > 0) { const R = 182, a = 1 - Math.max(foge, s.saida); x.lineWidth = 7; x.strokeStyle = `rgba(255,236,200,${.16 * a})`; x.beginPath(); x.arc(cx, cy, R, 0, 7); x.stroke(); x.strokeStyle = `rgba(255,200,74,${.95 * a})`; x.shadowColor = '#ffb43c'; x.shadowBlur = 16 * a; x.beginPath(); x.arc(cx, cy, R, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * Math.max(.002, s.p)); x.stroke(); x.shadowBlur = 0; }
    if (s.pul < 1) { x.lineWidth = 5 * (1 - s.pul); x.strokeStyle = `rgba(255,214,140,${.7 * (1 - s.pul) * (1 - foge)})`; x.beginPath(); x.arc(cx, cy, 120 + s.pul * 130, 0, 7); x.stroke(); }
  };
  pinta(); s.pinta = pinta; await new Promise(ok => { const f = (dt) => {
    s.t += dt; s.pul += dt * 1.5; const on = (agindo() || (rato && $('menu').hidden && $('modal').hidden)) && !J.pausa; const puxa = lim((s.mx || 0) / 150, 0, 1.6); s.sx += (lim(s.toc ? 0 : s.mx, -60, 90) - s.sx) * Math.min(1, dt * 16); s.sy += (lim(s.my, -50, 50) * (s.toc ? .25 : 1) - s.sy) * Math.min(1, dt * 16);
    if (s.solto > 0) { // ela perde a forca: nada do que o jogador faca segura
      s.solto = Math.min(1, s.solto + dt / 2.6); s.cb = Math.max(0, s.cb - dt * 1.1); s.c += ((s.solto > .45 ? .1 : .9) - s.c) * Math.min(1, dt * 3); s.brilho = Math.max(0, s.brilho - dt * .4); s.bat += dt; if (s.solto < .5 && s.bat > 1.35) { s.bat = 0; s.pul = 0; Som.toca('coracao'); } if (s.solto >= 1 && (s.saida += dt) > .7) { J.tics.delete(f); ok(); } pinta(); return;
    }
    if (s.fim) { s.fim += dt; s.brilho = Math.min(1, s.brilho + dt * 3); if (s.fim > (perde ? .9 : 1.15)) { if (perde) { s.solto = .001; diz('A mão dela está perdendo a força', '', 'triste'); } else { J.tics.delete(f); ok(); } } pinta(); return; }
    if (on) { s.parado = 0; s.volta = 0; s.k = Math.min(1, s.k + dt * (1.75 + puxa * 2.2) * (s.toc ? 3 : 1)); } else { s.parado += dt; s.volta += dt; if (!s.toc || s.volta > .7) s.k = Math.max(0, s.k - dt * (s.toc ? .8 : 1.15)); } // 0,7 s de tolerancia antes de desencostar
    const junto = s.k > .93; if (junto && !s.toc) { s.toc = true; s.pul = 0; Som.toca('encosta'); try { navigator.vibrate && navigator.vibrate(30); } catch (e) { } } else if (s.toc && s.k < .8) { s.toc = false; }
    const alvo = s.toc && on ? 1 : s.toc ? .55 : .12 * s.k; s.c += (alvo - s.c) * Math.min(1, dt * 9); s.cb += ((s.toc ? (on ? 1 : .6) : .1) - s.cb) * Math.min(1, dt * 7); s.brilho += ((s.toc ? .35 + .5 * s.p : 0) - s.brilho) * Math.min(1, dt * 5);
    if (s.toc && on) { s.p = Math.min(1, s.p + dt / tempo); s.bat += dt; if (s.bat > .82) { s.bat = 0; s.pul = 0; Som.toca('coracao'); } } else if (!on && !s.toc) s.p = Math.max(0, s.p - dt * .12);
    if (s.p >= 1) { s.fim = .001; s.pul = 0; Som.toca('aperto'); diz('De mãos dadas', '', 'ok'); } else if (s.toc && on) diz('Não solte', '', 'ok'); else if (s.toc) diz('Segure de novo', como, 'aviso'); else if (on) diz('Mais perto…', '', ''); else diz(s.p > 0 ? 'Alcance a mão dela outra vez' : 'Alcance a mão ao lado', como, s.parado > 5 ? 'chama' : ''); pinta(); }; J.tics.add(f); });
  removeEventListener('pointerdown', pega); removeEventListener('pointerup', larga); removeEventListener('pointercancel', larga); removeEventListener('pointermove', move); solta(); diz('', ''); h.className = ''; await espera(.55);
}
