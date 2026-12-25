import { J, escolha, iniciarVideo, rodar, menu, conta, dica, Som, preto, quadro, desenha, mostraCfg, guardaCfg, qualidade } from './jogo.js';
import { zeraEstado } from './feitor.js';
import { carregarGente } from './gente.js';
import { CAPS, cenaTitulo } from './roteiro.js';
import { abrirSala, estado } from './online.js';
import { PERS } from './pessoas.js';
import { outroLado, estadoSeb, PARTES as PF } from './sebastiao.js';
const $ = (id) => document.getElementById(id), NOMES = ['Travessia', 'Açúcar', 'Ouro', 'Algodão', 'Café', '1888'], CH = 'arroba.jogo', PARTES = { 1: [0, 'A moenda'], 3: [0, 'A fuga', 'Lagoa Amarela'], 4: [0, 'O tambor', 'Lei do Ventre Livre'], 5: [0, '14 de maio'] };
// save: guarda so em que parte a pessoa esta e as escolhas. Todo o resto vem da versao atual do jogo, entao toda correcao vale para saves antigos.
const obj = (v) => v && typeof v === 'object' && !Array.isArray(v) ? v : {}, int = (v, a, b) => Math.min(b, Math.max(a, Math.trunc(+v) || 0)), copia = (v) => JSON.parse(JSON.stringify(v));
const arruma = (m) => { m = obj(m); const r = { v: 2, cap: int(m.cap, 0, CAPS.length - 1), max: 0, porCap: {} }; r.parte = int(m.parte, 0, ((PARTES[r.cap] || [0]).length - 1)); r.max = Math.max(r.cap, int(m.max, 0, CAPS.length - 1)); if (m.fim) r.fim = true; const um = (p) => ({ total: Object.fromEntries(Object.entries(obj(p.total)).filter(([, n]) => Number.isFinite(n))), sab: obj(p.sab), livro: Array.isArray(p.livro) ? p.livro.filter(Array.isArray) : [] }); for (const [k, p] of Object.entries(obj(m.porCap))) if (/^\d(\.\d)?$/.test(k)) r.porCap[k] = um(obj(p)); const k = r.parte ? r.cap + '.' + r.parte : r.cap; if (r.cap && !r.porCap[k] && !r.porCap[r.cap]) r.porCap[k] = um(m); return r; };
const le = () => { try { return arruma(JSON.parse(localStorage.getItem(CH))); } catch (e) { return arruma({}); } };
let mem = le(); const salva = (cap, parte = 0) => { mem = { ...mem, v: 2, cap, parte, max: Math.max(cap, mem.max || 0), porCap: { ...mem.porCap, [parte ? cap + '.' + parte : cap]: copia({ total: J.total, sab: J.sab, livro: J.LIVRO }) } }; try { localStorage.setItem(CH, JSON.stringify(mem)); } catch (e) { } };
let jogando = false;
async function jogar(de, parte = 0) {
  if (jogando) return; jogando = window.JOGANDO = true; Som.ligar(); const p = mem.porCap && (mem.porCap[parte ? de + '.' + parte : de] || mem.porCap[de]); if (de && p) { Object.assign(J.total, p.total); Object.assign(J.sab, p.sab); J.LIVRO.length = 0; p.livro.forEach(l => J.LIVRO.push(l)); }
  await preto(true, .7); $('titulo').hidden = true; document.body.classList.remove('fora');
  for (let i = de; i < CAPS.length; i++) { const pt = i === de ? parte : 0; salva(i, pt); J.capitulo = i; J.marco = (n) => salva(i, n); J.obj = ''; J.velBase = 1; zeraEstado(); await CAPS[i](pt); }
  document.body.classList.add('fora'); mem.fim = true; salva(CAPS.length - 1);
}
// o outro lado: a historia do feitor tem o proprio save
const CF = 'arroba.feitor', leF = () => { try { const m = obj(JSON.parse(localStorage.getItem(CF))), r = { v: 1, parte: int(m.parte, 0, 4), max: int(m.max, 0, 4), por: {}, fins: (Array.isArray(m.fins) ? m.fins : []).filter(x => typeof x === 'string').slice(0, 9) }; for (const [k, p] of Object.entries(obj(m.por))) if (/^[0-4]$/.test(k) && obj(p).gente) r.por[k] = p; return r; } catch (e) { return { v: 1, parte: 0, max: 0, por: {}, fins: [] }; } }; const gravaF = (m) => { try { localStorage.setItem(CF, JSON.stringify(m)); } catch (e) { } };
async function jogarFeitor(parte) {
  if (jogando) return; const m = leF(); $('titulo').hidden = true;
  if (parte == null) { parte = 0; const l = Object.keys(m.por).map(Number).filter(n => n > 0).sort(); if (l.length) { const ops = [...(m.parte && m.por[m.parte] ? [[m.parte, 'Continuar: ' + PF[m.parte]]] : []), [0, 'Começar do primeiro dia'], ...l.filter(n => n !== m.parte).map(n => [n, PF[n]]), [-1, 'Voltar']]; const i = await escolha(m.fins.length ? `Sebastião. Finais vistos: ${new Set(m.fins).size} de 6.` : 'Sebastião, o feitor', ops.map(o => o[1])); parte = ops[i][0]; if (parte < 0) { $('titulo').hidden = false; $('tFeitor').focus({ preventScroll: true }); return; } } }
  if (jogando) return; jogando = window.JOGANDO = true; Som.ligar(); await preto(true, .7); document.body.classList.remove('fora'); J.capitulo = 'feitor'; J.velBase = 1; J.obj = ''; zeraEstado();
  J.marco = (n, S) => { const q = leF(); q.parte = n; q.max = Math.max(q.max, n); q.por[n] = S; gravaF(q); }; const { fim } = await outroLado(parte, m.por[parte]); const q = leF(); q.parte = 0; q.fins.push(fim); q.fins = [...new Set(q.fins)]; gravaF(q);
  document.body.classList.add('fora'); Som.musica('canto'); $('fNome').textContent = 'Sebastião e Rita'; const f = $('final'); f.hidden = false; f.scrollTop = 0; await preto(false, .1); $('fNotas').focus({ preventScroll: true });
}
$('tFeitor').onclick = () => jogarFeitor();
function titulo() {
  $('jogar').disabled = $('tOnline').disabled = $('tFeitor').disabled = false; const sl = /^#sala-([a-z0-9]{4})$/i.exec(location.hash); if (sl) abrirSala(sl[1].toUpperCase()); $('jogar').textContent = mem.cap > 0 ? `Continuar: ${(PARTES[mem.cap] || [])[mem.parte] || NOMES[mem.cap]}` : 'Começar'; $('jogar').onclick = () => jogar(mem.cap || 0, mem.parte || 0); $('jogar').focus({ preventScroll: true });
  $('caps').innerHTML = mem.max > 0 ? NOMES.slice(0, mem.max + 1).map((n, i) => `<button class="bt" data-i="${i}">${n}</button>`).join('') : ''; $('caps').querySelectorAll('button').forEach(b => b.onclick = () => jogar(+b.dataset.i)); $('tSom').textContent = 'Som: ' + (Som.cfg.som ? 'ligado' : 'desligado');
}
let foco = null; const notas = (on) => { $('notas').hidden = !on; if (on) { foco = document.activeElement; $('notas').scrollTop = 0; $('nFecha').focus(); } else foco && foco.focus(); };
$('tOnline').onclick = () => abrirSala(); $('tNotas').onclick = $('mNotas').onclick = $('fNotas').onclick = () => notas(true); $('nFecha').onclick = () => notas(false);
$('tSom').onclick = () => { $('tSom').textContent = 'Som: ' + (Som.alternaSom() ? 'ligado' : 'desligado'); };
const vePronta = () => window.versaoNova && versaoNova().then(n => { $('mNova').hidden = !n || J.capitulo === 'online'; }); $('mNova').onclick = () => atualiza(); $('btmenu').onclick = () => { menu(true); vePronta(); }; $('mVolta').onclick = () => menu(false); $('tAj').onclick = () => { menu(true, true); }; const troca = (f) => () => { f(); guardaCfg(); mostraCfg(); Som.toca('toque'); };
$('mSom').onclick = troca(() => { Som.alternaSom(); $('tSom').textContent = 'Som: ' + (Som.cfg.som ? 'ligado' : 'desligado'); }); $('mVoz').onclick = troca(() => Som.alternaVoz()); $('mSegue').onclick = troca(() => { J.cfg.segue = !J.cfg.segue; }); $('mInv').onclick = troca(() => { J.cfg.inv = !J.cfg.inv; }); $('mAlt').onclick = troca(() => { J.cfg.alterna = !J.cfg.alterna; }); $('mBrand').onclick = troca(() => { J.cfg.branda = !J.cfg.branda; }); $('mQual').onclick = troca(() => { J.cfg.qual = { auto: 'alta', alta: 'leve', leve: 'auto' }[J.cfg.qual] || 'auto'; J.ritmo.div = 1; J.ritmo.trava = false; qualidade(); }); $('mFps').onclick = troca(() => { J.cfg.fps = !J.cfg.fps; }); $('fps').hidden = !J.cfg.fps;
$('mVol').oninput = () => Som.volume($('mVol').value); $('mSens').oninput = () => { J.cfg.sens = +$('mSens').value; guardaCfg(); }; $('mRe').onclick = () => location.reload(); addEventListener('keydown', (e) => { if (e.key === 'Escape' && !$('menu').hidden && $('menu').classList.contains('so')) menu(false); });
$('mSai').onclick = $('fInicio').onclick = () => { try { if (J.capitulo === 5 && mem.fim) { const m = le(); m.cap = 0; localStorage.setItem(CH, JSON.stringify(m)); } } catch (e) { } location.reload(); };
document.addEventListener('visibilitychange', () => { if (document.hidden && jogando && J.capitulo !== 'online' && $('final').hidden && !J.pausa) menu(true); });
window.ARROBA = { jogarFeitor, estadoSeb, PERS, J, estado, jogar, quadro, desenha, CAPS, Som };
try {
  iniciarVideo(); const [g, f, ps] = await Promise.all(['dados/gente.json?e9d7e809', 'dados/falas.json?e9d7e809', 'dados/passos.json?e9d7e809'].map(u => fetch(u).then(r => { if (!r.ok) throw Error(u + ' ' + r.status); return r.json(); }))); J.falas = f; await carregarGente(g, ps); cenaTitulo(); rodar(); titulo(); document.fonts && document.fonts.load('700 40px "Alegreya Sans"').catch(() => { });
} catch (e) { console.error(e); $('jogar').textContent = 'Não carregou'; const a = document.querySelector('.aviso'); a.textContent = 'O jogo precisa de 3D (WebGL) no navegador. Atualize a página ou tente no Chrome, Edge ou Firefox. Detalhe: ' + e.message; }
