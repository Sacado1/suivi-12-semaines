import { useState } from 'react'
import { db, type Objectif } from '../db/db'
import type { DateJour } from '../logic/dates'
import { Carte, Case, Feuille, JOURS } from './composants'

export function Objectifs({ tous, duJour, aujourdhui, coches, onCocher }: {
  tous: Objectif[]; duJour: Objectif[]; aujourdhui: DateJour; coches: Record<string, true>; onCocher: (id: string) => void
}) {
  const [gerer, setGerer] = useState(false)
  return (
    <Carte titre="Mes objectifs" genre="objectifs">
      {duJour.map((o) => <Case key={o.id} texte={o.texte} coche={!!coches[o.id]} onChange={() => onCocher(o.id)} />)}
      {duJour.length === 0 && <p className="consigne">{tous.length ? 'Rien de prévu ce jour-là.' : 'Ajoute ici ce que tu veux suivre en plus du plan.'}</p>}
      <button type="button" className="secondaire" onClick={() => setGerer(true)}>{tous.length ? 'Gérer mes objectifs' : 'Ajouter un objectif'}</button>
      {gerer && <Gestion objectifs={tous} aujourdhui={aujourdhui} onFermer={() => setGerer(false)} />}
    </Carte>
  )
}

function Gestion({ objectifs, aujourdhui, onFermer }: { objectifs: Objectif[]; aujourdhui: DateJour; onFermer: () => void }) {
  const [edition, setEdition] = useState<Objectif | null>(objectifs.length ? null : nouveau(objectifs))
  const [supprime, setSupprime] = useState<Objectif | null>(null)

  const deplacer = (i: number, sens: -1 | 1) => {
    const liste = [...objectifs]
    const [o] = liste.splice(i, 1)
    liste.splice(i + sens, 0, o!)
    void db.objectifs.bulkPut(liste.map((x, ordre) => ({ ...x, ordre })))
  }

  if (edition) return (
    <Feuille key="edition" titre={objectifs.some((o) => o.id === edition.id) ? 'Modifier l’objectif' : 'Nouvel objectif'} onFermer={onFermer}>
      <form onSubmit={(e) => {
        e.preventDefault()
        void db.objectifs.put({ ...edition, texte: edition.texte.trim() })
        setEdition(null)
      }}>
        <label className="champ haut"><span>Objectif</span>
          <input value={edition.texte} maxLength={120} onChange={(e) => setEdition({ ...edition, texte: e.target.value })} /></label>
        <fieldset className="jours"><legend>Jours où il s’affiche</legend>
          {JOURS.map((nom, i) => <Case key={nom} texte={nom} coche={edition.jours.includes(i + 1)} onChange={() => setEdition({
            ...edition, jours: edition.jours.includes(i + 1) ? edition.jours.filter((j) => j !== i + 1) : [...edition.jours, i + 1].sort(),
          })} />)}
        </fieldset>
        <div className="rangee">
          <button type="submit" className="principal" disabled={!edition.texte.trim() || !edition.jours.length}>Enregistrer</button>
          <button type="button" className="discret" onClick={() => (objectifs.length ? setEdition(null) : onFermer())}>Annuler</button>
        </div>
      </form>
    </Feuille>
  )

  return (
    <Feuille key="liste" titre="Mes objectifs" onFermer={onFermer}>
      <ul className="gestion">{objectifs.map((o, i) => (
        <li key={o.id}><p>{o.texte}</p>
          <div className="rangee">
            <button type="button" className="secondaire carre" aria-label={`Monter ${o.texte}`} disabled={i === 0} onClick={() => deplacer(i, -1)}>↑</button>
            <button type="button" className="secondaire carre" aria-label={`Descendre ${o.texte}`} disabled={i === objectifs.length - 1} onClick={() => deplacer(i, 1)}>↓</button>
            <button type="button" className="discret" aria-label={`Modifier ${o.texte}`} onClick={() => setEdition(o)}>Modifier</button>
            <button type="button" className="discret" aria-label={`Supprimer ${o.texte}`}
              onClick={() => { void db.objectifs.put({ ...o, supprimeLe: aujourdhui }); setSupprime(o) }}>Supprimer</button>
          </div></li>
      ))}</ul>
      {supprime && <p className="info ligne" role="status"><span>« {supprime.texte} » est supprimé.</span>
        <button type="button" className="discret" onClick={() => { void db.objectifs.put(supprime); setSupprime(null) }}>Annuler</button></p>}
      <button type="button" className="principal" onClick={() => setEdition(nouveau(objectifs))}>Ajouter un objectif</button>
    </Feuille>
  )
}

const nouveau = (objectifs: Objectif[]): Objectif =>
  ({ id: crypto.randomUUID(), texte: '', jours: [1, 2, 3, 4, 5, 6, 7], ordre: Math.max(-1, ...objectifs.map((o) => o.ordre)) + 1 })
