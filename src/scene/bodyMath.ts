import * as THREE from 'three'

/**
 * A carroceria é calculada, não importada de um arquivo. Tudo parte de duas medidas:
 * a silhueta do carro visto de lado e a meia largura em cada ponto dessa vista.
 * As peças laterais são recortes 2D projetados nessa superfície, então portas,
 * vidros e caixas de roda sempre se encaixam.
 *
 * Unidades em metros. x para a frente, y para cima, z para o lado do passageiro.
 */
type P2 = [number, number]

/** x, y, raio do canto e abaulado do centro. O primeiro ponto é o de número -1. */
const SILHOUETTE: [number, number, number, number][] = [
  [1.585, 0.2, 0.02, 0], // -1 embaixo do para-choque dianteiro
  [1.84, 0.2, 0.1, 0.03], // 0
  [1.955, 0.265, 0.16, 0.05],
  [2.0, 0.4, 0.22, 0.055],
  [2.01, 0.54, 0.24, 0.05],
  [1.985, 0.67, 0.24, 0.045],
  [1.93, 0.78, 0.2, 0.035], // 5 ponta do capô
  [1.82, 0.87, 0.14, 0.03],
  [1.55, 0.965, 0.1, 0.03],
  [1.25, 1.03, 0.085, 0.03],
  [1.03, 1.075, 0.07, 0.03], // 9 fim do capô
  [0.94, 1.115, 0.066, 0.035], // 10 base do para-brisa
  [0.62, 1.31, 0.066, 0.045],
  [0.3, 1.462, 0.07, 0.04], // 12 topo do para-brisa
  [0.14, 1.503, 0.076, 0.03],
  [-0.25, 1.54, 0.078, 0.025],
  [-0.75, 1.537, 0.078, 0.025],
  [-1.2, 1.503, 0.078, 0.025],
  [-1.5, 1.455, 0.078, 0.025], // 17 fim do teto
  [-1.585, 1.4, 0.078, 0.025], // 18 topo do vidro traseiro
  [-1.7, 1.08, 0.12, 0.03], // 19 base do vidro traseiro
  [-1.755, 0.95, 0.15, 0.035],
  [-1.785, 0.7, 0.17, 0.035],
  [-1.81, 0.58, 0.18, 0.04], // 22 para-choque traseiro
  [-1.812, 0.36, 0.16, 0.04],
  [-1.74, 0.21, 0.08, 0.03], // 24
  [-1.585, 0.2, 0.02, 0],
]

export const WHEEL_X = 1.2325
export const WHEEL_R = 0.3
const ARCH_R = 0.352
const SAMPLES = 520
const LAST = SILHOUETTE.length - 1

const curve = new THREE.CatmullRomCurve3(
  SILHOUETTE.map(([x, y]) => new THREE.Vector3(x, y, 0)),
  false,
  'centripetal',
)

interface Sample { x: number; y: number; nx: number; ny: number; r: number; crown: number }

/** `s` corre pelos pontos da silhueta: 9.5 fica no meio do caminho entre o 9 e o 10. */
function sampleAt(s: number): Sample {
  const u = THREE.MathUtils.clamp(s + 1, 0, LAST)
  const p = curve.getPoint(u / LAST)
  const a = curve.getPoint(Math.max(0, u - 0.08) / LAST)
  const b = curve.getPoint(Math.min(LAST, u + 0.08) / LAST)
  const length = Math.hypot(b.x - a.x, b.y - a.y)
  const i = Math.min(LAST - 1, Math.floor(u))
  const f = THREE.MathUtils.smoothstep(u - i, 0, 1)
  return {
    x: p.x,
    y: p.y,
    nx: (b.y - a.y) / length,
    ny: -(b.x - a.x) / length,
    r: THREE.MathUtils.lerp(SILHOUETTE[i][2], SILHOUETTE[i + 1][2], f),
    crown: THREE.MathUtils.lerp(SILHOUETTE[i][3], SILHOUETTE[i + 1][3], f),
  }
}

const samples = Array.from({ length: SAMPLES + 1 }, (_, i) => sampleAt((i / SAMPLES) * LAST - 1))

/** Largura do carro sem o arredondado das bordas. */
function baseWidth(x: number, y: number): number {
  let w = 0.822
  if (x > 0.8) w -= 0.15 * ((x - 0.8) / 1.21) ** 2.4
  if (x < -0.9) w -= 0.1 * ((-0.9 - x) / 0.92) ** 2.2
  if (y > 0.98) w -= 0.36 * (y - 0.98) ** 1.12 // os vidros inclinam para dentro
  if (y < 0.5) w -= 0.16 * (0.5 - y) ** 1.6
  w += 0.009 * Math.exp(-(((y - 0.87) / 0.045) ** 2)) // vinco na altura da maçaneta
  w -= 0.012 * Math.exp(-(((y - 0.47) / 0.09) ** 2))
  for (const cx of [WHEEL_X, -WHEEL_X]) {
    const d = Math.hypot(x - cx, y - WHEEL_R)
    w += 0.018 * Math.exp(-(((d - ARCH_R) / 0.05) ** 2))
  }
  return w
}

/** Meia largura já com a borda arredondada, para quem fica perto da silhueta. */
export function halfWidth(x: number, y: number): number {
  let best = Infinity
  let r = 0.1
  for (let i = 0; i < SAMPLES; i++) {
    const a = samples[i]
    const b = samples[i + 1]
    const dx = b.x - a.x
    const dy = b.y - a.y
    const f = THREE.MathUtils.clamp(((x - a.x) * dx + (y - a.y) * dy) / (dx * dx + dy * dy), 0, 1)
    const d = Math.hypot(a.x + dx * f - x, a.y + dy * f - y)
    if (d < best) {
      best = d
      r = a.r + (b.r - a.r) * f
    }
  }
  const w = baseWidth(x, y)
  return best >= r ? w : w - r * (1 - Math.sqrt(Math.max(0, 1 - (1 - best / r) ** 2)))
}

/** Ponto na faixa central (capô, teto, para-choques). `t` vai de -1, motorista, a 1. */
export function topPoint(s: number, t: number, lift = 0): THREE.Vector3 {
  const p = sampleAt(s)
  const edge = baseWidth(p.x, p.y) - p.r
  const out = p.crown * (1 - t * t) ** 1.5 + lift
  return new THREE.Vector3(p.x + p.nx * out, p.y + p.ny * out, t * edge)
}

/**
 * Anda na pele do carro do centro para a lateral, sem emenda:
 * q de 0 a 1 é a faixa central, de 1 a 2 é a borda arredondada e acima de 2 é a lateral.
 */
export function wrapPoint(s: number, q: number, side: Side, lift = 0): THREE.Vector3 {
  if (q <= 1) return topPoint(s, q * side, lift)
  const p = sampleAt(s)
  const angle = Math.max(0, 2 - q) * (Math.PI / 2)
  const depth = q <= 2 ? p.r * (1 - Math.sin(angle)) : p.r + (q - 2) * 0.3
  const x = p.x - p.nx * depth
  const y = p.y - p.ny * depth
  const z = baseWidth(x, y) - p.r * (1 - Math.cos(angle))
  const up = Math.sin(angle) * lift
  return new THREE.Vector3(x + p.nx * up, y + p.ny * up, side * (z + Math.cos(angle) * lift))
}

// Recortes vistos de lado ----------------------------------------------------

export const belt = (x: number) => 1.0 + (0.9 - x) * 0.03

/** Onde a lateral termina e a borda arredondada começa. */
const shoulderLine = (from: number, to: number, steps = 24): P2[] =>
  Array.from({ length: steps + 1 }, (_, i) => {
    const p = sampleAt(from + ((to - from) * i) / steps)
    return [p.x - p.nx * p.r, p.y - p.ny * p.r]
  })

/** Silhueta recuada: é a borda de cima dos vidros. */
const RAIL = 0.082
const rail = Array.from({ length: 121 }, (_, i): P2 => {
  const p = sampleAt(9.6 + (i / 120) * 8.4)
  return [p.x - p.nx * RAIL, p.y - p.ny * RAIL]
})
function railY(x: number): number {
  for (let i = 1; i < rail.length; i++) {
    const [ax, ay] = rail[i - 1]
    const [bx, by] = rail[i]
    if (x <= ax && x >= bx) return ay + ((ax - x) / (ax - bx || 1)) * (by - ay)
  }
  return rail[rail.length - 1][1]
}
/** Onde a coluna dianteira encontra a linha dos vidros. */
const pillarFoot = (() => {
  for (const [x, y] of rail) if (y >= belt(x)) return x
  return 0.85
})()

const railBetween = (from: number, to: number, steps = 24): P2[] =>
  Array.from({ length: steps + 1 }, (_, i) => {
    const x = from + ((to - from) * i) / steps
    return [x, railY(x)]
  })

const arch = (cx: number, from: number, to: number, steps = 22): P2[] =>
  Array.from({ length: steps + 1 }, (_, i) => {
    const a = THREE.MathUtils.degToRad(from + ((to - from) * i) / steps)
    return [cx + ARCH_R * Math.cos(a), WHEEL_R + ARCH_R * Math.sin(a)]
  })

const DOOR_FRONT = 0.76
const DOOR_MID = -0.26
const DOOR_BOTTOM = 0.3
const D_TOP = -1.36
const D_FOOT = -1.44

const pane = (x0: number, x1: number, top0 = x0, top1 = x1): P2[] => [
  [x0, belt(x0) + 0.006],
  ...railBetween(top0, top1),
  [x1, belt(x1) + 0.006],
]

export const HINGE_X = DOOR_FRONT

/** Todas as peças laterais. Cada uma é usada dos dois lados do carro. */
export const sidePieces: Record<string, P2[]> = {
  frontSide: [
    [DOOR_FRONT + 0.003, DOOR_BOTTOM],
    [DOOR_FRONT + 0.003, belt(DOOR_FRONT)],
    [pillarFoot, belt(pillarFoot)],
    ...shoulderLine(9.6, -1, 90),
    ...arch(WHEEL_X, -16.5, 180, 30),
  ],
  frontDoor: [
    [DOOR_FRONT - 0.003, DOOR_BOTTOM],
    [DOOR_FRONT - 0.003, belt(DOOR_FRONT)],
    [DOOR_MID + 0.003, belt(DOOR_MID)],
    [DOOR_MID + 0.003, DOOR_BOTTOM],
  ],
  rearDoor: [
    [DOOR_MID - 0.003, DOOR_BOTTOM],
    [DOOR_MID - 0.003, belt(DOOR_MID)],
    [-1.09, belt(-1.09)],
    [-1.075, 0.82],
    ...arch(-WHEEL_X, 52, 0, 12),
  ],
  rearSide: [
    [-1.096, belt(-1.09)],
    [-1.081, 0.82],
    ...arch(-WHEEL_X, 53, 196.5, 26),
    ...shoulderLine(25, 17.2, 70),
    [D_TOP, railY(D_TOP)],
    [D_FOOT, belt(D_FOOT)],
  ],
  sill: [
    [0.868, DOOR_BOTTOM - 0.004],
    [-0.868, DOOR_BOTTOM - 0.004],
    [-0.8, 0.205],
    [0.8, 0.205],
  ],
}

export const glassPieces: Record<string, P2[]> = {
  quarterFront: pane(pillarFoot, 0.7),
  frontDoor: pane(0.665, -0.225),
  rearDoor: pane(-0.295, -1.05),
  quarterRear: pane(-1.095, D_FOOT + 0.01, -1.095, D_TOP),
}
export const pillarPieces: Record<string, P2[]> = {
  a: pane(0.7, 0.665),
  b: pane(-0.225, -0.295),
  c: pane(-1.05, -1.095),
}

/** Faróis e lanternas dobram do centro para a lateral, em coordenadas (s, q). */
export const lampShapes: Record<string, P2[]> = {
  head: [[4.35, 0.62], [5.2, 0.6], [5.45, 1], [6.1, 1.55], [7.1, 2.0], [6.1, 2.12], [5.1, 2.0], [4.5, 1.5], [4.3, 1]],
  fog: [[1.6, 0.76], [2.5, 0.76], [2.5, 1.02], [1.6, 1.02]],
  tail: [[18.95, 0.94], [20, 0.86], [21.3, 0.84], [21.35, 1.4], [20.6, 1.9], [19.4, 2.05], [18.9, 1.8]],
}

/** Recortes decorativos na lateral. */
export const sideDecals: Record<string, P2[]> = {
  handleFront: [[-0.06, 0.9], [-0.21, 0.904], [-0.21, 0.875], [-0.06, 0.871]],
  handleRear: [[-0.86, 0.925], [-1.01, 0.929], [-1.01, 0.9], [-0.86, 0.896]],
  indicator: [[1.02, 0.79], [1.1, 0.79], [1.1, 0.765], [1.02, 0.765]],
}

// Geometria -------------------------------------------------------------------

/** Divide os triângulos até todas as arestas ficarem curtas. Vizinhos dividem igual. */
function tessellate(points: P2[], maxEdge: number): P2[][] {
  const contour = points.map(([x, y]) => new THREE.Vector2(x, y))
  const faces = THREE.ShapeUtils.triangulateShape(contour, [])
  let triangles: P2[][] = faces.map((f) => f.map((i) => points[i]))
  const middle = (a: P2, b: P2): P2 => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]
  for (let pass = 0; pass < 12; pass++) {
    let split = false
    triangles = triangles.flatMap(([a, b, c]) => {
      const edges = [
        [Math.hypot(a[0] - b[0], a[1] - b[1]), a, b, c],
        [Math.hypot(b[0] - c[0], b[1] - c[1]), b, c, a],
        [Math.hypot(c[0] - a[0], c[1] - a[1]), c, a, b],
      ] as [number, P2, P2, P2][]
      const [length, p, q, o] = edges.reduce((m, e) => (e[0] > m[0] ? e : m))
      if (length <= maxEdge) return [[a, b, c]]
      split = true
      const m = middle(p, q)
      return [[p, m, o], [m, q, o]]
    })
    if (!split) break
  }
  return triangles
}

export type Side = -1 | 1

/** Projeta um recorte na lateral do carro. `inset` empurra a peça para dentro. */
export function sideGeometry(points: P2[], side: Side, inset = 0, maxEdge = 0.05): THREE.BufferGeometry {
  const positions: number[] = []
  const normals: number[] = []
  const cache = new Map<string, [number, number, number, number]>()
  const project = ([x, y]: P2) => {
    const key = `${x.toFixed(5)},${y.toFixed(5)}`
    let hit = cache.get(key)
    if (!hit) {
      const e = 0.004
      const w = halfWidth(x, y)
      const n = new THREE.Vector3(
        -(halfWidth(x + e, y) - halfWidth(x - e, y)) / (2 * e),
        -(halfWidth(x, y + e) - halfWidth(x, y - e)) / (2 * e),
        1,
      ).normalize()
      hit = [w - inset, n.x, n.y, n.z]
      cache.set(key, hit)
    }
    return hit
  }
  for (const triangle of tessellate(points, maxEdge)) {
    const [a, b, c] = triangle
    const clockwise = (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]) < 0
    const order = clockwise === (side === 1) ? [a, c, b] : [a, b, c]
    for (const p of order) {
      const [w, nx, ny, nz] = project(p)
      positions.push(p[0], p[1], w * side)
      normals.push(nx, ny, nz * side)
    }
  }
  const geometry = new THREE.BufferGeometry()
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3))
  geometry.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3))
  return geometry
}

/** Borda arredondada entre a faixa central e a lateral. `rim` estende até os vidros. */
export function shoulderGeometry(from: number, to: number, side: Side, rim = false, rows = 80): THREE.BufferGeometry {
  const cols = 10
  return grid(rows, cols + (rim ? 1 : 0), side === -1, (i, j) => {
    const s = from + (to - from) * i
    const step = j * (cols + (rim ? 1 : 0))
    if (step <= cols) return wrapPoint(s, 1 + step / cols, side)
    return wrapPoint(s, 2 + Math.max(0, RAIL - sampleAt(s).r) / 0.3, side)
  })
}

/** Recorte desenhado sobre a pele do carro, em coordenadas (s, q) de `wrapPoint`. */
export function wrapGeometry(points: P2[], side: Side, lift = 0.004): THREE.BufferGeometry {
  const positions: number[] = []
  const normals: number[] = []
  const e = 0.02
  for (const triangle of tessellate(points, 0.12)) {
    for (const [s, q] of triangle) {
      const p = wrapPoint(s, q, side, lift)
      const ds = wrapPoint(s + e, q, side).sub(wrapPoint(s - e, q, side))
      const dq = wrapPoint(s, q + e, side).sub(wrapPoint(s, q - e, side))
      const n = ds.cross(dq).normalize().multiplyScalar(-side)
      positions.push(p.x, p.y, p.z)
      normals.push(n.x, n.y, n.z)
    }
  }
  const geometry = new THREE.BufferGeometry()
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3))
  geometry.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3))
  return geometry
}
export function wrapOutline(points: P2[], side: Side, lift = 0.006): number[] {
  const out: number[] = []
  points.forEach((a, i) => {
    const b = points[(i + 1) % points.length]
    for (let k = 0; k < 10; k++) {
      for (const f of [k / 10, (k + 1) / 10]) {
        out.push(...wrapPoint(a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f, side, lift).toArray())
      }
    }
  })
  return out
}

function grid(rows: number, cols: number, flip: boolean, at: (i: number, j: number) => THREE.Vector3): THREE.BufferGeometry {
  const positions: number[] = []
  const index: number[] = []
  for (let i = 0; i <= rows; i++) for (let j = 0; j <= cols; j++) positions.push(...at(i / rows, j / cols).toArray())
  const w = cols + 1
  for (let i = 0; i < rows; i++) {
    for (let j = 0; j < cols; j++) {
      const a = i * w + j
      if (flip) index.push(a, a + w, a + 1, a + 1, a + w, a + w + 1)
      else index.push(a, a + 1, a + w, a + 1, a + w + 1, a + w)
    }
  }
  const geometry = new THREE.BufferGeometry()
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3))
  geometry.setIndex(index)
  geometry.computeVertexNormals()
  return geometry
}

/** Faixa que atravessa o carro de um lado ao outro. */
export function topGeometry(from: number, to: number, t0 = -1, t1 = 1, lift = 0, rows = 26, cols = 26): THREE.BufferGeometry {
  return grid(rows, cols, false, (i, j) => topPoint(from + (to - from) * i, t0 + (t1 - t0) * j, lift))
}

/** Contorno de um recorte lateral, em pares de pontos para LineSegments. */
export function sideOutline(points: P2[], side: Side, lift = 0.003): number[] {
  const out: number[] = []
  const push = (p: P2) => out.push(p[0], p[1], (halfWidth(p[0], p[1]) + lift) * side)
  points.forEach((a, i) => {
    const b = points[(i + 1) % points.length]
    const steps = Math.max(1, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / 0.06))
    for (let k = 0; k < steps; k++) {
      push([a[0] + ((b[0] - a[0]) * k) / steps, a[1] + ((b[1] - a[1]) * k) / steps])
      push([a[0] + ((b[0] - a[0]) * (k + 1)) / steps, a[1] + ((b[1] - a[1]) * (k + 1)) / steps])
    }
  })
  return out
}

/** Linha que atravessa o carro em `s`, ou corre ao longo dele em `t`. */
export function crossLine(s: number, t0 = -1, t1 = 1, lift = 0.003): number[] {
  const out: number[] = []
  for (let i = 0; i < 24; i++) {
    out.push(...topPoint(s, t0 + ((t1 - t0) * i) / 24, lift).toArray())
    out.push(...topPoint(s, t0 + ((t1 - t0) * (i + 1)) / 24, lift).toArray())
  }
  return out
}
export function lengthLine(t: number, from: number, to: number, lift = 0.003): number[] {
  const out: number[] = []
  const steps = Math.ceil((to - from) * 6)
  for (let i = 0; i < steps; i++) {
    out.push(...topPoint(from + ((to - from) * i) / steps, t, lift).toArray())
    out.push(...topPoint(from + ((to - from) * (i + 1)) / steps, t, lift).toArray())
  }
  return out
}
