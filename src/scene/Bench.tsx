import { Html } from '@react-three/drei'
import { useFrame } from '@react-three/fiber'
import { useMemo, useRef } from 'react'
import * as THREE from 'three'
import type { ModuleConnector } from '../cars/types'
import { useApp, useModule } from '../store'
import { mat } from './materials'

const W = 2.3
const D = 1.65

/** Etiqueta com o número da peça, desenhada em um canvas. */
function label(lines: string[]) {
  const canvas = document.createElement('canvas')
  canvas.width = 640
  canvas.height = 320
  const ctx = canvas.getContext('2d')!
  ctx.fillStyle = '#eef0ee'
  ctx.fillRect(0, 0, 640, 320)
  ctx.fillStyle = '#14161a'
  ctx.font = '700 58px "Barlow Condensed", sans-serif'
  ctx.fillText(lines[0], 32, 78)
  ctx.font = '500 38px "Barlow", sans-serif'
  lines.slice(1).forEach((l, i) => ctx.fillText(l, 32, 134 + i * 48))
  let x = 32
  let seed = 7
  while (x < 600) {
    seed = (seed * 16807) % 2147483647
    const w = 2 + (seed % 4) * 2
    ctx.fillRect(x, 246, w, 46)
    x += w + 3 + (seed % 3) * 2
  }
  const texture = new THREE.CanvasTexture(canvas)
  texture.colorSpace = THREE.SRGBColorSpace
  texture.anisotropy = 4
  return texture
}

function rounded(w: number, d: number, h: number, r = 0.08, hollow = false) {
  const outline = (x: number, y: number, radius: number) => {
    const s = new THREE.Shape()
    s.moveTo(-x + radius, -y)
    s.lineTo(x - radius, -y).quadraticCurveTo(x, -y, x, -y + radius)
    s.lineTo(x, y - radius).quadraticCurveTo(x, y, x - radius, y)
    s.lineTo(-x + radius, y).quadraticCurveTo(-x, y, -x, y - radius)
    s.lineTo(-x, -y + radius).quadraticCurveTo(-x, -y, -x + radius, -y)
    return s
  }
  const shape = outline(w / 2, d / 2, r)
  if (hollow) shape.holes.push(outline(w / 2 - 0.05, d / 2 - 0.05, r * 0.7))
  return new THREE.ExtrudeGeometry(shape, { depth: h, bevelEnabled: true, bevelSize: 0.012, bevelThickness: 0.012, bevelSegments: 3, curveSegments: 8 }).rotateX(-Math.PI / 2)
}

/** Conector com a quantidade certa de pinos, em fileiras. */
function Connector({ item, width, x }: { item: ModuleConnector; width: number; x: number }) {
  const pins = useRef<THREE.InstancedMesh>(null)
  const rows = item.pins > 60 ? 4 : item.pins > 20 ? 3 : 2
  const matrices = useMemo(() => {
    const cols = Math.ceil(item.pins / rows)
    return Array.from({ length: item.pins }, (_, i) => {
      const c = i % cols
      const r = Math.floor(i / cols)
      return new THREE.Matrix4().makeTranslation((c - (cols - 1) / 2) * ((width - 0.12) / Math.max(1, cols - 1)), 0.07 + r * (0.24 / Math.max(1, rows - 1)), 0)
    })
  }, [item.pins, rows, width])
  const setup = (mesh: THREE.InstancedMesh | null) => {
    pins.current = mesh
    if (!mesh) return
    matrices.forEach((m, i) => mesh.setMatrixAt(i, m))
    mesh.instanceMatrix.needsUpdate = true
  }
  const shell = useMemo(() => {
    const s = new THREE.Shape([[-width / 2, 0], [width / 2, 0], [width / 2, 0.38], [-width / 2, 0.38]].map(([a, b]) => new THREE.Vector2(a, b)))
    const h = new THREE.Path([[-width / 2 + 0.03, 0.03], [-width / 2 + 0.03, 0.35], [width / 2 - 0.03, 0.35], [width / 2 - 0.03, 0.03]].map(([a, b]) => new THREE.Vector2(a, b)))
    s.holes.push(h)
    return new THREE.ExtrudeGeometry(s, { depth: 0.3, bevelEnabled: false })
  }, [width])
  return (
    <group position={[x, 0.05, D / 2 - 0.1]}>
      <mesh geometry={shell} material={mat.case} />
      <mesh position={[0, 0.19, 0.02]} material={mat.chip}><boxGeometry args={[width - 0.04, 0.34, 0.04]} /></mesh>
      <instancedMesh key={item.pins} ref={setup} args={[undefined, undefined, item.pins]} material={mat.gold} position-z={0.12}>
        <boxGeometry args={[0.018, 0.018, 0.2]} />
      </instancedMesh>
    </group>
  )
}

function Chip({ at, size, legs = 8 }: { at: [number, number]; size: [number, number]; legs?: number }) {
  const [w, d] = size
  const pins = useMemo(() => Array.from({ length: legs }, (_, i) => ((i + 0.5) / legs - 0.5) * d * 0.92), [legs, d])
  return (
    <group position={[at[0], 0.055, at[1]]}>
      <mesh material={mat.chip}><boxGeometry args={[w, 0.06, d]} /></mesh>
      {pins.map((z) => <mesh key={z} material={mat.silver} position={[0, -0.018, z]}><boxGeometry args={[w + 0.08, 0.012, 0.016]} /></mesh>)}
    </group>
  )
}

function Board() {
  const traces = useMemo(() => {
    const points: number[] = []
    let seed = 11
    const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647
    for (let i = 0; i < 90; i++) {
      let x = (rnd() - 0.5) * (W - 0.4)
      let z = (rnd() - 0.5) * (D - 0.4)
      for (let k = 0; k < 3; k++) {
        const nx = THREE.MathUtils.clamp(x + (k % 2 ? 0 : (rnd() - 0.5) * 0.7), -W / 2 + 0.14, W / 2 - 0.14)
        const nz = THREE.MathUtils.clamp(z + (k % 2 ? (rnd() - 0.5) * 0.6 : 0), -D / 2 + 0.14, D / 2 - 0.14)
        points.push(x, 0.028, z, nx, 0.028, nz)
        x = nx
        z = nz
      }
    }
    const g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.Float32BufferAttribute(points, 3))
    return g
  }, [])
  const parts = useMemo(() => {
    let seed = 5
    const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647
    return Array.from({ length: 46 }, () => ({ x: -0.95 + rnd() * 1.1, z: -0.68 + rnd() * 1.0, r: rnd() > 0.5 }))
      .filter((p) => !(Math.abs(p.x + 0.42) < 0.32 && Math.abs(p.z + 0.12) < 0.32))
  }, [])
  return (
    <group>
      <mesh material={mat.board}><boxGeometry args={[W - 0.16, 0.05, D - 0.16]} /></mesh>
      <lineSegments geometry={traces}><lineBasicMaterial color="#4fc293" transparent opacity={0.55} /></lineSegments>
      <Chip at={[-0.42, -0.12]} size={[0.44, 0.44]} legs={14} />
      <Chip at={[-0.86, 0.18]} size={[0.16, 0.24]} legs={4} />
      <Chip at={[0.05, 0.3]} size={[0.18, 0.3]} legs={6} />
      <mesh position={[-0.42, 0.06, -0.55]} material={mat.silver}><boxGeometry args={[0.24, 0.07, 0.1]} /></mesh>
      {parts.map((p, i) => (
        <mesh key={i} position={[p.x, 0.04, p.z]} rotation-y={p.r ? Math.PI / 2 : 0} material={i % 3 ? mat.tan : mat.chip}>
          <boxGeometry args={[0.055, 0.03, 0.028]} />
        </mesh>
      ))}
      {[0, 1, 2, 3].map((i) => (
        <mesh key={i} position={[0.44 + (i % 2) * 0.36, 0.17, -0.48 + Math.floor(i / 2) * 0.36]} material={mat.case}>
          <boxGeometry args={[0.3, 0.29, 0.3]} />
        </mesh>
      ))}
      {[0, 1].map((i) => (
        <mesh key={i} position={[0.42 + i * 0.3, 0.13, 0.33]} material={mat.silver}><cylinderGeometry args={[0.1, 0.1, 0.22, 28]} /></mesh>
      ))}
    </group>
  )
}

const Tag = ({ at, show, children }: { at: [number, number, number]; show: boolean; children: string }) => (
  <Html position={at} center zIndexRange={[5, 0]} style={{ pointerEvents: 'none' }}>
    <span className={show ? 'tag show' : 'tag'}>{children}</span>
  </Html>
)

/** O módulo na bancada. O controle da tela abre a caixa camada por camada. */
export function Bench() {
  const module = useModule()
  const exploded = useApp((s) => s.exploded)
  const lid = useRef<THREE.Group>(null)
  const board = useRef<THREE.Group>(null)
  const root = useRef<THREE.Group>(null)
  const shapes = useMemo(() => ({ base: rounded(W, D, 0.05), wall: rounded(W, D, 0.3, 0.08, true), lid: rounded(W, D, 0.06) }), [])
  const sticker = useMemo(
    () => label([module.partNumber ?? module.code, module.name, `${module.maker ? `${module.maker}, ` : ''}12 V, endereço ${module.address}`]),
    [module],
  )
  const connectors = module.connectors.length ? module.connectors : [{ id: 'sem dado', pins: 24, label: '' }]
  const total = connectors.reduce((n, c) => n + Math.sqrt(c.pins), 0)
  let cursor = -(W - 0.3) / 2
  const placed = connectors.map((item) => {
    const width = Math.min(1.1, ((W - 0.3) * Math.sqrt(item.pins)) / total - 0.06)
    const slot = ((W - 0.3) * Math.sqrt(item.pins)) / total
    const x = cursor + slot / 2
    cursor += slot
    return { item, width, x }
  })

  useFrame((_, delta) => {
    const dt = Math.min(delta, 0.05)
    const e = useApp.getState().exploded
    if (lid.current) {
      lid.current.position.y = THREE.MathUtils.damp(lid.current.position.y, 0.42 + e * 1.05, 4, dt)
      lid.current.rotation.x = THREE.MathUtils.damp(lid.current.rotation.x, e * -0.16, 4, dt)
    }
    if (board.current) board.current.position.y = THREE.MathUtils.damp(board.current.position.y, 0.1 + e * 0.46, 4, dt)
    if (root.current) root.current.position.y = 0
  })
  const open = exploded > 0.5
  return (
    <group ref={root}>
      <mesh geometry={shapes.base} material={mat.case} />
      <mesh geometry={shapes.wall} material={mat.case} position-y={0.06} />
      {placed.map((p) => (
        <group key={p.item.id}>
          <Connector {...p} />
          {module.connectors.length > 0 && <Tag at={[p.x, 0.02, D / 2 + 0.38]} show>{`${p.item.id}, ${p.item.pins} pinos`}</Tag>}
        </group>
      ))}
      <group ref={board} position-y={0.1}>
        <Board />
        <Tag at={[-0.42, 0.3, -0.12]} show={open}>Processador e memória</Tag>
        <Tag at={[0.62, 0.5, -0.3]} show={open}>Relés e potência</Tag>
      </group>
      <group ref={lid} position-y={0.42}>
        <mesh geometry={shapes.lid} material={mat.case} />
        <mesh position={[-0.28, 0.078, 0.1]} rotation-x={-Math.PI / 2}>
          <planeGeometry args={[1.3, 0.65]} />
          <meshStandardMaterial map={sticker} roughness={0.6} />
        </mesh>
      </group>
    </group>
  )
}
