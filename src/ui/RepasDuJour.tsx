import { useState } from 'react'
import { modifierJour, type Jour } from '../db/db'
import type { DateJour } from '../logic/dates'
import type { Menu } from '../logic/types'
import { DetailRepas } from './DetailRepas'

export function RepasDuJour({ date, menu, jour }: { date: DateJour; menu: Menu; jour: Jour }) {
  const [ouvert, setOuvert] = useState<string | null>(null)
  const noter = (id: string, champs: { mange?: boolean; note?: string }) =>
    void modifierJour(date, (j) => { j.repas[id] = { ...j.repas[id], ...champs } })
  return (
    <>
      {menu.repas.map((r) => (
        <div className="repas" key={r.id}>
          <button type="button" onClick={() => setOuvert(r.id)}>
            <small>{r.moment}, {r.kcal} kcal{jour.repas[r.id]?.note && ', avec note'}</small>
            <span>{r.titre}</span>
          </button>
          <label className="mange">
            <input type="checkbox" checked={!!jour.repas[r.id]?.mange} aria-label={`${r.moment} mangé`}
              onChange={() => noter(r.id, { mange: !jour.repas[r.id]?.mange })} />
            <span aria-hidden="true">Mangé</span>
          </label>
          <ul className="quantites" aria-label={`Quantités, ${r.moment}`}>
            {r.portion_recette && <li className="recette"><b>1 portion</b> de la recette, {r.repere.replace('p. ', 'p.\u00a0')}, plus :</li>}
            {r.ingredients.map((i) => <li key={i.nom}><b>{i.g}&nbsp;g</b><span>{i.nom}</span></li>)}
          </ul>
        </div>
      ))}
      {ouvert && <DetailRepas repas={menu.repas.find((r) => r.id === ouvert)!} etat={jour.repas[ouvert]}
        onChange={(champs) => noter(ouvert, champs)} onFermer={() => setOuvert(null)} />}
    </>
  )
}
