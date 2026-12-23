import { useFrame } from '@react-three/fiber'
import { type ReactNode, useMemo, useRef } from 'react'
import * as THREE from 'three'
import { useApp } from '../store'
import {
  crossLine, glassPieces, halfWidth, HINGE_X, lampShapes, lengthLine, pillarPieces, shoulderGeometry, type Side, sideDecals,
  sideGeometry, sideOutline, sidePieces, topGeometry, topPoint, WHEEL_R, WHEEL_X, wrapGeometry,
  wrapOutline,
} from './bodyMath'
import { gaps, lines, mat } from './materials'

const SIDES: Side[] = [-1, 1]

/** Círculo sobre a pele do carro: vira o refletor do farol. */
const disc = (s: number, q: number, rs: number, rq: number): [number, number][] =>
  Array.from({ length: 24 }, (_, i) => [s + rs * Math.cos((i * Math.PI) / 12), q + rq * Math.sin((i * Math.PI) / 12)])

/** Toda a geometria da carroceria, calculada uma vez. */
function buildBody() {
  const side = (s: Side) => ({
    side: s,
    paint: [
      ...['frontSide', 'rearSide', 'rearDoor'].map((k) => sideGeometry(sidePieces[k], s)),
      shoulderGeometry(-1, 9.6, s),
      shoulderGeometry(9.6, 17.2, s, true),
      shoulderGeometry(17.2, 25, s),
    ],
    sill: sideGeometry(sidePieces.sill, s, 0.004),
    door: sideGeometry(sidePieces.frontDoor, s),
    doorInner: sideGeometry(sidePieces.frontDoor, s, 0.07),
    rearInner: sideGeometry(sidePieces.rearDoor, s, 0.07),
    glass: {
      quarterFront: sideGeometry(glassPieces.quarterFront, s, 0.008),
      front: sideGeometry(glassPieces.frontDoor, s, 0.012),
      rear: sideGeometry(glassPieces.rearDoor, s, 0.012),
      quarterRear: sideGeometry(glassPieces.quarterRear, s, 0.008),
    },
    pillars: Object.values(pillarPieces).map((p) => sideGeometry(p, s, 0.004)),
    headlight: wrapGeometry(lampShapes.head, s),
    tail: wrapGeometry(lampShapes.tail, s),
    fog: wrapGeometry(lampShapes.fog, s, 0.007),
    bulbs: [disc(4.88, 1.16, 0.26, 0.17), disc(4.84, 0.8, 0.22, 0.09)].map((d) => wrapGeometry(d, s, 0.008)),
    indicator: sideGeometry(sideDecals.indicator, s, -0.004, 0.03),
    handles: [sideGeometry(sideDecals.handleFront, s, -0.02, 0.04), sideGeometry(sideDecals.handleRear, s, -0.02, 0.04)],
  })
  const segments = (points: number[]) => {
    const g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.Float32BufferAttribute(points, 3))
    return g
  }
  const outlines = SIDES.flatMap((s) => [
    ...Object.entries(sidePieces).filter(([k]) => k !== 'frontDoor').flatMap(([, p]) => sideOutline(p, s)),
    ...Object.entries(glassPieces).filter(([k]) => k !== 'frontDoor').flatMap(([, p]) => sideOutline(p, s)),
    ...wrapOutline(lampShapes.head, s),
    ...wrapOutline(lampShapes.tail, s),
  ])
  const across = [0.6, 2.2, 10, 12, 18, 19, 21.7, 24].flatMap((s) => crossLine(s))
  const along = [-0.55, 0.55].flatMap((t) => [...lengthLine(t, 12, 18)])
  const hoodLines = [...crossLine(5.4), ...crossLine(9.2), ...lengthLine(-0.98, 5.4, 9.2), ...lengthLine(0.98, 5.4, 9.2), ...lengthLine(-0.6, 5.6, 9), ...lengthLine(0.6, 5.6, 9)]
  const panelGaps = SIDES.flatMap((s) => [
    ...sideOutline(sidePieces.rearDoor, s, 0.001),
    ...sideOutline(sidePieces.sill, s, 0.001),
  ])
  return {
    sides: SIDES.map(side),
    outlines: segments([...outlines, ...across, ...along]),
    doorLines: SIDES.map((s) => segments([...sideOutline(sidePieces.frontDoor, s), ...sideOutline(glassPieces.frontDoor, s)])),
    hoodLines: segments(hoodLines),
    gaps: segments([...panelGaps, ...crossLine(5.4, -1, 1, 0.001), ...crossLine(21.7, -1, 1, 0.001)]),
    top: {
      bumperF: topGeometry(-1, 5.4),
      hood: topGeometry(5.42, 9.2),
      cowl: topGeometry(9.2, 10, -1, 1, 0, 6),
      screen: topGeometry(10, 12, -1, 1, 0.001),
      roof: topGeometry(12, 18, -1, 1, 0, 40),
      rearGlass: topGeometry(18, 19, -1, 1, 0.001),
      tailgate: topGeometry(19, 21.68),
      bumperR: topGeometry(21.7, 25),
    },
    grille: topGeometry(4.35, 5.15, -0.64, 0.64, 0.003, 8, 24),
    intake: topGeometry(1.35, 2.75, -0.7, 0.7, 0.004, 8, 24),
    chrome: topGeometry(4.68, 4.78, -0.6, 0.6, 0.008, 2, 24),
    plateF: topGeometry(2.95, 3.75, -0.26, 0.26, 0.012, 4, 8),
    plateR: topGeometry(20.6, 21.25, -0.25, 0.25, 0.01, 4, 8),
    spoiler: topGeometry(17.2, 18.05, -0.96, 0.96, 0.022, 8, 24),
  }
}

function buildWheel() {
  const profile = [[0.2, -0.09], [0.27, -0.098], [0.292, -0.08], [0.3, -0.05], [0.3, 0.05], [0.292, 0.08], [0.27, 0.098], [0.2, 0.09]]
  const tyre = new THREE.LatheGeometry(profile.map(([r, y]) => new THREE.Vector2(r, y)), 48).rotateX(Math.PI / 2)
  const barrel = new THREE.LatheGeometry([[0.2, -0.085], [0.185, -0.06], [0.185, 0.05], [0.205, 0.092], [0.21, 0.09]].map(([r, y]) => new THREE.Vector2(r, y)), 48).rotateX(Math.PI / 2)
  const spoke = new THREE.Shape([[-0.034, 0.03], [-0.022, 0.19], [-0.006, 0.19], [-0.004, 0.07], [0.004, 0.07], [0.006, 0.19], [0.022, 0.19], [0.034, 0.03]].map(([x, y]) => new THREE.Vector2(x, y)))
  const spokes = new THREE.ExtrudeGeometry(spoke, { depth: 0.022, bevelEnabled: true, bevelSize: 0.004, bevelThickness: 0.005, bevelSegments: 2 })
  return { tyre, barrel, spokes }
}

function Wheel({ x, side, parts }: { x: number; side: Side; parts: ReturnType<typeof buildWheel> }) {
  const spin = useRef<THREE.Group>(null)
  useFrame((_, dt) => {
    if (spin.current) spin.current.rotation.z -= (useApp.getState().live.speed / 3.6 / WHEEL_R) * Math.min(dt, 0.05) * 0.6
  })
  return (
    <group position={[x, WHEEL_R, side * (halfWidth(x, 0.7) - 0.115)]}>
      <group ref={spin}>
        <mesh geometry={parts.tyre} material={mat.tyre} />
        <group rotation-y={side === 1 ? 0 : Math.PI}>
          <mesh geometry={parts.barrel} material={mat.rim} />
          {[0, 1, 2, 3, 4].map((i) => (
            <mesh key={i} geometry={parts.spokes} material={mat.rim} position-z={0.055} rotation-z={(i * Math.PI * 2) / 5} />
          ))}
          <mesh material={mat.rim} position-z={0.07} rotation-x={Math.PI / 2}>
            <cylinderGeometry args={[0.036, 0.042, 0.03, 24]} />
          </mesh>
        </group>
        <mesh material={mat.metal} rotation-x={Math.PI / 2}>
          <cylinderGeometry args={[0.13, 0.13, 0.02, 32]} />
        </mesh>
        <mesh material={mat.trim} rotation-x={Math.PI / 2} position-z={-side * 0.05}>
          <cylinderGeometry args={[0.205, 0.205, 0.01, 32]} />
        </mesh>
      </group>
    </group>
  )
}

/** Luz que acende por cima da lente, somando cor. */
function Glow({ geometry, color, on }: { geometry: THREE.BufferGeometry; color: string; on: boolean }) {
  const material = useMemo(
    () => new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4 }),
    [color],
  )
  useFrame((_, dt) => {
    material.opacity = THREE.MathUtils.damp(material.opacity, on ? 1 : 0, on ? 30 : 14, dt)
    material.visible = material.opacity > 0.01
  })
  return <mesh geometry={geometry} material={material} renderOrder={5} />
}

function Halo({ position, color, on, size = 0.9 }: { position: [number, number, number]; color: string; on: boolean; size?: number }) {
  const material = useMemo(() => {
    const canvas = document.createElement('canvas')
    canvas.width = canvas.height = 64
    const ctx = canvas.getContext('2d')!
    const g = ctx.createRadialGradient(32, 32, 0, 32, 32, 32)
    g.addColorStop(0, 'rgba(255,255,255,.95)')
    g.addColorStop(0.2, 'rgba(255,255,255,.4)')
    g.addColorStop(1, 'rgba(255,255,255,0)')
    ctx.fillStyle = g
    ctx.fillRect(0, 0, 64, 64)
    return new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(canvas), color, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false })
  }, [color])
  useFrame((_, dt) => {
    material.opacity = THREE.MathUtils.damp(material.opacity, on ? 0.85 : 0, 18, dt)
    material.visible = material.opacity > 0.01
  })
  return <sprite material={material} position={position} scale={size} renderOrder={6} />
}

const Box = ({ at, size, material, children, rotation }: { at: [number, number, number]; size: [number, number, number]; material: THREE.Material; children?: ReactNode; rotation?: [number, number, number] }) => (
  <mesh position={at} material={material} rotation={rotation}>
    <boxGeometry args={size} />
    {children}
  </mesh>
)

function Seat({ x, z, wide = 0.5 }: { x: number; z: number; wide?: number }) {
  const cushion = useMemo(() => new THREE.CapsuleGeometry(0.085, wide - 0.17, 6, 14).rotateX(Math.PI / 2), [wide])
  return (
    <group position={[x, 0, z]}>
      <mesh geometry={cushion} material={mat.seat} position={[0.12, 0.56, 0]} scale={[2.6, 0.95, 1]} rotation-z={0.08} />
      <mesh geometry={cushion} material={mat.seat} position={[-0.18, 0.84, 0]} scale={[0.85, 3.6, 1]} rotation-z={0.2} />
      <Box at={[-0.27, 1.21, 0]} size={[0.07, 0.15, 0.24]} material={mat.seat} rotation={[0, 0, 0.2]} />
      <Box at={[0.1, 0.4, 0]} size={[0.4, 0.14, wide * 0.7]} material={mat.trim} />
    </group>
  )
}

const FUSE_TONES = ['#d9262c', '#c79a62', '#d9262c', '#f2c91d', '#2f7fd6', '#c79a62', '#d9262c', '#e8ecf0']
/** Os 48 fusíveis em miniatura, atrás da tampa. */
function placeFuses(mesh: THREE.InstancedMesh | null) {
  if (!mesh) return
  for (let i = 0; i < 48; i++) {
    mesh.setMatrixAt(i, new THREE.Matrix4().makeTranslation(0.571, 0.873 - Math.floor(i / 12) * 0.032, -0.654 + (i % 12) * 0.0098))
    mesh.setColorAt(i, new THREE.Color(FUSE_TONES[(i * 5) % 8]))
  }
}

function Interior() {
  const cover = useRef<THREE.Group>(null)
  const dash = useMemo(() => {
    const shape = new THREE.Shape([[0.98, 0.98], [0.74, 1.05], [0.6, 1.01], [0.575, 0.92], [0.59, 0.74], [0.66, 0.58], [0.96, 0.5]].map(([x, y]) => new THREE.Vector2(x, y)))
    return new THREE.ExtrudeGeometry(shape, { depth: 1.36, bevelEnabled: false }).translate(0, 0, -0.68)
  }, [])
  useFrame((_, dt) => {
    const { view, step, modules, moduleId } = useApp.getState()
    const guide = modules.find((m) => m.id === moduleId)?.guide ?? []
    const at = guide.findIndex((g) => g.action === 'cover-open')
    const open = view === 'guide' && at >= 0 && step >= at
    if (cover.current) cover.current.rotation.z = THREE.MathUtils.damp(cover.current.rotation.z, open ? 1.9 : 0, 5, dt)
  })
  return (
    <group>
      <Box at={[-0.02, 0.27, 0]} size={[3.1, 0.05, 1.36]} material={mat.cabin} />
      <mesh geometry={dash} material={mat.cabin} />
      {/* Capa do painel de instrumentos e volante */}
      <Box at={[0.66, 1.04, -0.36]} size={[0.16, 0.09, 0.34]} material={mat.trim} />
      <group position={[0.46, 0.93, -0.36]} rotation-z={-0.42}>
        <mesh material={mat.trim} rotation-y={Math.PI / 2}>
          <torusGeometry args={[0.178, 0.016, 12, 40]} />
        </mesh>
        <Box at={[0.01, 0, 0]} size={[0.04, 0.09, 0.15]} material={mat.trim} />
        <Box at={[0.01, 0, 0]} size={[0.02, 0.028, 0.34]} material={mat.trim} />
        <Box at={[0.16, -0.01, 0]} size={[0.3, 0.07, 0.07]} material={mat.trim} />
      </group>
      {/* Rádio, saídas de ar e console */}
      <Box at={[0.585, 0.88, 0]} size={[0.03, 0.12, 0.24]} material={mat.gloss} />
      <Box at={[0.3, 0.42, 0]} size={[0.75, 0.24, 0.16]} material={mat.trim} />
      <mesh material={mat.gloss} position={[0.4, 0.66, 0]}>
        <sphereGeometry args={[0.032, 16, 12]} />
      </mesh>
      <mesh material={mat.metal} position={[0.4, 0.59, 0]}>
        <cylinderGeometry args={[0.007, 0.007, 0.13]} />
      </mesh>
      {/* Tampa dos fusíveis, na ponta esquerda do painel */}
      <Box at={[0.578, 0.825, -0.6]} size={[0.008, 0.13, 0.13]} material={mat.gloss} />
      <instancedMesh ref={placeFuses} args={[undefined, undefined, 48]}>
        <boxGeometry args={[0.012, 0.011, 0.0065]} />
        <meshStandardMaterial roughness={0.35} />
      </instancedMesh>
      <group ref={cover} position={[0.566, 0.75, -0.6]}>
        <Box at={[0, 0.075, 0]} size={[0.01, 0.15, 0.15]} material={mat.trim} />
      </group>
      {/* Forro ao lado dos pés */}
      {SIDES.map((s) => <Box key={s} at={[0.89, 0.62, s * 0.7]} size={[0.27, 0.72, 0.02]} material={mat.cabin} />)}
      <Seat x={0.02} z={-0.37} />
      <Seat x={0.02} z={0.37} />
      <Seat x={-0.86} z={0} wide={1.24} />
    </group>
  )
}

function EngineBay() {
  return (
    <group>
      <Box at={[1.42, 0.62, 0.08]} size={[0.3, 0.34, 0.5]} material={mat.metal} />
      <Box at={[1.4, 0.82, 0.08]} size={[0.24, 0.07, 0.44]} material={mat.trim} />
      <Box at={[1.42, 0.5, -0.32]} size={[0.28, 0.26, 0.26]} material={mat.metal} />
      <Box at={[1.86, 0.52, 0]} size={[0.04, 0.4, 0.9]} material={mat.trim} />
      <Box at={[1.52, 0.72, -0.5]} size={[0.24, 0.18, 0.17]} material={mat.trim} />
      <Box at={[1.52, 0.825, -0.5]} size={[0.24, 0.03, 0.17]} material={mat.cabin} />
      <Box at={[1.02, 0.66, 0]} size={[0.02, 0.62, 1.3]} material={mat.cabin} />
      <Box at={[-0.62, 0.36, 0.15]} size={[0.5, 0.15, 0.7]} material={mat.cabin} />
      <Box at={[-1.42, 0.44, 0]} size={[0.62, 0.4, 0.98]} material={mat.cabin} />
      {/* Forros internos: fecham as caixas de roda e o porta-malas */}
      {[WHEEL_X, -WHEEL_X].flatMap((x) =>
        SIDES.map((s) => (
          <mesh key={`${x}${s}`} material={mat.trim} position={[x, WHEEL_R, s * 0.645]} rotation-x={Math.PI / 2}>
            <cylinderGeometry args={[0.349, 0.349, 0.3, 32, 1, true, Math.PI / 2 - 0.05, Math.PI + 0.1]} />
          </mesh>
        )),
      )}
    </group>
  )
}

export function Car() {
  const body = useMemo(buildBody, [])
  const wheel = useMemo(buildWheel, [])
  const door = useRef<THREE.Group>(null)
  const hood = useRef<THREE.Group>(null)
  const panes = useRef<(THREE.Mesh | null)[]>([])
  const lights = useApp((s) => s.live)
  const hinge = useMemo(() => [HINGE_X, 0, -halfWidth(HINGE_X, 0.7)] as const, [])
  const hoodHinge = useMemo(() => topPoint(9.2, 0), [])

  useFrame((_, delta) => {
    const dt = Math.min(delta, 0.05)
    const { view, step, live, modules, moduleId } = useApp.getState()
    const guide = modules.find((m) => m.id === moduleId)?.guide ?? []
    const now = view === 'guide' ? guide[step] : undefined
    const doorAt = guide.findIndex((g) => g.action === 'door-open')
    const doorOpen = live.driverDoorOpen || view === 'code' || (view === 'guide' && doorAt >= 0 && step >= doorAt)
    const hoodOpen = Boolean(now && now.target[0] > 1)
    if (door.current) door.current.rotation.y = THREE.MathUtils.damp(door.current.rotation.y, doorOpen ? -1.2 : 0, 4, dt)
    if (hood.current) hood.current.rotation.z = THREE.MathUtils.damp(hood.current.rotation.z, hoodOpen ? 0.95 : 0, 4, dt)
    panes.current.forEach((mesh, i) => {
      if (mesh) mesh.position.y = THREE.MathUtils.damp(mesh.position.y, -0.41 * live.windows[i], 1.9, dt)
    })
  })

  const left = lights.indicators === 'left' || lights.indicators === 'both'
  const right = lights.indicators === 'right' || lights.indicators === 'both'

  return (
    <group>
      {body.sides.map((s, i) => {
        const doorParts = (
          <>
            <mesh geometry={s.door} material={mat.paint} />
            <mesh geometry={s.doorInner} material={mat.cabin} />
            <mesh geometry={s.handles[0]} material={mat.paint} />
            <mesh geometry={s.glass.front} material={mat.glass} ref={(m) => { panes.current[i] = m }} />
            <lineSegments geometry={body.doorLines[i]} material={lines} />
            <lineSegments geometry={body.doorLines[i]} material={gaps} />
            <group position={[0.72, 1.08, s.side * 0.89]}>
              <mesh material={mat.paint} scale={[0.62, 0.8, 1]} rotation-x={Math.PI / 2}>
                <capsuleGeometry args={[0.075, 0.07, 8, 20]} />
              </mesh>
              <Box at={[-0.01, -0.04, -s.side * 0.08]} size={[0.05, 0.04, 0.1]} material={mat.trim} />
            </group>
          </>
        )
        return (
          <group key={s.side}>
            {s.paint.map((g, k) => <mesh key={k} geometry={g} material={mat.paint} />)}
            <mesh geometry={s.sill} material={mat.trim} />
            <mesh geometry={s.rearInner} material={mat.cabin} />
            {s.pillars.map((g, k) => <mesh key={k} geometry={g} material={mat.gloss} />)}
            <mesh geometry={s.glass.quarterFront} material={mat.glass} />
            <mesh geometry={s.glass.quarterRear} material={mat.glass} />
            <mesh geometry={s.glass.rear} material={mat.glass} ref={(m) => { panes.current[2 + i] = m }} />
            <mesh geometry={s.handles[1]} material={mat.paint} />
            <mesh geometry={s.headlight} material={mat.lamp} />
            {s.bulbs.map((g, k) => <mesh key={k} geometry={g} material={mat.bulb} />)}
            <mesh geometry={s.tail} material={mat.tail} />
            <mesh geometry={s.fog} material={mat.lamp} />
            <Glow geometry={s.headlight} color="#fff6da" on={lights.lowBeam} />
            <Glow geometry={s.indicator} color="#ff9a1f" on={i === 0 ? left : right} />
            <Glow geometry={s.fog} color="#ff9a1f" on={i === 0 ? left : right} />
            <Glow geometry={s.tail} color="#ff8a10" on={i === 0 ? left : right} />
            <Halo position={[1.93, 0.73, s.side * 0.56]} color="#fff2cc" on={lights.lowBeam} size={1.1} />
            <Halo position={[1.86, 0.74, s.side * 0.68]} color="#ff9a1f" on={i === 0 ? left : right} />
            <Halo position={[-1.72, 0.92, s.side * 0.72]} color="#ff9a1f" on={i === 0 ? left : right} />
            {s.side === -1 ? (
              <group position={hinge as unknown as THREE.Vector3Tuple} ref={door}>
                <group position={[-hinge[0], 0, -hinge[2]]}>{doorParts}</group>
              </group>
            ) : doorParts}
            <Wheel x={WHEEL_X} side={s.side} parts={wheel} />
            <Wheel x={-WHEEL_X} side={s.side} parts={wheel} />
          </group>
        )
      })}

      <mesh geometry={body.top.bumperF} material={mat.paint} />
      <group position={hoodHinge} ref={hood}>
        <group position={hoodHinge.clone().negate()}>
          <mesh geometry={body.top.hood} material={mat.paint} />
          <lineSegments geometry={body.hoodLines} material={lines} />
        </group>
      </group>
      <mesh geometry={body.top.cowl} material={mat.trim} />
      <mesh geometry={body.top.screen} material={mat.glass} />
      <mesh geometry={body.top.roof} material={mat.paint} />
      <mesh geometry={body.spoiler} material={mat.paint} />
      <mesh geometry={body.top.rearGlass} material={mat.glass} />
      <mesh geometry={body.top.tailgate} material={mat.paint} />
      <mesh geometry={body.top.bumperR} material={mat.paint} />
      <mesh geometry={body.grille} material={mat.gloss} />
      <mesh geometry={body.chrome} material={mat.metal} />
      <mesh geometry={body.intake} material={mat.gloss} />
      <mesh geometry={body.plateF} material={mat.plate} />
      <mesh geometry={body.plateR} material={mat.plate} />
      <lineSegments geometry={body.outlines} material={lines} />
      <lineSegments geometry={body.gaps} material={gaps} />

      <Interior />
      <EngineBay />
      <Halo position={[0.12, 1.4, 0]} color="#ffe9b0" on={lights.interiorLight} size={1.5} />
      <Halo position={[1.86, 0.5, -0.34]} color="#ffd21f" on={lights.horn} size={1.2} />
    </group>
  )
}
