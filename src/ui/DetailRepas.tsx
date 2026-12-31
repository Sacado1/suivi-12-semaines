import { useState } from 'react'
import { echangesPour } from '../logic/plan'
import type { Repas } from '../logic/types'
import { Case, Feuille } from './composants'

export function DetailRepas({ repas, etat, onChange, onFermer }: {
  repas: Repas; etat?: { mange?: boolean; note?: string }
  onChange: (c: { mange?: boolean; note?: string }) => void; onFermer: () => void
}) {
  const [note, setNote] = useState(etat?.note ?? '')
  const echanges = echangesPour(repas)
  const repere = repas.repere.replace('p. ', 'p.\u00a0')
  return (
    <Feuille titre={repas.moment} onFermer={onFermer}>
      <p className="seance-titre">{repas.titre}</p>
      <p className="consigne">{repas.kcal} kcal. Repère dans ton guide : {repere}</p>
      {repas.portion_recette && <p className="info">
        Une portion de la recette imprimée dans ton guide, {repere}, plus ce qui suit. Les ingrédients de la recette ne sont pas dans cette liste.
      </p>}
      <h3>{repas.portion_recette ? 'En plus de la recette' : 'Ingrédients'}</h3>
      <ul className="ingredients">{repas.ingredients.map((i) => <li key={i.nom}><span>{i.nom}</span><b>{i.g} g</b></li>)}</ul>
      <Case texte="Mangé" coche={!!etat?.mange} onChange={() => onChange({ mange: !etat?.mange })} />
      {echanges.length > 0 && <>
        <h3>Échanges possibles</h3>
        {echanges.map((e) => (
          <details className="moment" key={e.pour}>
            <summary><b>{e.pour}</b></summary>
            <p className="consigne">Équivaut à :</p>
            <ul className="choix">{e.choix.map((c) => <li key={c}>{c}</li>)}</ul>
          </details>
        ))}
      </>}
      <label className="champ haut"><span>Note</span>
        <textarea rows={3} value={note} onChange={(e) => { setNote(e.target.value); onChange({ note: e.target.value }) }} /></label>
    </Feuille>
  )
}
