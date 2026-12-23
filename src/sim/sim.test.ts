import { describe, expect, it } from 'vitest'
import { fox2013 } from '../cars/vw-fox-2013'
import { createCar, type Transport } from './client'
import { diff } from './diff'
import { DiagnosticLink } from './link'
import { scriptsFor } from './scripts'
import { type CanFrame, decode, encode } from './tp20'
import { Vehicle } from './vehicle'

const eras = fox2013.eras.map((e) => e.id)

function setup(era = eras[0]) {
  const vehicle = new Vehicle(era, fox2013.fuses(era).fuses, false)
  const frames: CanFrame[] = []
  const link = new DiagnosticLink(vehicle, (f) => frames.push(f))
  const transport: Transport = {
    connect: async (a) => link.connect(a),
    request: async (a, m, n) => link.request(a, m, n),
    close: async (a) => link.close(a),
  }
  return { vehicle, frames, car: createCar(transport) }
}

describe('TP 2.0', () => {
  it('quebra e remonta mensagens de vários tamanhos', () => {
    for (const size of [1, 5, 6, 12, 40]) {
      const message = Array.from({ length: size }, (_, i) => i)
      const { frames, next } = encode(message, 14)
      expect(decode(frames)).toEqual(message)
      expect(frames.every((f) => f.length <= 8)).toBe(true)
      expect(frames.at(-1)![0] >> 4).toBe(1)
      expect(next).toBe((14 + frames.length) % 16)
    }
  })
})

describe('codificação', () => {
  it('muda só o bit pedido e muda o comportamento do carro', async () => {
    const { vehicle, car } = setup()
    const before = vehicle.preview()
    vehicle.act('drive')
    expect(vehicle.state.locked).toEqual([false, false, false, false])
    vehicle.act('drive')

    const ecu = await car.open('46')
    const coding = await ecu.readCoding()
    expect(coding.toString()).toBe('03 00 03 01')
    await ecu.writeCoding(coding.bit(0, 2, true))
    expect((await ecu.readCoding()).toString()).toBe('07 00 03 01')

    const changes = diff(before, vehicle)
    expect(changes.map((c) => c.what)).toEqual(['Travar ao andar'])
    vehicle.act('drive')
    expect(vehicle.state.locked.every(Boolean)).toBe(true)
  })

  it('nega gravação no airbag e no ABS', async () => {
    const { vehicle, car } = setup()
    for (const address of ['15', '03']) {
      const ecu = await car.open(address)
      const before = vehicle.state.coding[address]
      await expect(ecu.writeCoding([0])).rejects.toThrow('acesso negado')
      expect(vehicle.state.coding[address]).toEqual(before)
    }
  })

  it('recusa canal fora da faixa e tamanho errado', async () => {
    const { car } = setup()
    const ecu = await car.open('46')
    await expect(ecu.writeAdaptation(21, 500)).rejects.toThrow('fora da faixa')
    await expect(ecu.writeCoding([1])).rejects.toThrow('parâmetro')
  })
})

describe('alimentação', () => {
  it('não conversa sem ignição, bateria, tomada ou fusível do módulo', async () => {
    const { vehicle, car } = setup()
    vehicle.act('ignition')
    await expect(car.open('46')).rejects.toThrow('ignição')
    vehicle.act('ignition')
    vehicle.set({ battery: false })
    await expect(car.open('46')).rejects.toThrow('bateria')
    vehicle.set({ battery: true })
    vehicle.toggleFuse(27)
    await expect(car.open('46')).rejects.toThrow('fusível')
    vehicle.toggleFuse(27)
    vehicle.toggleFuse(16)
    await expect(car.open('46')).rejects.toThrow('sem alimentação')
  })

  it('a falha volta enquanto o fusível está fora', async () => {
    const { vehicle, car } = setup()
    vehicle.toggleFuse(44)
    const ecu = await car.open('01')
    expect(await ecu.readFaults()).toHaveLength(4)
    await ecu.clearFaults()
    expect(await ecu.readFaults()).toHaveLength(4)
    vehicle.toggleFuse(44)
    await ecu.clearFaults()
    expect(await ecu.readFaults()).toHaveLength(0)
  })

  it('sem fusível a buzina não toca', () => {
    const { vehicle } = setup()
    vehicle.toggleFuse(41)
    vehicle.runTest('horn')
    expect(vehicle.events.at(-1)).toContain('não toca')
  })
})

describe('medidas', () => {
  it('converte os bytes nas unidades certas', async () => {
    const { vehicle, car } = setup()
    vehicle.set({ rpm: 2400, coolant: 90, speed: 40 })
    const ecu = await car.open('01')
    expect(await ecu.measure(1)).toEqual([
      { value: 2400, unit: 'rpm' },
      { value: 90, unit: '°C' },
      { value: 40, unit: 'km/h' },
      { value: 12.4, unit: 'V' },
    ])
  })
})

describe.each(eras)('códigos prontos, %s', (era) => {
  const AsyncFunction = (async () => {}).constructor as new (...a: string[]) => (...a: unknown[]) => Promise<void>

  it.each(scriptsFor(era).map((s) => [s.id, s] as const))('%s roda', async (id, script) => {
    const { vehicle, car } = setup(era)
    const before = vehicle.preview()
    const run = new AsyncFunction('car', 'print', 'sleep', script.code)(car, () => {}, async () => {})
    if (id === 'airbag') return expect(run).rejects.toThrow('acesso negado')
    await run
    const wrote = diff(before, vehicle).length > 0
    if (!script.writes) expect(wrote).toBe(false)
    expect(vehicle.ecu(script.address)).toBeDefined()
  })
})

describe('dados do carro', () => {
  it.each(eras)('módulos programáveis existem no simulador, %s', (era) => {
    const vehicle = new Vehicle(era, [])
    const modules = fox2013.modules(era)
    expect(modules.filter((m) => m.heart)).toHaveLength(1)
    for (const m of modules.filter((m) => m.programmable)) expect(vehicle.ecu(m.address)).toBeDefined()
  })

  it.each(eras)('tem 48 fusíveis em ordem, %s', (era) => {
    expect(fox2013.fuses(era).fuses.map((f) => f.n)).toEqual(Array.from({ length: 48 }, (_, i) => i + 1))
  })
})
