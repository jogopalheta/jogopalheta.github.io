// Missoes: cartao com os passos antes de comecar, linha "Agora" sempre na tela e aviso de certo ou errado na hora.
import { J, Som, tecla, conta, abreMissao } from './jogo.js';
import { visto } from './feitor.js';
const $ = (id) => document.getElementById(id), TOTAL = 12;
const seg = (min) => { const v = J.cfg.alterna ? 'Aperte ' : 'Segure '; return (min ? v.toLowerCase() : v) + tecla(); };
export const segure = seg;
let avN = 0; const aviso = (cls, txt, s) => { const a = $('aviso'), n = ++avN; a.className = 'on ' + cls; a.innerHTML = `<i>${cls === 'certo' ? '✓' : cls === 'errado' ? '✗' : '•'}</i><span></span>`; a.lastChild.textContent = txt; setTimeout(() => { if (n === avN) a.className = cls; }, s * 1000); };
export const certo = (txt, s = 1.5) => J.limpo === false ? aviso('neutro', txt.replace('Certo!', 'Passou do ponto.'), s) : aviso('certo', J.limpo ? txt.replace('Certo!', 'Golpe limpo!') : txt, s);
export const errado = (txt, s = 3) => { aviso('errado', txt, s); Som.toca('quase'); };
export const neutro = (txt, s = 2.2) => aviso('neutro', txt, s);
export const cumprida = (txt) => { Som.toca('certo'); certo('Missão cumprida. ' + txt, 3.2); };
// m: { n, tit, passos[], certo, errado, d: frases do "Agora", agora(): texto livre }
export function missao(m) { J.livre = false; J.ms = m; J.obj = m.tit + '. ' + m.passos[0]; um = 0; ult = null; avN++; $('aviso').className = ''; return abreMissao(m, TOTAL); }
export const fimMissao = (txt) => { J.ms = null; ag(''); if (txt) cumprida(txt); };

const el = document.createElement('div'); el.id = 'agora'; J.agEl = el; let ultT = '', um = 0, ult = null, semSolto = 0;
const ag = (t, cls = '') => { const s = cls + '|' + t; if (s === ultT) return; ultT = s; el.className = t ? 'on ' + cls : ''; el.innerHTML = t ? '<b>Agora</b><span></span>' : ''; if (t) el.lastChild.textContent = t; const h = $('conta').offsetHeight; document.documentElement.style.setProperty('--ct', h + 'px'); };
const m1 = (d) => d > 3 ? ` (${Math.round(d)} m)` : '';
function calcula(m) {
  const j = J.jog, t = J.tr, E = J.est; if (!j || !J.livre || E.caiu) return ['']; if (m.agora) return m.agora(j); const d = m.d; if (!d) return [''];
  if (E.tranco > 0) return ['Você apanhou. Respire e volte ao trabalho.', 'ruim'];
  const mk = J.marcas.filter(k => k.m.parent).at(-1), fm = J.feitor && J.feitor.modo, vem = fm === 'golpe' ? 'Ele levantou o chicote! ' : fm === 'cobra' ? 'O feitor está em cima de você! ' : '';
  if (mk && (!t || t.trava || t.pronto)) { const e = Math.hypot(mk.m.position.x - j.x, mk.m.position.z - j.z); return J.entrega ? [`Aperte ${tecla()} para ${d.larga}`, 'bom'] : [d.leva + m1(e), vem ? 'ruim' : '']; }
  if (!t) return ['']; if (t.trava) return [d.escolha || ''];
  const viu = visto(); if (j.exausto) return [vem + 'Sem fôlego! Espere a barra passar do meio.', 'ruim'];
  if (j.fazendo) return j.fol < .3 ? [`Solte ${tecla() === 'o botão' ? 'o botão' : 'a tecla'} e respire, antes de zerar!`, 'ruim'] : t.prog >= t.lv ? ['Solte agora!', 'bom'] : [t.lv < 1 ? 'Segure… solte no verde.' : 'Isso. ' + d.indo, 'bom'];
  if (j.andando < .3 && j.fol < j.fmax * .8 && !vem) return viu ? ['Respirando. Ele está olhando: volte logo ao trabalho.', ''] : ['Respire agora: ele não está olhando.', 'bom'];
  return j.dAlvo <= t.raio + .1 ? [vem + seg() + ' ' + d.faz, vem ? 'ruim' : ''] : [vem + d.ir + m1(j.dAlvo), vem ? 'ruim' : ''];
}
J.missaoAnda = (dt) => {
  const m = J.ms; if (!m) { if (ultT !== '|' && ultT) ag(''); return; } const j = J.jog, t = J.tr;
  if ((um -= dt) <= 0) { um = .12; ag(...calcula(m)); }
  // soltou antes do circulo fechar: diz na hora o que faltou
  semSolto -= dt; if (t && j && m.d && t.dur > .5) { if (ult === t && j.eraFaz && !j.fazendo && t.prog > .12 && t.prog < (t.lv || 1) && j.fol > .45 && !j.exausto && !J.est.tranco && J.livre && semSolto <= 0) { semSolto = 5; errado('Soltou cedo. Espere chegar na parte verde.'); } j.eraFaz = j.fazendo; ult = t; }
};
