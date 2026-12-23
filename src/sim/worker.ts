/// <reference lib="webworker" />
import { createCar, type Transport } from './client'

/**
 * Roda o código do usuário fora da página. Se ele travar em um laço infinito,
 * a página encerra este worker e continua viva.
 */
export type FromWorker =
  | { type: 'call'; id: number; op: 'connect' | 'request' | 'close'; args: unknown[] }
  | { type: 'print'; text: string }
  | { type: 'done' }
  | { type: 'error'; message: string; line?: number }
export type ToWorker =
  | { type: 'run'; code: string; instant: boolean }
  | { type: 'result'; id: number; value?: unknown; error?: string }

const post = (message: FromWorker) => self.postMessage(message)
const pending = new Map<number, { resolve: (v: unknown) => void; reject: (e: Error) => void }>()
let nextId = 0

const call = <T>(op: 'connect' | 'request' | 'close', ...args: unknown[]) =>
  new Promise<T>((resolve, reject) => {
    const id = nextId++
    pending.set(id, { resolve: resolve as (v: unknown) => void, reject })
    post({ type: 'call', id, op, args })
  })

const transport: Transport = {
  connect: (address) => call('connect', address),
  request: (address, message, note) => call('request', address, message, note),
  close: (address) => call('close', address),
}

const show = (value: unknown): string =>
  typeof value === 'string'
    ? value
    : value !== null && typeof value === 'object' && !Object.hasOwn(value, 'toString') && value.toString === Object.prototype.toString
      ? JSON.stringify(value)
      : String(value)

const AsyncFunction = (async () => {}).constructor as new (...args: string[]) => (...args: unknown[]) => Promise<void>

/** O navegador conta as linhas do cabeçalho da função; aqui elas são descontadas. */
function errorLine(error: Error): number | undefined {
  const match = /<anonymous>:(\d+):\d+/.exec(error.stack ?? '')
  return match ? Number(match[1]) - 2 : undefined
}

self.onmessage = async (event: MessageEvent<ToWorker>) => {
  const message = event.data
  if (message.type === 'result') {
    const waiting = pending.get(message.id)
    pending.delete(message.id)
    if (message.error !== undefined) waiting?.reject(new Error(message.error))
    else waiting?.resolve(message.value)
    return
  }
  const print = (...values: unknown[]) => post({ type: 'print', text: values.map(show).join(' ') })
  const sleep = (ms: number) => new Promise((r) => setTimeout(r, message.instant ? 0 : Math.min(ms, 10_000)))
  try {
    await new AsyncFunction('car', 'print', 'sleep', message.code)(createCar(transport), print, sleep)
    post({ type: 'done' })
  } catch (raw) {
    const error = raw instanceof Error ? raw : new Error(String(raw))
    post({ type: 'error', message: error.message, line: errorLine(error) })
  }
}
