import type { Confidence } from '../cars/types'
import { useApp, useModule } from '../store'

const confidenceText: Record<Confidence, string> = {
  documentado: 'Confirmado em fonte',
  aproximado: 'Posição aproximada',
  simulado: 'Criado para o simulador',
}
export const Badge = ({ level, text }: { level: Confidence; text?: string }) => (
  <span className={`badge ${level}`}>{text ?? confidenceText[level]}</span>
)

const networkName = { tracao: 'CAN de tração, 500 kbit/s', conforto: 'CAN de conforto, 100 kbit/s', direto: 'Ligação direta' }

export function MapPanel() {
  const { modules, select, go } = useApp()
  const module = useModule()
  return (
    <section className="panel">
      <div className="tabs" role="group" aria-label="Módulos do carro">
        {modules.map((m) => (
          <button key={m.id} type="button" aria-pressed={m.id === module.id} onClick={() => select(m.id)}>{m.short}</button>
        ))}
      </div>
      <h2>{module.name}</h2>
      <p className="sub">{module.code}, endereço {module.address} no scanner</p>
      <p>{module.role}</p>
      {module.optional && <p className="note">{module.optional}</p>}
      {module.warning && <p className="warn">{module.warning}</p>}
      <h3>Onde fica</h3>
      <p>{module.place.text}</p>
      <Badge level={module.place.confidence} />
      <h3>O que está ligado nele</h3>
      <ul className="chips">
        {module.links.map((l) => <li key={l.label} className={l.kind}>{l.label}</li>)}
      </ul>
      <dl className="facts">
        <div><dt>Rede</dt><dd>{networkName[module.bus]}</dd></div>
        <div><dt>Alimentação</dt><dd>{module.feeds}</dd></div>
        {module.partNumber && <div><dt>Número da peça</dt><dd>{module.partNumber}</dd></div>}
      </dl>
      <div className="actions">
        {module.guide.length > 0 && <button type="button" className="primary" onClick={() => go('guide')}>Guia até ele</button>}
        <button type="button" className="secondary" onClick={() => go('open')}>Abrir a caixa</button>
        {module.programmable && <button type="button" className="secondary" onClick={() => go('code')}>Programar</button>}
      </div>
    </section>
  )
}

export function GuidePanel() {
  const { step, setStep, go } = useApp()
  const module = useModule()
  const now = module.guide[step]
  if (!now) return null
  const last = step === module.guide.length - 1
  return (
    <section className="panel guide">
      <button type="button" className="link back" onClick={() => go('map')}>Voltar aos módulos</button>
      <ol className="progress" aria-label="Etapas">
        {module.guide.map((g, i) => (
          <li key={g.title}>
            <button type="button" aria-label={`Etapa ${i + 1}: ${g.title}`} aria-current={i === step ? 'step' : undefined} className={i <= step ? 'done' : ''} onClick={() => setStep(i)} />
          </li>
        ))}
      </ol>
      <div aria-live="polite">
        <p className="sub">Etapa {step + 1} de {module.guide.length}</p>
        <h2>{now.title}</h2>
        <p>{now.text}</p>
        {last && <Badge level={module.place.confidence} />}
      </div>
      <div className="actions">
        <button type="button" className="secondary" disabled={step === 0} onClick={() => setStep(step - 1)}>Anterior</button>
        {last
          ? <button type="button" className="primary" onClick={() => go('open')}>Abrir a caixa</button>
          : <button type="button" className="primary" onClick={() => setStep(step + 1)}>Próxima</button>}
      </div>
      <p className="note">Este caminho é para chegar na peça. Para programar, basta a tomada de diagnóstico, embaixo da coluna de direção, com a bateria ligada.</p>
    </section>
  )
}

export function OpenPanel() {
  const { exploded, setExploded, go, vehicle } = useApp()
  const module = useModule()
  const ecu = module.programmable ? vehicle.ecu(module.address) : undefined
  return (
    <section className="panel">
      <button type="button" className="link back" onClick={() => go('map')}>Voltar aos módulos</button>
      <h2>{module.name}</h2>
      <p className="sub">{module.partNumber ?? module.code}{module.maker ? `, ${module.maker}` : ''}</p>
      <label className="slider">
        Abrir a caixa
        <input type="range" min={0} max={1} step={0.01} value={exploded} onChange={(e) => setExploded(Number(e.target.value))} />
      </label>
      <h3>Conectores</h3>
      {module.connectors.length ? (
        <>
          <ul className="plain">{module.connectors.map((c) => <li key={c.id}><b>{c.id}</b> {c.pins} pinos{c.label && `. ${c.label}`}</li>)}</ul>
          <Badge level={module.connectorsConfidence} text={module.connectorsConfidence === 'aproximado' ? 'Citados junto do módulo, sem confirmação' : undefined} />
        </>
      ) : <p>Não encontrei a pinagem em fonte aberta.</p>}
      {ecu && ecu.fields.length > 0 && (
        <>
          <h3>O que dá para configurar</h3>
          <ul className="plain">{ecu.fields.map((f) => <li key={f.key}><b>{f.label}.</b> {f.effect}</li>)}</ul>
        </>
      )}
      {module.warning && <p className="warn">{module.warning}</p>}
      <p className="note">O interior é uma ilustração. A placa real tem outro desenho.</p>
      {module.programmable && (
        <div className="actions"><button type="button" className="primary" onClick={() => go('code')}>Conectar o notebook</button></div>
      )}
    </section>
  )
}
