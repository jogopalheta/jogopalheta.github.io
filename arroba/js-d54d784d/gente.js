// Pessoas do jogo. Corpos, esqueleto e animacoes base: "Low Poly Characters" de Kayque Rotondo (CC0).
// Roupas repintadas para a epoca (tools/personagens.py); poses de trabalho feitas aqui, por cima do esqueleto.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { clone as clonar } from 'three/addons/utils/SkeletonUtils.js';

const corpos = {}, tex = {}; let clipes = {}, passos = null, gente = null, quadrilBase = 1;
const buf = (b64) => Uint8Array.from(atob(b64), c => c.charCodeAt(0)).buffer;

export async function carregarGente(dados, ps) {
  gente = dados.gente; passos = ps; const T = Float32Array.from({ length: ps.andar.h.length + 1 }, (_, i) => i / ps.andar.h.length); for (const k in ps) { const c = ps[k]; c.trilhas = Object.entries(c.q).map(([o, q]) => new THREE.QuaternionKeyframeTrack(o + '.quaternion', T, [...q, q[0].map(v => v * (q[0].reduce((a, u, i) => a + u * q.at(-1)[i], 0) < 0 ? -1 : 1))].flat())); c.T = T; }
  const L = new GLTFLoader();
  await Promise.all(Object.entries(dados.corpos).map(async ([k, b]) => {
    const g = await L.parseAsync(buf(b), '');
    corpos[k] = g.scene;
    if (g.animations.length) { g.animations.forEach(a => { clipes[a.name] = a; }); quadrilBase = g.scene.getObjectByName('Quadril').position.y; }
  }));
  await Promise.all(Object.entries(gente).map(([k, g]) => new Promise((ok, no) => {
    const im = new Image(); im.onload = () => {
      const t = new THREE.Texture(im); t.flipY = false; t.colorSpace = THREE.SRGBColorSpace; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 4; t.needsUpdate = true; tex[k] = t; ok();
    }; im.onerror = no; im.src = 'data:image/png;base64,' + g.tex;
  })));
}

const qA = new THREE.Quaternion(), qB = new THREE.Quaternion(), qC = new THREE.Quaternion(), eixo = new THREE.Vector3();
const SAIAS = { afi: 0x6d7a80, esperanca: 0x8d6d55, domingas: 0x74504a, luzia: 0xa68f66, filha: 0x76858f, g3: 0x737561 };

// Saia de pano: a cada quadro o tecido contorna o quadril, as coxas e as canelas (casco convexo por altura), cai do joelho para baixo e volta devagar.
const SN = 30, SM = 10, ss = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const AMOSTRAS = [['Coxa', -.02, .124], ['Coxa', .34, .104], ['Coxa', .64, .094], ['Coxa', .94, .085], ['Canela', .22, .078], ['Canela', .5, .074], ['Canela', .78, .066], ['Canela', 1, .062]];
// mola criticamente amortecida, exata para qualquer taxa de quadros: spring.h de Daniel Holden (orangeduck/Motion-Matching, MIT)
export function mola(o, x, v, alvo, meia, dt) { const y = 2.7725887 / meia / 2, j0 = o[x] - alvo, j1 = o[v] + j0 * y, e = Math.exp(-y * dt); o[x] = e * (j0 + j1 * dt) + alvo; o[v] = e * (o[v] - j1 * y * dt); }
const sua = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
class Saia {
  constructor(cor, escala = 1) {
    this.e = escala; const g = this.g = new THREE.BufferGeometry(), n = SN * SM + 1, c = [], base = new THREE.Color(cor); this.p = new Float32Array(n * 3); this.novo = true; this.bx = this.bz = this.vx = this.vz = 0; this.esf = AMOSTRAS.length * 2; this.S = new Float32Array((this.esf + 1) * 4);
    for (let j = 0; j < SM; j++) for (let i = 0; i < SN; i++) { const a = i / SN * Math.PI * 2, y = 1 - j / (SM - 1), k = (.66 + .34 * y + Math.sin(a * 9) * .06 * (1 - y * .6)) * (j === 0 ? .7 : 1); c.push(base.r * k, base.g * k, base.b * k); } c.push(base.r * .4, base.g * .4, base.b * .4);
    const ix = []; for (let j = 0; j < SM - 1; j++) for (let i = 0; i < SN; i++) { const q = (i + 1) % SN, A = j * SN + i, B = j * SN + q, D = A + SN, E = B + SN; ix.push(A, B, D, B, E, D); } for (let i = 0; i < SN; i++) ix.push(SN * SM, (i + 1) % SN, i);
    g.setAttribute('position', new THREE.BufferAttribute(this.p, 3).setUsage(THREE.DynamicDrawUsage)); this.nor = new Float32Array(n * 3); g.setAttribute('normal', new THREE.BufferAttribute(this.nor, 3).setUsage(THREE.DynamicDrawUsage)); g.setAttribute('color', new THREE.Float32BufferAttribute(c, 3)); g.setIndex(ix); this.m = new THREE.Mesh(g, new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide })); this.m.castShadow = true; this.m.frustumCulled = false;
    this.dir = Array.from({ length: SN }, (_, i) => { const a = i / SN * Math.PI * 2; return [Math.cos(a), Math.sin(a), Math.sin(a * 9)]; });
  }
  anda(dt, pes, chao, deitada) {
    const e = this.e, inv = mI.copy(pes.modelo.matrixWorld).invert(), loc = (n, v) => v.setFromMatrixPosition(pes.osso[n].matrixWorld).applyMatrix4(inv), S = this.S; loc('Quadril', vQ); loc('Coluna', vC); let k = 0;
    for (const L of ['_E', '_D']) { loc('Coxa' + L, v0); loc('Canela' + L, v1); loc('Pe' + L, v2); for (const [o, t, rr] of AMOSTRAS) { const A = o === 'Coxa' ? v0 : v1, B = o === 'Coxa' ? v1 : v2; S[k++] = A.x + (B.x - A.x) * t; S[k++] = A.y + (B.y - A.y) * t; S[k++] = A.z + (B.z - A.z) * t; S[k++] = (rr + .014) * e; } }
    let ns = this.esf; if (pes.barriga) { S[k++] = vC.x; S[k++] = vC.y + .02; S[k++] = vC.z + .075; S[k++] = .13; ns++; }
    // balanco: o pano atrasa em relacao ao corpo
    v0.setFromMatrixPosition(pes.obj.matrixWorld); if (!this.ul) this.ul = v0.clone(); let mx = (v0.x - this.ul.x) / Math.max(dt, .004), mz = (v0.z - this.ul.z) / Math.max(dt, .004); this.ul.copy(v0); if (mx * mx + mz * mz > 40) mx = mz = 0; const ry = pes.obj.rotation.y, lx = mx * Math.cos(ry) - mz * Math.sin(ry), lz = mx * Math.sin(ry) + mz * Math.cos(ry), h = Math.min(dt, .04); mola(this, 'bx', 'vx', -lx * .03, .13, h); mola(this, 'bz', 'vz', -lz * .03, .13, h);
    const topo = vC.y + .035 * e, barra = vQ.y - .565 * e, fundo = deitada ? barra : Math.max(barra, chao + .025), aperto = Math.max(0, fundo - barra), P = this.p;
    for (let j = 0; j < SM; j++) {
      const s = j / (SM - 1), y = topo + (fundo - topo) * s, q = ss(0, .2, s), cx = vC.x + (vQ.x - vC.x) * q + this.bx * s * s, cz = vC.z + (vQ.z - vC.z) * q + this.bz * s * s, cai = Math.max(0, s - .2) / .8, rx = ((.146 + .048 * q + .054 * cai) + aperto * .42 * cai) * e, rz = ((.108 + .032 * q + .08 * cai) + aperto * .42 * cai) * e;
      // 1) o quanto as pernas empurram em cada direcao  2) contorno convexo visto do centro: cada ponto do pano so abre e fecha, nunca corre de lado.
      // maximo e minimo suaves polinomiais (smin de Inigo Quilez): lisos e sem exponencial, para sair barato por quadro
      let nr = 0; for (let u = 0, o = 0; u < ns; u++, o += 4) { const yy = S[o + 1] - y; if (yy < -.32 || yy > .75) continue; const m = Math.sqrt(yy * yy + .0009); RX[nr] = S[o] - cx; RZ[nr] = S[o + 2] - cz; RR[nr++] = S[o + 3] - .065 * (m + yy) - .475 * (m - yy) - (j < 1 ? .5 : 0) + .012; }
      for (let i = 0; i < SN; i++) {
        const D = this.dir[i], dx = D[0], dz = D[1]; let h = Math.sqrt(dx * dx * rx * rx + dz * dz * rz * rz) * (1 + D[2] * .035 * cai);
        for (let u = 0; u < nr; u++) { const c = RX[u] * dx + RZ[u] * dz + RR[u], d = KM - Math.abs(h - c); h = (h > c ? h : c) + (d > 0 ? d * d * QM : 0); } HH[i] = h;
      }
      for (let i = 0; i < SN; i++) {
        let r = HH[i]; for (let k = 1; k <= 6; k++) { const s1 = SEC[k + 6]; let c = HH[i + k < SN ? i + k : i + k - SN] * s1, d = KN - Math.abs(r - c); r = (r < c ? r : c) - (d > 0 ? d * d * QN : 0); c = HH[i - k >= 0 ? i - k : i - k + SN] * s1; d = KN - Math.abs(r - c); r = (r < c ? r : c) - (d > 0 ? d * d * QN : 0); }
        r += .016; const D = this.dir[i], v = (j * SN + i) * 3; P[v] = cx + D[0] * r; P[v + 2] = cz + D[1] * r; P[v + 1] = y + (j === SM - 1 ? D[2] * .006 : 0);
      }
    }
    const f = SN * SM * 3; P[f] = vC.x; P[f + 1] = topo - .02; P[f + 2] = vC.z; this.novo = false; this.g.attributes.position.needsUpdate = true;
    // normais direto da grade (vizinhos), em vez do calculo geral por triangulo
    const N = this.nor; for (let j = 0; j < SM; j++) { const ja = (j ? j - 1 : 0) * SN, jb = (j < SM - 1 ? j + 1 : j) * SN; for (let i = 0; i < SN; i++) { const l = (j * SN + (i ? i - 1 : SN - 1)) * 3, r = (j * SN + (i < SN - 1 ? i + 1 : 0)) * 3, c = (ja + i) * 3, d = (jb + i) * 3, ax = P[r] - P[l], ay = P[r + 1] - P[l + 1], az = P[r + 2] - P[l + 2], bx = P[d] - P[c], by = P[d + 1] - P[c + 1], bz = P[d + 2] - P[c + 2]; let x = ay * bz - az * by, yy = az * bx - ax * bz, z = ax * by - ay * bx; const n = 1 / (Math.sqrt(x * x + yy * yy + z * z) || 1), v = (j * SN + i) * 3; N[v] = x * n; N[v + 1] = yy * n; N[v + 2] = z * n; } } N[f + 1] = 1; this.g.attributes.normal.needsUpdate = true;
  }
}
const RX = new Float32Array(32), RZ = new Float32Array(32), KM = .066, QM = .25 / KM, KN = .055, QN = .25 / KN, BAIXO = new THREE.Vector3(0, -1, 0), SC = new Float32Array(32), RR = new Float32Array(32), HH = new Float32Array(SN), SEC = Float32Array.from({ length: 13 }, (_, k) => 1 / Math.cos((k - 6) / SN * Math.PI * 2)), mI = new THREE.Matrix4(), vQ = new THREE.Vector3(), vC = new THREE.Vector3(), v0 = new THREE.Vector3(), v1 = new THREE.Vector3(), v2 = new THREE.Vector3(), iS = new THREE.Vector3(), iE = new THREE.Vector3(), iH = new THREE.Vector3(), iT = new THREE.Vector3(), iP = new THREE.Vector3(), iN = new THREE.Vector3(), iA = new THREE.Vector3(), iB = new THREE.Vector3();

export class Pessoa {
  constructor(quem, op = {}) {
    this.quem = quem; const G = gente[quem];
    this.obj = new THREE.Group();
    this.modelo = clonar(corpos[G.corpo]); this.obj.add(this.modelo);
    this.osso = {};
    this.modelo.traverse(o => {
      if (o.isBone || o.type === 'Bone') this.osso[o.name] = o;
      if (o.isSkinnedMesh) { o.material = new THREE.MeshLambertMaterial({ map: tex[quem] }); o.castShadow = true; o.receiveShadow = false; o.frustumCulled = false; this.malha = o; }
    });
    this.altura = (op.altura || 1); this.obj.scale.setScalar(this.altura);
    this.mixer = new THREE.AnimationMixer(this.modelo); this.acoes = {}; this.atual = null; this.pose = null; this.poseT = 0; this.peso = 0; this.vel = op.vel || 1;
    const q0 = this.osso.Quadril.position.y, hq = q0 / quadrilBase; this.quadril = q0; this.gestos = {};
    for (const [n, c] of Object.entries(clipes)) { if (n === 'andar' || n === 'correr') continue;
      const k = c.clone(); k.tracks.forEach(t => { if (t.name === 'Quadril.position') t.values = t.values.map((v, i) => v * hq); });
      const a = this.gestos[n] = this.mixer.clipAction(k); a.w = 0; a.enabled = false; }
    // passos de gente de verdade (captura CMU), sempre na mesma fase: a perna nunca recomeca do zero
    this.passos = ['andar', 'passo', 'correr'].map(n => { const c = passos[n], a = this.mixer.clipAction(new THREE.AnimationClip(n, 1, [...c.trilhas, new THREE.VectorKeyframeTrack('Quadril.position', c.T, [...c.h, c.h[0]].flatMap(v => v.map(u => u * q0)))])); a.play(); a.paused = true; a.w = 0; a.enabled = false; a.L = c.passada * q0; a.V = a.L / c.dur; return a; });
    this.fase = Math.random(); this.v = this.va = this.wl = this.wv = this.wa = this.incl = this.inclV = 0; this.px = null;
    if (SAIAS[quem]) {
      this.saia = new Saia(op.saia || SAIAS[quem]); this.modelo.add(this.saia.m); this.gravida = op.gravida;
    }
    if (op.gravida) { const b = new THREE.Mesh(new THREE.SphereGeometry(.128, 14, 10), new THREE.MeshLambertMaterial({ color: 0xcdbf9d })); b.scale.set(1.02, 1.12, 1); b.castShadow = true; this.barriga = b; this.obj.add(b); }
    this.mao = new THREE.Group(); this.osso.Mao_D.add(this.mao);
    this.toca('parado', 0); this.gestos.parado.time = Math.random() * 3; this.mixer.update(0);
  }
  toca(n, fade = .22) { // so diz o que se quer; quem mistura e o update
    if (this.atual === n) return; const anda = n === 'andar' || n === 'correr'; if (!anda && !this.gestos[n]) return; this.atual = n; this.mov = anda; if (!anda) { this.gesto = n; const a = this.gestos[n]; if (a.w < .02) { a.reset(); } a.enabled = true; a.play(); } this.fade = Math.max(.04, fade);
    if (!fade) { for (const k in this.gestos) { const a = this.gestos[k]; a.w = k === n ? 1 : 0; if (k !== n) a.enabled = false; a.setEffectiveWeight(a.w); } this.wl = this.wv = 0; }
  }
  // o ritmo das pernas vem do quanto o corpo andou de verdade: por isso o pe nao patina
  caminha(dt) {
    const o = this.obj.position; if (this.px == null) { this.px = o.x; this.pz = o.z; } const d = Math.hypot(o.x - this.px, o.z - this.pz); this.px = o.x; this.pz = o.z; const cru = dt > 1e-4 ? d / dt : 0; if (cru < 9) mola(this, 'v', 'va', this.mov ? cru : 0, .045, dt); const v = Math.max(0, this.v), e = this.altura, P = this.passos;
    const V0 = P[0].V * e, V1 = P[1].V * e, c = sua(V1 * 1.3, V1 * 1.62, v), m = Math.min(1, Math.max(0, (v - V0) / (V1 - V0))), am = this.mov ? Math.min(1, .3 + .7 * v / V0) * sua(.03, .22, v) : 0, W = [(1 - m) * (1 - c), m * (1 - c), c];
    mola(this, 'wl', 'wv', this.mov ? am : 0, .075, dt); this.wl = Math.min(1, Math.max(0, this.wl)); const L = (W[0] * P[0].L + W[1] * P[1].L + W[2] * P[2].L) * e * Math.max(.35, Math.min(1, .3 + .7 * v / V0)); this.fase = (this.fase + v / L * dt) % 1;
    P.forEach((a, i) => { a.w += (W[i] - a.w) * (1 - Math.exp(-dt * 11)); }); const sp = P[0].w + P[1].w + P[2].w || 1; P.forEach((a) => { const w = a.w / sp * this.wl; a.enabled = w > .002; a.time = this.fase; a.setEffectiveWeight(a.enabled ? w : 0); });
    let sg = 0; const kg = 1 - Math.exp(-dt / (this.fade * .42)); for (const k in this.gestos) { const a = this.gestos[k]; a.w += ((k === this.gesto ? 1 : 0) - a.w) * kg; if (a.w < .004 && k !== this.gesto) { a.w = 0; a.enabled = false; } sg += a.w; } for (const k in this.gestos) { const a = this.gestos[k]; if (a.enabled) a.setEffectiveWeight(a.w / sg * (1 - this.wl)); }
    // inclina um pouco para dentro da curva
    const ry = this.obj.rotation.y, g = this.ry == null ? 0 : Math.atan2(Math.sin(ry - this.ry), Math.cos(ry - this.ry)) / Math.max(dt, .004); this.ry = ry; mola(this, 'incl', 'inclV', Math.max(-.09, Math.min(.09, -g * v * .012)) * (this.mov ? 1 : 0), .09, dt);
  }
  // gira um osso em torno de um eixo do proprio personagem (x: para a frente/tras, y, z)
  gira(nome, x, y, z, w) {
    const o = this.osso[nome]; if (!o || !w) return;
    o.parent.getWorldQuaternion(qA); this.obj.getWorldQuaternion(qB); qA.premultiply(qB.invert()); // pai no espaco do personagem
    const ang = Math.hypot(x, y, z) * w; if (!ang) return; eixo.set(x, y, z).normalize(); qC.setFromAxisAngle(eixo, ang);
    qB.copy(qA).invert().multiply(qC).multiply(qA); o.quaternion.premultiply(qB); o.updateMatrixWorld(true);
  }
  // leva a mao ate um ponto do mundo (braco de dois ossos)
  alcanca(L, alvo, w) {
    const U = this.osso['Braco' + L], F = this.osso['Antebraco' + L], M = this.osso['Mao' + L]; if (!U || w < .01) return; U.getWorldPosition(iS); F.getWorldPosition(iE); M.getWorldPosition(iH); iT.copy(iH).lerp(alvo, w); const a = iS.distanceTo(iE), b = iE.distanceTo(iH); iN.subVectors(iT, iS); const d = Math.min(a + b - .004, Math.max(Math.abs(a - b) + .02, iN.length())); iN.normalize(); iT.copy(iS).addScaledVector(iN, d);
    const c = (a * a + d * d - b * b) / (2 * d), h = Math.sqrt(Math.max(0, a * a - c * c)); iP.set(L === '_D' ? -.55 : .55, -1, -.25).applyQuaternion(this.obj.getWorldQuaternion(qC)); iP.addScaledVector(iN, -iP.dot(iN)).normalize(); iB.copy(iS).addScaledVector(iN, c).addScaledVector(iP, h); // cotovelo para baixo e para fora
    const vira = (o, de, para) => { qA.setFromUnitVectors(de.normalize(), para.normalize()); o.parent.getWorldQuaternion(qB); o.quaternion.premultiply(qA.premultiply(qC.copy(qB).invert()).multiply(qB)); o.updateMatrixWorld(true); }; vira(U, iA.subVectors(iE, iS), iP.subVectors(iB, iS)); F.getWorldPosition(iE); M.getWorldPosition(iH); vira(F, iA.subVectors(iH, iE), iP.subVectors(iT, iE));
  }
  fazer(pose) { if (this.pose !== pose) { this.pose = pose || this.pose; if (!pose) this.poseFim = true; else { this.poseFim = false; this.poseT = 0; } } else if (pose) this.poseFim = false; }
  parar() { this.poseFim = true; }
  update(dt) {
    this.caminha(dt); this.mixer.update(dt); this.obj.updateMatrixWorld(true);
    this.peso += ((this.pose && !this.poseFim ? 1 : 0) - this.peso) * Math.min(1, dt * 9); this.poseT += dt;
    const w = this.peso, t = this.poseT, s = Math.sin, sv = (a, b, x) => { const q = Math.min(1, Math.max(0, (x - a) / (b - a))); return q * q * (3 - 2 * q); }; let tomba = 0, baixa = 0;
    if (this.ferida && w < .5) { const f = this.ferida * (1 - w); this.gira('Coluna', .075 * f, .02 * f * s(this.poseT * 1.7), .03 * f, 1); this.gira('Cabeca', .07 * f, 0, 0, 1); this.gira('Braco_E', -.16 * f, 0, -.05 * f, 1); this.gira('Antebraco_E', -.42 * f, .2 * f, 0, 1); } // corpo dolorido
    if (w > .01) switch (this.pose) {
      case 'cortar': { const k = s(t * 9); this.gira('Coluna', .55 + .12 * k, .25 * k, 0, w); this.gira('Peito', .25, .3 * k, 0, w); this.gira('Braco_D', -.95 - .75 * k, .3, .2, w); this.gira('Antebraco_D', -.6 + .4 * k, 0, 0, w); this.gira('Braco_E', -1.1, 0, -.15, w); this.gira('Antebraco_E', -.5, 0, 0, w); break; }
      case 'colher': { const k = s(t * 8), j = s(t * 8 + 2.4); this.gira('Coluna', .34, .1 * k, 0, w); this.gira('Peito', .18, 0, 0, w); this.gira('Cabeca', .18, 0, 0, w); this.gira('Braco_D', -.95 - .22 * k, .15, .1, w); this.gira('Antebraco_D', -.75 + .35 * k, 0, 0, w); this.gira('Braco_E', -.95 - .22 * j, -.15, -.1, w); this.gira('Antebraco_E', -.75 + .35 * j, 0, 0, w); break; }
      case 'batear': { const k = s(t * 4), j = Math.cos(t * 4); this.gira('Coluna', .72, .06 * k, 0, w); this.gira('Peito', .32, 0, 0, w); this.gira('Cabeca', -.1, 0, 0, w); this.gira('Braco_D', -.75 - .1 * k, .12 * j, .12, w); this.gira('Antebraco_D', -.6, -.25, 0, w); this.gira('Braco_E', -.75 + .1 * k, .12 * j, -.12, w); this.gira('Antebraco_E', -.6, .25, 0, w); break; }
      case 'moenda': { const k = this.k || 0, b = this.baixo || 0, f = (this.passo || 0), q = this.anda_ || 0; this.gira('Coluna', .14 + .2 * k + .62 * b, -.3 * (1 - b), 0, w); this.gira('Peito', .06 + .1 * k + .22 * b, -.26 * (1 - b), 0, w); this.gira('Cabeca', .14 - .06 * k + .1 * b, .5 * (1 - b), 0, w); this.gira('Coxa_E', -.34 - .1 * k + s(f) * .3 * q, 0, 0, w); this.gira('Canela_E', .28 + Math.max(0, -s(f)) * .4 * q + .3 * b, 0, 0, w); this.gira('Coxa_D', .2 + .12 * k - s(f) * .3 * q - .3 * b, 0, 0, w); this.gira('Canela_D', .1 + Math.max(0, s(f)) * .4 * q + .5 * b, 0, 0, w); baixa = .03 + .06 * b; break; }
      case 'tambor': { const k = s(t * 9); this.gira('Coluna', .3, 0, 0, w); this.gira('Braco_D', -.7 - .25 * k, 0, .1, w); this.gira('Antebraco_D', -.9 + .3 * k, 0, 0, w); this.gira('Braco_E', -.7 + .25 * k, 0, -.1, w); this.gira('Antebraco_E', -.9 - .3 * k, 0, 0, w); break; }
      case 'dancar': { const k = s(t * 4.4); this.gira('Coluna', .16, .3 * k, .06 * k, w); this.gira('Braco_D', -.35 - .3 * k, 0, .45, w); this.gira('Braco_E', -.35 + .3 * k, 0, -.45, w); break; }
      case 'curvar': this.gira('Coluna', .5, 0, 0, w); this.gira('Cabeca', .3, 0, 0, w); break;
      case 'ofega': { const r = s(t * 7.6), c = this.carga ? .2 : 1; baixa = .035 * c; this.gira('Coluna', (.62 + .05 * r) * c, 0, 0, w); this.gira('Peito', (.2 + .07 * r) * c, 0, 0, w); this.gira('Cabeca', (-.28 + .05 * r) * c, 0, 0, w); if (this.carga) { this.gira('Braco_E', -.2, 0, -.2, w); this.gira('Braco_D', -.2, 0, .2, w); } break; } // maos nos joelhos, puxando o ar
      case 'colo': this.gira('Braco_D', -.55, 0, -.2, w); this.gira('Antebraco_D', -1.15, -.5, 0, w); this.gira('Braco_E', -.55, 0, .2, w); this.gira('Antebraco_E', -1.15, .5, 0, w); this.gira('Cabeca', .28, .2, 0, w); break;
      case 'chicotear': { const a = sv(0, .46, t), b = sv(.5, .66, t), c = sv(.8, 1.25, t), v = a * (1 - b), d = b * (1 - c); this.gira('Coluna', -.16 * v + .34 * d, .5 * v - .5 * d, 0, w); this.gira('Peito', -.1 * v + .16 * d, .3 * v - .3 * d, 0, w); this.gira('Braco_D', -2.75 * v - 1.15 * d, 0, .3 * v, w); this.gira('Antebraco_D', -1.05 * v - .1 * d, 0, 0, w); this.gira('Braco_E', -.35 * v + .3 * d, 0, -.35 * (v + d), w); this.gira('Antebraco_E', -.5 * (v + d), 0, 0, w); this.gira('Coxa_E', -.42 * d - .12 * v, 0, 0, w); this.gira('Coxa_D', .24 * d, 0, 0, w); this.gira('Canela_E', .3 * d, 0, 0, w); baixa = .05 * d; break; }
      case 'ergue': this.gira('Braco_D', -2.3 * sv(0, .5, t), 0, .25, w); this.gira('Antebraco_D', -.8 * sv(0, .5, t), 0, 0, w); this.gira('Coluna', -.1, .3, 0, w); break;
      case 'dor': { const k = sv(0, .09, t) * (1 - sv(.3, .95, t)), u = sv(.06, .3, t) * (1 - sv(.55, .95, t)); this.gira('Coluna', -.42 * k + .5 * u, .3 * k, .16 * k, w); this.gira('Peito', -.2 * k + .2 * u, 0, 0, w); this.gira('Cabeca', -.4 * k + .35 * u, .2 * k, 0, w); this.gira('Braco_D', -.5 * k - .75 * u, 0, .55 * k, w); this.gira('Braco_E', -.5 * k - .75 * u, 0, -.55 * k, w); this.gira('Antebraco_D', -1.3 * (k + u) * .7, .3, 0, w); this.gira('Antebraco_E', -1.3 * (k + u) * .7, -.3, 0, w); this.gira('Coxa_E', -.55 * u, 0, 0, w); this.gira('Canela_E', .95 * u, 0, 0, w); this.gira('Coxa_D', -.3 * u, 0, 0, w); this.gira('Canela_D', .7 * u, 0, 0, w); baixa = .1 * u; break; }
      case 'caido': { const f = Math.min(sv(0, .95, t), this.k ?? 1), a = sv(0, .5, f), b = sv(.35, 1, f); tomba = b * 1.46; baixa = .34 * a * (1 - b) - .1 * b; this.gira('Coluna', .55 * a - .2 * b, .1 * b, 0, w); this.gira('Cabeca', .45 * a - .2 * b, 0, .25 * b, w); this.gira('Coxa_E', -.7 * a - .1 * b, 0, 0, w); this.gira('Canela_E', 1.35 * a - .3 * b, 0, 0, w); this.gira('Coxa_D', -.45 * a, 0, 0, w); this.gira('Canela_D', 1.2 * a - .5 * b, 0, 0, w); this.gira('Braco_D', -.7 * a - .5 * b, 0, .2, w); this.gira('Antebraco_D', -.7 * a, 0, 0, w); this.gira('Braco_E', -.5 * a - .9 * b, 0, -.1, w); this.gira('Antebraco_E', -.9 * a, 0, 0, w); break; }
      case 'joelhos': { const a = Math.min(sv(0, .8, t), this.k ?? 1); baixa = .37 * a; this.gira('Coluna', .62 * a, 0, .05 * a, w); this.gira('Peito', .2 * a, 0, 0, w); this.gira('Cabeca', .45 * a, 0, 0, w); this.gira('Coxa_E', -.12 * a, 0, 0, w); this.gira('Canela_E', 1.6 * a, 0, 0, w); this.gira('Coxa_D', -.3 * a, 0, 0, w); this.gira('Canela_D', 1.7 * a, 0, 0, w); this.gira('Braco_D', -.75 * a, 0, .1, w); this.gira('Antebraco_D', -.35 * a, 0, 0, w); this.gira('Braco_E', -.6 * a, 0, -.1, w); this.gira('Antebraco_E', -.8 * a, .4 * a, 0, w); break; }
      case 'chicote': { this.gira('Braco_D', -.2, 0, .1, w); break; }
    }
    tomba *= w; baixa *= w; this.modelo.rotation.z = tomba + this.incl; this.modelo.position.y = -baixa + Math.sin(tomba) * .13; this.modelo.position.x = Math.sin(tomba) * .55; if (tomba || baixa || Math.abs(this.incl) > 1e-3) this.obj.updateMatrixWorld(true); if (this.pega) for (const L of ['_D', '_E']) if (this.pega[L]) this.alcanca(L, this.pega[L], this.pega.w ?? 1);
    if (this.pose === 'ofega' && w > .02 && !this.carga) for (const L of ['_D', '_E']) { this.osso['Canela' + L].getWorldPosition(vC); vC.y += .1; vC.x += Math.sin(this.obj.rotation.y) * .07; vC.z += Math.cos(this.obj.rotation.y) * .07; this.alcanca(L, vC, w); }
    if (this.ferr) { // no corte segue a mao; fora dele vai ao lado da perna, lamina para a frente e para baixo, sem cruzar o corpo
      this.fw = (this.fw ?? 0) + ((this.pose === 'cortar' && !this.poseFim ? 1 : 0) - (this.fw ?? 0)) * (1 - Math.exp(-dt * 10)); this.obj.getWorldQuaternion(qB); qA.setFromUnitVectors(BAIXO, eixo.set(-.2, -.72, .66).normalize()); qB.multiply(qA); this.ferr.parent.getWorldQuaternion(qA).invert(); qA.multiply(qB); qC.setFromAxisAngle(eixo.set(1, 0, 0), 1.4); this.ferr.quaternion.copy(qA.slerp(qC, this.fw)); }
    if (this.saia) {
      if (this.barriga) { this.osso.Coluna.getWorldPosition(eixo); this.obj.worldToLocal(eixo); this.barriga.position.set(eixo.x, eixo.y + .05, eixo.z + .072); }
      this.obj.updateMatrixWorld(true); this.saia.anda(dt, this, baixa, Math.abs(tomba) > .3);
    }
  }
}
