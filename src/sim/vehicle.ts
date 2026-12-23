import type { Circuit, Fuse } from '../cars/types'
import { type EcuDef, ecusFor } from './ecus'

export interface VehicleState {
  era: string
  ignition: boolean
  battery: boolean
  voltage: number
  speed: number
  rpm: number
  coolant: number
  /** Na ordem: motorista, passageiro, traseira esquerda, traseira direita. */
  locked: boolean[]
  /** 0 fechado, 1 aberto. Mesma ordem das portas. */
  windows: number[]
  driverDoorOpen: boolean
  indicators: 'off' | 'left' | 'right' | 'both'
  lowBeam: boolean
  horn: boolean
  interiorLight: boolean
  throttleAligned: boolean
  fusesOut: number[]
  coding: Record<string, number[]>
  adaptation: Record<string, Record<number, number>>
  faults: Record<string, number[]>
}

export type Action = 'remoteLock' | 'remoteUnlock' | 'drive' | 'laneTap' | 'ignition' | 'door'

function initialState(era: string): VehicleState {
  const ecus = ecusFor(era)
  return {
    era,
    ignition: true,
    battery: true,
    voltage: 12.4,
    speed: 0,
    rpm: 0,
    coolant: 24,
    locked: [false, false, false, false],
    windows: [0, 0, 0, 0],
    driverDoorOpen: false,
    indicators: 'off',
    lowBeam: false,
    horn: false,
    interiorLight: false,
    throttleAligned: false,
    fusesOut: [],
    coding: Object.fromEntries(ecus.map((e) => [e.address, [...e.coding]])),
    adaptation: Object.fromEntries(
      ecus.map((e) => [e.address, Object.fromEntries(e.adaptations.map((a) => [a.channel, a.initial]))]),
    ),
    faults: Object.fromEntries(ecus.map((e) => [e.address, []])),
  }
}

/**
 * O carro virtual. Guarda o estado e aplica as regras: o que cada codificação muda
 * só aparece aqui, então o efeito vale tanto para o 3D quanto para os testes.
 */
export class Vehicle {
  state: VehicleState
  readonly ecus: EcuDef[]
  /** Tudo o que o carro fez, em frases curtas. */
  events: string[] = []
  onChange?: (state: VehicleState) => void
  onEvent?: (text: string) => void
  private timers = new Set<ReturnType<typeof setTimeout>>()

  constructor(
    era: string,
    private readonly fuses: Fuse[],
    /** Sem tempo real, os efeitos com espera são pulados. Usado na prévia. */
    private readonly realtime = true,
    state?: VehicleState,
  ) {
    this.state = state ? structuredClone(state) : initialState(era)
    this.ecus = ecusFor(era)
  }

  /** Cópia para testar um código sem mexer no carro. */
  preview(): Vehicle {
    return new Vehicle(this.state.era, this.fuses, false, this.state)
  }

  dispose() {
    this.timers.forEach(clearTimeout)
    this.timers.clear()
    this.onChange = undefined
    this.onEvent = undefined
  }

  set(patch: Partial<VehicleState>) {
    this.state = { ...this.state, ...patch }
    this.onChange?.(this.state)
  }

  say(text: string) {
    this.events.push(text)
    this.onEvent?.(text)
  }

  private later(ms: number, run: () => void) {
    if (!this.realtime) return
    const timer = setTimeout(() => {
      this.timers.delete(timer)
      run()
    }, ms)
    this.timers.add(timer)
  }

  ecu(address: string): EcuDef | undefined {
    return this.ecus.find((e) => e.address === address)
  }

  powered(circuit: Circuit): boolean {
    if (!this.state.battery) return false
    return !this.fuses.some((f) => this.state.fusesOut.includes(f.n) && f.circuits?.includes(circuit))
  }

  /** Lê uma função codificada em qualquer módulo do carro. */
  coded(key: string): boolean {
    for (const ecu of this.ecus) {
      const field = ecu.fields.find((f) => f.key === key)
      if (field) return Boolean((this.state.coding[ecu.address][field.byte] >> field.bit) & 1)
    }
    return false
  }

  adapted(key: string): number {
    for (const ecu of this.ecus) {
      const item = ecu.adaptations.find((a) => a.key === key)
      if (item) return this.state.adaptation[ecu.address][item.channel]
    }
    return 0
  }

  toggleFuse(n: number) {
    const out = this.state.fusesOut.includes(n)
    this.set({ fusesOut: out ? this.state.fusesOut.filter((f) => f !== n) : [...this.state.fusesOut, n] })
    this.say(out ? `Fusível ${n} recolocado` : `Fusível ${n} retirado`)
    if (!this.powered('engine') || !this.powered('injectors') || !this.powered('fuelPump')) this.stopEngine()
    this.recordFaults()
  }

  /** Com a ignição ligada, cada módulo registra as falhas que consegue ver. */
  recordFaults() {
    if (!this.state.ignition || !this.state.battery) return
    const faults = structuredClone(this.state.faults)
    for (const ecu of this.ecus) {
      if (ecu.supply && !this.powered(ecu.supply)) continue
      for (const { circuit, codes } of ecu.watch) {
        if (!this.powered(circuit)) faults[ecu.address] = [...new Set([...faults[ecu.address], ...codes])]
      }
    }
    this.set({ faults })
  }

  private stopEngine() {
    if (this.state.rpm === 0) return
    this.set({ rpm: 0, speed: 0 })
    this.say('O motor apagou')
  }

  // Comandos dos atuadores -------------------------------------------------

  blink(side: 'left' | 'right' | 'both', times: number) {
    const left = side !== 'right' && this.powered('indicatorLeft')
    const right = side !== 'left' && this.powered('indicatorRight')
    if (!left && !right) return this.say('As setas não acendem: falta fusível')
    const lit = left && right ? 'both' : left ? 'left' : 'right'
    this.say(times === 1 ? 'As setas piscam uma vez' : `As setas piscam ${times} vezes`)
    for (let i = 0; i < times; i++) {
      this.later(i * 700, () => this.set({ indicators: lit }))
      this.later(i * 700 + 380, () => this.set({ indicators: 'off' }))
    }
  }

  honk(ms: number) {
    if (!this.powered('horn')) return this.say('A buzina não toca: falta fusível')
    this.say('A buzina toca')
    this.set({ horn: true })
    this.later(ms, () => this.set({ horn: false }))
    if (!this.realtime) this.set({ horn: false })
  }

  moveWindows(open: boolean) {
    if (!this.powered('windows')) return this.say('Os vidros não se mexem: falta fusível')
    const goal = open ? 1 : 0
    if (this.state.windows.every((w) => w === goal)) return
    this.say(open ? 'Os vidros descem' : 'Os vidros sobem')
    this.set({ windows: [goal, goal, goal, goal] })
  }

  lock(doors: boolean[]) {
    if (!this.powered('locks')) {
      this.say('As travas não respondem: falta fusível')
      return false
    }
    this.set({ locked: doors })
    const count = doors.filter(Boolean).length
    this.say(count === 4 ? 'As quatro portas travam' : count === 0 ? 'As quatro portas destravam' : 'Só a porta do motorista destrava')
    return true
  }

  lightCabin(seconds: number) {
    if (!this.powered('interior')) return this.say('A luz interna não acende: falta fusível')
    if (seconds <= 0) return
    this.say(`A luz interna acende por ${seconds} s`)
    this.set({ interiorLight: true })
    // No simulador, o tempo passa dez vezes mais rápido, com pelo menos 1,5 s.
    this.later(Math.max(1500, seconds * 100), () => this.set({ interiorLight: this.state.driverDoorOpen }))
  }

  runTest(key: string) {
    if (key === 'windowsDown') this.moveWindows(true)
    if (key === 'windowsUp') this.moveWindows(false)
    if (key === 'lock') this.lock([true, true, true, true])
    if (key === 'unlock') this.lock([false, false, false, false])
    if (key === 'hazard') this.blink('both', 3)
    if (key === 'horn') this.honk(500)
    if (key === 'interior') this.lightCabin(20)
  }

  // O que o motorista faz ---------------------------------------------------

  act(action: Action) {
    if (!this.state.battery) return this.say('Nada acontece: a bateria está desligada')
    if (!this.powered('body') && action !== 'ignition' && action !== 'drive') {
      return this.say('Nada acontece: o módulo está sem alimentação')
    }
    if (action === 'remoteLock') {
      if (!this.lock([true, true, true, true])) return
      if (this.coded('blinkLock')) this.blink('both', 1)
      if (this.coded('hornLock')) this.honk(160)
      if (this.coded('remoteClose')) this.moveWindows(false)
      if (this.coded('comingHome')) this.comingHome()
    }
    if (action === 'remoteUnlock') {
      const selective = this.coded('selectiveUnlock') && this.state.locked.every(Boolean)
      if (!this.lock(selective ? [false, true, true, true] : [false, false, false, false])) return
      if (this.coded('blinkUnlock')) this.blink('both', 2)
      if (this.coded('remoteOpen')) this.moveWindows(true)
      if (this.coded('courtesyLight')) this.lightCabin(this.adapted('courtesySeconds'))
    }
    if (action === 'laneTap') this.blink('left', this.coded('laneBlink') ? 3 : 1)
    if (action === 'door') {
      const open = !this.state.driverDoorOpen
      if (open && this.state.locked[0]) return this.say('A porta do motorista está travada')
      this.set({ driverDoorOpen: open, interiorLight: open && this.powered('interior') })
      this.say(open ? 'A porta do motorista abre' : 'A porta do motorista fecha')
    }
    if (action === 'ignition') {
      const on = !this.state.ignition
      this.set({ ignition: on, ...(on ? {} : { rpm: 0, speed: 0 }) })
      this.say(on ? 'Ignição ligada' : 'Ignição desligada')
      if (on) this.recordFaults()
      else if (this.coded('autoUnlock') && this.state.locked.some(Boolean)) this.lock([false, false, false, false])
    }
    if (action === 'drive') this.drive()
  }

  private comingHome() {
    if (!this.powered('lowLeft') && !this.powered('lowRight')) return this.say('O farol não acende: falta fusível')
    const seconds = this.adapted('comingHomeSeconds')
    this.say(`O farol baixo fica aceso por ${seconds} s`)
    this.set({ lowBeam: true })
    this.later(Math.max(2500, seconds * 100), () => this.set({ lowBeam: false }))
  }

  private drive() {
    if (this.state.speed > 0) {
      this.set({ speed: 0, rpm: 850 })
      return this.say('O carro para')
    }
    if (!this.state.ignition) return this.say('Ligue a ignição primeiro')
    for (const circuit of ['engine', 'injectors', 'fuelPump'] as const) {
      if (!this.powered(circuit)) return this.say('O motor não pega: falta fusível')
    }
    if (this.state.driverDoorOpen) this.act('door')
    this.say('O carro anda até 40 km/h')
    const steps = 20
    for (let i = 1; i <= steps; i++) {
      this.later(i * 130, () => this.reach((40 * i) / steps))
    }
    if (!this.realtime) this.reach(40)
  }

  private reach(speed: number) {
    const before = this.state.speed
    this.set({ speed, rpm: 1100 + speed * 35, coolant: Math.min(90, this.state.coolant + 2) })
    const limit = this.adapted('autoLockSpeed')
    if (this.coded('autoLock') && before < limit && speed >= limit && !this.state.locked.every(Boolean) && this.powered('body')) {
      this.say(`Passou de ${limit} km/h`)
      this.lock([true, true, true, true])
    }
  }
}
