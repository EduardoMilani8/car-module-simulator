import { lazy, Suspense, useEffect, useState } from 'react'
import { useApp, type View } from './store'
import { CarControls } from './ui/CarControls'
import { CodePanel } from './ui/CodePanel'
import { FusePanel } from './ui/FusePanel'
import { Home } from './ui/Home'
import { GuidePanel, MapPanel, OpenPanel } from './ui/ModulePanels'
import { Sources } from './ui/Sources'

const Stage = lazy(() => import('./scene/Stage').then((m) => ({ default: m.Stage })))

const nav: { view: View; label: string; hash: string }[] = [
  { view: 'home', label: 'Carro', hash: 'carro' },
  { view: 'map', label: 'Módulos', hash: 'modulos' },
  { view: 'code', label: 'Programar', hash: 'programar' },
  { view: 'fuses', label: 'Fusíveis', hash: 'fusiveis' },
]
const section = (view: View): View => (view === 'guide' || view === 'open' ? 'map' : view)

export function App() {
  const view = useApp((s) => s.view)
  const go = useApp((s) => s.go)
  const [sources, setSources] = useState(false)

  useEffect(() => {
    const read = () => {
      const target = nav.find((n) => n.hash === location.hash.slice(1))
      if (target && target.view !== section(useApp.getState().view)) go(target.view)
    }
    read()
    addEventListener('hashchange', read)
    return () => removeEventListener('hashchange', read)
  }, [go])

  // No celular a página rola; cada tela nova começa do topo.
  useEffect(() => {
    scrollTo(0, 0)
    document.querySelector('main')?.scrollTo(0, 0)
  }, [view])

  return (
    <div className={`app view-${view}`}>
      <header>
        <span className="brand">Simulador de módulos</span>
        <nav aria-label="Seções">
          {nav.map((n) => (
            <a
              key={n.view}
              href={`#${n.hash}`}
              aria-current={section(view) === n.view ? 'page' : undefined}
              onClick={() => go(n.view)}
            >
              {n.label}
            </a>
          ))}
        </nav>
        <button type="button" className="link" onClick={() => setSources(true)}>Fontes</button>
      </header>
      <div className="stage">
        <Suspense fallback={<p className="loading">Montando o carro</p>}>
          <Stage />
        </Suspense>
        {view === 'code' && <CarControls />}
      </div>
      <main>
        {view === 'home' && <Home />}
        {view === 'map' && <MapPanel />}
        {view === 'guide' && <GuidePanel />}
        {view === 'open' && <OpenPanel />}
        {view === 'code' && <CodePanel />}
        {view === 'fuses' && <FusePanel />}
      </main>
      <Sources open={sources} onClose={() => setSources(false)} />
    </div>
  )
}
