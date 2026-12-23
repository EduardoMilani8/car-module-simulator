import { useFrame } from '@react-three/fiber'
import { useEffect, useMemo, useRef } from 'react'
import * as THREE from 'three'
import { P } from '../cars/vw-fox-2013/modules'
import { hex } from '../sim/client'
import { useApp } from '../store'
import { mat, time, traffic } from './materials'

const PLACE: [number, number, number] = [-0.4, 0, -1.62]
const TOP = 0.72

/** Notebook em um cavalete ao lado do carro, com o cabo até a tomada de diagnóstico. */
export function Laptop() {
  const group = useRef<THREE.Group>(null)
  const lid = useRef<THREE.Group>(null)
  const led = useRef<THREE.MeshBasicMaterial>(null)
  const { texture, draw } = useMemo(() => {
    const canvas = document.createElement('canvas')
    canvas.width = 512
    canvas.height = 320
    const ctx = canvas.getContext('2d')!
    const map = new THREE.CanvasTexture(canvas)
    map.colorSpace = THREE.SRGBColorSpace
    const paint = () => {
      const { frames, running, live } = useApp.getState()
      ctx.fillStyle = '#0d1a4a'
      ctx.fillRect(0, 0, 512, 320)
      ctx.fillStyle = running ? '#ffd21f' : '#8fa6f2'
      ctx.fillRect(0, 0, 512, 34)
      ctx.fillStyle = '#0d1a4a'
      ctx.font = '600 19px sans-serif'
      ctx.fillText(running ? 'Rodando no carro' : live.ignition ? 'Conectado' : 'Ignição desligada', 14, 24)
      ctx.font = '19px monospace'
      const rows = frames.slice(-10)
      if (!rows.length) {
        ctx.fillStyle = '#8fa6f2'
        ctx.fillText('> esperando código', 14, 66)
      }
      rows.forEach((f, i) => {
        ctx.fillStyle = f.from === 'notebook' ? '#ffd21f' : '#dbe6ff'
        ctx.fillText(`${f.id.toString(16).toUpperCase()}  ${hex(f.data)}`, 14, 66 + i * 26)
      })
      map.needsUpdate = true
    }
    return { texture: map, draw: paint }
  }, [])

  const cable = useMemo(() => {
    const v = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z)
    const path = new THREE.CatmullRomCurve3([
      v(PLACE[0] + 0.12, TOP + 0.02, PLACE[2] + 0.12), v(PLACE[0] + 0.14, TOP - 0.02, PLACE[2] + 0.28),
      v(-0.08, 0.42, -1.05), v(0.12, 0.36, -0.8), v(0.32, 0.42, -0.56), v(0.44, 0.55, -0.42), v(...P.obd),
    ])
    return new THREE.TubeGeometry(path, 90, 0.008, 8)
  }, [])
  const cableMaterial = useMemo(() => new THREE.ShaderMaterial({
    uniforms: { uTime: time, uTraffic: traffic, uIn: { value: 0 } },
    vertexShader: 'varying vec2 vUv; varying vec3 vN; void main(){ vUv=uv; vN=normalMatrix*normal; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);}',
    fragmentShader: `varying vec2 vUv; varying vec3 vN; uniform float uTime, uTraffic, uIn;
      void main(){ if(vUv.x>uIn) discard;
        float p=smoothstep(.7,1.,fract(vUv.x*5.-uTime*2.4))*uTraffic;
        float l=.55+.45*normalize(vN).y;
        gl_FragColor=vec4(mix(vec3(.96,.8,.12)*l, vec3(1.), p),1.); }`,
  }), [])

  useEffect(() => {
    draw()
    let last = useApp.getState()
    return useApp.subscribe((s) => {
      if (s.frames !== last.frames && s.frames.length) traffic.value = 1
      if (s.frames !== last.frames || s.running !== last.running || s.live.ignition !== last.live.ignition) draw()
      last = s
    })
  }, [draw])

  useFrame((_, delta) => {
    const dt = Math.min(delta, 0.05)
    const on = useApp.getState().view === 'code'
    const g = group.current
    if (!g || !lid.current) return
    const u = cableMaterial.uniforms.uIn
    u.value = THREE.MathUtils.damp(u.value, on ? 1.02 : 0, on ? 1.8 : 9, dt)
    lid.current.rotation.x = THREE.MathUtils.damp(lid.current.rotation.x, on ? -0.32 : 1.5, 3.2, dt)
    const s = THREE.MathUtils.damp(g.scale.x, on ? 1 : 0.001, 7, dt)
    g.scale.setScalar(s)
    g.visible = s > 0.02
    led.current?.color.set(traffic.value > 0.15 && Math.sin(time.value * 40) > 0 ? '#ffd21f' : '#3d4f94')
  })

  return (
    <>
      <mesh geometry={cable} material={cableMaterial} />
      <group ref={group} position={PLACE} scale={0.001} visible={false}>
        {/* Cavalete */}
        <mesh position={[0, TOP - 0.02, 0]} material={mat.case}><boxGeometry args={[0.52, 0.025, 0.38]} /></mesh>
        {[[-1, -1], [1, -1], [-1, 1], [1, 1]].map(([a, b]) => (
          <mesh key={`${a}${b}`} position={[a * 0.2, TOP / 2, b * 0.14]} rotation={[b * -0.1, 0, a * 0.1]} material={mat.case}>
            <cylinderGeometry args={[0.011, 0.011, TOP]} />
          </mesh>
        ))}
        {/* O teclado fica do lado de fora: quem olha está de frente para o carro. */}
        <group position={[0, TOP, 0]} rotation-y={Math.PI}>
          <mesh position={[0, 0.008, 0]} material={mat.laptop}><boxGeometry args={[0.36, 0.016, 0.25]} /></mesh>
          <mesh position={[0, 0.017, 0.0]} material={mat.chip}><boxGeometry args={[0.32, 0.002, 0.12]} /></mesh>
          <group position={[0, 0.016, -0.122]} ref={lid} rotation-x={1.5}>
            <mesh position={[0, 0.115, -0.004]} material={mat.laptop}><boxGeometry args={[0.36, 0.235, 0.008]} /></mesh>
            <mesh position={[0, 0.118, 0.0012]}><planeGeometry args={[0.336, 0.21]} /><meshBasicMaterial map={texture} toneMapped={false} /></mesh>
          </group>
        </group>
        <mesh position={[0.12, TOP + 0.02, 0.15]} material={mat.chip}><boxGeometry args={[0.05, 0.022, 0.08]} /></mesh>
        <mesh position={[0.12, TOP + 0.034, 0.15]}><sphereGeometry args={[0.006, 10, 8]} /><meshBasicMaterial ref={led} toneMapped={false} /></mesh>
      </group>
    </>
  )
}
