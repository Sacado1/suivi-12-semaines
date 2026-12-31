import { useLiveQuery } from 'dexie-react-hooks'
import { db } from '../db/db'
import { dateLisible, type DateJour } from '../logic/dates'
import { resumeMedecin, TOURS } from '../logic/suivi'
import { Feuille } from './composants'

const n = (v: number | null | undefined) => (v == null ? 'non noté' : v.toLocaleString('fr-FR', { maximumFractionDigits: 1 }))
const court = (d: DateJour) => dateLisible(d, { weekday: undefined, month: 'short' })

export function Resume({ date, onFermer }: { date: DateJour; onFermer: () => void }) {
  const r = useLiveQuery(async () => resumeMedecin(date, await db.mesures.toArray(), await db.seances.toArray()), [date])
  if (!r) return null
  const annee = { weekday: undefined, year: 'numeric' } as const
  return (
    <Feuille plein titre="Résumé pour le médecin" onFermer={onFermer}>
      <p>Du {dateLisible(r.depuis, annee)} au {dateLisible(r.jusque, annee)}. Valeurs notées par le patient, sans interprétation.</p>
      {r.semaines.map((s) => (
        <section key={s.du} className="bloc-resume">
          <h3>{court(s.du)} au {court(s.au)}</h3>
          <dl>
            <dt>Lourdeur moyenne, sur 10</dt><dd>{n(s.lourdeur)}</dd>
            <dt>Crampes</dt><dd>{s.crampes === null ? 'non noté' : `${s.crampes} en ${s.soirs} soir${s.soirs > 1 ? 's' : ''} noté${s.soirs > 1 ? 's' : ''}`}</dd>
            <dt>Douleur à l’effort moyenne, sur 10</dt><dd>{n(s.douleur)}</dd>
            <dt>Séances avec crampe</dt><dd>{s.crampesEffort}</dd>
          </dl>
        </section>
      ))}
      <h3>Mesures</h3>
      {r.mesuresCorps.length === 0 && <p>Aucune mesure sur la période.</p>}
      {r.mesuresCorps.map((m) => (
        <section key={m.date} className="bloc-resume"><h3>{court(m.date)}</h3><dl>
          {m.poids !== undefined && <><dt>Poids</dt><dd>{n(m.poids)} kg</dd></>}
          {TOURS.map(([c, nom]) => m[c] !== undefined && <div key={c}><dt>{nom}</dt><dd>{n(m[c])} cm</dd></div>)}
        </dl></section>
      ))}
      <button type="button" className="principal sans-impression" onClick={() => window.print()}>Imprimer ou enregistrer en PDF</button>
    </Feuille>
  )
}
