import type { Circuit } from '../cars/types'
import type { VehicleState } from './vehicle'

/**
 * Definição dos módulos virtuais.
 *
 * ATENÇÃO: os mapas de bits, canais e grupos abaixo são SIMULADOS. A VW não publica
 * esses mapas. As funções existem em carros da marca, mas o bit certo em um Fox de
 * verdade tem que ser lido com a ferramenta ligada no carro. A exceção é o canal 11
 * do endereço 46, documentado pela Ross-Tech.
 */
export interface CodingField {
  key: string
  byte: number
  bit: number
  label: string
  effect: string
}

export interface AdaptationChannel {
  channel: number
  key: string
  label: string
  unit?: string
  min: number
  max: number
  initial: number
}

/** Uma medida: identificador da fórmula KWP e os dois bytes crus. */
export type Measure = { label: string; id: number; a: number; b: number }

export interface OutputTest {
  id: number
  key: string
  label: string
}

export interface EcuDef {
  address: string
  logical: number
  name: string
  part: string
  software: string
  coding: number[]
  fields: CodingField[]
  adaptations: AdaptationChannel[]
  groups: Record<number, (state: VehicleState) => Measure[]>
  tests: OutputTest[]
  /** Falhas que aparecem quando um circuito fica sem fusível. */
  watch: { circuit: Circuit; codes: number[] }[]
  /** Circuito que alimenta o módulo. Sem ele, o módulo não responde. */
  supply?: Circuit
  writable: boolean
}

const windowsAndLocks: CodingField[] = [
  { key: 'autoLock', byte: 0, bit: 2, label: 'Travar ao andar', effect: 'As portas travam sozinhas quando o carro passa da velocidade do canal 21.' },
  { key: 'autoUnlock', byte: 0, bit: 3, label: 'Destravar ao tirar a chave', effect: 'As portas destravam quando a ignição é desligada.' },
  { key: 'selectiveUnlock', byte: 0, bit: 4, label: 'Destravar só o motorista', effect: 'O primeiro toque no controle abre só a porta do motorista.' },
  { key: 'remoteClose', byte: 1, bit: 0, label: 'Fechar vidros pelo controle', effect: 'Ao travar pelo controle, os vidros sobem.' },
  { key: 'remoteOpen', byte: 1, bit: 1, label: 'Abrir vidros pelo controle', effect: 'Ao destravar pelo controle, os vidros descem.' },
  { key: 'blinkLock', byte: 2, bit: 0, label: 'Piscar ao travar', effect: 'As setas piscam uma vez ao travar.' },
  { key: 'blinkUnlock', byte: 2, bit: 1, label: 'Piscar ao destravar', effect: 'As setas piscam duas vezes ao destravar.' },
  { key: 'hornLock', byte: 2, bit: 2, label: 'Buzinar ao travar', effect: 'A buzina dá um toque curto ao travar.' },
  { key: 'courtesyLight', byte: 3, bit: 0, label: 'Luz interna ao destravar', effect: 'A luz interna acende pelo tempo do canal 20.' },
]

const bodyTests: OutputTest[] = [
  { id: 0x01, key: 'windowsDown', label: 'Descer os vidros' },
  { id: 0x02, key: 'windowsUp', label: 'Subir os vidros' },
  { id: 0x03, key: 'lock', label: 'Travar as portas' },
  { id: 0x04, key: 'unlock', label: 'Destravar as portas' },
  { id: 0x05, key: 'hazard', label: 'Piscar as setas' },
  { id: 0x06, key: 'horn', label: 'Tocar a buzina' },
  { id: 0x07, key: 'interior', label: 'Acender a luz interna' },
]

const bodyAdaptations: AdaptationChannel[] = [
  { channel: 20, key: 'courtesySeconds', label: 'Tempo da luz interna', unit: 's', min: 0, max: 60, initial: 30 },
  { channel: 21, key: 'autoLockSpeed', label: 'Velocidade para travar', unit: 'km/h', min: 5, max: 60, initial: 20 },
]

/** Tensão e posição dos vidros, iguais nas duas elétricas. */
const bodyGroups: EcuDef['groups'] = {
  1: (s) => [
    volts('Tensão da bateria', s.voltage),
    { label: 'Portas travadas', id: 0x10, a: 0xff, b: s.locked.filter(Boolean).length },
    percent('Vidro do motorista aberto', s.windows[0]),
    percent('Vidro do passageiro aberto', s.windows[1]),
  ],
}

function volts(label: string, value: number): Measure {
  return { label, id: 0x06, a: 100, b: Math.round(value * 10) }
}
function percent(label: string, value: number): Measure {
  return { label, id: 0x02, a: 50, b: Math.round(value * 100) }
}

const engine: EcuDef = {
  address: '01',
  logical: 0x01,
  name: '1.6 TOTALFLEX CCRA',
  part: '032906034CE',
  software: '0001',
  coding: [0x00, 0x00],
  fields: [],
  adaptations: [],
  groups: {
    1: (s) => [
      { label: 'Rotação', id: 0x01, a: 200, b: Math.round(s.rpm / 40) },
      { label: 'Temperatura da água', id: 0x1a, a: 60, b: 60 + s.coolant },
      { label: 'Velocidade', id: 0x07, a: 100, b: Math.round(s.speed) },
      volts('Tensão', s.voltage),
    ],
    60: (s) => [
      percent('Borboleta', s.rpm > 0 ? 0.12 + Math.max(0, s.rpm - 850) / 6000 : 0.14),
      { label: 'Etapa do alinhamento', id: 0x10, a: 0xff, b: s.throttleAligned ? 8 : 0 },
    ],
  },
  tests: [],
  watch: [
    { circuit: 'injectors', codes: [16585, 16586, 16587, 16588] },
    { circuit: 'lambda', codes: [16519] },
    { circuit: 'fuelPump', codes: [16614] },
  ],
  supply: 'engine',
  writable: true,
}

const cluster: EcuDef = {
  address: '17',
  logical: 0x07,
  name: 'KOMBIINSTRUMENT',
  part: '5Z0920860J',
  software: '0003',
  coding: [0x01, 0x04],
  fields: [
    { key: 'beltReminder', byte: 0, bit: 0, label: 'Aviso do cinto', effect: 'O painel avisa quando o motorista está sem cinto.' },
    { key: 'gearHint', byte: 0, bit: 1, label: 'Indicador de marcha', effect: 'O painel sugere a hora de trocar a marcha.' },
  ],
  adaptations: [
    { channel: 2, key: 'serviceDue', label: 'Aviso de revisão (0 zera)', min: 0, max: 1, initial: 1 },
  ],
  groups: {
    1: (s) => [
      { label: 'Velocidade', id: 0x07, a: 100, b: Math.round(s.speed) },
      { label: 'Rotação', id: 0x01, a: 200, b: Math.round(s.rpm / 40) },
      volts('Tensão', s.voltage),
    ],
  },
  tests: [],
  watch: [],
  supply: 'cluster',
  writable: true,
}

const abs: EcuDef = {
  address: '03',
  logical: 0x03,
  name: 'ABS',
  part: 'SIMULADO',
  software: '0001',
  coding: [0x00],
  fields: [],
  adaptations: [],
  groups: {
    1: (s) =>
      ['Roda dianteira esquerda', 'Roda dianteira direita', 'Roda traseira esquerda', 'Roda traseira direita'].map(
        (label) => ({ label, id: 0x07, a: 100, b: Math.round(s.speed) }),
      ),
  },
  tests: [],
  watch: [],
  supply: 'abs',
  writable: false,
}

const airbag: EcuDef = {
  address: '15',
  logical: 0x05,
  name: 'AIRBAG',
  part: 'SIMULADO',
  software: '0001',
  coding: [0x31],
  fields: [],
  adaptations: [],
  groups: { 1: (s) => [volts('Tensão', s.voltage)] },
  tests: [],
  watch: [],
  writable: false,
}

const comfort: EcuDef = {
  address: '46',
  logical: 0x21,
  name: 'KOMFORTGERAET',
  part: '5Z3959433B',
  software: '0002',
  coding: [0x03, 0x00, 0x03, 0x01],
  fields: windowsAndLocks,
  adaptations: [
    { channel: 11, key: 'remoteMatch', label: 'Casar o controle remoto (0 inicia)', min: 0, max: 0, initial: 0 },
    ...bodyAdaptations,
  ],
  groups: bodyGroups,
  tests: bodyTests,
  watch: [
    { circuit: 'horn', codes: [1134] },
    { circuit: 'windows', codes: [668] },
  ],
  supply: 'body',
  writable: true,
}

const bcm: EcuDef = {
  ...comfort,
  address: '09',
  logical: 0x20,
  name: 'BCM',
  part: 'J519 BCM',
  software: '0005',
  fields: [
    ...windowsAndLocks,
    { key: 'laneBlink', byte: 3, bit: 1, label: 'Seta de três piscadas', effect: 'Um toque na alavanca pisca a seta três vezes.' },
    { key: 'comingHome', byte: 3, bit: 2, label: 'Coming Home', effect: 'O farol baixo fica aceso depois de travar, pelo tempo do canal 22.' },
  ],
  adaptations: [
    ...bodyAdaptations,
    { channel: 22, key: 'comingHomeSeconds', label: 'Tempo do Coming Home', unit: 's', min: 5, max: 90, initial: 10 },
  ],
}

export const ecusFor = (era: string): EcuDef[] =>
  era === 'desde-abr-2013' ? [engine, abs, bcm, airbag, cluster] : [engine, abs, airbag, cluster, comfort]
