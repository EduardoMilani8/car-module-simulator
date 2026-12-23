import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'

/** 0 é o carro pintado, 1 é o raio X. Um só valor move todos os materiais. */
export const xray = { value: 0 }
export const time = { value: 0 }
/** Sobe quando passam quadros CAN e cai sozinho: acende o cabo e os LEDs. */
export const traffic = { value: 0 }

/**
 * Material que vira raio X: a cor some, sobra o contorno das curvas.
 * `solid` diz quanto da peça continua visível no raio X.
 */
export function ghost(material: THREE.MeshPhysicalMaterial | THREE.MeshStandardMaterial, rim = 0.5, solid = 0.035) {
  material.transparent = true
  const opacity = material.opacity
  material.onBeforeCompile = (shader) => {
    shader.uniforms.uXray = xray
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nuniform float uXray;')
      .replace(
        '#include <opaque_fragment>',
        `#include <opaque_fragment>
        float facing = abs(dot(normalize(vViewPosition), normal));
        float edge = pow(1.0 - facing, 2.2);
        gl_FragColor.rgb = mix(gl_FragColor.rgb, vec3(0.82, 0.9, 1.0), uXray);
        gl_FragColor.a = mix(${opacity.toFixed(3)}, ${solid.toFixed(3)} + ${rim.toFixed(3)} * edge, uXray);`,
      )
  }
  material.customProgramCacheKey = () => `ghost-${opacity}-${rim}-${solid}`
  ghosts.add(material)
  return material
}
const ghosts = new Set<THREE.Material>()

export const mat = {
  paint: ghost(new THREE.MeshPhysicalMaterial({ color: '#c8171e', roughness: 0.34, metalness: 0.15, clearcoat: 1, clearcoatRoughness: 0.06, side: THREE.DoubleSide })),
  trim: ghost(new THREE.MeshStandardMaterial({ color: '#15171c', roughness: 0.6, side: THREE.DoubleSide }), 0.25, 0.015),
  gloss: ghost(new THREE.MeshPhysicalMaterial({ color: '#0b0d12', roughness: 0.15, clearcoat: 1, side: THREE.DoubleSide }), 0.3, 0.02),
  glass: ghost(new THREE.MeshPhysicalMaterial({ color: '#101a24', roughness: 0.04, metalness: 0.1, opacity: 0.62, clearcoat: 1, side: THREE.DoubleSide, depthWrite: false }), 0.25, 0.01),
  cabin: ghost(new THREE.MeshStandardMaterial({ color: '#2b2e36', roughness: 0.85, side: THREE.DoubleSide }), 0.3, 0.02),
  seat: ghost(new THREE.MeshStandardMaterial({ color: '#3b3f49', roughness: 0.9 }), 0.35, 0.02),
  metal: ghost(new THREE.MeshStandardMaterial({ color: '#8d949e', roughness: 0.45, metalness: 0.7 }), 0.45, 0.05),
  tyre: ghost(new THREE.MeshStandardMaterial({ color: '#17181b', roughness: 0.88 }), 0.4, 0.03),
  rim: ghost(new THREE.MeshStandardMaterial({ color: '#c9ced6', roughness: 0.28, metalness: 0.75 }), 0.5, 0.05),
  lamp: ghost(new THREE.MeshPhysicalMaterial({ color: '#77828f', roughness: 0.12, metalness: 0.75, clearcoat: 1, side: THREE.DoubleSide }), 0.6, 0.1),
  tail: ghost(new THREE.MeshPhysicalMaterial({ color: '#7d060c', roughness: 0.12, clearcoat: 1, side: THREE.DoubleSide }), 0.6, 0.1),
  plate: ghost(new THREE.MeshStandardMaterial({ color: '#e9ecef', roughness: 0.5, side: THREE.DoubleSide }), 0.3, 0.05),
  bulb: ghost(new THREE.MeshPhysicalMaterial({ color: '#f4f8ff', roughness: 0.05, metalness: 0.2, clearcoat: 1 }), 0.6, 0.1),
  // Peças da bancada: nunca viram raio X.
  case: new THREE.MeshPhysicalMaterial({ color: '#1c1e23', roughness: 0.52, clearcoat: 0.25, clearcoatRoughness: 0.6 }),
  board: new THREE.MeshStandardMaterial({ color: '#0d6b46', roughness: 0.5 }),
  gold: new THREE.MeshStandardMaterial({ color: '#d9b45a', roughness: 0.3, metalness: 0.9 }),
  chip: new THREE.MeshStandardMaterial({ color: '#101114', roughness: 0.55 }),
  silver: new THREE.MeshStandardMaterial({ color: '#b9bec6', roughness: 0.35, metalness: 0.8 }),
  tan: new THREE.MeshStandardMaterial({ color: '#c8a878', roughness: 0.5 }),
  laptop: new THREE.MeshStandardMaterial({ color: '#c4c9d1', roughness: 0.4, metalness: 0.55 }),
}

export const lines = new THREE.LineBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.18, depthWrite: false })
export const gaps = new THREE.LineBasicMaterial({ color: '#2a0406', transparent: true, opacity: 0.9 })

export function useMaterialClock(goal: number) {
  useFrame((_, delta) => {
    const dt = Math.min(delta, 0.05)
    time.value += dt
    traffic.value = Math.max(0, traffic.value - dt * 1.6)
    xray.value = THREE.MathUtils.damp(xray.value, goal, 4, dt)
    if (Math.abs(xray.value - goal) < 0.002) xray.value = goal
    lines.opacity = 0.62 * xray.value
    gaps.opacity = 0.9 * (1 - xray.value)
    const write = xray.value < 0.45
    for (const material of ghosts) if (material !== mat.glass) material.depthWrite = write
  })
}
