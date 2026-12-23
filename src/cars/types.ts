/** Um ponto no carro, em metros. x aponta para a frente, y para cima e z para o lado do passageiro. */
export type Vec3 = [number, number, number]

/**
 * De onde veio cada dado:
 * - documentado: está em manual ou catálogo citado em `sources`.
 * - aproximado: a região está certa ou é provável, mas a posição exata não foi confirmada.
 * - simulado: criado para o simulador. Não use em um carro de verdade.
 */
export type Confidence = 'documentado' | 'aproximado' | 'simulado'

export interface Source {
  id: string
  title: string
  url: string
  used: string
}

export interface Era {
  id: string
  label: string
  hint: string
}

export type Bus = 'tracao' | 'conforto' | 'direto'

export interface ModuleConnector {
  id: string
  pins: number
  label: string
}

export interface GuideStep {
  title: string
  text: string
  /** Posição da câmera e ponto para onde ela olha. */
  camera: Vec3
  target: Vec3
  /** O que se mexe no carro nesta etapa. */
  action?: 'ignition-off' | 'battery-off' | 'door-open' | 'cover-open' | 'highlight'
}

export interface CarModule {
  id: string
  /** Endereço no scanner (o número que se digita no VCDS ou ODIS). */
  address: string
  code: string
  name: string
  short: string
  role: string
  position: Vec3
  size: Vec3
  bus: Bus
  heart?: boolean
  optional?: string
  partNumber?: string
  maker?: string
  place: { text: string; confidence: Confidence }
  connectors: ModuleConnector[]
  connectorsConfidence: Confidence
  /** Peças ligadas ao módulo, usadas para desenhar o chicote. */
  links: { label: string; to: Vec3; kind: 'entrada' | 'saida' }[]
  feeds: string
  warning?: string
  guide: GuideStep[]
  programmable: boolean
}

/** Circuitos que o simulador sabe desligar quando o fusível é retirado. */
export type Circuit =
  | 'horn' | 'windows' | 'locks' | 'obd' | 'engine' | 'indicatorLeft' | 'indicatorRight'
  | 'injectors' | 'lambda' | 'fuelPump' | 'lowLeft' | 'lowRight' | 'cluster' | 'interior' | 'abs' | 'body'

export interface Fuse {
  n: number
  amps: number | null
  text: string
  circuits?: Circuit[]
}

export interface CarDefinition {
  id: string
  name: string
  engine: string
  specs: { label: string; value: string }[]
  eras: Era[]
  modules: (era: string) => CarModule[]
  fuses: (era: string) => { fuses: Fuse[]; note: string }
  sources: Source[]
}
