import { useMemo, useState } from 'react'
import { fuseColor } from '../fuseColors'
import { useApp } from '../store'

const fold = (t: string) => t.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase()

export function FusePanel() {
  const { car, era, fuse, selectFuse, toggleFuse, live, go } = useApp()
  const { fuses, note } = useMemo(() => car.fuses(era), [car, era])
  const [query, setQuery] = useState('')
  const shown = fuses.filter((f) => fold(`${f.n} ${f.text}`).includes(fold(query.trim())))
  const selected = fuses.find((f) => f.n === fuse)
  const out = selected && live.fusesOut.includes(selected.n)
  return (
    <section className="panel">
      <h2>Caixa de fusíveis</h2>
      <p>Fica na ponta do painel, do lado do motorista. Pressione a trava e dobre a tampa para baixo.</p>
      {selected ? (
        <div className="result" aria-live="polite">
          <h3>Fusível {selected.n}{selected.amps ? `, ${selected.amps} A` : ''}</h3>
          <p>{selected.text}</p>
          <div className="actions">
            <button type="button" className="primary" onClick={() => toggleFuse(selected.n)}>{out ? 'Recolocar' : 'Retirar'}</button>
            {selected.circuits && <button type="button" className="secondary" onClick={() => go('code')}>Testar no carro</button>}
          </div>
          {!selected.circuits && <p className="note">Retirar este fusível ainda não muda nada no simulador.</p>}
        </div>
      ) : <p className="note">Escolha um fusível na caixa ou na lista.</p>}
      <label className="search">
        <span>Procurar</span>
        <input type="search" value={query} onChange={(e) => setQuery(e.target.value)} placeholder="buzina, vidro, 44" />
      </label>
      <ul className="fuses">
        {shown.map((f) => (
          <li key={f.n}>
            <button type="button" aria-pressed={f.n === fuse} onClick={() => selectFuse(f.n)}>
              <span className="n">{f.n}</span>
              <span className="amp"><i style={{ background: fuseColor(f.amps) }} />{f.amps ? `${f.amps} A` : '–'}</span>
              <span>{f.text}</span>
              {live.fusesOut.includes(f.n) && <em>fora</em>}
            </button>
          </li>
        ))}
        {!shown.length && <li className="empty">Nenhum fusível com esse nome.</li>}
      </ul>
      <p className="note">{note}</p>
    </section>
  )
}
