/**
 * Transporte VW TP 2.0: leva mensagens de diagnóstico longas em quadros CAN de 8 bytes.
 * O formato segue a implementação citada em `sources` (ecu_diagnostics, vwtp.rs).
 */
export interface CanFrame {
  id: number
  data: number[]
  from: 'notebook' | 'modulo'
  note?: string
}

export const SETUP_ID = 0x200
/** Identificador que o módulo usa para responder, combinado na abertura do canal. */
export const RX_ID = 0x300
export const TX_ID = 0x740

export function setupRequest(logical: number): number[] {
  return [logical, 0xc0, 0x00, 0x10, RX_ID & 0xff, RX_ID >> 8, 0x01]
}

export function setupReply(): number[] {
  return [0x00, 0xd0, RX_ID & 0xff, RX_ID >> 8, TX_ID & 0xff, TX_ID >> 8, 0x01]
}

export const PARAMS_REQUEST = [0xa0, 0x0f, 0x8a, 0xff, 0x32, 0xff]
export const PARAMS_REPLY = [0xa1, 0x0f, 0x8a, 0xff, 0x4a, 0xff]
export const DISCONNECT = [0xa8]

/** Quebra a mensagem em quadros. O contador tem 4 bits e continua entre mensagens. */
export function encode(message: number[], sequence: number): { frames: number[][]; next: number } {
  const body = [message.length >> 8, message.length & 0xff, ...message]
  const frames: number[][] = []
  let seq = sequence
  for (let i = 0; i < body.length; i += 7) {
    const last = i + 7 >= body.length
    frames.push([(last ? 0x10 : 0x20) | seq, ...body.slice(i, i + 7)])
    seq = (seq + 1) & 0x0f
  }
  return { frames, next: seq }
}

/** Junta os quadros de novo. Lança erro se faltar byte. */
export function decode(frames: number[][]): number[] {
  const body = frames.flatMap((frame) => frame.slice(1))
  const length = (body[0] << 8) | body[1]
  const message = body.slice(2, 2 + length)
  if (message.length !== length) throw new Error('Mensagem TP 2.0 incompleta')
  return message
}

export const ack = (next: number): number[] => [0xb0 | (next & 0x0f)]
