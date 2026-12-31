import { useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { db, modifierMesure, type Reglages } from '../db/db'
import { ajouterJours, dateLisible, ecartJours, type DateJour } from '../logic/dates'
import { moyennes, TOURS, type Mesure } from '../logic/suivi'
import { Carte, ChampNombre, Echelle, LienAlerte } from './composants'
import { Courbe } from './Courbe'
import { Resume } from './Resume'

export function Suivi({ aujourdhui, reglages }: { aujourdhui: DateJour; reglages: Reglages }) {
  const [choisi, setChoisi] = useState<DateJour | null>(null)
  const date = choisi ?? aujourdhui
  const [resume, setResume] = useState(false)
  const mesures = useLiveQuery(() => db.mesures.orderBy('date').toArray(), [])
  if (!mesures) return null
  const m: Mesure = mesures.find((x) => x.date === date) ?? { date }
  const noter = (champs: Partial<Mesure>) => void modifierMesure(date, champs)
  const derniere = (f: (x: Mesure) => boolean) => mesures.filter((x) => x.date < date && f(x)).at(-1)?.date
  const poids = derniere((x) => x.poids !== undefined)
  const tours = derniere((x) => TOURS.some(([c]) => x[c] !== undefined))
  const quand = (d: DateJour | undefined, rythme: number) => d === undefined ? 'Pas encore de mesure.'
    : `Dernière fois : ${dateLisible(d)}.${ecartJours(d, date) >= rythme ? ' C’est le bon moment pour une nouvelle mesure.' : ''}`
  const debut = reglages.debut
  return (
    <>
      <div className="entete">
        <h1>Suivi</h1>
        <div className="dates">
          <button type="button" className="fleche" aria-label="Jour précédent" onClick={() => setChoisi(ajouterJours(date, -1))}>
            <svg viewBox="0 0 24 24" aria-hidden="true"><path d="m15 5-7 7 7 7" /></svg></button>
          <p className="semaine">{date === aujourdhui ? 'Aujourd’hui' : dateLisible(date)}</p>
          <button type="button" className="fleche" aria-label="Jour suivant" disabled={date >= aujourdhui}
            onClick={() => { const d = ajouterJours(date, 1); setChoisi(d >= aujourdhui ? null : d) }}>
            <svg viewBox="0 0 24 24" aria-hidden="true"><path d="m9 5 7 7-7 7" /></svg></button>
        </div>
      </div>
      <LienAlerte />
      <Carte titre="Chaque soir" genre="objectifs">
        <Echelle legende="Lourdeur des jambes, sur 10" valeur={m.lourdeur} onChange={(lourdeur) => noter({ lourdeur })} />
        <Echelle legende="Nombre de crampes" valeur={m.crampes} onChange={(crampes) => noter({ crampes })} />
        {(m.lourdeur !== undefined || m.crampes !== undefined) &&
          <button type="button" className="discret" onClick={() => noter({ lourdeur: undefined, crampes: undefined })}>Effacer cette saisie</button>}
      </Carte>
      <Carte titre="Poids" genre="sport">
        <p className="consigne">Une fois par semaine ou plus. {quand(poids, 7)}</p>
        <ChampNombre key={date} etiquette="Poids, en kg" decimales valeur={m.poids ?? null} onChange={(v) => noter({ poids: v || undefined })} />
      </Carte>
      <Carte titre="Tours" genre="pas">
        <p className="consigne">Toutes les deux semaines, en cm. {quand(tours, 14)}</p>
        {TOURS.map(([c, nom]) => <ChampNombre key={`${date}-${c}`} etiquette={nom} decimales valeur={m[c] ?? null} onChange={(v) => noter({ [c]: v || undefined })} />)}
      </Carte>
      <Carte titre="Courbes" genre="eau">
        <p className="consigne">Moyennes par semaine.</p>
        <Courbe titre="Poids moyen" unite="kg" points={moyennes(mesures, 'poids', debut)} />
        <Courbe titre="Lourdeur moyenne" unite="sur 10" zero={10} points={moyennes(mesures, 'lourdeur', debut)} />
        <Courbe titre="Crampes par soir, en moyenne" unite="par soir" zero={2} points={moyennes(mesures, 'crampes', debut)} />
      </Carte>
      <button type="button" className="principal" onClick={() => setResume(true)}>Résumé pour le médecin</button>
      {resume && <Resume date={aujourdhui} onFermer={() => setResume(false)} />}
    </>
  )
}
