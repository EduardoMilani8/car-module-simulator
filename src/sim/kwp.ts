import type { Vehicle } from './vehicle'

/** Serviços KWP2000 (ISO 14230) usados aqui. Os parâmetros dentro deles são simulados. */
export const SERVICE: Record<number, string> = {
  0x10: 'Abrir sessão',
  0x14: 'Limpar falhas',
  0x18: 'Ler falhas',
  0x1a: 'Ler identificação',
  0x21: 'Ler grupo de medidas',
  0x30: 'Testar atuador',
  0x31: 'Adaptação ou ajuste básico',
  0x3b: 'Gravar codificação',
}

export const NEGATIVE: Record<number, string> = {
  0x11: 'serviço não aceito por este módulo',
  0x12: 'parâmetro não aceito',
  0x22: 'condições não atendidas',
  0x31: 'valor fora da faixa',
  0x33: 'acesso negado',
}

const refuse = (service: number, reason: number) => [0x7f, service, reason]
const ascii = (text: string, size: number) =>
  Array.from(text.padEnd(size).slice(0, size), (c) => c.charCodeAt(0))

/** O lado do módulo: recebe os bytes do pedido e devolve os bytes da resposta. */
export function respond(vehicle: Vehicle, address: string, request: number[]): number[] {
  const ecu = vehicle.ecu(address)
  if (!ecu) throw new Error(`Não existe módulo no endereço ${address}`)
  const [service, p1, p2, p3, p4, p5] = request

  switch (service) {
    case 0x10:
      return [0x50, p1]

    case 0x1a:
      if (p1 !== 0x9b) return refuse(service, 0x12)
      return [
        0x5a, 0x9b,
        ...ascii(ecu.part, 12),
        ...ascii(ecu.software, 4),
        vehicle.state.coding[address].length,
        ...vehicle.state.coding[address],
        ...ascii(ecu.name, 20),
      ]

    case 0x18: {
      vehicle.recordFaults()
      const codes = vehicle.state.faults[address]
      return [0x58, codes.length, ...codes.flatMap((c) => [c >> 8, c & 0xff, 0x24])]
    }

    case 0x14:
      vehicle.set({ faults: { ...vehicle.state.faults, [address]: [] } })
      vehicle.say(`Memória de falhas do ${address} apagada`)
      return [0x54, 0xff, 0x00]

    case 0x21: {
      const group = ecu.groups[p1]
      if (!group) return refuse(service, 0x31)
      return [0x61, p1, ...group(vehicle.state).flatMap((m) => [m.id, m.a, m.b & 0xff])]
    }

    case 0x30: {
      const test = ecu.tests.find((t) => t.id === p1)
      if (!test) return refuse(service, 0x31)
      vehicle.runTest(test.key)
      return [0x70, p1, 0x07]
    }

    case 0x31: {
      if (!ecu.writable) return refuse(service, 0x33)
      if (p1 === 0xb9) {
        if (address !== '01' || p2 !== 60) return refuse(service, 0x31)
        if (vehicle.state.rpm > 0) return refuse(service, 0x22)
        vehicle.set({ throttleAligned: true })
        vehicle.say('A borboleta aprende os batentes')
        return [0x71, 0xb9, p2]
      }
      const channel = ecu.adaptations.find((a) => a.channel === p3)
      if (p1 !== 0xb8 || !channel) return refuse(service, 0x31)
      if (p2 === 0x02) {
        const value = (p4 << 8) | p5
        if (!(value >= channel.min && value <= channel.max)) return refuse(service, 0x31)
        vehicle.set({
          adaptation: {
            ...vehicle.state.adaptation,
            [address]: { ...vehicle.state.adaptation[address], [p3]: value },
          },
        })
        if (channel.key === 'remoteMatch') vehicle.say('Modo de casar o controle ativado')
        if (channel.key === 'serviceDue' && value === 0) vehicle.say('O aviso de revisão some do painel')
      }
      const now = vehicle.state.adaptation[address][p3]
      return [0x71, 0xb8, p2, p3, now >> 8, now & 0xff]
    }

    case 0x3b: {
      if (!ecu.writable) return refuse(service, 0x33)
      const coding = request.slice(2)
      if (p1 !== 0x9a || coding.length !== vehicle.state.coding[address].length) return refuse(service, 0x12)
      vehicle.set({ coding: { ...vehicle.state.coding, [address]: coding } })
      vehicle.say(`Nova codificação gravada no ${address}`)
      return [0x7b, 0x9a]
    }

    default:
      return refuse(service, 0x11)
  }
}
