import { respond } from './kwp'
import * as tp from './tp20'
import type { Vehicle } from './vehicle'

/** O cabo: abre o canal com cada módulo e transforma mensagens em quadros CAN. */
export class DiagnosticLink {
  private open = new Map<string, { tx: number; rx: number }>()

  constructor(
    private readonly vehicle: Vehicle,
    private readonly onFrame: (frame: tp.CanFrame) => void = () => {},
  ) {}

  private check(address: string) {
    const { vehicle } = this
    if (!vehicle.state.battery) throw new Error('Sem comunicação: a bateria está desligada')
    if (!vehicle.powered('obd')) throw new Error('A interface não liga: a tomada de diagnóstico está sem fusível')
    if (!vehicle.state.ignition) throw new Error('Nenhum módulo respondeu: ligue a ignição')
    const ecu = vehicle.ecu(address)
    if (!ecu) throw new Error(`Nenhum módulo respondeu no endereço ${address}`)
    if (ecu.supply && !vehicle.powered(ecu.supply)) {
      throw new Error(`O módulo ${address} não respondeu: ele está sem alimentação`)
    }
    return ecu
  }

  connect(address: string) {
    const ecu = this.check(address)
    this.onFrame({ id: tp.SETUP_ID, data: tp.setupRequest(ecu.logical), from: 'notebook', note: `Abrir canal com o ${address}` })
    this.onFrame({ id: tp.SETUP_ID + ecu.logical, data: tp.setupReply(), from: 'modulo', note: 'Canal aceito' })
    this.onFrame({ id: tp.TX_ID, data: tp.PARAMS_REQUEST, from: 'notebook', note: 'Combinar tempos' })
    this.onFrame({ id: tp.RX_ID, data: tp.PARAMS_REPLY, from: 'modulo' })
    this.open.set(address, { tx: 0, rx: 0 })
  }

  request(address: string, message: number[], note?: string): number[] {
    this.check(address)
    const channel = this.open.get(address)
    if (!channel) throw new Error(`Abra o módulo ${address} antes de falar com ele`)
    const sent = tp.encode(message, channel.tx)
    sent.frames.forEach((data, i) => this.onFrame({ id: tp.TX_ID, data, from: 'notebook', note: i ? undefined : note }))
    channel.tx = sent.next
    this.onFrame({ id: tp.RX_ID, data: tp.ack(sent.next), from: 'modulo' })

    const answer = respond(this.vehicle, address, message)
    const received = tp.encode(answer, channel.rx)
    received.frames.forEach((data) => this.onFrame({ id: tp.RX_ID, data, from: 'modulo' }))
    channel.rx = received.next
    this.onFrame({ id: tp.TX_ID, data: tp.ack(received.next), from: 'notebook' })
    return tp.decode(received.frames)
  }

  close(address: string) {
    if (!this.open.delete(address)) return
    this.onFrame({ id: tp.TX_ID, data: tp.DISCONNECT, from: 'notebook', note: `Fechar canal com o ${address}` })
  }
}
