import { useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { basculer, db, jourVide, modifierJour, modifierReglages, modifierSeance, type Jour, type Objectif, type Reglages, type SeanceNotee, type Semaine } from '../db/db'
import { ajouterJours, dateLisible, jourSemaine, lundiDe, type DateJour } from '../logic/dates'
import {
  jourDuPlan, jourSource, menuDuJour, momentEnCours, titreProgramme, objectifEau, objectifPas, palierKcal, plan, position, routineDuJour,
} from '../logic/plan'
import { Carte, Case, ChampNombre, Interrupteur, LienAlerte } from './composants'
import { Conseils } from './Conseils'
import { SeanceDuJour } from './DetailSeance'
import { RepasDuJour } from './RepasDuJour'
import { Objectifs } from './Objectifs'

const nombre = (n: number) => n.toLocaleString('fr-FR')
const litres = (ml: number) => (ml / 1000).toLocaleString('fr-FR', { maximumFractionDigits: 2 })

export function Aujourdhui({ aujourdhui, heure, reglages }: { aujourdhui: DateJour; heure: number; reglages: Reglages }) {
  // `null` = suivre le jour en cours, y compris quand minuit passe.
  const [choisi, setChoisi] = useState<DateJour | null>(null)
  const date = choisi ?? aujourdhui
  const aller = (d: DateJour) => setChoisi(d === aujourdhui ? null : d)
  const donnees = useLiveQuery(async () => ({
    date,
    jour: { ...jourVide(date), ...(await db.jours.get(date)) },
    seance: await db.seances.get(date),
    ordre: await db.semaines.get(lundiDe(date)),
    objectifs: (await db.objectifs.toArray()).sort((a, b) => a.ordre - b.ordre),
  }), [date])

  return (
    <>
      <EnTete date={date} aujourdhui={aujourdhui} reglages={reglages} aller={aller} />
      <LienAlerte />
      {date === aujourdhui && <Conseils date={date} reglages={reglages} />}
      {donnees?.date === date &&
        <Contenu key={date} {...donnees} aujourdhui={aujourdhui} heure={heure} reglages={reglages} />}
    </>
  )
}

function EnTete({ date, aujourdhui, reglages, aller }: {
  date: DateJour; aujourdhui: DateJour; reglages: Reglages; aller: (d: DateJour) => void
}) {
  const pos = position(date, reglages.debut)
  const fini = pos.phase === 'apres'
  return (
    <div className="entete">
      <div className="dates">
        <button type="button" className="fleche" aria-label="Jour précédent" onClick={() => aller(ajouterJours(date, -1))}>
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="m15 5-7 7 7 7" /></svg></button>
        <h1>{dateLisible(date)}</h1>
        <button type="button" className="fleche" aria-label="Jour suivant" onClick={() => aller(ajouterJours(date, 1))}>
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="m9 5 7 7-7 7" /></svg></button>
      </div>
      {date !== aujourdhui &&
        <button type="button" className="discret centre" onClick={() => aller(aujourdhui)}>Revenir à aujourd’hui</button>}
      <p className="semaine">
        {pos.phase === 'avant' && <>Aperçu : début dans {pos.joursRestants} jour{pos.joursRestants > 1 && 's'}</>}
        {pos.phase === 'pendant' && <>Semaine {pos.numero} sur {plan.duree_semaines}</>}
        {fini && <>Semaine {pos.numero}, réglages de la semaine {pos.semaine}</>}
      </p>
      <div className="frise" aria-hidden="true">
        {Array.from({ length: plan.duree_semaines }, (_, i) => (
          <i key={i} className={pos.phase === 'avant' ? '' : i + 1 < pos.numero ? 'passee' : i + 1 === pos.numero ? 'encours' : ''} />
        ))}
      </div>
      {pos.phase === 'avant' && <p className="info">Ton plan commence le {dateLisible(reglages.debut)}. Tu peux déjà essayer : ces jours ne comptent pas dans les 12 semaines.</p>}
      {fini && !reglages.continuerApres12 && <div className="info">
        <p>Tes 12 semaines sont terminées. Tu peux prolonger avec les réglages de la semaine 12.</p>
        <button type="button" className="secondaire" onClick={() => modifierReglages({ continuerApres12: true })}>Prolonger</button>
      </div>}
    </div>
  )
}

function Contenu({ jour, seance, ordre, objectifs, date, aujourdhui, heure, reglages }: {
  jour: Jour; seance?: SeanceNotee; ordre?: Semaine; objectifs: Objectif[]
  date: DateJour; aujourdhui: DateJour; heure: number; reglages: Reglages
}) {
  const estAujourdhui = date === aujourdhui
  const js = jourSemaine(date)
  const { semaine } = position(date, reglages.debut)
  const statique = jour.statique ?? reglages.joursStatiques.includes(js)
  const moments = routineDuJour(statique)
  const menu = menuDuJour(jourSource(js, ordre?.menus))
  const palier = palierKcal(reglages.palierKcal)
  const programme = jourDuPlan(date, ordre?.sport)
  const cuisine = plan.preparation_cuisine[String(js)] ?? []
  const mesObjectifs = objectifs.filter((o) => o.jours.includes(js) && (!o.supprimeLe || date < o.supprimeLe))
  const bu = jour.eau.reduce((t, ml) => t + ml, 0)
  const butEau = objectifEau(seance?.faite ? seance.minutes ?? 0 : 0)
  const butPas = objectifPas(reglages.pasDepart, semaine)
  const modifier = (f: (j: Jour) => void) => void modifierJour(date, f)

  const [seanceOuverte, setSeanceOuverte] = useState(false)
  // Pas de moment imposé quand on consulte un autre jour.
  const enCours = estAujourdhui ? momentEnCours(heure, statique) : null

  const points = [
    ...moments.flatMap((m) => m.compteur ? [jour.pauses >= m.compteur] : m.etapes.map((e) => !!jour.coches[e.cle])),
    ...menu.repas.map((r) => !!jour.repas[r.id]?.mange),
    !!seance?.faite,
    ...(programme.bloc_mollets ? [!!seance?.mollets] : []),
    bu >= butEau,
    ...(butPas === null ? [] : [(jour.pas ?? 0) >= butPas]),
    ...cuisine.map((_, i) => !!jour.cuisine[i]),
    ...mesObjectifs.map((o) => !!jour.objectifs[o.id]),
  ]
  const faits = points.filter(Boolean).length

  return (
    <>
      <div className="progression">
        <p id="libelle-progression"><strong>{faits}</strong> sur {points.length} {estAujourdhui ? 'aujourd’hui' : 'ce jour-là'}</p>
        <progress max={points.length} value={faits} aria-labelledby="libelle-progression" />
      </div>

      <Carte titre="Jambes" genre="jambes">
        <Interrupteur texte="Jour statique" detail="Bureau, trajet long" actif={statique}
          onChange={(v) => modifier((j) => { j.statique = v })} />
        {moments.map((m) => {
          const n = m.etapes.filter((e) => jour.coches[e.cle]).length
          const total = m.compteur ?? m.etapes.length
          return (
            <details key={`${m.id}-${m.id === enCours}`} open={m.id === enCours} className="moment">
              <summary>
                <span><b>{m.moment}</b>{m.duree && <small>{m.duree}</small>}</span>
                <span className="compte">{m.compteur ? jour.pauses : n}/{total}</span>
              </summary>
              {m.compteur ? <>
                <p className="consigne">{m.etapes[0]!.texte}</p>
                <div className="compteur">
                  <button type="button" aria-label="Enlever une pause" disabled={jour.pauses === 0}
                    onClick={() => modifier((j) => { j.pauses = Math.max(0, j.pauses - 1) })}>−</button>
                  <output aria-live="polite">{jour.pauses} pause{jour.pauses > 1 && 's'} sur {m.compteur}</output>
                  <button type="button" aria-label="Ajouter une pause" disabled={jour.pauses >= m.compteur}
                    onClick={() => modifier((j) => { j.pauses = Math.min(m.compteur!, j.pauses + 1) })}>+</button>
                </div>
              </> : m.etapes.map((e) => (
                <Case key={e.cle} texte={e.texte} coche={!!jour.coches[e.cle]} onChange={() => modifier((j) => basculer(j.coches, e.cle))} />
              ))}
            </details>
          )
        })}
      </Carte>

      <Carte titre="Repas" genre="repas-jour" resume={`${nombre(menu.kcal + palier.ajout)} kcal`}>
        {palier.ajout > 0 && <p className="consigne">À ajouter aujourd’hui (+{palier.ajout} kcal) : {palier.texte}</p>}
        <RepasDuJour date={date} menu={menu} jour={jour} />
      </Carte>

      <Carte titre="Sport" genre="sport" resume={seance?.faite ? 'Fait' : undefined}>
        <p className="seance-titre">{seance?.type === 'course' ? 'Course' : titreProgramme(programme)}</p>
        {(programme.extra || programme.duree) && <p className="consigne">{programme.extra ? `Puis ${programme.extra}` : programme.duree}</p>}
        {programme.bloc_mollets && <Case texte="Bloc mollets" coche={!!seance?.mollets}
          onChange={() => void modifierSeance(date, { type: seance?.type ?? 'cardio', mollets: !seance?.mollets })} />}
        <button type="button" className={seance?.faite ? 'secondaire' : 'principal'} onClick={() => setSeanceOuverte(true)}>
          {seance?.faite ? 'Revoir la séance' : seance?.series ? 'Reprendre' : 'Commencer'}</button>
      </Carte>

      <Carte titre="Eau" genre="eau" resume={`${litres(bu)} sur ${litres(butEau)} L`}>
        <progress max={butEau} value={Math.min(bu, butEau)} aria-label="Eau bue" />
        <div className="rangee">
          <button type="button" className="secondaire" onClick={() => modifier((j) => { j.eau = [...j.eau, 250] })}>+250 ml</button>
          <button type="button" className="secondaire" onClick={() => modifier((j) => { j.eau = [...j.eau, 500] })}>+500 ml</button>
          <button type="button" className="discret" disabled={!jour.eau.length}
            onClick={() => modifier((j) => { j.eau = j.eau.slice(0, -1) })}>Annuler</button>
        </div>
      </Carte>

      <Carte titre="Pas" genre="pas" resume={butPas === null ? undefined : `Objectif ${nombre(butPas)}`}>
        <ChampNombre etiquette="Pas du jour" valeur={jour.pas} onChange={(v) => modifier((j) => { j.pas = v })} />
        <details className="moment">
          <summary><b>{butPas === null ? 'Choisir mon objectif' : 'Changer mon objectif'}</b></summary>
          <ChampNombre etiquette="Objectif de départ" valeur={reglages.pasDepart} onChange={(v) => void modifierReglages({ pasDepart: v || null })} />
          <p className="consigne">Il monte ensuite de {nombre(plan.pas.ajout_toutes_les_2_semaines)} pas toutes les 2 semaines, jusqu’à {nombre(plan.pas.plafond)}.</p>
        </details>
      </Carte>

      {cuisine.length > 0 && <Carte titre="Cuisine" genre="cuisine">
        {cuisine.map((texte, i) => (
          <Case key={i} texte={texte} coche={!!jour.cuisine[i]} onChange={() => modifier((j) => basculer(j.cuisine, String(i)))} />
        ))}
      </Carte>}

      <Objectifs tous={objectifs.filter((o) => !o.supprimeLe)} duJour={mesObjectifs} aujourdhui={aujourdhui}
        coches={jour.objectifs} onCocher={(id) => modifier((j) => basculer(j.objectifs, id))} />

      {seanceOuverte && <SeanceDuJour date={date} programme={programme} seance={seance} reglages={reglages} onFermer={() => setSeanceOuverte(false)} />}
    </>
  )
}
