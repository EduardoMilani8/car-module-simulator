import { DiagnosticLink } from './link'
import type { CanFrame } from './tp20'
import type { Vehicle } from './vehicle'
import type { FromWorker, ToWorker } from './worker'

export interface RunHandlers {
  onPrint(text: string): void
  onFrame?(frame: CanFrame): void
}

export interface RunResult {
  ok: boolean
  error?: string
  line?: number
}

export interface Run {
  finished: Promise<RunResult>
  stop(): void
}

/** Tempo máximo sem o código falar com o carro nem imprimir nada. */
const SILENCE_LIMIT = 12_000
const PREVIEW_LIMIT = 4_000
/** Espera entre pedidos, para dar tempo de ver os quadros passando. */
const REQUEST_DELAY = 140

export function runCode(code: string, vehicle: Vehicle, handlers: RunHandlers, instant = false): Run {
  const worker = new Worker(new URL('./worker.ts', import.meta.url), { type: 'module' })
  const link = new DiagnosticLink(vehicle, handlers.onFrame)
  const send = (message: ToWorker) => worker.postMessage(message)
  let finish!: (result: RunResult) => void
  let watchdog: ReturnType<typeof setTimeout>
  let ended = false

  const finished = new Promise<RunResult>((resolve) => {
    finish = (result) => {
      if (ended) return
      ended = true
      clearTimeout(watchdog)
      worker.terminate()
      resolve(result)
    }
  })
  const started = performance.now()
  const alive = () => {
    clearTimeout(watchdog)
    // Na prévia o limite é total: um laço sem fim não pode segurar a tela.
    const limit = instant ? Math.max(0, PREVIEW_LIMIT - (performance.now() - started)) : SILENCE_LIMIT
    watchdog = setTimeout(() => finish({ ok: false, error: 'O código demorou demais e foi parado' }), limit)
  }

  worker.onmessage = async (event: MessageEvent<FromWorker>) => {
    if (ended) return
    const message = event.data
    alive()
    if (message.type === 'print') handlers.onPrint(message.text)
    if (message.type === 'done') finish({ ok: true })
    if (message.type === 'error') finish({ ok: false, error: message.message, line: message.line })
    if (message.type === 'call') {
      if (!instant) await new Promise((r) => setTimeout(r, REQUEST_DELAY))
      if (ended) return
      try {
        const [address, body, note] = message.args as [string, number[], string | undefined]
        const value =
          message.op === 'connect' ? link.connect(address)
          : message.op === 'close' ? link.close(address)
          : link.request(address, body, note)
        send({ type: 'result', id: message.id, value })
      } catch (error) {
        send({ type: 'result', id: message.id, error: (error as Error).message })
      }
    }
  }
  worker.onerror = (event) => finish({ ok: false, error: event.message || 'O código não abriu' })
  alive()
  send({ type: 'run', code, instant })

  return { finished, stop: () => finish({ ok: false, error: 'Parado por você' }) }
}
