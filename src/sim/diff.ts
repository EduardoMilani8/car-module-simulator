import { describeFault } from './faults'
import type { Vehicle } from './vehicle'

export interface Change {
  where: string
  what: string
  before: string
  after: string
  effect?: string
}

/** Compara o carro antes e depois de um código, em linguagem de gente. */
export function diff(before: Vehicle, after: Vehicle): Change[] {
  const changes: Change[] = []
  for (const ecu of before.ecus) {
    const a = ecu.address
    const oldCoding = before.state.coding[a]
    const newCoding = after.state.coding[a]
    oldCoding.forEach((byte, i) => {
      for (let bit = 0; bit < 8; bit++) {
        const was = (byte >> bit) & 1
        const is = (newCoding[i] >> bit) & 1
        if (was === is) continue
        const field = ecu.fields.find((f) => f.byte === i && f.bit === bit)
        changes.push({
          where: `${a}, byte ${i}, bit ${bit}`,
          what: field?.label ?? 'Função desconhecida',
          before: was ? 'ligado' : 'desligado',
          after: is ? 'ligado' : 'desligado',
          effect: field ? (is ? field.effect : undefined) : 'Este bit não tem função no simulador. Em um carro real, não mude o que você não conhece.',
        })
      }
    })
    for (const item of ecu.adaptations) {
      const was = before.state.adaptation[a][item.channel]
      const is = after.state.adaptation[a][item.channel]
      if (was !== is) {
        const unit = item.unit ? ` ${item.unit}` : ''
        changes.push({ where: `${a}, canal ${item.channel}`, what: item.label, before: `${was}${unit}`, after: `${is}${unit}` })
      }
    }
    for (const code of before.state.faults[a].filter((c) => !after.state.faults[a].includes(c))) {
      changes.push({ where: `${a}, memória de falhas`, what: describeFault(code), before: 'registrada', after: 'apagada' })
    }
  }
  return changes
}
