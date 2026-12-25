// Pessoas do jogo. Corpos, esqueleto e animacoes base: "Low Poly Characters" de Kayque Rotondo (CC0).
// Roupas repintadas para a epoca (tools/personagens.py); poses de trabalho feitas aqui, por cima do esqueleto.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { clone as clonar } from 'three/addons/utils/SkeletonUtils.js';

const corpos = {}, tex = {}; let clipes = {}, gente = null, quadrilBase = 1;
const buf = (b64) => Uint8Array.from(atob(b64), c => c.charCodeAt(0)).buffer;

export async function carregarGente(dados) {
  gente = dados.gente;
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

function saia(cor, h, grav) {
  const g = new THREE.CylinderGeometry(.162, .28, h, 16, 5, true); const p = g.attributes.position, c = [];
  const base = new THREE.Color(cor);
  for (let i = 0; i < p.count; i++) {
    const y = p.getY(i) / h + .5, a = Math.atan2(p.getZ(i), p.getX(i)), k = 1 + Math.sin(a * 7) * .06 * (1 - y);
    p.setX(i, p.getX(i) * k); p.setZ(i, p.getZ(i) * k * .95);
    const s = .62 + .38 * y + Math.sin(a * 7) * .07; c.push(base.r * s, base.g * s, base.b * s);
  }
  g.setAttribute('color', new THREE.Float32BufferAttribute(c, 3)); g.computeVertexNormals();
  const m = new THREE.Mesh(g, new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide })); m.castShadow = true;
  const t = new THREE.Mesh(new THREE.CircleGeometry(.16, 16), new THREE.MeshLambertMaterial({ color: base.multiplyScalar(.6) })); t.rotation.x = -Math.PI / 2; t.position.y = h / 2 - .015; m.add(t); return m;
}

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
    const hq = this.osso.Quadril.position.y / quadrilBase;
    for (const [n, c] of Object.entries(clipes)) {
      const k = c.clone(); k.tracks.forEach(t => { if (t.name === 'Quadril.position') t.values = t.values.map((v, i) => v * hq); });
      this.acoes[n] = this.mixer.clipAction(k);
    }
    if (SAIAS[quem]) {
      this.saia = saia(op.saia || SAIAS[quem], .72, op.gravida); this.obj.add(this.saia); this.gravida = op.gravida;
    }
    if (op.gravida) { const b = new THREE.Mesh(new THREE.SphereGeometry(.128, 14, 10), new THREE.MeshLambertMaterial({ color: 0xcdbf9d })); b.scale.set(1.02, 1.12, 1); b.castShadow = true; this.barriga = b; this.obj.add(b); }
    this.mao = new THREE.Group(); this.osso.Mao_D.add(this.mao);
    this.toca('parado', 0); this.mixer.update(Math.random() * 3);
  }
  toca(n, fade = .22) {
    if (this.atual === n) return; const a = this.acoes[n]; if (!a) return;
    a.reset().play(); if (this.atual && fade) a.crossFadeFrom(this.acoes[this.atual], fade, false); else if (this.atual) this.acoes[this.atual].stop();
    this.atual = n;
  }
  // gira um osso em torno de um eixo do proprio personagem (x: para a frente/tras, y, z)
  gira(nome, x, y, z, w) {
    const o = this.osso[nome]; if (!o || !w) return;
    o.parent.getWorldQuaternion(qA); this.obj.getWorldQuaternion(qB); qA.premultiply(qB.invert()); // pai no espaco do personagem
    const ang = Math.hypot(x, y, z) * w; if (!ang) return; eixo.set(x, y, z).normalize(); qC.setFromAxisAngle(eixo, ang);
    qB.copy(qA).invert().multiply(qC).multiply(qA); o.quaternion.premultiply(qB); o.updateMatrixWorld(true);
  }
  fazer(pose) { if (this.pose !== pose) { this.pose = pose || this.pose; if (!pose) this.poseFim = true; else { this.poseFim = false; this.poseT = 0; } } else if (pose) this.poseFim = false; }
  parar() { this.poseFim = true; }
  update(dt) {
    this.mixer.timeScale = this.vel; this.mixer.update(dt); this.obj.updateMatrixWorld(true);
    this.peso += ((this.pose && !this.poseFim ? 1 : 0) - this.peso) * Math.min(1, dt * 9); this.poseT += dt;
    const w = this.peso, t = this.poseT, s = Math.sin;
    if (w > .01) switch (this.pose) {
      case 'cortar': { const k = s(t * 9); this.gira('Coluna', .55 + .12 * k, .25 * k, 0, w); this.gira('Peito', .25, .3 * k, 0, w); this.gira('Braco_D', -.95 - .75 * k, .3, .2, w); this.gira('Antebraco_D', -.6 + .4 * k, 0, 0, w); this.gira('Braco_E', -1.1, 0, -.15, w); this.gira('Antebraco_E', -.5, 0, 0, w); break; }
      case 'colher': { const k = s(t * 8), j = s(t * 8 + 2.4); this.gira('Coluna', .34, .1 * k, 0, w); this.gira('Peito', .18, 0, 0, w); this.gira('Cabeca', .18, 0, 0, w); this.gira('Braco_D', -.95 - .22 * k, .15, .1, w); this.gira('Antebraco_D', -.75 + .35 * k, 0, 0, w); this.gira('Braco_E', -.95 - .22 * j, -.15, -.1, w); this.gira('Antebraco_E', -.75 + .35 * j, 0, 0, w); break; }
      case 'batear': { const k = s(t * 4), j = Math.cos(t * 4); this.gira('Coluna', .72, .06 * k, 0, w); this.gira('Peito', .32, 0, 0, w); this.gira('Cabeca', -.1, 0, 0, w); this.gira('Braco_D', -.75 - .1 * k, .12 * j, .12, w); this.gira('Antebraco_D', -.6, -.25, 0, w); this.gira('Braco_E', -.75 + .1 * k, .12 * j, -.12, w); this.gira('Antebraco_E', -.6, .25, 0, w); break; }
      case 'moenda': { const k = this.k || 0; this.gira('Coluna', .12 + .3 * k, 0, 0, w); this.gira('Braco_D', -1.05 - .35 * k, .1, 0, w); this.gira('Antebraco_D', -.55 + .5 * k, 0, 0, w); this.gira('Braco_E', -1.0 - .35 * k, -.1, 0, w); this.gira('Antebraco_E', -.55 + .5 * k, 0, 0, w); break; }
      case 'tambor': { const k = s(t * 9); this.gira('Coluna', .3, 0, 0, w); this.gira('Braco_D', -.7 - .25 * k, 0, .1, w); this.gira('Antebraco_D', -.9 + .3 * k, 0, 0, w); this.gira('Braco_E', -.7 + .25 * k, 0, -.1, w); this.gira('Antebraco_E', -.9 - .3 * k, 0, 0, w); break; }
      case 'dancar': { const k = s(t * 4.4); this.gira('Coluna', .16, .3 * k, .06 * k, w); this.gira('Braco_D', -.35 - .3 * k, 0, .45, w); this.gira('Braco_E', -.35 + .3 * k, 0, -.45, w); break; }
      case 'curvar': this.gira('Coluna', .5, 0, 0, w); this.gira('Cabeca', .3, 0, 0, w); break;
      case 'colo': this.gira('Braco_D', -.55, 0, -.2, w); this.gira('Antebraco_D', -1.15, -.5, 0, w); this.gira('Braco_E', -.55, 0, .2, w); this.gira('Antebraco_E', -1.15, .5, 0, w); this.gira('Cabeca', .28, .2, 0, w); break;
      case 'chicote': { this.gira('Braco_D', -.2, 0, .1, w); break; }
    }
    if (this.saia) {
      const q = this.osso.Quadril; q.getWorldPosition(eixo); this.obj.worldToLocal(eixo); const p = this.saia.position; p.set(eixo.x, eixo.y - .185, eixo.z);
      const pe = (n) => { this.osso[n].getWorldPosition(eixo); this.obj.worldToLocal(eixo); return eixo.z; };
      const a = pe('Pe_E'), b = pe('Pe_D'); this.saia.scale.z = 1 + Math.min(.5, Math.abs(a - b) * .85); this.saia.rotation.x = -(a + b) * .12;
      if (this.barriga) { this.osso.Coluna.getWorldPosition(eixo); this.obj.worldToLocal(eixo); this.barriga.position.set(eixo.x, eixo.y + .05, eixo.z + .072); }
    }
  }
}
