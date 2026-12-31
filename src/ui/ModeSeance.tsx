import { useEffect, useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { db, modifierSeance, modifierSerie, type Reglages, type SeanceNotee, type SerieNotee } from '../db/db'
import { dateLisible, type DateJour } from '../logic/dates'
import { nombreSeries, plan, position } from '../logic/plan'
import type { JourProgramme, NomSeance } from '../logic/types'
import { Feuille, LienAlerte, nettoyer, versNombre } from './composants'
import { ApresSeance } from './DetailSeance'

const REPOS_S = 90
const texteNombre = (n: number | null | undefined) => (n == null ? '' : String(n).replace('.', ','))

function useEcranAllume() {
  useEffect(() => {
    let verrou: WakeLockSentinel | undefined, fini = false
    const demander = async () => {
      if (document.visibilityState !== 'visible') return
      try {
        const v = await navigator.wakeLock?.request('screen')
        if (fini) void v?.release()
        else verrou = v
      } catch { /* refusé, par exemple en économie d'énergie : la séance continue */ }
    }
    void demander()
    document.addEventListener('visibilitychange', demander)
    return () => { fini = true; document.removeEventListener('visibilitychange', demander); void verrou?.release() }
  }, [])
}

export function ModeSeance({ date, programme, nom, seance, reglages, onFermer }: {
  date: DateJour; programme: JourProgramme; nom: NomSeance; seance?: SeanceNotee; reglages: Reglages; onFermer: () => void
}) {
  useEcranAllume()
  const { semaine } = position(date, reglages.debut)
  const { titre, exercices } = plan.seances[nom]
  const total = (i: number) => nombreSeries(exercices[i]!.series, semaine)
  const complet = (i: number) => (seance?.series?.[exercices[i]!.nom] ?? []).filter((s) => s.fait).length >= total(i)
  // On reprend au premier exercice qui n'est pas fini.
  const [page, setPage] = useState(() => {
    if (!seance?.series || seance.faite) return 0
    const i = exercices.findIndex((_, k) => !complet(k))
    return i < 0 ? exercices.length : i
  })
  const [finRepos, setFinRepos] = useState<number | null>(null)
  const anciennes = useLiveQuery(() => db.seances.where('date').below(date).reverse().toArray(), [date])
  const debutA = seance?.debutA
  const aller = (n: number) => { setPage(n); document.querySelector('.plein')?.scrollTo(0, 0) }

  if (!anciennes) return null
  const e = exercices[page]
  const derniere = e && anciennes.find((s) => s.series?.[e.nom]?.some((x) => x.fait))
  const perf = derniere?.series![e!.nom]!.filter((x) => x.fait)

  return (
    <Feuille plein titre={`Séance ${nom}`} onFermer={onFermer}>
      <div className="etapes" aria-hidden="true">{exercices.map((x, i) => <i key={x.nom} className={complet(i) ? 'fini' : i === page ? 'ici' : ''} />)}</div>
      {e ? <>
        <p className="consigne">Exercice {page + 1} sur {exercices.length}, {titre}</p>
        <h1>{e.nom}</h1>
        <p className="objectif-serie">{total(page)} × {e.reps}</p>
        <p>{e.point_cle}</p>
        {[4, 8].includes(semaine) && <p className="info">Semaine allégée : une série de moins, à charge égale.</p>}
        <p className="consigne">{perf && derniere
          ? `Dernière fois, ${dateLisible(derniere.date, { weekday: undefined })} : ${perf.map((x) =>
            [x.charge !== null && `${texteNombre(x.charge)} kg`, x.reps !== null && `${x.reps} ${/\bs$/.test(e.reps) ? 's' : 'rép.'}`].filter(Boolean).join(' × ') || 'faite').join(', ')}`
          : 'Première fois : note ta charge pour la retrouver ensuite.'}</p>
        <div className="series">
          {Array.from({ length: total(page) }, (_, i) => (
            <Serie key={`${e.nom}-${i}`} numero={i + 1} secondes={/\bs$/.test(e.reps)} valeur={seance?.series?.[e.nom]?.[i]}
              repere={perf?.[i] ?? perf?.at(-1)}
              onChange={(champs) => {
                if (!debutA) void modifierSeance(date, { type: nom, debutA: Date.now() })
                void modifierSerie(date, nom, e.nom, i, champs)
                if (champs.fait) setFinRepos(Date.now() + REPOS_S * 1000)
              }} />
          ))}
        </div>
        {page === 0 && <details className="moment"><summary><b>Consignes de séance</b></summary>
          <ul className="choix">{plan.consignes_seance.map((c) => <li key={c}>{c}</li>)}</ul></details>}
      </> : <>
        {programme.extra && <p className="info">Pour finir : {programme.extra}.</p>}
        <ApresSeance seance={seance} noter={(champs) => void modifierSeance(date, { type: nom, ...champs })} />
        <LienAlerte />
      </>}
      <div className="bas-seance">
        {finRepos !== null && <Repos key={finRepos} fin={finRepos} onFermer={() => setFinRepos(null)} />}
        <div className="rangee">
          <button type="button" className="secondaire" disabled={page === 0} onClick={() => aller(page - 1)}>Précédent</button>
          {e ? <button type="button" className="principal" onClick={() => aller(page + 1)}>{page === exercices.length - 1 ? 'Terminer' : 'Suivant'}</button>
            : <button type="button" className="principal" onClick={onFermer}>Fermer</button>}
        </div>
      </div>
    </Feuille>
  )
}

function Serie({ numero, secondes, valeur, repere, onChange }: {
  numero: number; secondes: boolean; valeur?: SerieNotee; repere?: SerieNotee; onChange: (c: Partial<SerieNotee>) => void
}) {
  const [charge, setCharge] = useState(texteNombre(valeur?.charge))
  const [reps, setReps] = useState(texteNombre(valeur?.reps))
  const cocher = () => {
    if (valeur?.fait) return onChange({ fait: false })
    // Un champ laissé vide reprend la valeur affichée en gris, celle de la dernière fois.
    const c = charge || texteNombre(repere?.charge), r = reps || texteNombre(repere?.reps)
    setCharge(c); setReps(r)
    onChange({ fait: true, charge: versNombre(c), reps: versNombre(r) })
  }
  return (
    <div className={valeur?.fait ? 'serie faite' : 'serie'} role="group" aria-label={`Série ${numero}`}>
      <b>{numero}</b>
      <label><span>Charge, kg</span><input inputMode="decimal" autoComplete="off" placeholder={texteNombre(repere?.charge)} value={charge}
        onChange={(e) => { const t = nettoyer(e.target.value, true); setCharge(t); onChange({ charge: versNombre(t) }) }} /></label>
      <label><span>{secondes ? 'Secondes' : 'Répétitions'}</span><input inputMode="numeric" autoComplete="off" placeholder={texteNombre(repere?.reps)} value={reps}
        onChange={(e) => { const t = nettoyer(e.target.value).slice(0, 3); setReps(t); onChange({ reps: versNombre(t) }) }} /></label>
      <input type="checkbox" aria-label={`Série ${numero} faite`} checked={!!valeur?.fait} onChange={cocher} />
    </div>
  )
}

function Repos({ fin, onFermer }: { fin: number; onFermer: () => void }) {
  const [reste, setReste] = useState(() => Math.ceil((fin - Date.now()) / 1000))
  const termine = reste <= 0
  useEffect(() => {
    if (termine) { navigator.vibrate?.([200, 100, 200]); return }
    // L'heure de fin est fixe : le compte reste juste si l'écran s'éteint.
    const m = setInterval(() => setReste(Math.ceil((fin - Date.now()) / 1000)), 250)
    return () => clearInterval(m)
  }, [fin, termine])
  return (
    <div className={termine ? 'repos termine' : 'repos'}>
      <p role={termine ? 'status' : 'timer'}>{termine ? 'Repos terminé' : <><strong>{Math.floor(reste / 60)}:{String(reste % 60).padStart(2, '0')}</strong> de repos</>}</p>
      <button type="button" className="discret" onClick={onFermer}>{termine ? 'OK' : 'Passer'}</button>
      {!termine && <progress max={REPOS_S} value={REPOS_S - reste} aria-hidden="true" />}
    </div>
  )
}
