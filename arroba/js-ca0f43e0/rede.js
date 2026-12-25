// Rede da sala. Mesma ideia nos dois caminhos: cada tela publica o proprio estado e le o de todos.
// 1) dentro do claude.ai: capacidade "room" da pagina.
// 2) fora dele: PeerJS (MIT), com o esquema de sala por codigo copiado do Anjo de Tinta; quem cria repassa o estado de todos.
const ALF = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
export const novoCodigo = () => Array.from(crypto.getRandomValues(new Uint8Array(4)), v => ALF[v % ALF.length]).join('');
export const limpaCodigo = (s) => String(s || '').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 4);
export const noClaude = () => !!(window.claude && window.claude.use);
const prazo = (p, ms, e) => Promise.race([p, new Promise((_, n) => setTimeout(() => n(Error(e)), ms))]);
const carregaPeer = () => window.Peer ? Promise.resolve() : new Promise((ok, no) => { const s = document.createElement('script'); s.src = 'vendor/peerjs.min.js'; s.onload = ok; s.onerror = () => no(Error('Não consegui carregar o modo online.')); document.head.append(s); });

async function pelaPagina(cod) {
  const room = await prazo(window.claude.use('room'), 20000, 'A sala online não respondeu. Tente de novo.');
  if (!room) throw Error('Esta tela não consegue entrar em salas. É preciso estar com a conta Claude aberta e ter sido convidado para o jogo.');
  let s; try { s = await room.join('fuga-' + cod.toLowerCase()); } catch (e) { throw Error(e.code === 'not_permitted' || e.code === 'not_granted' ? 'Sua conta não tem permissão para entrar nesta sala. Peça um convite para quem mandou o link.' : 'Não consegui abrir a sala. Tente de novo.'); }
  let caiu = null; s.onPeers(() => { }, (e) => { caiu && caiu(e.code); });
  return { publica: (p) => { s.presence(p).catch(() => { }); }, todos: () => s.peers().filter(p => p.kind === 'viewer').map(p => ({ id: p.peer, eu: p.sameTab, p: p.presence || {} })), aoCair: (f) => { caiu = f; }, sair: () => s.leave().catch(() => { }) };
}
async function peloPeer(cod, criar) {
  await carregaPeer(); const op = window.ARROBA_PEER || {}, id = 'arroba-fuga-' + cod, eu = {}, est = new Map(); let caiu = null, conns = [], sujo = true;
  const pr = new window.Peer(criar ? id : undefined, op);
  await prazo(new Promise((ok, no) => { pr.on('open', ok); pr.on('error', (e) => no(Error(e.type === 'unavailable-id' ? 'Esse código já está em uso.' : e.type === 'peer-unavailable' ? 'Sala não encontrada. Confira o código.' : 'Erro na conexão (' + (e.type || e) + ').'))); }), 15000, 'O servidor de encontro não respondeu.');
  const meu = pr.id; est.set(meu, eu); let host = null;
  if (criar) pr.on('connection', (c) => { c.on('open', () => conns.push(c)); c.on('data', (m) => { if (m && typeof m.p === 'object' && JSON.stringify(m.p).length < 4096) { est.set(c.peer, m.p); sujo = true; } }); const f = () => { conns = conns.filter(x => x !== c); est.delete(c.peer); sujo = true; }; c.on('close', f); c.on('error', f); });
  else await prazo(new Promise((ok, no) => { host = pr.connect(id, { reliable: true }); host.on('open', ok); pr.on('error', (e) => no(Error(e.type === 'peer-unavailable' ? 'Sala não encontrada. Confira o código.' : 'Erro na conexão.'))); host.on('data', (m) => { if (m && m.t) for (const k of [...est.keys()]) if (k !== meu && !(k in m.t)) est.delete(k); if (m && m.t) for (const k in m.t) if (k !== meu) est.set(k, m.t[k]); }); host.on('close', () => caiu && caiu('fim')); }), 15000, 'Não consegui chegar até a sala.');
  const iv = setInterval(() => { if (!sujo) return; sujo = false; if (criar) { const t = Object.fromEntries(est); conns.forEach(c => { try { c.open && c.send({ t }); } catch (e) { } }); } else try { host.open && host.send({ p: eu }); } catch (e) { } }, 66);
  return { publica: (p) => { for (const k in p) if (p[k] === null) delete eu[k]; else eu[k] = p[k]; sujo = true; }, todos: () => [...est].map(([i, p]) => ({ id: i, eu: i === meu, p })), aoCair: (f) => { caiu = f; }, sair: () => { clearInterval(iv); pr.destroy(); } };
}
export const entrar = (cod, criar) => noClaude() ? pelaPagina(cod) : peloPeer(cod, criar);

// Historico de posicoes: desenha os outros um instante no passado.
// Reduzido de m2-md/snapshot-interpolation-threejs (MIT), src/buffer.ts.
export class Passado {
  constructor(atraso = .16) { this.v = []; this.a = atraso; }
  poe(t, x, z, g) { const u = this.v.at(-1); if (u && u[1] === x && u[2] === z && u[3] === g && t - u[0] < .4) return; this.v.push([t, x, z, g]); if (this.v.length > 24) this.v.shift(); }
  em(agora) { const t = agora - this.a, v = this.v; if (!v.length) return null; while (v.length > 2 && v[1][0] <= t) v.shift(); const a = v[0], b = v[1]; if (!b || t <= a[0]) return a; const k = Math.min(1, (t - a[0]) / Math.max(.001, b[0] - a[0])); let d = b[3] - a[3]; d = Math.atan2(Math.sin(d), Math.cos(d)); return [t, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k, a[3] + d * k]; }
}
