import { documents } from '@/lib/register/live'
import Wizard from './Wizard'
import '../../(register)/register-preview/register-preview.css'

export const dynamic = 'force-dynamic'
export default function Register() {
  return (
    <main className="or-register-preview">
      <aside className="or-brand" aria-label="Looga Organizer">
        <div className="or-logo" aria-label="Looga Organizer">
          <span>
            looga<span className="or-dot">.</span>
          </span>
          <small>ORGANIZER</small>
        </div>
        <div className="or-brand-content">
          <span className="or-origin">MADE IN ABIDJAN</span>
          <p className="or-slogan">
            ABIDJAN BOUGE.
            <br />
            <span>FAIS-LA VIBRER.</span>
          </p>
          <p className="or-brand-description">
            Crée les événements qui font bouger la ville.
          </p>
          <ol className="or-brand-promises">
            {[
              'Imagine ton prochain événement.',
              'Rassemble ton public.',
              'Fais grandir ton activité.',
            ].map((promise, index) => (
              <li key={promise}>
                <span aria-hidden="true">0{index + 1}</span>
                {promise}
              </li>
            ))}
          </ol>
        </div>
        <p className="or-brand-footer">LOOGA · ESPACE PROFESSIONNEL</p>
      </aside>
      <section className="or-main" aria-labelledby="or-register-title">
        <div className="or-content">
          <header className="or-heading">
            <p className="or-kicker">ESPACE ORGANISATEUR</p>
            <h1 id="or-register-title">Rejoins Looga.</h1>
            <p>Crée ton compte organisateur.</p>
          </header>
          <Wizard docs={documents()} />
        </div>
      </section>
    </main>
  )
}
