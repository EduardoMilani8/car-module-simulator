import { useApp } from '../store'
import type { Action } from '../sim/vehicle'

/** O que o motorista faz: serve para ver o efeito de cada código. */
export function CarControls() {
  const live = useApp((s) => s.live)
  const act = useApp((s) => s.act)
  const all = live.locked.every(Boolean)
  const none = !live.locked.some(Boolean)
  const buttons: { action: Action; label: string }[] = [
    { action: 'remoteLock', label: 'Travar no controle' },
    { action: 'remoteUnlock', label: 'Destravar no controle' },
    { action: 'drive', label: live.speed > 0 ? 'Parar' : 'Simular 40 km/h' },
    { action: 'laneTap', label: 'Toque na seta' },
    { action: 'ignition', label: live.ignition ? 'Desligar ignição' : 'Ligar ignição' },
  ]
  return (
    <div className="car-controls">
      <p className="status" aria-live="polite">
        <span className={live.ignition ? 'on' : ''}>Ignição {live.ignition ? 'ligada' : 'desligada'}</span>
        <span className={none ? '' : 'on'}>{all ? 'Portas travadas' : none ? 'Portas destravadas' : 'Só o motorista destravado'}</span>
        <span>{Math.round(live.speed)} km/h</span>
        {live.fusesOut.length > 0 && <span className="bad">Sem fusível {live.fusesOut.join(', ')}</span>}
      </p>
      <div className="row" role="group" aria-label="Usar o carro">
        {buttons.map((b) => <button key={b.action} type="button" onClick={() => act(b.action)}>{b.label}</button>)}
      </div>
    </div>
  )
}
