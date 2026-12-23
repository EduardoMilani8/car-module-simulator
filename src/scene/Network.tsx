import { Html } from '@react-three/drei'
import { type ThreeEvent, useFrame } from '@react-three/fiber'
import { useMemo, useRef } from 'react'
import * as THREE from 'three'
import type { Bus, CarModule, Vec3 } from '../cars/types'
import { P } from '../cars/vw-fox-2013/modules'
import { useApp } from '../store'
import { mat, time, xray } from './materials'

export const busColor: Record<Bus, string> = { tracao: '#ff8d7a', conforto: '#8ff0d0', direto: '#ffffff' }

const wireShader = {
  vertex: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
  fragment: `
    varying vec2 vUv; uniform float uTime; uniform float uXray; uniform float uOn; uniform float uFlow; uniform vec3 uColor;
    void main(){
      float p = fract(vUv.x * 3.0 - uTime * 0.55 * uFlow);
      float pulse = smoothstep(0.75, 1.0, p);
      float a = (0.22 + 0.5 * uOn + pulse * uOn) * uXray;
      gl_FragColor = vec4(mix(uColor, vec3(1.0), pulse * 0.6 * uOn), a);
    }`,
}

/** Caminho do fio: segue painel, soleira e longarina, como um chicote de verdade. */
function route(from: Vec3, to: Vec3): THREE.Vector3[] {
  const v = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z)
  const points = [v(...from)]
  const side = to[2] < -0.05 ? -1 : 1
  const crossing = Math.abs(to[2] - from[2]) > 0.5
  if (crossing && to[0] < 1) points.push(v(0.86, 0.84, from[2] * 0.5), v(0.86, 0.84, side * 0.5))
  if (from[0] < 1 && to[0] > 1) points.push(v(1.02, 0.78, from[2] * 0.8), v(1.2, 0.6, side * 0.55))
  if (to[1] > 1.3) points.push(v(0.84, 1.0, -0.66), v(0.4, 1.4, -0.56))
  else if (to[0] < -0.3) points.push(v(0.66, 0.42, side * 0.66), v(0.2, 0.3, side * 0.68), v(Math.max(to[0], -0.8), 0.32, side * 0.68))
  if (to[0] < -1.5) points.push(v(-1.3, 0.7, side * 0.66))
  points.push(v(...to))
  return points
}

function Wire({ points, color, on, flow = 1, radius = 0.006 }: { points: THREE.Vector3[]; color: string; on: boolean; flow?: number; radius?: number }) {
  const geometry = useMemo(() => {
    const path = new THREE.CatmullRomCurve3(points, false, 'centripetal')
    return new THREE.TubeGeometry(path, 60, radius, 6)
  }, [points, radius])
  const material = useMemo(
    () => new THREE.ShaderMaterial({
      vertexShader: wireShader.vertex,
      fragmentShader: wireShader.fragment,
      uniforms: { uTime: time, uXray: xray, uOn: { value: 0 }, uFlow: { value: flow }, uColor: { value: new THREE.Color(color) } },
      transparent: true,
      depthWrite: false,
      depthTest: false,
    }),
    [color, flow],
  )
  useFrame((_, dt) => {
    material.uniforms.uOn.value = THREE.MathUtils.damp(material.uniforms.uOn.value, on ? 1 : 0, 6, dt)
    material.visible = xray.value > 0.02
  })
  return <mesh geometry={geometry} material={material} renderOrder={3} />
}

function Node({ module, selected }: { module: CarModule; selected: boolean }) {
  const view = useApp((s) => s.view)
  const box = useRef<THREE.Mesh>(null)
  const material = useMemo(() => new THREE.MeshStandardMaterial({ color: '#ffffff', emissive: '#ffffff', roughness: 0.5, depthTest: false, transparent: true }), [])
  const edges = useMemo(() => new THREE.EdgesGeometry(new THREE.BoxGeometry(...module.size)), [module])
  const leader = useMemo(() => new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(), new THREE.Vector3(...labelAt[module.id])]), [module])
  useFrame(() => {
    const glow = selected ? 0.72 + 0.22 * Math.sin(time.value * 3.4) : 0
    material.color.set(selected ? '#ffd21f' : '#dbe6ff')
    material.emissive.set(selected ? '#ffb800' : '#5577dd')
    material.emissiveIntensity = selected ? glow : 0.35
    material.opacity = xray.value * (selected ? 1 : 0.85)
    if (box.current) box.current.visible = xray.value > 0.05
  })
  const pick = (e: ThreeEvent<MouseEvent>) => {
    if (view !== 'map') return
    e.stopPropagation()
    useApp.getState().select(module.id)
  }
  return (
    <group position={module.position}>
      <mesh ref={box} material={material} renderOrder={4} onClick={pick}>
        <boxGeometry args={module.size} />
        {selected && <lineSegments geometry={edges} renderOrder={5}><lineBasicMaterial color="#5a3b00" depthTest={false} transparent /></lineSegments>}
      </mesh>
      {view === 'map' && (
        <>
        <lineSegments geometry={leader} renderOrder={5}><lineBasicMaterial color={selected ? '#ffd21f' : '#ffffff'} depthTest={false} transparent opacity={0.8} /></lineSegments>
        <Html center zIndexRange={selected ? [6, 6] : [5, 0]} position={labelAt[module.id]}>
          <button
            type="button"
            className={selected ? 'pin selected' : 'pin'}
            onClick={() => useApp.getState().select(module.id)}
          >
            {module.short}
          </button>
        </Html>
        </>
      )}
    </group>
  )
}

/** Onde fica o nome de cada módulo em relação à peça, para um não cobrir o outro. */
const labelAt: Record<string, Vec3> = {
  body: [0.05, 0.62, -0.1],
  cluster: [-0.35, 0.42, 0.2],
  supply: [-0.3, -0.5, -0.35],
  airbag: [-0.55, -0.2, 0.3],
  engine: [0.15, 0.4, 0],
  abs: [0.25, 0.42, 0.1],
}

/** Módulos, fios e a tomada de diagnóstico, visíveis no raio X. */
export function Network() {
  const modules = useApp((s) => s.modules)
  const moduleId = useApp((s) => s.moduleId)
  const view = useApp((s) => s.view)
  const active = view === 'code' ? 'body' : moduleId

  const wires = useMemo(
    () => modules.flatMap((m) =>
      m.links.map((link, i) => ({
        key: `${m.id}-${i}`,
        module: m.id,
        color: m.heart ? '#ffd21f' : '#ffffff',
        points: route(m.position, link.to),
        flow: link.kind === 'entrada' ? -1 : 1,
      })),
    ),
    [modules],
  )
  /** As duas redes CAN: um tronco por rede, com um ramal para cada módulo. */
  const buses = useMemo(() => {
    const hub = (bus: Bus): Vec3 => (bus === 'tracao' ? [0.92, 0.72, -0.2] : [0.9, 0.8, -0.38])
    return [
      ...modules.map((m) => ({ key: m.id, module: m.id, color: busColor[m.bus], points: [new THREE.Vector3(...m.position), new THREE.Vector3(...hub(m.bus))] })),
      { key: 'obd', module: 'obd', color: busColor.tracao, points: [new THREE.Vector3(...P.obd), new THREE.Vector3(0.7, 0.68, -0.28), new THREE.Vector3(...hub('tracao'))] },
    ]
  }, [modules])

  return (
    <group>
      {wires.map((w) => <Wire key={w.key} points={w.points} color={w.color} flow={w.flow} on={w.module === active} />)}
      {buses.map((w) => <Wire key={w.key} points={w.points} color={w.color} on={w.module === active || w.module === 'obd'} radius={0.009} />)}
      {modules.map((m) => <Node key={m.id} module={m} selected={m.id === active} />)}
      <Battery />
      <mesh position={P.obd} material={mat.trim}><boxGeometry args={[0.03, 0.025, 0.05]} /></mesh>
    </group>
  )
}

/** Bornes da bateria. O cabo negativo se solta na etapa certa do guia. */
function Battery() {
  const clamp = useRef<THREE.Group>(null)
  useFrame((_, dt) => {
    const { view, step, modules, moduleId } = useApp.getState()
    const guide = modules.find((m) => m.id === moduleId)?.guide ?? []
    const at = guide.findIndex((g) => g.action === 'battery-off')
    const off = view === 'guide' && at >= 0 && step >= at
    if (clamp.current) clamp.current.position.y = THREE.MathUtils.damp(clamp.current.position.y, off ? 0.99 : 0.865, 5, dt)
  })
  return (
    <group>
      {[-0.45, -0.55].map((z) => (
        <mesh key={z} position={[1.6, 0.855, z]} material={mat.silver}><cylinderGeometry args={[0.012, 0.014, 0.05, 16]} /></mesh>
      ))}
      <group ref={clamp} position={[1.6, 0.865, -0.55]}>
        <mesh><boxGeometry args={[0.05, 0.025, 0.04]} /><meshStandardMaterial color="#22252b" /></mesh>
        <mesh position={[-0.05, 0.005, -0.03]} rotation-z={1.3}><cylinderGeometry args={[0.008, 0.008, 0.11]} /><meshStandardMaterial color="#111318" /></mesh>
      </group>
      <mesh position={[1.6, 0.87, -0.45]}><boxGeometry args={[0.05, 0.03, 0.04]} /><meshStandardMaterial color="#d3151c" /></mesh>
    </group>
  )
}

