import { useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { basculer, db, jourVide, modifierSemaine, type Reglages } from '../db/db'
import { ajouterJours, dateLisible, lundiDe, type DateJour } from '../logic/dates'
import { jourSource, menuDuJour, palierKcal, permuter, plan } from '../logic/plan'
import type { JourSemaine } from '../logic/types'
import { Carte, Case, Choix, EnTeteSemaine, JOURS } from './composants'
import { RepasDuJour } from './RepasDuJour'

const VUES = [['semaine', 'Semaine'], ['courses', 'Courses'], ['echanges', 'Échanges']] as const

export function Menus({ aujourdhui, reglages }: { aujourdhui: DateJour; reglages: Reglages }) {
  const [vue, setVue] = useState<string>('semaine')
  const [lundi, setLundi] = useState(() => lundiDe(aujourdhui))
  const palier = palierKcal(reglages.palierKcal)
  return (
    <>
      <EnTeteSemaine titre="Menus" lundi={lundi} aujourdhui={aujourdhui} debut={reglages.debut} onChange={setLundi} />
      <div className="vues" role="group" aria-label="Partie des menus">
        {VUES.map(([id, nom]) => <button key={id} type="button" aria-pressed={vue === id} onClick={() => setVue(id)}>{nom}</button>)}
      </div>
      {vue === 'semaine' && <SemaineMenus key={lundi} lundi={lundi} aujourdhui={aujourdhui} palier={palier} />}
      {vue === 'courses' && <Courses key={lundi} lundi={lundi} palier={palier} />}
      {vue === 'echanges' && <Carte titre="Échanges" genre="repas-jour">
        <p className="consigne">Dans chaque ligne, les quantités se remplacent entre elles.</p>
        {plan.echanges.map((e) => <div key={e.pour} className="echange"><h3>{e.pour}</h3>
          <ul className="choix">{e.choix.map((c) => <li key={c}>{c}</li>)}</ul></div>)}
      </Carte>}
    </>
  )
}

type Palier = ReturnType<typeof palierKcal>

function SemaineMenus({ lundi, aujourdhui, palier }: { lundi: DateJour; aujourdhui: DateJour; palier: Palier }) {
  const donnees = useLiveQuery(async () => ({
    semaine: await db.semaines.get(lundi),
    jours: await db.jours.bulkGet(JOURS.map((_, i) => ajouterJours(lundi, i))),
  }), [lundi])
  const [ouverts, setOuverts] = useState<Record<string, boolean>>({ [aujourdhui]: true })
  if (!donnees) return null
  const ordre = donnees.semaine?.menus
  const change = ordre && Object.keys(ordre).length > 0
  return (
    <>
      {change && <div className="info">
        <p>Tu as changé l’ordre des jours, pour cette semaine seulement. La liste « Cuisine » du mercredi et du dimanche garde l’ordre du plan.</p>
        <button type="button" className="secondaire" onClick={() => void modifierSemaine(lundi, (s) => { delete s.menus })}>Remettre l’ordre du plan</button>
      </div>}
      {JOURS.map((nom, i) => {
        const js = (i + 1) as JourSemaine
        const date = ajouterJours(lundi, i)
        const source = jourSource(js, ordre)
        const menu = menuDuJour(source)
        return (
          <section className="carte repas-jour" key={date}>
            <details className="moment sans-trait" open={!!ouverts[date]}
              onToggle={(e) => { const o = e.currentTarget.open; setOuverts((v) => ({ ...v, [date]: o })) }}>
              <summary><span><b>{dateLisible(date)}{date === aujourdhui && ', aujourd’hui'}</b>
                <small>{(menu.kcal + palier.ajout).toLocaleString('fr-FR')} kcal, {menu.proteines_g} g de protéines{source !== js && `, menu du ${JOURS[source - 1]!.toLowerCase()}`}</small></span></summary>
              {palier.ajout > 0 && <p className="consigne">À ajouter (+{palier.ajout} kcal) : {palier.texte}</p>}
              <RepasDuJour date={date} menu={menu} jour={{ ...jourVide(date), ...donnees.jours[i] }} />
              <Choix etiquette={`Intervertir ${nom.toLowerCase()} avec`} options={[['', 'Choisir'], ...JOURS.flatMap((n, k): [string, string][] => (k === i ? [] : [[String(k + 1), n]]))]}
                onChange={(v) => v && void modifierSemaine(lundi, (s) => { s.menus = permuter(s.menus, js, Number(v)) })} />
            </details>
          </section>
        )
      })}
    </>
  )
}

const majuscule = (t: string) => t.charAt(0).toUpperCase() + t.slice(1)

function Courses({ lundi, palier }: { lundi: DateJour; palier: Palier }) {
  const donnees = useLiveQuery(async () => ({ semaine: await db.semaines.get(lundi), articles: await db.articles.toArray() }), [lundi])
  const [texte, setTexte] = useState('')
  const [avant, setAvant] = useState<Record<string, true> | null>(null)
  if (!donnees) return null
  const coches = donnees.semaine?.courses ?? {}
  const cocher = (cle: string) => { setAvant(null); void modifierSemaine(lundi, (s) => { s.courses ??= {}; basculer(s.courses, cle) }) }
  const total = plan.courses.reduce((t, r) => t + r.articles.length, 0) + donnees.articles.length
  return (
    <>
      <div className="info">
        <p>{Object.keys(coches).length} sur {total} dans le panier. Les cases repartent à zéro chaque lundi.</p>
        {palier.ajout > 0 && <p>La liste correspond aux menus sans l’ajout de ton palier. Prévois en plus, par jour : {palier.texte}.</p>}
        {avant
          ? <button type="button" className="secondaire" onClick={() => { void modifierSemaine(lundi, (s) => { s.courses = avant }); setAvant(null) }}>Annuler, tout recocher</button>
          : Object.keys(coches).length > 0 && <button type="button" className="secondaire" onClick={() => { setAvant(coches); void modifierSemaine(lundi, (s) => { s.courses = {} }) }}>Tout décocher</button>}
      </div>
      {plan.courses.map((r, i) => (
        <Carte key={r.rayon} titre={r.rayon} genre="cuisine">
          {r.articles.map((a, k) => <Case key={a} texte={majuscule(a)} coche={!!coches[`${i}:${k}`]} onChange={() => cocher(`${i}:${k}`)} />)}
        </Carte>
      ))}
      <Carte titre="Mes articles" genre="objectifs">
        {donnees.articles.map((a) => (
          <div className="ligne-article" key={a.id}>
            <Case texte={a.texte} coche={!!coches[a.id]} onChange={() => cocher(a.id)} />
            <button type="button" className="discret" aria-label={`Supprimer ${a.texte}`} onClick={() => {
              void db.articles.delete(a.id)
              if (coches[a.id]) cocher(a.id)
            }}>Supprimer</button>
          </div>
        ))}
        <form className="rangee" onSubmit={(e) => {
          e.preventDefault()
          if (!texte.trim()) return
          void db.articles.put({ id: crypto.randomUUID(), texte: texte.trim() })
          setTexte('')
        }}>
          <input className="saisie" aria-label="Nouvel article" placeholder="Nouvel article" maxLength={80} value={texte} onChange={(e) => setTexte(e.target.value)} />
          <button type="submit" className="secondaire court" disabled={!texte.trim()}>Ajouter</button>
        </form>
      </Carte>
    </>
  )
}
