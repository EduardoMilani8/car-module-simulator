import { create } from 'zustand'
import { cars } from './cars'
import type { CarModule } from './cars/types'
import { diff, type Change } from './sim/diff'
import { runCode, type Run } from './sim/runner'
import { scriptsFor } from './sim/scripts'
import type { CanFrame } from './sim/tp20'
import { type Action, Vehicle, type VehicleState } from './sim/vehicle'

export type View = 'home' | 'map' | 'guide' | 'open' | 'code' | 'fuses'
export interface LogLine { id: number; kind: 'print' | 'error' | 'ok' | 'car'; text: string }
export interface FrameLine extends CanFrame { key: number }

const car = cars[0]
const STORE_KEY = 'car-module-simulator:v1'

interface Saved { era: string; vehicle?: VehicleState; code?: Record<string, string> }
function load(): Saved {
  const fallback = { era: car.eras[0].id }
  try {
    const saved = JSON.parse(localStorage.getItem(STORE_KEY) ?? 'null') as Saved | null
    return saved && car.eras.some((e) => e.id === saved.era) ? saved : fallback
  } catch {
    return fallback
  }
}

interface AppState {
  car: typeof car
  era: string
  view: View
  modules: CarModule[]
  moduleId: string
  step: number
  exploded: number
  vehicle: Vehicle
  live: VehicleState
  scriptId: string
  /** Código editado pelo usuário, por script. */
  code: Record<string, string>
  log: LogLine[]
  frames: FrameLine[]
  frameCount: number
  running: boolean
  preview: { changes: Change[]; events: string[]; error?: string } | null
  previewing: boolean
  lastChanges: Change[] | null
  errorLine?: number
  fuse: number | null
  go(view: View, moduleId?: string): void
  setEra(era: string): void
  select(moduleId: string): void
  setStep(step: number): void
  setExploded(value: number): void
  setScript(id: string): void
  setCode(code: string): void
  resetCode(): void
  check(): Promise<void>
  run(): Promise<void>
  stop(): void
  act(action: Action): void
  toggleFuse(n: number): void
  selectFuse(n: number | null): void
  resetCar(): void
  clearLog(): void
}

let current: Run | undefined
let counter = 0
let saveTimer: ReturnType<typeof setTimeout>

export const useApp = create<AppState>((set, get) => {
  const say = (kind: LogLine['kind'], text: string) =>
    set((s) => ({ log: [...s.log.slice(-250), { id: counter++, kind, text }] }))

  const save = () => {
    clearTimeout(saveTimer)
    saveTimer = setTimeout(() => {
      const { era, live, code } = get()
      // Movimento não é guardado: ao reabrir, o carro está parado.
      const vehicle: VehicleState = { ...live, speed: 0, rpm: 0, horn: false, indicators: 'off', lowBeam: false, interiorLight: false, driverDoorOpen: false }
      try {
        localStorage.setItem(STORE_KEY, JSON.stringify({ era, vehicle, code } satisfies Saved))
      } catch {
        // Sem armazenamento, o simulador funciona igual, só não lembra.
      }
    }, 300)
  }

  const build = (era: string, state?: VehicleState) => {
    const vehicle = new Vehicle(era, car.fuses(era).fuses, true, state)
    vehicle.onChange = (live) => {
      set({ live })
      save()
    }
    vehicle.onEvent = (text) => say('car', text)
    return vehicle
  }

  const saved = load()
  let vehicle: Vehicle
  try {
    vehicle = build(saved.era, saved.vehicle?.era === saved.era ? saved.vehicle : undefined)
  } catch {
    vehicle = build(saved.era)
  }

  const swapCar = (era: string) => {
    current?.stop()
    get().vehicle.dispose()
    const next = build(era)
    const modules = car.modules(era)
    const scripts = scriptsFor(era)
    set((s) => ({
      era,
      vehicle: next,
      live: next.state,
      modules,
      moduleId: modules.some((m) => m.id === s.moduleId) ? s.moduleId : 'body',
      scriptId: scripts.some((x) => x.id === s.scriptId) ? s.scriptId : 'autolock',
      log: [],
      frames: [],
      frameCount: 0,
      preview: null,
      lastChanges: null,
      errorLine: undefined,
    }))
    save()
  }

  return {
    car,
    era: saved.era,
    view: 'home',
    modules: car.modules(saved.era),
    moduleId: 'body',
    step: 0,
    exploded: 0,
    vehicle,
    live: vehicle.state,
    scriptId: 'autolock',
    code: saved.code ?? {},
    log: [],
    frames: [],
    frameCount: 0,
    running: false,
    preview: null,
    previewing: false,
    lastChanges: null,
    fuse: null,

    go: (view, moduleId) => set((s) => ({ view, moduleId: moduleId ?? s.moduleId, step: 0, exploded: view === 'open' ? 1 : 0 })),
    setEra: (era) => {
      if (era === get().era) return
      // Os endereços mudam com a elétrica, então o código editado da outra não serve.
      set({ code: {} })
      swapCar(era)
    },
    select: (moduleId) => set({ moduleId }),
    setStep: (step) => set({ step }),
    setExploded: (exploded) => set({ exploded }),
    setScript: (scriptId) => set({ scriptId, preview: null, lastChanges: null, errorLine: undefined }),
    setCode: (text) => {
      set((s) => ({ code: { ...s.code, [s.scriptId]: text }, preview: null, errorLine: undefined }))
      save()
    },
    resetCode: () => {
      set((s) => {
        const { [s.scriptId]: _, ...code } = s.code
        return { code, preview: null, errorLine: undefined }
      })
      save()
    },

    check: async () => {
      if (get().previewing || get().running) return
      const { vehicle } = get()
      const copy = vehicle.preview()
      const before = vehicle.preview()
      const code = currentCode(get())
      set({ previewing: true })
      const result = await runCode(code, copy, { onPrint: () => {} }, true).finished
      if (currentCode(get()) !== code) return set({ previewing: false })
      set({
        previewing: false,
        errorLine: result.line,
        preview: { changes: diff(before, copy), events: copy.events, error: result.error },
      })
    },

    run: async () => {
      if (get().running) return
      const { vehicle } = get()
      const before = vehicle.preview()
      set({ running: true, preview: null, lastChanges: null, errorLine: undefined, frames: [], frameCount: 0, log: [] })
      const run = runCode(currentCode(get()), vehicle, {
        onPrint: (text) => say('print', text),
        onFrame: (frame) =>
          set((s) => ({ frames: [...s.frames.slice(-160), { ...frame, key: counter++ }], frameCount: s.frameCount + 1 })),
      })
      current = run
      const result = await run.finished
      if (current !== run) return
      current = undefined
      if (get().vehicle !== vehicle) return set({ running: false })
      if (result.ok) say('ok', 'Código concluído')
      else say('error', result.line ? `Linha ${result.line}: ${result.error}` : result.error ?? 'Erro')
      set({ running: false, lastChanges: diff(before, vehicle), errorLine: result.line })
    },

    stop: () => current?.stop(),
    act: (action) => get().vehicle.act(action),
    toggleFuse: (n) => {
      get().vehicle.toggleFuse(n)
      set({ fuse: n, preview: null })
    },
    selectFuse: (fuse) => set({ fuse }),
    resetCar: () => swapCar(get().era),
    clearLog: () => set({ log: [], frames: [], frameCount: 0 }),
  }
})

export function currentCode(s: Pick<AppState, 'code' | 'scriptId' | 'era'>): string {
  return s.code[s.scriptId] ?? scriptsFor(s.era).find((x) => x.id === s.scriptId)?.code ?? ''
}

export const useModule = () => useApp((s) => s.modules.find((m) => m.id === s.moduleId) ?? s.modules[0])
