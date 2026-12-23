import { CameraControls, Environment, Lightformer } from '@react-three/drei'
import { Canvas, useFrame, useThree } from '@react-three/fiber'
import { useEffect, useMemo, useRef } from 'react'
import * as THREE from 'three'
import type { Vec3 } from '../cars/types'
import { useApp } from '../store'
import { Bench } from './Bench'
import { Car } from './Car'
import { FuseBox } from './FuseBox'
import { Laptop } from './Laptop'
import { useMaterialClock } from './materials'
import { Network } from './Network'

const calm = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches

function shot(): { camera: Vec3; target: Vec3 } {
  const { view, step, modules, moduleId } = useApp.getState()
  const module = modules.find((m) => m.id === moduleId) ?? modules[0]
  if (view === 'map') {
    const [x, y, z] = module.position
    // Chega perto do módulo, mas mantém o carro reconhecível.
    return { camera: [x * 0.4 + 2.1, 2.35, z > 0.1 ? 4.3 : -4.3], target: [x * 0.3, y * 0.5 + 0.2, 0] }
  }
  if (view === 'guide' && module.guide[step]) return module.guide[step]
  if (view === 'open') return { camera: [1.7, 2.5, 3.3], target: [0, 0.45, 0.05] }
  if (view === 'fuses') return { camera: [0, 3.0, 2.3], target: [0, 0, 0.05] }
  if (view === 'code') return { camera: [-1.35, 1.75, -4.9], target: [0.12, 0.5, -0.35] }
  return { camera: [3.75, 1.4, -4.55], target: [0.05, 0.64, 0] }
}

function Rig() {
  const controls = useRef<CameraControls>(null)
  const { view, step, moduleId } = useApp()
  const size = useThree((s) => s.size)
  const narrow = size.width / size.height
  const first = useRef(true)

  useEffect(() => {
    const c = controls.current
    if (!c) return
    const { camera, target } = shot()
    // Em telas estreitas, afasta a câmera para o assunto caber na largura.
    const wide = view === 'home' || view === 'map' || view === 'code' || view === 'open' || view === 'fuses'
    const k = wide ? Math.max(1, 1.5 / narrow) : Math.max(1, 1.05 / narrow)
    const at = camera.map((v, i) => target[i] + (v - target[i]) * k) as Vec3
    c.setLookAt(...at, ...target, !first.current && !calm())
    // No início, o carro vai para a direita e deixa lugar para o título.
    c.setFocalOffset(view === 'home' && narrow > 1.2 ? -0.85 : 0, view === 'home' && narrow > 1.2 ? 0.05 : 0, 0, !first.current && !calm())
    first.current = false
  }, [view, step, moduleId, narrow])

  useFrame((_, dt) => {
    if (view === 'home' && !calm() && controls.current && !controls.current.active) {
      controls.current.azimuthAngle += Math.min(dt, 0.05) * 0.12
    }
  })
  return <CameraControls ref={controls} makeDefault smoothTime={0.55} minDistance={0.6} maxDistance={14} maxPolarAngle={1.54} dollySpeed={0.5} truckSpeed={0} />
}

/** Chão quadriculado de papel de projeto, que some com a distância. */
function Floor() {
  const material = useMemo(() => new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    vertexShader: 'varying vec2 p; void main(){ p = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
    fragmentShader: `varying vec2 p;
      float line(vec2 q, float w){ vec2 g = abs(fract(q - .5) - .5) / fwidth(q); return 1. - min(min(g.x, g.y) / w, 1.); }
      void main(){ float a = line(p * 4., 1.) * .13 + line(p, 1.2) * .26; a *= smoothstep(5.5, 1.2, length(p)); gl_FragColor = vec4(vec3(1.), a); }`,
  }), [])
  return <mesh rotation-x={-Math.PI / 2} position-y={-0.002} material={material}><planeGeometry args={[12, 12]} /></mesh>
}

/** Sombra pronta: um retângulo desfocado, mais barato que calcular a cada quadro. */
function Shadow({ size, y, faded = false }: { size: [number, number]; y: number; faded?: boolean }) {
  const map = useMemo(() => {
    const canvas = document.createElement('canvas')
    canvas.width = 256
    canvas.height = 128
    const ctx = canvas.getContext('2d')!
    const pixels = ctx.createImageData(256, 128)
    for (let j = 0; j < 128; j++) {
      for (let i = 0; i < 256; i++) {
        const dx = Math.max(0, Math.abs(i / 255 - 0.5) * 2 - 0.62) / 0.38
        const dy = Math.max(0, Math.abs(j / 127 - 0.5) * 2 - 0.42) / 0.58
        const k = Math.max(0, 1 - Math.hypot(dx, dy))
        pixels.data.set([6, 14, 48, 255 * k * k * (3 - 2 * k)], (j * 256 + i) * 4)
      }
    }
    ctx.putImageData(pixels, 0, 0)
    return new THREE.CanvasTexture(canvas)
  }, [])
  return (
    <mesh rotation-x={-Math.PI / 2} position-y={y}>
      <planeGeometry args={size} />
      <meshBasicMaterial map={map} transparent opacity={faded ? 0.3 : 0.8} depthWrite={false} />
    </mesh>
  )
}

function World() {
  const view = useApp((s) => s.view)
  const era = useApp((s) => s.era)
  const action = useApp((s) => s.modules.find((m) => m.id === s.moduleId)?.guide[s.step]?.action)
  // No guia o carro fica inteiro e só vira raio X na hora de achar a peça.
  const inXray = view === 'map' || (view === 'guide' && action === 'highlight')
  useMaterialClock(inXray ? 1 : 0)
  const onBench = view === 'open' || view === 'fuses'
  return (
    <>
      <Floor />
      <group visible={!onBench}>
        <Car />
        {!onBench && <Network />}
        <Laptop />
      </group>
      {view === 'open' && <group position-y={0.02}><Bench /></group>}
      {view === 'fuses' && <group position-y={0.24}><FuseBox key={era} /></group>}
      {onBench ? <Shadow size={[3.6, 3]} y={0.001} /> : <Shadow size={[5.1, 2.9]} y={0.001} faded={inXray} />}
    </>
  )
}

export function Stage() {
  return (
    <Canvas dpr={[1, 1.75]} camera={{ fov: 32, near: 0.05, far: 60, position: [3.3, 1.45, -3.7] }} gl={{ antialias: true, alpha: true }} fallback={<p className="no-webgl">Seu navegador não abriu o 3D. Ative a aceleração de hardware ou tente outro navegador.</p>}>
      <ambientLight intensity={0.35} />
      <directionalLight position={[3, 6, -4]} intensity={1.6} />
      <directionalLight position={[-4, 3, 3]} intensity={0.5} color="#b9c9ff" />
      <Environment resolution={256} frames={1}>
        <color attach="background" args={['#33446f']} />
        <Lightformer intensity={3.2} position={[0, 5, 0]} rotation-x={Math.PI / 2} scale={[7, 2.4, 1]} />
        <Lightformer intensity={2.2} position={[0, 1.8, -6]} scale={[9, 0.9, 1]} />
        <Lightformer intensity={1.8} position={[0, 1.6, 6]} rotation-y={Math.PI} scale={[9, 0.8, 1]} />
        <Lightformer intensity={1.6} position={[6, 1.5, 0]} rotation-y={-Math.PI / 2} scale={[4, 1.4, 1]} />
        <Lightformer intensity={0.8} color="#9fb4ff" position={[-6, 2, 0]} rotation-y={Math.PI / 2} scale={[5, 2, 1]} />
      </Environment>
      <World />
      <Rig />
    </Canvas>
  )
}
