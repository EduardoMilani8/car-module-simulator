import { useApp } from '../store'

export function Home() {
  const { car, era, setEra, go } = useApp()
  return (
    <div className="home">
      <div className="home-top">
        <h1>{car.name}</h1>
        <p>Encontre os módulos, abra a caixa, conecte o notebook e veja o que cada código muda no carro.</p>
        <div className="row">
          <button type="button" className="primary" onClick={() => go('map')}>Ver os módulos</button>
          <button type="button" className="secondary" onClick={() => go('code')}>Conectar o notebook</button>
        </div>
      </div>
      <div className="home-foot">
        <fieldset>
          <legend>Quando o seu foi feito?</legend>
          {car.eras.map((e) => (
            <label key={e.id} className={e.id === era ? 'era on' : 'era'}>
              <input type="radio" name="era" checked={e.id === era} onChange={() => setEra(e.id)} />
              <span><b>{e.label}</b><small>{e.hint}</small></span>
            </label>
          ))}
          <p className="hint">A elétrica do Fox mudou em abril de 2013. O mês de fabricação aparece na plaqueta do carro.</p>
        </fieldset>
        <dl>
          <div><dt>Motor</dt><dd>{car.engine}</dd></div>
          {car.specs.map((s) => <div key={s.label}><dt>{s.label}</dt><dd>{s.value}</dd></div>)}
        </dl>
      </div>
    </div>
  )
}
