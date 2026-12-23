import { useEffect, useMemo, useRef, useState } from 'react'
import { hex } from '../sim/client'
import type { Change } from '../sim/diff'
import { scriptsFor } from '../sim/scripts'
import { currentCode, useApp } from '../store'
import { Editor } from './Editor'

function Changes({ items }: { items: Change[] }) {
  return (
    <ul className="changes">
      {items.map((c) => (
        <li key={`${c.where}${c.what}`}>
          <b>{c.what}</b>
          <span className="swap"><s>{c.before}</s> <ins>{c.after}</ins></span>
          <small>{c.where}</small>
          {c.effect && <p>{c.effect}</p>}
        </li>
      ))}
    </ul>
  )
}

/** Os bytes do módulo, com um botão para cada bit conhecido. */
function CodingMap({ address }: { address: string }) {
  const bytes = useApp((s) => s.live.coding[address])
  const vehicle = useApp((s) => s.vehicle)
  const setCode = useApp((s) => s.setCode)
  const ecu = vehicle.ecu(address)
  if (!ecu || !bytes) return null
  const write = (byte: number, bit: number, on: boolean, label: string) =>
    setCode(`const modulo = await car.open('${address}')
const codificacao = await modulo.readCoding()
print('Antes: ', codificacao)

// ${label}
codificacao.bit(${byte}, ${bit}, ${on})

await modulo.writeCoding(codificacao)
print('Depois:', await modulo.readCoding())
await modulo.close()
`)
  if (!ecu.fields.length) return <p className="empty">O módulo {address} não tem funções para codificar no simulador.</p>
  return (
    <div className="coding">
      <p className="hex">{hex(bytes)}</p>
      <ul>
        {ecu.fields.map((f) => {
          const on = Boolean((bytes[f.byte] >> f.bit) & 1)
          return (
            <li key={f.key}>
              <span className={on ? 'bit on' : 'bit'}>{on ? 1 : 0}</span>
              <span><b>{f.label}</b><small>byte {f.byte}, bit {f.bit}</small></span>
              <button type="button" onClick={() => write(f.byte, f.bit, !on, f.label)}>{on ? 'Código para desligar' : 'Código para ligar'}</button>
            </li>
          )
        })}
      </ul>
    </div>
  )
}

type Tab = 'saida' | 'can' | 'codificacao'

export function CodePanel() {
  const s = useApp()
  const scripts = useMemo(() => scriptsFor(s.era), [s.era])
  const script = scripts.find((x) => x.id === s.scriptId) ?? scripts[0]
  const code = currentCode(s)
  const [tab, setTab] = useState<Tab>('saida')
  const end = useRef<HTMLDivElement>(null)
  const edited = s.code[s.scriptId] !== undefined && s.code[s.scriptId] !== script.code
  // Um código editado pode falar com outro módulo; o mapa acompanha o que está escrito.
  const address = /car\.open\(\s*['"`](\d{2})['"`]/.exec(code)?.[1] ?? script.address

  useEffect(() => {
    end.current?.scrollTo({ top: end.current.scrollHeight })
  }, [s.log, s.frames, tab])

  const result = useRef<HTMLDivElement>(null)
  useEffect(() => {
    result.current?.scrollIntoView({ block: 'nearest' })
  }, [s.preview, s.lastChanges])

  const run = () => {
    setTab('saida')
    void s.run()
  }

  return (
    <section className="panel code-panel">
      <label className="picker">
        <span>O que você quer fazer</span>
        <select value={script.id} onChange={(e) => s.setScript(e.target.value)} disabled={s.running}>
          {scripts.map((x) => <option key={x.id} value={x.id}>{x.title}</option>)}
        </select>
      </label>
      <p className="summary">
        {script.summary} {edited && <button type="button" className="link" onClick={s.resetCode}>Voltar ao código original</button>}
      </p>

      <Editor value={code} errorLine={s.errorLine} onChange={s.setCode} onRun={run} />

      <div className="actions">
        {s.running
          ? <button type="button" className="primary" onClick={s.stop}>Parar</button>
          : <button type="button" className="primary" onClick={run}>Rodar no carro</button>}
        <button type="button" className="secondary" disabled={s.running || s.previewing} onClick={() => void s.check()}>
          {s.previewing ? 'Conferindo' : 'Ver o que muda antes'}
        </button>
      </div>

      {s.preview && (
        <div className="result" aria-live="polite" ref={result}>
          <h3>Se você rodar agora</h3>
          {s.preview.error && <p className="warn">{s.preview.error}</p>}
          {s.preview.changes.length > 0 && <Changes items={s.preview.changes} />}
          {!s.preview.error && !s.preview.changes.length && <p>Nada é gravado no carro.</p>}
          {s.preview.events.length > 0 && <p className="note">No carro: {[...new Set(s.preview.events)].join('. ')}.</p>}
        </div>
      )}
      {s.lastChanges && s.lastChanges.length > 0 && (
        <div className="result" aria-live="polite" ref={result}>
          <h3>O que mudou no carro</h3>
          <Changes items={s.lastChanges} />
          {script.tryIt && <p className="note">Teste: {script.tryIt}</p>}
        </div>
      )}
      {s.lastChanges && s.lastChanges.length === 0 && script.tryIt && <p className="note">Teste: {script.tryIt}</p>}

      <div className="tabs" role="tablist" aria-label="Notebook">
        <button type="button" role="tab" aria-selected={tab === 'saida'} onClick={() => setTab('saida')}>Saída</button>
        <button type="button" role="tab" aria-selected={tab === 'can'} onClick={() => setTab('can')}>Quadros CAN{s.frameCount ? ` (${s.frameCount})` : ''}</button>
        <button type="button" role="tab" aria-selected={tab === 'codificacao'} onClick={() => setTab('codificacao')}>Codificação do {address}</button>
      </div>
      {tab === 'codificacao' ? <CodingMap address={address} /> : (
        <div className="console" ref={end} role="tabpanel" tabIndex={0} aria-label={tab === 'saida' ? 'Saída' : 'Quadros CAN'}>
          {tab === 'saida' && (s.log.length
            ? s.log.map((l) => <p key={l.id} className={`l-${l.kind}`}>{l.text}</p>)
            : <p className="empty">Rode um código ou use o carro. O que acontecer aparece aqui.</p>)}
          {tab === 'can' && (s.frames.length
            ? s.frames.map((f) => (
                <p key={f.key} className={`f-${f.from}`}>
                  <span>{f.id.toString(16).toUpperCase().padStart(3, '0')}</span><span>{hex(f.data)}</span>{f.note && <em>{f.note}</em>}
                </p>
              ))
            : <p className="empty">Os bytes que passam pelo cabo aparecem aqui.</p>)}
        </div>
      )}
      <p className="note">
        Os bits e canais deste simulador são inventados para treino. No carro de verdade, leia e salve a codificação original e confirme cada função antes de gravar.{' '}
        <button type="button" className="link" onClick={s.resetCar} disabled={s.running}>Restaurar o carro de fábrica</button>
      </p>
    </section>
  )
}
