import { describeFault } from './faults'
import { NEGATIVE, SERVICE } from './kwp'

/** Como o código do usuário fala com o carro. Funciona igual no worker e nos testes. */
export interface Transport {
  connect(address: string): Promise<void>
  request(address: string, message: number[], note?: string): Promise<number[]>
  close(address: string): Promise<void>
}

export const hex = (bytes: ArrayLike<number>) =>
  Array.from(bytes, (b) => b.toString(16).padStart(2, '0').toUpperCase()).join(' ')

/** Codificação longa. `bit` lê; com o terceiro valor, muda. */
export class Coding {
  constructor(public bytes: number[]) {}

  bit(byte: number, bit: number): boolean
  bit(byte: number, bit: number, on: boolean): this
  bit(byte: number, bit: number, on?: boolean): boolean | this {
    if (!(byte in this.bytes) || !(bit >= 0 && bit <= 7)) throw new Error(`Não existe byte ${byte}, bit ${bit} nesta codificação`)
    if (on === undefined) return Boolean((this.bytes[byte] >> bit) & 1)
    this.bytes[byte] = on ? this.bytes[byte] | (1 << bit) : this.bytes[byte] & ~(1 << bit)
    return this
  }

  toString() {
    return hex(this.bytes)
  }
}

/** Fórmulas dos grupos de medida KWP. */
function convert(id: number, a: number, b: number): { value: number; unit: string } {
  switch (id) {
    case 0x01: return { value: a * b * 0.2, unit: 'rpm' }
    case 0x02: return { value: a * b * 0.02, unit: '%' }
    case 0x06: return { value: a * b * 0.001, unit: 'V' }
    case 0x07: return { value: a * b * 0.01, unit: 'km/h' }
    case 0x1a: return { value: b - a, unit: '°C' }
    default: return { value: b, unit: '' }
  }
}

export class Ecu {
  constructor(
    readonly address: string,
    private readonly transport: Transport,
  ) {}

  private async ask(message: number[], note?: string): Promise<number[]> {
    const answer = await this.transport.request(this.address, message, note ?? SERVICE[message[0]])
    if (answer[0] === 0x7f) {
      throw new Error(`O módulo ${this.address} recusou (${SERVICE[answer[1]] ?? 'serviço'}): ${NEGATIVE[answer[2]] ?? 'sem motivo'}`)
    }
    return answer
  }

  async identify() {
    const a = await this.ask([0x1a, 0x9b])
    const text = (from: number, to: number) => String.fromCharCode(...a.slice(from, to)).trim()
    const size = a[18]
    return {
      part: text(2, 14),
      software: text(14, 18),
      name: text(19 + size, a.length),
      coding: new Coding(a.slice(19, 19 + size)),
    }
  }

  async readCoding() {
    return (await this.identify()).coding
  }

  async writeCoding(coding: Coding | number[]) {
    await this.ask([0x3b, 0x9a, ...(coding instanceof Coding ? coding.bytes : coding)])
  }

  async readFaults() {
    const a = await this.ask([0x18, 0x02, 0xff, 0x00])
    return Array.from({ length: a[1] }, (_, i) => {
      const code = (a[2 + i * 3] << 8) | a[3 + i * 3]
      return { code: String(code).padStart(5, '0'), text: describeFault(code) }
    })
  }

  async clearFaults() {
    await this.ask([0x14, 0xff, 0x00])
  }

  async measure(group: number) {
    const a = await this.ask([0x21, group])
    const values = []
    for (let i = 2; i + 2 < a.length; i += 3) {
      const { value, unit } = convert(a[i], a[i + 1], a[i + 2])
      values.push({ value: Math.round(value * 10) / 10, unit })
    }
    return values
  }

  async readAdaptation(channel: number) {
    const a = await this.ask([0x31, 0xb8, 0x01, channel], `Ler canal ${channel}`)
    return (a[4] << 8) | a[5]
  }

  async writeAdaptation(channel: number, value: number) {
    await this.ask([0x31, 0xb8, 0x02, channel, value >> 8, value & 0xff], `Gravar canal ${channel}`)
  }

  async basicSetting(group: number) {
    await this.ask([0x31, 0xb9, group], `Ajuste básico ${group}`)
  }

  async test(output: number) {
    await this.ask([0x30, output, 0x07])
  }

  /** Manda bytes crus, em texto hexadecimal, e devolve a resposta do mesmo jeito. */
  async raw(bytes: string) {
    const message = bytes.trim().split(/\s+/).map((b) => Number.parseInt(b, 16))
    if (!message.length || message.some((b) => !(b >= 0 && b <= 255))) throw new Error(`Bytes inválidos: "${bytes}"`)
    return hex(await this.transport.request(this.address, message, 'Bytes crus'))
  }

  async close() {
    await this.transport.close(this.address)
  }
}

export const createCar = (transport: Transport) => ({
  async open(address: string | number) {
    const id = String(address).padStart(2, '0')
    await transport.connect(id)
    const ecu = new Ecu(id, transport)
    await transport.request(id, [0x10, 0x89], SERVICE[0x10])
    return ecu
  },
})
