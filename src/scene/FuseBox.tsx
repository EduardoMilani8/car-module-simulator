import { type ThreeEvent, useFrame } from '@react-three/fiber'
import { useMemo, useRef } from 'react'
import * as THREE from 'three'
import type { Fuse } from '../cars/types'
import { fuseColor } from '../fuseColors'
import { useApp } from '../store'
import { mat } from './materials'

const COLS = 12
export const fusePosition = (n: number): [number, number, number] => [
  ((n - 1) % COLS - (COLS - 1) / 2) * 0.2,
  0.12,
  (Math.floor((n - 1) / COLS) - 1.5) * 0.4,
]

const body = new THREE.BoxGeometry(0.13, 0.17, 0.05)
const head = new THREE.BoxGeometry(0.15, 0.05, 0.065)
const blade = new THREE.BoxGeometry(0.032, 0.16, 0.012)

function FuseMesh({ fuse }: { fuse: Fuse }) {
  const out = useApp((s) => s.live.fusesOut.includes(fuse.n))
  const selected = useApp((s) => s.fuse === fuse.n)
  const ref = useRef<THREE.Group>(null)
  const material = useMemo(
    () => new THREE.MeshPhysicalMaterial({ color: fuseColor(fuse.amps), roughness: 0.25, transparent: true, opacity: 0.88, clearcoat: 0.6 }),
    [fuse.amps],
  )
  const [x, y, z] = fusePosition(fuse.n)
  useFrame((_, dt) => {
    if (!ref.current) return
    ref.current.position.y = THREE.MathUtils.damp(ref.current.position.y, y + (out ? 0.42 : selected ? 0.06 : 0), 8, dt)
    material.emissive.set(selected ? '#ffd21f' : '#000000')
    material.emissiveIntensity = selected ? 0.35 : 0
  })
  return (
    <group
      ref={ref}
      position={[x, y, z]}
      onClick={(e: ThreeEvent<MouseEvent>) => {
        e.stopPropagation()
        useApp.getState().selectFuse(fuse.n)
      }}
    >
      <mesh geometry={body} material={material} />
      <mesh geometry={head} material={material} position-y={0.1} />
      <mesh geometry={blade} material={mat.silver} position={[-0.04, -0.12, 0]} />
      <mesh geometry={blade} material={mat.silver} position={[0.04, -0.12, 0]} />
    </group>
  )
}

export function FuseBox() {
  const { car, era } = useApp.getState()
  const fuses = useMemo(() => car.fuses(era).fuses, [car, era])
  const numbers = useMemo(() => {
    const canvas = document.createElement('canvas')
    canvas.width = 1300
    canvas.height = 900
    const ctx = canvas.getContext('2d')!
    ctx.fillStyle = '#1c1e23'
    ctx.fillRect(0, 0, 1300, 900)
    ctx.fillStyle = '#c9d2ea'
    ctx.font = '600 30px "Barlow Condensed", sans-serif'
    ctx.textAlign = 'center'
    for (const f of fuses) {
      const [x, , z] = fusePosition(f.n)
      ctx.fillText(String(f.n), 650 + x * 500, 450 + z * 500 + 82)
    }
    const t = new THREE.CanvasTexture(canvas)
    t.colorSpace = THREE.SRGBColorSpace
    t.anisotropy = 4
    return t
  }, [fuses])
  return (
    <group>
      <mesh position-y={-0.1} material={mat.case}><boxGeometry args={[2.72, 0.24, 1.92]} /></mesh>
      <mesh position-y={0.024} rotation-x={-Math.PI / 2}><planeGeometry args={[2.6, 1.8]} /><meshStandardMaterial map={numbers} roughness={0.7} /></mesh>
      {fuses.map((f) => <FuseMesh key={f.n} fuse={f} />)}
    </group>
  )
}
