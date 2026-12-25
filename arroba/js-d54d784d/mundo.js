// Cenarios do jogo.
// Vento nas plantas e ruido do terreno copiados/adaptados de bl4tcz/wheat (MIT, (c) 2026 Bryant Caballero).
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

export const rng = (s) => () => { s |= 0; s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
const hash = (x, y) => { const n = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return n - Math.floor(n); };
export function ruido(x, y) {
  const xi = Math.floor(x), yi = Math.floor(y), xf = x - xi, yf = y - yi, u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf);
  return hash(xi, yi) * (1 - u) * (1 - v) + hash(xi + 1, yi) * u * (1 - v) + hash(xi, yi + 1) * (1 - u) * v + hash(xi + 1, yi + 1) * u * v;
}
const suave = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

// ---------- vento ----------
const tempo = { value: 0 }; export const visao = { perto: { value: 0 } }; // distancia da camera ate a personagem; 0 desliga
export const vento = {
  aplica(mat, forca, abre) {
    mat.onBeforeCompile = (sh) => {
      sh.uniforms.uT = tempo; sh.uniforms.uF = { value: forca };
      sh.vertexShader = 'uniform float uT;uniform float uF;\n' + sh.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
      #ifdef USE_INSTANCING
        vec3 anc = instanceMatrix[3].xyz;
      #else
        vec3 anc = modelMatrix[3].xyz;
      #endif
      float fase = anc.x*.31 + anc.z*.23;
      float bal = sin(uT*1.05+fase)*.7 + sin(uT*2.4+fase*1.7)*.3;
      float alt = max(transformed.y,0.); transformed.x += bal*uF*alt*alt; transformed.z += bal*.45*uF*alt*alt;`);
      if (abre) { // some em pontilhado dentro do cone entre a camera e a personagem
        sh.uniforms.uPerto = visao.perto; sh.vertexShader = 'varying vec3 vOlho;\n' + sh.vertexShader.replace('#include <project_vertex>', '#include <project_vertex>\nvOlho = mvPosition.xyz;');
        sh.fragmentShader = 'uniform float uPerto; varying vec3 vOlho;\n' + sh.fragmentShader.replace('#include <clipping_planes_fragment>', `#include <clipping_planes_fragment>
        float dz = -vOlho.z; if (uPerto > 0. && dz < uPerto - .25) { float raio = .42 + .5 * (1. - dz / uPerto); float k = smoothstep(raio * .6, raio * 1.35, length(vOlho.xy * vec2(1.25, .72)));
          k = max(k, smoothstep(uPerto - .9, uPerto - .25, dz)); k = min(k, smoothstep(.35, 1.1, dz) + .0); float gr = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(.06711056, .00583715)))); if (k < gr + .02) discard; }`);
      }
    };
    mat.customProgramCacheKey = () => 'vento' + forca + (abre ? 'a' : ''); return mat;
  },
  anda(t) { tempo.value = t; }
};

// ---------- pecas ----------
const C = new THREE.Color();
export function pinta(g, cor, var_ = 0, base = 0) { // cor por vertice, com sombra embutida perto do chao
  g = g.index ? g.toNonIndexed() : g; g.deleteAttribute('uv'); C.set(cor); const n = g.attributes.position.count, a = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) { const k = 1 + (hash(i * 1.7, n) - .5) * var_ - (base ? base * (1 - suave(0, 1.2, g.attributes.position.getY(i))) : 0); a[i * 3] = C.r * k; a[i * 3 + 1] = C.g * k; a[i * 3 + 2] = C.b * k; }
  g.setAttribute('color', new THREE.BufferAttribute(a, 3)); return g;
}
const mover = (g, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, s = 1) => { g.rotateX(rx); g.rotateY(ry); g.rotateZ(rz); if (s !== 1) g.scale(s, s, s); g.translate(x, y, z); return g; };
export const caixa = (w, h, d, cor, x = 0, y = 0, z = 0, ry = 0, rx = 0, rz = 0) => { const g = new THREE.BoxGeometry(w, h, d); g.rotateX(rx); g.rotateZ(rz); g.rotateY(ry); g.translate(x, y, z); return pinta(g, cor, .1); };
export const tubo = (r1, r2, h, cor, x = 0, y = 0, z = 0, n = 7, rx = 0, rz = 0) => { const g = new THREE.CylinderGeometry(r1, r2, h, n); g.rotateX(rx); g.rotateZ(rz); g.translate(x, y, z); return pinta(g, cor, .1); };
export const LAMB = new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide });
export function malha(pecas, sombra = true, mat = LAMB) { const m = new THREE.Mesh(mergeGeometries(pecas), mat); m.castShadow = sombra; m.receiveShadow = true; m.geometry.computeVertexNormals(); return m; }
function folha(comp, larg, curva, cor, n = 4) { // fita que nasce em 0, sobe e cai para +x
  const p = [], c = []; C.set(cor); const pt = (t) => [comp * t * (1 - .25 * t), comp * (.62 * t - curva * t * t), larg * Math.sin(Math.PI * (t * .86 + .1))];
  for (let i = 0; i < n; i++) { const a = pt(i / n), b = pt((i + 1) / n); for (const v of [[a[0], a[1], -a[2]], [b[0], b[1], -b[2]], [a[0], a[1], a[2]], [a[0], a[1], a[2]], [b[0], b[1], -b[2]], [b[0], b[1], b[2]]]) { p.push(...v); const k = .72 + .42 * v[0] / comp; c.push(C.r * k, C.g * k, C.b * k); } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(c, 3)); g.computeVertexNormals(); return g;
}

export function geoCana(sem = 1, n = 6, nf = 4) {
  const r = rng(sem), P = [];
  for (let i = 0; i < n; i++) { const a = r() * 6.28, d = .08 + r() * .22, h = 2 + r() * .7, x = Math.cos(a) * d, z = Math.sin(a) * d, inc = (r() - .5) * .16;
    P.push(tubo(.028, .034, h, i % 2 ? 0xa3a052 : 0x8d9a4a, x, h / 2, z, n < 6 ? 3 : 5, inc, inc));
    for (let k = 0; k < nf; k++) { const f = folha(1.1 + r() * .5, n < 6 ? .055 : .035, .75 + r() * .4, k % 2 ? 0x7e9c42 : 0x93a94e, n < 6 ? 2 : 4); P.push(mover(f, x, h * (.72 + k * .09), z, 0, r() * 6.28)); } }
  for (let k = 0; k < 4; k++) P.push(mover(folha(.7 + r() * .4, .03, .9, 0xb09c5e), 0, .3 + r() * .5, 0, 0, r() * 6.28));
  return mergeGeometries(P);
}
export function geoAlgodao(sem = 1, leve = false) {
  const r = rng(sem), P = [], cap = [];
  P.push(tubo(.014, .024, .95, 0x6e4a34, 0, .47, 0, leve ? 3 : 5));
  for (let i = 0; i < 8; i++) { const a = i * 2.4 + r(), h = .25 + i * .09, L = .42 - i * .025; if (!leve) { const g = new THREE.CylinderGeometry(.006, .011, L, 4, 1, true); g.translate(0, L / 2, 0); g.rotateZ(-1.05); g.rotateY(a); g.translate(0, h, 0); P.push(pinta(g, 0x6e4a34)); }
    const px = Math.cos(a) * L * .86, pz = -Math.sin(a) * L * .86, py = h + L * .5; if (i % 2 === 0 || i > 5) cap.push([px, py, pz]);
    for (let k = 0; k < (leve ? 1 : 3); k++) { const f = folha((.2 + r() * .08) * (leve ? 1.5 : 1), leve ? .1 : .062, .55, r() < .25 ? 0x8a6a3c : (k % 2 ? 0x5d7038 : 0x4f6632), 2); P.push(mover(f, px * (.4 + k * .25), h + L * .5 * (.4 + k * .25), pz * (.4 + k * .25), 0, a + (k - 1) * 1.3)); } }
  return { g: mergeGeometries(P), cap };
}
export const geoCapulhoLonge = () => { const g = new THREE.IcosahedronGeometry(.072, 0); g.translate(0, .015, 0); const q = pinta(g, 0xf3eddf, .05); lisa(q); return q; };
const lisa = (g) => { const p = g.attributes.position, n = g.attributes.normal; let x = 0, y = 0, z = 0; for (let i = 0; i < p.count; i++) { x += p.getX(i); y += p.getY(i); z += p.getZ(i); } x /= p.count; y /= p.count; z /= p.count; for (let i = 0; i < p.count; i++) { const a = p.getX(i) - x, b = p.getY(i) - y, c = p.getZ(i) - z, l = Math.hypot(a, b, c) || 1; n.setXYZ(i, a / l, b / l, c / l); } };
export function geoCapulho() {
  const P = []; for (let i = 0; i < 4; i++) { const a = i * 1.571, g = pinta(new THREE.IcosahedronGeometry(.05, 0), 0xf6f1e4, .06); lisa(g); g.scale(1, 1.05, 1); g.translate(Math.cos(a) * .032, .012 + (i % 2) * .008, Math.sin(a) * .032); P.push(g); }
  for (let i = 0; i < 4; i++) { const f = folha(.095, .018, .35, 0x6b4730, 2); P.push(mover(f, 0, -.035, 0, 0, i * 1.571 + .78)); }
  return mergeGeometries(P);
}
export function geoCafe(sem = 1, det = 2) {
  const r = rng(sem), P = [];
  for (const [y, s] of [[.42, .62], [.85, .6], [1.25, .47], [1.58, .3]]) { const g = new THREE.IcosahedronGeometry(s, det), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const k = .78 + .4 * hash(Math.round(p.getX(i) * 40) + sem, Math.round((p.getZ(i) + p.getY(i) * 3) * 40)); p.setXYZ(i, p.getX(i) * k, p.getY(i) * k * .7 + y, p.getZ(i) * k); } P.push(pinta(g, y > 1 ? 0x4c6b3a : 0x37532f, .28, .35)); }
  P.push(tubo(.03, .05, .4, 0x5a4030, 0, .2, 0, 5)); return mergeGeometries(P);
}
export function geoFrutos(sem = 1, n = 46) { const r = rng(sem), P = []; for (let i = 0; i < n; i++) { const a = r() * 6.28, y = .35 + r() * 1.2, d = (.64 - .26 * Math.abs(y - .75)) * (.86 + r() * .16); const g = new THREE.OctahedronGeometry(.032, 0); g.translate(Math.cos(a) * d, y, Math.sin(a) * d); P.push(pinta(g, r() < .8 ? 0xa3221c : 0xc4761f)); } return mergeGeometries(P); }
function geoCapim(sem) { const r = rng(sem), P = []; for (let i = 0; i < 7; i++) P.push(mover(folha(.28 + r() * .26, .014, .2 + r() * .4, 0xffffff, 2), (r() - .5) * .2, 0, (r() - .5) * .2, 0, r() * 6.28)); return mergeGeometries(P); }
export function geoPalmeira(sem = 1) { // babacu
  const r = rng(sem), P = [], h = 7 + r() * 3; P.push(tubo(.14, .2, h, 0x7a6a52, 0, h / 2, 0, 7));
  for (let i = 0; i < 15; i++) { const f = folha(3.2 + r(), .3, .35 + r() * .5, i % 2 ? 0x57743a : 0x6b8644, 6); P.push(mover(f, 0, h - .1, 0, 0, i * .84 + r() * .3)); } return mergeGeometries(P);
}
export function geoArvore(sem = 1, cor = 0x3e5a2c, det = 2) {
  const r = rng(sem), P = [], h = 1.5 + r() * .8; P.push(tubo(.09, .2, h + .6, 0x5f4a38, 0, (h + .6) / 2, 0, 6)); for (const a of [.6, 2.7, 4.6]) { const g = new THREE.CylinderGeometry(.04, .08, 1.3, 5); g.translate(0, .6, 0); g.rotateZ(.75); g.rotateY(a); g.translate(0, h - .3, 0); P.push(pinta(g, 0x5f4a38)); }
  for (let i = 0; i < 9; i++) { const s = .75 + r() * .65, g = new THREE.IcosahedronGeometry(s, det), p = g.attributes.position; for (let k = 0; k < p.count; k++) { const q = .8 + .34 * hash(Math.round(p.getX(k) * 11) + sem + i, Math.round((p.getZ(k) + p.getY(k)) * 11)); p.setXYZ(k, p.getX(k) * q, p.getY(k) * q * .66, p.getZ(k) * q); } const a = i * 2.4, d = i ? .5 + r() * 1.25 : 0; g.translate(Math.cos(a) * d, h + .35 + (1.6 - d) * .55 + r() * .4, Math.sin(a) * d); P.push(pinta(g, C.set(cor).multiplyScalar(.85 + r() * .45).getHex(), .22)); }
  return mergeGeometries(P);
}
export function casa(w, d, h, op = {}) { // casa de pau a pique ou pedra e cal, telhado de duas aguas
  const P = [], par = op.parede || 0xb99b74, tel = op.telha || 0x8c5238, a = Math.atan2(op.agua || 1.3, d / 2 + .5), L = Math.hypot(op.agua || 1.3, d / 2 + .5);
  P.push(caixa(w, h, d, par, 0, h / 2, 0)); const topo = new THREE.CylinderGeometry(.001, d / 2 / Math.SQRT1_2 * .5 * 1.42, op.agua || 1.3, 4, 1); topo.dispose();
  for (const s of [-1, 1]) P.push(caixa(w + .8, .1, L, tel, 0, h + (op.agua || 1.3) / 2 - .04, s * (d / 4 + .25), 0, s * a));
  for (let i = 0; i < 6; i++) for (const s of [-1, 1]) { const t = (i + .5) / 6, larg = d * (1 - t); P.push(caixa(.12, (op.agua || 1.3) / 6 + .02, larg, par, s * (w / 2 - .06), h + (op.agua || 1.3) * t, 0)); }
  const n = op.portas || 1; for (let i = 0; i < n; i++) { const x = (i - (n - 1) / 2) * (w / n); P.push(caixa(.95, 1.85, .08, op.porta || 0x2c2019, x, .93, d / 2 + .01)); }
  for (let i = 0; i < (op.janelas || 0); i++) { const x = (i - (op.janelas - 1) / 2) * (w / op.janelas); P.push(caixa(.9, 1.2, .08, op.janela || 0x3f5c6a, x, h * .62, d / 2 + .02), caixa(1.1, .1, .12, 0xe8dcc0, x, h * .62 + .66, d / 2 + .02)); }
  return malha(P);
}

let gt; const gota = () => { if (gt) return gt; const c = document.createElement('canvas'); c.width = c.height = 32; const x = c.getContext('2d'), g = x.createRadialGradient(16, 16, 0, 16, 16, 16); g.addColorStop(0, '#fff'); g.addColorStop(1, '#fff0'); x.fillStyle = g; x.fillRect(0, 0, 32, 32); return gt = new THREE.CanvasTexture(c); };
// ---------- ceu e luz ----------
export const HORAS = {
  aurora: { alto: 0x4d6d94, hor: 0xe9b487, sol: 0xffb877, fi: 2.1, amb: 0xc4b5b6, chao: 0x84705c, fa: 1.75, el: .14, neb: [16, 95] },
  manha: { alto: 0x5e95c4, hor: 0xe7dcc0, sol: 0xffe3b4, fi: 2.7, amb: 0xc6d2dc, chao: 0x8b7452, fa: 1.45, el: .55, neb: [30, 150] },
  dia: { alto: 0x4f8fc8, hor: 0xeee3c6, sol: 0xfff3d6, fi: 3.1, amb: 0xcfdbe4, chao: 0x9a8058, fa: 1.5, el: 1.15, neb: [34, 170] },
  tarde: { alto: 0x56749c, hor: 0xf0b06c, sol: 0xff9d4f, fi: 2.6, amb: 0xccb29f, chao: 0x8a6a50, fa: 1.7, el: .2, neb: [24, 130] },
  noite: { alto: 0x070d1c, hor: 0x1d2c44, sol: 0x8fb0e0, fi: 1.05, amb: 0x4a6290, chao: 0x20242c, fa: 1.6, el: .8, neb: [10, 62], est: 1 },
  serra: { alto: 0x8ba2ae, hor: 0xcfd6d2, sol: 0xf2eee0, fi: 1.25, amb: 0xc3ced2, chao: 0x6f6d5e, fa: 1.65, el: .6, neb: [8, 72] }
};
const mist = (a, b, t) => new THREE.Color(a).lerp(new THREE.Color(b), t);
const FR = new THREE.Frustum(), PM = new THREE.Matrix4();
// Plantacao grande: so vai para a placa de video o que aparece, e longe usa a versao leve.
class Campo {
  constructor(geo, mat, n, op) {
    this.n = n; this.base = new Float32Array(n * 16); this.cor = op.tons ? new Float32Array(n * 3) : null; this.vivo = new Uint8Array(n).fill(1); this.sujo = true; this.lon = op.lon || 16; this.max = op.max || 400; this.sombra = !!op.sombra;
    const cria = (g, som) => { const m = new THREE.InstancedMesh(g, mat, n); m.instanceMatrix.setUsage(THREE.DynamicDrawUsage); if (this.cor) { m.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(n * 3), 3); m.instanceColor.setUsage(THREE.DynamicDrawUsage); } m.frustumCulled = false; m.receiveShadow = true; m.castShadow = som; m.count = 0; m.campo = this; return m; };
    this.a = cria(geo, !!op.sombra); this.b = op.longe ? cria(op.longe, false) : null; geo.computeBoundingSphere(); this.raio = geo.boundingSphere.radius + geo.boundingSphere.center.length() * .5 + .4;
  }
  some(i) { this.vivo[i] = 0; this.sujo = true; }
  escolhe(cam, foco, perto) {
    const B = this.base, P = FR.planes, r = this.raio, cx = cam.position.x, cz = cam.position.z; let na = 0, nb = 0; const A = this.a, L = this.b || this.a, lo = this.lon * this.lon, mx = this.max * this.max;
    for (let i = 0; i < this.n; i++) {
      if (!this.vivo[i]) continue; const o = i * 16, x = B[o + 12], y = B[o + 13], z = B[o + 14], dx = x - cx, dz = z - cz, d = dx * dx + dz * dz; if (d > mx) continue;
      const fx = x - foco.x, fz = z - foco.z; let v = fx * fx + fz * fz < perto; if (!v) { v = true; for (let k = 0; k < 4; k++) { const p = P[k], n = p.normal; if (n.x * x + n.y * (y + r * .5) + n.z * z + p.constant < -r) { v = false; break; } } } if (!v) continue;
      const m = d > lo && this.b ? L : A, q = m === A ? na++ : nb++; m.instanceMatrix.array.set(B.subarray(o, o + 16), q * 16); if (this.cor) m.instanceColor.array.set(this.cor.subarray(i * 3, i * 3 + 3), q * 3);
    }
    const fim = (m, n) => { m.count = n; m.visible = n > 0; const t = m.instanceMatrix; t.clearUpdateRanges(); t.addUpdateRange(0, n * 16); t.needsUpdate = true; if (this.cor) { const c = m.instanceColor; c.clearUpdateRanges(); c.addUpdateRange(0, n * 3); c.needsUpdate = true; } }; fim(A, na); if (this.b) fim(L, nb); this.sujo = false;
  }
}
const vA = new THREE.Vector3(), vB = new THREE.Vector3(), vD = new THREE.Vector3();
export class Cena {
  constructor() {
    this.campos = []; this.ult = { p: new THREE.Vector3(1e9, 0, 0), q: new THREE.Quaternion(), f: 0, fov: 0 };
    this.s = new THREE.Scene(); this.t = 0; this.vivos = []; this.passo = [];
    this.uni = { alto: { value: new THREE.Color() }, hor: { value: new THREE.Color() }, sol: { value: new THREE.Color() }, dir: { value: new THREE.Vector3(0, 1, 0) }, est: { value: 0 } };
    this.ceu = new THREE.Mesh(new THREE.SphereGeometry(400, 24, 16), new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, fog: false, uniforms: this.uni,
      vertexShader: 'varying vec3 p;void main(){p=normalize(position);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
      fragmentShader: `varying vec3 p;uniform vec3 alto,hor,sol,dir;uniform float est;
        float h(vec3 q){return fract(sin(dot(q,vec3(12.98,78.2,37.7)))*43758.5);}
        void main(){vec3 n=normalize(p);float y=max(n.y,0.);vec3 c=mix(hor,alto,pow(smoothstep(0.,.62,y),.7));float d=max(dot(n,normalize(dir)),0.);
        c+=sol*(pow(d,900.)*1.4+pow(d,60.)*.28+pow(d,8.)*.13)*(1.-est*.55);vec3 q=floor(n*170.);float e=step(.9966,h(q))*est*smoothstep(.05,.3,y);c+=vec3(e)*(.35+.65*h(q+3.));gl_FragColor=vec4(c,1.);
        #include <colorspace_fragment>
        }` }));
    this.ceu.renderOrder = -10; this.ceu.frustumCulled = false; this.s.add(this.ceu);
    this.amb = new THREE.HemisphereLight(0xffffff, 0x777777, 1); this.s.add(this.amb);
    this.sol = new THREE.DirectionalLight(0xffffff, 1); this.sol.castShadow = true; this.sol.shadow.mapSize.set(2048, 2048); const k = this.sol.shadow.camera; k.left = k.bottom = -22; k.right = k.top = 22; k.near = 1; k.far = 90; this.sol.shadow.bias = -.0006; this.sol.shadow.normalBias = .04; this.s.add(this.sol, this.sol.target);
    this.s.fog = new THREE.Fog(0xffffff, 30, 150); this.az = .9; this.foco = new THREE.Vector3(); this.hora('dia');
  }
  hora(a, b = a, t = 0) {
    const A = HORAS[a], B = HORAS[b], l = (x, y) => x + (y - x) * t, u = this.uni;
    u.alto.value = mist(A.alto, B.alto, t); u.hor.value = mist(A.hor, B.hor, t); u.sol.value = mist(A.sol, B.sol, t); u.est.value = l(A.est || 0, B.est || 0);
    this.s.fog.color.copy(u.hor.value); this.s.fog.near = l(A.neb[0], B.neb[0]); this.s.fog.far = l(A.neb[1], B.neb[1]);
    this.sol.color.copy(u.sol.value); this.sol.intensity = l(A.fi, B.fi); this.amb.color = mist(A.amb, B.amb, t); this.amb.groundColor = mist(A.chao, B.chao, t); this.amb.intensity = l(A.fa, B.fa); this.el = l(A.el, B.el);
    const e = this.el; u.dir.value.set(Math.cos(this.az) * Math.cos(e), Math.sin(e), Math.sin(this.az) * Math.cos(e));
  }
  chao(op) { // op: tam, h(x,z), cor(x,z,h)
    this.h = op.h; const n = op.seg || 130, T = op.tam || 240, g = new THREE.PlaneGeometry(T, T, n, n); g.rotateX(-Math.PI / 2); const p = g.attributes.position, c = new Float32Array(p.count * 3);
    for (let i = 0; i < p.count; i++) { let x = p.getX(i), z = p.getZ(i); const e = (v) => Math.sign(v) * Math.pow(Math.abs(v) / (T / 2), 1.7) * T / 2; x = e(x); z = e(z); const y = op.h(x, z); p.setXYZ(i, x, y, z); C.set(op.cor(x, z, y)); const k = .86 + ruido(x * 1.3, z * 1.3) * .16 + ruido(x * .23, z * .23) * .14; c[i * 3] = C.r * k; c[i * 3 + 1] = C.g * k; c[i * 3 + 2] = C.b * k; }
    g.setAttribute('color', new THREE.BufferAttribute(c, 3)); g.computeVertexNormals(); const m = new THREE.Mesh(g, new THREE.MeshLambertMaterial({ vertexColors: true })); m.receiveShadow = true; this.s.add(m); return m;
  }
  muitos(geo, pos, op = {}) { // pos: [x,z,esc,rot]
    const mat = op.mat || new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide, color: op.cor || 0xffffff }); if (op.vento || op.abre) vento.aplica(mat, op.vento || 0, op.abre);
    if (pos.length > 150 && !op.fixo) { const k = new Campo(geo, mat, pos.length, op), M = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), v = new THREE.Vector3(), s = new THREE.Vector3(); pos.forEach((o, i) => { q.setFromEuler(e.set(0, o[3] || 0, 0)); v.set(o[0], this.h(o[0], o[1]) + (o[4] || 0), o[1]); s.setScalar(o[2] || 1); M.compose(v, q, s).toArray(k.base, i * 16); if (op.tons) C.set(0xffffff).multiplyScalar(.82 + hash(o[0] * 3, o[1] * 5) * .32).toArray(k.cor, i * 3); }); this.campos.push(k); this.s.add(k.a); if (k.b) this.s.add(k.b); return k.a; }
    const m = new THREE.InstancedMesh(geo, mat, pos.length), M = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), v = new THREE.Vector3(), s = new THREE.Vector3();
    pos.forEach((o, i) => { q.setFromEuler(e.set(0, o[3] || 0, 0)); v.set(o[0], this.h(o[0], o[1]) + (o[4] || 0), o[1]); s.setScalar(o[2] || 1); m.setMatrixAt(i, M.compose(v, q, s)); if (op.tons) m.setColorAt(i, C.set(0xffffff).multiplyScalar(.82 + hash(o[0] * 3, o[1] * 5) * .32)); });
    m.castShadow = !!op.sombra; m.receiveShadow = true; m.frustumCulled = false; this.s.add(m); return m;
  }
  antes(cam) { // logo antes de desenhar
    const u = this.ult; u.f++; const mexeu = u.p.distanceToSquared(cam.position) > .09 || Math.abs(u.q.dot(cam.quaternion)) < .99985 || u.fov !== cam.projectionMatrix.elements[0]; if (!mexeu && !this.campos.some(k => k.sujo)) return;
    u.p.copy(cam.position); u.q.copy(cam.quaternion); u.fov = cam.projectionMatrix.elements[0]; cam.updateMatrixWorld(); FR.setFromProjectionMatrix(PM.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse)); for (const k of this.campos) k.escolhe(cam, this.foco, k.a.castShadow ? 130 : 0);
  }
  some(m, i) { if (m.campo) { m.campo.some(i); return; } const M = new THREE.Matrix4().makeScale(0, 0, 0); M.setPosition(0, -50, 0); m.setMatrixAt(i, M); m.instanceMatrix.needsUpdate = true; }
  capim(n, area, livre, cor, sem = 3) { const r = rng(sem), P = []; for (let i = 0; i < n * 3 && P.length < n; i++) { const x = area[0] + r() * (area[1] - area[0]), z = area[2] + r() * (area[3] - area[2]); if (livre && !livre(x, z)) continue; P.push([x, z, .7 + r() * 1.1, r() * 6.28]); } return this.muitos(geoCapim(sem), P, { cor, vento: .5, tons: true }); }
  poe(o, x, z, ry = 0, dy = 0) { o.position.set(x, this.h(x, z) + dy, z); o.rotation.y = ry; this.s.add(o); return o; }
  fogo(x, z, esc = 1, luz = 14) {
    const G = new THREE.Group(), r = rng(9), P = []; for (let i = 0; i < 5; i++) { const g = new THREE.CylinderGeometry(.05, .06, .9, 5); g.rotateZ(1.25); g.rotateY(i * 1.256); g.translate(0, .14, 0); P.push(pinta(g, 0x3a2a20)); } G.add(malha(P));
    const L = []; for (let i = 0; i < 9; i++) { const m = new THREE.Mesh(new THREE.ConeGeometry(.13, .7, 5), new THREE.MeshBasicMaterial({ color: [0xffd27a, 0xff9a3c, 0xf0642a][i % 3], transparent: true, opacity: .85, depthWrite: false, blending: THREE.AdditiveBlending })); m.userData = { a: r() * 6.28, d: r() * .22, f: r() * 6 }; G.add(m); L.push(m); }
    const p = new THREE.PointLight(0xff8a3c, luz, 17, 1.6); p.position.y = 1.1; G.add(p); G.scale.setScalar(esc); this.poe(G, x, z);
    this.passo.push((dt, t) => { L.forEach((m, i) => { const u = m.userData, k = (t * 1.6 + u.f) % 1; m.position.set(Math.cos(u.a + t) * u.d * (1 - k), .2 + k * .85, Math.sin(u.a + t) * u.d * (1 - k)); m.scale.setScalar((1 - k) * 1.35 + .1); m.material.opacity = .8 * (1 - k); }); p.intensity = luz * (.85 + .22 * ruido(t * 7, 1)); }); return G;
  }
  poeira(cor, n = 60, area = 14, alt = 4, tam = .035, sobe = .08) { const r = rng(5), p = new Float32Array(n * 3); for (let i = 0; i < n; i++) { p[i * 3] = (r() - .5) * area; p[i * 3 + 1] = r() * alt; p[i * 3 + 2] = (r() - .5) * area; } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(p, 3)); const m = new THREE.Points(g, new THREE.PointsMaterial({ color: cor, size: tam * 1.5, map: gota(), transparent: true, opacity: .55, depthWrite: false })); m.frustumCulled = false; this.s.add(m); this.passo.push((dt, t) => { m.position.set(this.foco.x, this.foco.y, this.foco.z); for (let i = 0; i < n; i++) { p[i * 3] += Math.sin(t * .5 + i) * dt * .16; p[i * 3 + 1] += dt * sobe * (1 + (i % 3)); if (p[i * 3 + 1] > alt) p[i * 3 + 1] = 0; } g.attributes.position.needsUpdate = true; }); return m; }
  agua(x, z, w, d, y, cor = 0x5d7a78) {
    const g = new THREE.PlaneGeometry(w, d, 60, 60); g.rotateX(-Math.PI / 2); const m = new THREE.Mesh(g, new THREE.MeshPhongMaterial({ color: cor, transparent: true, opacity: .82, shininess: 70, specular: 0xb8c4c0, flatShading: true })); m.position.set(x, y, z); m.receiveShadow = true; this.s.add(m);
    const p = g.attributes.position; this.passo.push((dt, t) => { for (let i = 0; i < p.count; i++) p.setY(i, Math.sin(p.getX(i) * 1.7 + t * 1.6) * .022 + Math.sin(p.getZ(i) * 2.3 - t * 2.1 + p.getX(i)) * .02); p.needsUpdate = true; }); return m;
  }
  update(dt, cam) {
    this.t += dt; vento.anda(this.t); this.passo.forEach(f => f(dt, this.t)); this.nq = (this.nq || 0) + 1; cam.getWorldDirection(vA); const cx = cam.position.x, cz = cam.position.z;
    // quem esta longe ou atras da camera atualiza em quadros alternados, com o tempo somado: ninguem percebe e sobra folga
    this.vivos.forEach((v, i) => { const novo = v.dtA == null; v.dtA = (v.dtA || 0) + dt; const o = v.obj.position, dx = o.x - cx, dz = o.z - cz, d = dx * dx + dz * dz, tras = dx * vA.x + dz * vA.z < -1.5; const cada = v.principal || (d < 170 && !tras) ? 1 : tras && d > 30 ? 4 : d > 900 ? 3 : 2; if (cada > 1 && !novo && (this.nq + i) % cada) return; const t = v.dtA; v.dtA = 0; v.update(t); });
    this.ceu.position.copy(cam.position);
    // a sombra acompanha a pessoa de ponto em ponto do mapa (como no CSM do three.js): a borda nao treme enquanto ela anda
    const D = this.uni.dir.value, k = this.sol.shadow, tx = (k.camera.right - k.camera.left) / k.mapSize.x; vB.set(0, 1, 0).cross(D).normalize(); vD.copy(D).cross(vB).normalize(); const a = this.foco.dot(vB), b = this.foco.dot(vD); vA.copy(this.foco).addScaledVector(vB, Math.round(a / tx) * tx - a).addScaledVector(vD, Math.round(b / tx) * tx - b);
    this.sol.target.position.copy(vA); this.sol.position.copy(D).multiplyScalar(45).add(vA);
  }
  fim() { this.s.traverse(o => { if (o.isInstancedMesh) o.dispose(); if (o.geometry) o.geometry.dispose(); if (o.material && o.material !== LAMB && !o.isSkinnedMesh) [].concat(o.material).forEach(m => m.dispose()); }); }
}

// ---------- objetos de trabalho ----------
export function carroDeBoi() {
  const P = [caixa(2.6, .1, 1.3, 0x7d5a3a, 0, .95, 0), caixa(3.2, .12, .12, 0x6a4a30, 2.4, .9, 0)]; for (let i = -2; i <= 2; i++) for (const s of [-1, 1]) P.push(caixa(.07, .8, .07, 0x6a4a30, i * .55, 1.35, s * .62));
  for (const s of [-1, 1]) P.push(tubo(.62, .62, .1, 0x5f4229, 0, .62, s * .78, 14, Math.PI / 2)); P.push(tubo(.06, .06, 1.7, 0x4b3422, 0, .62, 0, 6, Math.PI / 2)); return malha(P);
}
export function boi(cor = 0xb9a78c) { const P = [caixa(1.5, .8, .6, cor, 0, 1.1, 0), caixa(.5, .5, .42, cor, .98, 1.35, 0), caixa(.3, .26, .3, 0x8b7a64, 1.28, 1.22, 0), tubo(.02, .05, .5, 0xe8dfc8, 1, 1.72, .3, 5, .5), tubo(.02, .05, .5, 0xe8dfc8, 1, 1.72, -.3, 5, -.5)]; for (const x of [-.55, .55]) for (const z of [-.2, .2]) P.push(caixa(.16, .75, .16, cor, x, .37, z)); P.push(caixa(.06, .7, .06, cor, -.8, 1.05, 0)); return malha(P); }
export function cesto(cor = 0xa8834f, cheio) { const P = []; const g = new THREE.CylinderGeometry(.3, .2, .34, 12, 1, true); g.translate(0, .17, 0); P.push(pinta(g, cor, .25)); const f = new THREE.CircleGeometry(.2, 12); f.rotateX(-Math.PI / 2); f.translate(0, .02, 0); P.push(pinta(f, cor)); const b = new THREE.TorusGeometry(.3, .025, 5, 14); b.rotateX(Math.PI / 2); b.translate(0, .34, 0); P.push(pinta(b, 0x8a683c)); if (cheio) { const d = new THREE.SphereGeometry(.27, 10, 5, 0, 6.29, 0, 1.4); d.scale(1, .55, 1); d.translate(0, .29, 0); P.push(pinta(d, cheio, .25)); } return malha(P); }
export function tambor(h = .9) { return malha([tubo(.24, .19, h, 0x6b4428, 0, h / 2, 0, 12), tubo(.245, .245, .04, 0xd9c49a, 0, h, 0, 12), tubo(.255, .255, .05, 0x3f2a1a, 0, h - .1, 0, 12)]); }
export function balanca() { return malha([tubo(.06, .07, 2.6, 0x5f4632, -1, 1.3, 0, 6), tubo(.06, .07, 2.6, 0x5f4632, 1, 1.3, 0, 6), caixa(2.4, .12, .12, 0x5f4632, 0, 2.6, 0), caixa(1.6, .05, .05, 0x3a3734, 0, 2.1, 0), caixa(.03, .5, .03, 0x3a3734, 0, 2.35, 0), caixa(.02, .7, .02, 0x3a3734, -.75, 1.75, 0), tubo(.1, .12, .22, 0x2f2d2b, .7, 1.95, 0, 8)]); }
export function moenda() { // tres eixos em pe, como nas gravuras do seculo XVIII
  const G = new THREE.Group(), E = []; for (const x of [-.62, 0, .62]) { const P = [tubo(.29, .29, 1.2, 0x7a5a3a, 0, 1.15, 0, 16)]; for (const y of [.62, 1.0, 1.36, 1.7]) P.push(tubo(.3, .3, .07, 0x3f3b38, 0, y, 0, 16)); for (let i = 0; i < 12; i++) { const a = i / 12 * 6.283; P.push(caixa(.07, .1, .09, 0x4b3422, Math.cos(a) * .31, 1.86, Math.sin(a) * .31, -a)); } const m = malha(P); m.position.x = x; G.add(m); E.push(m); }
  G.add(malha([caixa(2.6, .35, 1.1, 0x5a4029, 0, .3, 0), caixa(.24, 3, .3, 0x5a4029, -1.25, 1.5, 0), caixa(.24, 3, .3, 0x5a4029, 1.25, 1.5, 0), caixa(2.8, .26, .34, 0x5a4029, 0, 2.6, 0), tubo(.09, .09, 1, 0x5a4029, 0, 2.2, 0, 8)])); G.userData.eixos = E; return G;
}
export function facao() { const m = malha([caixa(.05, .5, .015, 0x9a9a96, 0, -.35, 0), caixa(.045, .16, .035, 0x3a281c, 0, 0, 0)]); return m; }
export function bateia(ouro) { const g = new THREE.ConeGeometry(.34, .12, 18, 1, true); g.rotateX(Math.PI); g.translate(0, .06, 0); const P = [pinta(g, 0x6b4a2e, .15)]; const a = new THREE.CircleGeometry(.24, 14); a.rotateX(-Math.PI / 2); a.translate(0, .085, 0); P.push(pinta(a, 0x8c7a5c, .2)); return malha(P); }
