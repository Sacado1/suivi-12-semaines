import { useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { db, modifierSemaine, type Reglages, type SeanceNotee } from '../db/db'
import { ajouterJours, dateLisible, lundiDe, type DateJour } from '../logic/dates'
import { jourDuPlan, permuter, titreProgramme } from '../logic/plan'
import { Choix, EnTeteSemaine, JOURS, LienAlerte } from './composants'
import { SeanceDuJour } from './DetailSeance'

const commencee = (s?: SeanceNotee) => !!s && (s.faite || !!s.mollets || !!s.series || s.douleur !== undefined || !!s.crampeEffort || s.type === 'course')

export function Sport({ aujourdhui, reglages }: { aujourdhui: DateJour; reglages: Reglages }) {
  const [lundi, setLundi] = useState(() => lundiDe(aujourdhui))
  const [ouverte, setOuverte] = useState<DateJour | null>(null)
  const dates = JOURS.map((_, i) => ajouterJours(lundi, i))
  const donnees = useLiveQuery(async () => ({
    lundi, semaine: await db.semaines.get(lundi), seances: await db.seances.bulkGet(JOURS.map((_, i) => ajouterJours(lundi, i))),
  }), [lundi])
  const pret = donnees?.lundi === lundi ? donnees : null
  const ordre = pret?.semaine?.sport
  return (
    <>
      <EnTeteSemaine titre="Sport" lundi={lundi} aujourdhui={aujourdhui} debut={reglages.debut} onChange={setLundi} />
      <LienAlerte />
      {pret && ordre && Object.keys(ordre).length > 0 && !pret.seances.some(commencee) &&
        <button type="button" className="secondaire" onClick={() => void modifierSemaine(lundi, (s) => { delete s.sport })}>Remettre l’ordre du plan</button>}
      {pret && dates.map((date, i) => {
        const programme = jourDuPlan(date, ordre)
        const seance = pret.seances[i]
        const libres = JOURS.flatMap((n, k): [string, string][] => (k === i || commencee(pret.seances[k]) ? [] : [[String(k + 1), n]]))
        return (
          <section className="carte sport" key={date}>
            <div><p className="consigne">{dateLisible(date)}{date === aujourdhui && ', aujourd’hui'}</p>
              <h2>{seance?.type === 'course' ? 'Course' : titreProgramme(programme)}</h2>
              <p className="consigne">{[programme.extra ?? programme.duree, programme.bloc_mollets && 'bloc mollets', seance?.faite && 'séance faite'].filter(Boolean).join(', ')}</p></div>
            <button type="button" className={date === aujourdhui && !seance?.faite ? 'principal' : 'secondaire'} onClick={() => setOuverte(date)}>
              {seance?.faite ? 'Revoir la séance' : seance?.series ? 'Reprendre' : date === aujourdhui ? 'Commencer' : 'Voir la séance'}</button>
            {!commencee(seance) && libres.length > 0 && <Choix etiquette="Échanger avec" options={[['', 'Choisir'], ...libres]}
              onChange={(v) => v && void modifierSemaine(lundi, (s) => { s.sport = permuter(s.sport, i + 1, Number(v)) })} />}
          </section>
        )
      })}
      {pret && ouverte && dates.includes(ouverte) && <SeanceDuJour date={ouverte} programme={jourDuPlan(ouverte, ordre)}
        seance={pret.seances[dates.indexOf(ouverte)]} reglages={reglages} onFermer={() => setOuverte(null)} />}
    </>
  )
}
