import { useEffect, useId, useRef, useState, type ReactNode } from 'react'
import { ajouterJours, dateLisible, lundiDe, type DateJour } from '../logic/dates'
import { plan, position } from '../logic/plan'

export function Case(p: { texte: string; coche: boolean; onChange: () => void; detail?: string }) {
  return (
    <label className="case">
      <input type="checkbox" checked={p.coche} onChange={p.onChange} />
      <span>{p.texte}{p.detail && <small>{p.detail}</small>}</span>
    </label>
  )
}

export function Interrupteur(p: { texte: string; detail?: string; actif: boolean; onChange: (v: boolean) => void }) {
  return (
    <label className="interrupteur">
      <span>{p.texte}{p.detail && <small>{p.detail}</small>}</span>
      <input type="checkbox" role="switch" checked={p.actif} onChange={(e) => p.onChange(e.target.checked)} />
    </label>
  )
}

export function Carte(p: { titre: string; genre: string; resume?: ReactNode; children: ReactNode }) {
  const id = useId()
  return (
    <section className={`carte ${p.genre}`} aria-labelledby={id}>
      <header><h2 id={id}>{p.titre}</h2>{p.resume && <span className="resume">{p.resume}</span>}</header>
      {p.children}
    </section>
  )
}

/** Feuille plein bas d'écran. <dialog> gère le focus et la touche Échap. */
export function Feuille(p: { titre: string; plein?: boolean; onFermer: () => void; children: ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null)
  const id = useId()
  useEffect(() => {
    const d = ref.current!
    if (!d.open) d.showModal()
    return () => d.close()
  }, [])
  return (
    <dialog ref={ref} className={p.plein ? 'feuille plein' : 'feuille'} aria-labelledby={id}
      onCancel={(e) => { e.preventDefault(); p.onFermer() }}
      onClick={(e) => { if (e.target === ref.current) p.onFermer() }}>
      <div className="feuille-corps">
        <header><h2 id={id}>{p.titre}</h2>
          <button type="button" className="discret" onClick={p.onFermer}>Fermer</button></header>
        {p.children}
      </div>
    </dialog>
  )
}

export function Echelle(p: { legende: string; valeur?: number; onChange: (v: number) => void }) {
  const nom = useId()
  return (
    <fieldset className="echelle">
      <legend>{p.legende}</legend>
      <div>{Array.from({ length: 11 }, (_, n) => (
        <label key={n}><input type="radio" name={nom} checked={p.valeur === n} onChange={() => p.onChange(n)} /><span>{n}</span></label>
      ))}</div>
    </fieldset>
  )
}

function SignesAlerte({ onFermer }: { onFermer: () => void }) {
  return (
    <Feuille titre="Signes d’alerte" onFermer={onFermer}>
      <div className="alerte-texte">
        <p>Un seul mollet gonflé, chaud, rouge ou très douloureux : consulte en urgence le jour même, sans masser.</p>
        <p>Essoufflement brutal, douleur dans la poitrine, malaise ou crachat de sang : appelle le 15 ou le 112.</p>
        <p>Perte de force ou de sensibilité, pied froid ou pâle : urgences.</p>
      </div>
      <div className="appels"><a href="tel:15">Appeler le 15</a><a href="tel:112">Appeler le 112</a></div>
    </Feuille>
  )
}

export function LienAlerte() {
  const [ouvert, setOuvert] = useState(false)
  return (
    <>
      <button type="button" className="lien-alerte" onClick={() => setOuvert(true)}>
        <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 4 2.8 20h18.4zM12 10v5M12 17.6v.2" /></svg>Signes d’alerte
      </button>
      {ouvert && <SignesAlerte onFermer={() => setOuvert(false)} />}
    </>
  )
}

/** Enregistre à chaque frappe : rien n'est perdu si l'app se ferme. */
export function ChampNombre(p: { etiquette: string; valeur: number | null; decimales?: boolean; onChange: (v: number | null) => void }) {
  const [texte, setTexte] = useState(p.valeur === null ? '' : String(p.valeur).replace('.', ','))
  return (
    <label className="champ"><span>{p.etiquette}</span>
      <input inputMode={p.decimales ? 'decimal' : 'numeric'} autoComplete="off" value={texte} onChange={(e) => {
        const propre = nettoyer(e.target.value, p.decimales)
        setTexte(propre)
        p.onChange(versNombre(propre))
      }} />
    </label>
  )
}
export function nettoyer(texte: string, decimales = false): string {
  if (!decimales) return texte.replace(/\D/g, '').slice(0, 6)
  const [entier = '', ...suite] = texte.replace(/\./g, ',').replace(/[^\d,]/g, '').split(',')
  return entier.slice(0, 4) + (suite.length ? `,${suite.join('').slice(0, 2)}` : '')
}
export function versNombre(texte: string): number | null {
  const n = Number(texte.replace(',', '.'))
  return texte === '' || texte === ',' || Number.isNaN(n) ? null : n
}

export function EnTeteSemaine({ titre, lundi, aujourdhui, debut, onChange }: {
  titre: string; lundi: DateJour; aujourdhui: DateJour; debut: DateJour; onChange: (l: DateJour) => void
}) {
  const pos = position(ajouterJours(lundi, 6), debut)
  const dimanche = ajouterJours(lundi, 6)
  const court = { weekday: undefined, month: 'short' } as const
  return (
    <div className="entete">
      <h1>{titre}</h1>
      <div className="dates">
        <button type="button" className="fleche" aria-label="Semaine précédente" onClick={() => onChange(ajouterJours(lundi, -7))}>
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="m15 5-7 7 7 7" /></svg></button>
        <p className="semaine">{dateLisible(lundi, court)} au {dateLisible(dimanche, court)}<br />
          {pos.phase === 'avant' ? 'Aperçu, avant le début' : `Semaine ${pos.numero}${pos.phase === 'pendant' ? ` sur ${plan.duree_semaines}` : ''}`}</p>
        <button type="button" className="fleche" aria-label="Semaine suivante" onClick={() => onChange(ajouterJours(lundi, 7))}>
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="m9 5 7 7-7 7" /></svg></button>
      </div>
      {lundi !== lundiDe(aujourdhui) &&
        <button type="button" className="discret centre" onClick={() => onChange(lundiDe(aujourdhui))}>Revenir à cette semaine</button>}
    </div>
  )
}

export function Choix(p: { etiquette: string; valeur?: string; options: [string, string][]; onChange: (v: string) => void }) {
  return (
    <label className="champ choix-liste"><span>{p.etiquette}</span>
      <select value={p.valeur ?? ''} onChange={(e) => p.onChange(e.target.value)}>
        {p.options.map(([v, nom]) => <option key={v} value={v}>{nom}</option>)}
      </select></label>
  )
}

export const JOURS = ['Lundi', 'Mardi', 'Mercredi', 'Jeudi', 'Vendredi', 'Samedi', 'Dimanche']
