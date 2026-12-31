import { useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { db, fermerMessage, modifierReglages, type Reglages } from '../db/db'
import type { DateJour } from '../logic/dates'
import { palierKcal } from '../logic/plan'
import { conseils, PAS_EN_PLUS } from '../logic/suivi'
import { Resume } from './Resume'

export function Conseils({ date, reglages }: { date: DateJour; reglages: Reglages }) {
  const d = useLiveQuery(async () => ({ mesures: await db.mesures.toArray(), fermes: (await db.messages.toArray()).map((m) => m.id) }), [])
  const [resume, setResume] = useState(false)
  if (!d) return null
  const liste = conseils({ date, debut: reglages.debut, mesures: d.mesures, palierKcal: reglages.palierKcal, pasDepart: reglages.pasDepart, fermes: d.fermes })
  return (
    <>
      {liste.map((c) => {
        const fermer = () => void fermerMessage(c.id)
        return (
          <div className="info conseil" key={c.id} role="status">
            {c.genre === 'palier' && <>
              <p>Ton poids moyen a baissé de plus de 1 % en une semaine. Tu peux manger un peu plus : le palier +{c.ajout} kcal ajoute {palierKcal(c.ajout).texte}.</p>
              <button type="button" className="principal" onClick={() => { void modifierReglages({ palierKcal: c.ajout }); fermer() }}>Passer à +{c.ajout} kcal</button></>}
            {c.genre === 'dieteticien' && <p>Ton poids moyen a baissé de plus de 1 % en une semaine, même avec +400 kcal. Parles-en à un diététicien.</p>}
            {c.genre === 'pas' && (reglages.pasDepart === null
              ? <p>Ton poids moyen est stable depuis deux semaines. Tu peux marcher {PAS_EN_PLUS.toLocaleString('fr-FR')} pas de plus par jour.</p>
              : <><p>Ton poids moyen est stable depuis deux semaines. Tu peux ajouter {PAS_EN_PLUS.toLocaleString('fr-FR')} pas à ton objectif.</p>
                <button type="button" className="principal" onClick={() => { void modifierReglages({ pasDepart: reglages.pasDepart! + PAS_EN_PLUS }); fermer() }}>Ajouter {PAS_EN_PLUS.toLocaleString('fr-FR')} pas</button></>)}
            {c.genre === 'medecin' && <><p>La lourdeur ou les crampes ne vont pas mieux qu’en semaine 1. Tu peux revoir ton médecin avec ton résumé.</p>
              <button type="button" className="principal" onClick={() => setResume(true)}>Voir le résumé</button></>}
            <button type="button" className="discret" onClick={fermer}>Fermer ce message</button>
          </div>
        )
      })}
      {resume && <Resume date={date} onFermer={() => setResume(false)} />}
    </>
  )
}
