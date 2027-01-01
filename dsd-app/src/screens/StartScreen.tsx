import { getProducts } from '../services/calculations'

export type Route = 'guided' | 'expert'

export function StartScreen({ remember, onRememberChange, onChoose }: {
  remember: boolean
  onRememberChange: (remember: boolean) => void
  onChoose: (route: Route) => void
}) {
  return (
    <main className="start-screen">
      <h1>How do you want to start?</h1>
      <p className="lead muted">Plan ceiling or hanging speakers for your space. Both routes open the same design, so you can switch between Guided and Expert at any point.</p>
      <div className="start-choices">
        <section className="start-guided">
          <h2>Help me choose</h2>
          <p className="lead">Describe the room and what you’ll play in it. We’ll suggest the speakers, how many you need and where they go, and explain why.</p>
          <p>4 short questions. No audio knowledge needed.</p>
          <button type="button" className="secondary-button" onClick={() => onChoose('guided')}>Describe my room</button>
        </section>
        <section className="start-expert">
          <h2>I know what I want</h2>
          <p className="lead">Go straight to every model, transformer tap, and Low-Z option on one screen, with predicted SPL and headroom for your room.</p>
          <p>{getProducts().filter((product) => product.status !== 'discontinued').length} current ceiling and pendant models, plus legacy and discontinued models. Pick any model and tap in one click.</p>
          <button type="button" className="primary-button" onClick={() => onChoose('expert')}>Open the workspace</button>
        </section>
      </div>
      <label className="check-row">
        <input type="checkbox" checked={remember} onChange={(event) => onRememberChange(event.target.checked)} />
        Remember my choice and skip this screen next time
      </label>
      <p className="muted small">To come back here, select the JBL logo.</p>
    </main>
  )
}
