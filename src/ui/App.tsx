import { useEffect, useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { db, REGLAGES_DEFAUT } from '../db/db'
import { versDateJour } from '../logic/dates'
import { Aujourdhui } from './Aujourdhui'
import { Menus } from './Menus'
import { PageReglages } from './PageReglages'
import { Sport } from './Sport'
import { Suivi } from './Suivi'

const ONGLETS = [
  ['jour', 'Aujourd’hui', 'M5 5h14v15H5zM5 9h14M9 3v4M15 3v4M9 14l2 2 4-4'],
  ['menus', 'Menus', 'M7 3v7a2 2 0 0 0 4 0V3M9 12v9M17 3c-2 2-3 5-3 9h3zM17 12v9'],
  ['sport', 'Sport', 'M3 10v4M6 7v10M18 7v10M21 10v4M6 12h12'],
  ['suivi', 'Suivi', 'M4 4v16h16M7 15l4-4 3 2 5-6'],
  ['reglages', 'Réglages', 'M4 7h9M17 7h3M4 17h3M11 17h9M15 5v4M9 15v4'],
] as const

/** La date du téléphone, mise à jour à minuit ou quand l'app revient à l'écran. */
function useMaintenant() {
  const [maintenant, setMaintenant] = useState(() => new Date())
  useEffect(() => {
    const maj = () => setMaintenant(new Date())
    const minuteur = setInterval(maj, 30_000)
    document.addEventListener('visibilitychange', maj)
    return () => { clearInterval(minuteur); document.removeEventListener('visibilitychange', maj) }
  }, [])
  return maintenant
}

export function App() {
  const [onglet, setOnglet] = useState<string>('jour')
  const maintenant = useMaintenant()
  const reglages = useLiveQuery(async () => ({ ...REGLAGES_DEFAUT, ...(await db.reglages.get('moi')) }))
  useEffect(() => {
    if (!reglages) return
    document.documentElement.dataset.theme = reglages.theme
  }, [reglages])
  if (!reglages) return null
  const aujourdhui = versDateJour(maintenant)
  return (
    <>
      <main>
        {onglet === 'jour' && <Aujourdhui aujourdhui={aujourdhui} heure={maintenant.getHours()} reglages={reglages} />}
        {onglet === 'menus' && <Menus aujourdhui={aujourdhui} reglages={reglages} />}
        {onglet === 'sport' && <Sport aujourdhui={aujourdhui} reglages={reglages} />}
        {onglet === 'suivi' && <Suivi aujourdhui={aujourdhui} reglages={reglages} />}
        {onglet === 'reglages' && <PageReglages reglages={reglages} />}
      </main>
      <nav aria-label="Navigation principale">
        {ONGLETS.map(([id, nom, trace]) => (
          <button key={id} type="button" aria-current={onglet === id ? 'page' : undefined}
            onClick={() => { setOnglet(id); window.scrollTo(0, 0) }}>
            <svg viewBox="0 0 24 24" aria-hidden="true"><path d={trace} /></svg>{nom}
          </button>
        ))}
      </nav>
    </>
  )
}
