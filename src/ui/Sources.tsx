import { useEffect, useRef } from 'react'
import { useApp } from '../store'
import { Badge } from './ModulePanels'

export function Sources({ open, onClose }: { open: boolean; onClose(): void }) {
  const ref = useRef<HTMLDialogElement>(null)
  const sources = useApp((s) => s.car.sources)
  useEffect(() => {
    if (open) ref.current?.showModal()
    else ref.current?.close()
  }, [open])
  return (
    <dialog ref={ref} onClose={onClose} onClick={(e) => e.target === ref.current && onClose()} aria-labelledby="sources-title">
      <div>
        <h2 id="sources-title">De onde vêm os dados</h2>
        <ul className="plain levels">
          <li><Badge level="documentado" /> Está em um manual ou catálogo da lista abaixo.</li>
          <li><Badge level="aproximado" /> A região é a provável, mas a posição exata não foi confirmada.</li>
          <li><Badge level="simulado" /> Bits, canais e grupos de medida da tela Programar. Servem para treinar, não para gravar em um carro.</li>
        </ul>
        <ul className="plain">
          {sources.map((s) => <li key={s.id}><a href={s.url} target="_blank" rel="noreferrer">{s.title}</a><br />{s.used}</li>)}
        </ul>
        <p className="note">Projeto independente, sem ligação com a Volkswagen.</p>
        <button type="button" className="primary" onClick={onClose}>Fechar</button>
      </div>
    </dialog>
  )
}
