import donnees from '../data/plan.json'
import { ecartJours, jourSemaine, type DateJour } from './dates'
import type { Echange, JourProgramme, JourSemaine, Menu, MomentJambes, PalierMarche, Plan, Repas } from './types'

export const plan = donnees as unknown as Plan

// --- Semaines ---------------------------------------------------------------

export type Position =
  | { phase: 'avant'; joursRestants: number; semaine: 1 }
  | { phase: 'pendant'; numero: number; semaine: number }
  | { phase: 'apres'; numero: number; semaine: number }

/** `semaine` est celle dont on applique les réglages, toujours entre 1 et 12. */
export function position(date: DateJour, debut: DateJour): Position {
  const ecart = ecartJours(debut, date)
  if (ecart < 0) return { phase: 'avant', joursRestants: -ecart, semaine: 1 }
  const numero = Math.floor(ecart / 7) + 1
  return numero <= plan.duree_semaines
    ? { phase: 'pendant', numero, semaine: numero }
    : { phase: 'apres', numero, semaine: plan.duree_semaines }
}

// --- Sport ------------------------------------------------------------------

export function nombreSeries(indique: number, semaine: number): number {
  if (semaine <= 2) return Math.min(2, indique)
  if (semaine === 4 || semaine === 8) return Math.max(1, indique - 1)
  return indique
}

export function blocMollets(semaine: number): { nom: string; consigne: string }[] {
  const colonne = semaine <= 4 ? 's1_4' : semaine <= 8 ? 's5_8' : 's9_12'
  return plan.bloc_mollets.flatMap((e) => (e[colonne] === null ? [] : [{ nom: e.nom, consigne: e[colonne]! }]))
}

export function palierMarche(semaine: number): PalierMarche {
  const p = plan.marche_inclinee
  return p.find((x) => semaine >= x.semaines[0]! && semaine <= x.semaines[1]!) ?? p[p.length - 1]!
}

export const ALERTE_MARCHE =
  'Si la pente déclenche une crampe ou des fourmis sous le pied, passe à plat ou au vélo et parles-en au médecin.'

const NOMS_CARDIO: Record<string, string> = {
  marche_inclinee: 'Marche inclinée',
  velo_ou_marche_inclinee: 'Vélo ou marche inclinée',
  natation_aquabike_velo: 'Natation, aquabike ou vélo',
  balade_a_plat: 'Balade à plat',
}
export const nomCardio = (id: string) => NOMS_CARDIO[id] ?? id
export const contientMarcheInclinee = (id: string) => id.includes('marche_inclinee')

/** Ce que les règles de la course ont besoin de savoir d'une séance passée. */
export interface SeancePassee {
  date: DateJour
  faite: boolean
  palierCourse?: number
  douleur?: number
  crampeEffort?: boolean
}

export interface EtatCourse { autorisee: boolean; manque: string[]; palier: number }

export const SEMAINE_COURSE = 5
export const JOURS_SANS_CRAMPE = 14
export const DOULEUR_MAX = 3

export function etatCourse(p: {
  date: DateJour; debut: DateJour; accordMedecin: boolean; seances: SeancePassee[]
}): EtatCourse {
  const manque: string[] = []
  const pos = position(p.date, p.debut)
  if (pos.phase === 'avant' || (pos.phase === 'pendant' && pos.numero < SEMAINE_COURSE))
    manque.push(`Attendre la semaine ${SEMAINE_COURSE}.`)
  if (!p.accordMedecin) manque.push('Avoir l’accord du médecin et cocher la case.')
  const crampe = p.seances.some((s) => {
    const ecart = ecartJours(s.date, p.date)
    return s.crampeEffort && ecart >= 0 && ecart <= JOURS_SANS_CRAMPE
  })
  if (crampe) manque.push(`Passer ${JOURS_SANS_CRAMPE} jours sans crampe à l’effort.`)
  return { autorisee: manque.length === 0, manque, palier: palierCourse(p.date, p.seances) }
}

/** On monte d'un palier quand les deux dernières séances à ce palier sont sous 3/10 de douleur. */
export function palierCourse(date: DateJour, seances: SeancePassee[]): number {
  const courses = seances
    .filter((s) => s.faite && s.palierCourse !== undefined && ecartJours(s.date, date) > 0)
    .sort((a, b) => a.date.localeCompare(b.date))
  let palier = 1
  let bonnes = 0
  for (const s of courses) {
    if (s.palierCourse !== palier) continue
    bonnes = s.douleur !== undefined && s.douleur < DOULEUR_MAX ? bonnes + 1 : 0
    if (bonnes === 2 && palier < plan.course.length) { palier++; bonnes = 0 }
  }
  return palier
}

// --- Jambes -----------------------------------------------------------------

export interface EtapeJambes { cle: string; texte: string }
export interface MomentDuJour extends Omit<MomentJambes, 'etapes'> { etapes: EtapeJambes[] }

/** Hors jour statique : ni compression, ni pauses horaires. */
export function routineDuJour(statique: boolean): MomentDuJour[] {
  return plan.routine_jambes
    .filter((m) => statique || m.compteur === undefined)
    .map((m) => ({
      ...m,
      etapes: m.etapes
        .map((texte, i) => ({ cle: `${m.id}:${i}`, texte }))
        .filter((e) => statique || !/compression/i.test(e.texte)),
    }))
    .filter((m) => m.etapes.length > 0)
}

/** Sert seulement à choisir le moment ouvert à l'écran. */
export function momentEnCours(heure: number, statique: boolean): string {
  if (heure < 4 || heure >= 22) return 'nuit'
  if (heure < 10) return 'reveil'
  if (heure < 12) return statique ? 'pauses' : 'midi'
  if (heure < 14) return 'midi'
  if (heure < 17) return statique ? 'pauses' : 'retour'
  if (heure < 19) return 'retour'
  if (heure < 20) return 'douche'
  return 'soir'
}

// --- Repas ------------------------------------------------------------------

export const menuDuJour = (jour: JourSemaine): Menu => plan.menus.find((m) => m.jour === jour)!
export const palierKcal = (ajout: number) => plan.paliers_kcal.find((p) => p.ajout === ajout) ?? plan.paliers_kcal[0]!

// Dans le même ordre que `echanges` : reconnaît les aliments déjà cités dans chaque ligne du tableau.
const FAMILLES = [
  /poulet|dinde|cabillaud|crevettes|steak|bœuf|saumon/i,
  /\briz\b|pâtes|quinoa|boulgour|pain complet|pommes de terre|lentilles (?!corail)|haricots rouges/i,
  /skyr|fromage blanc|yaourt/i,
  /orange|\bpomme\b|kiwi|banane|fruits rouges/i,
  /amandes|\bnoix\b|avocat|chocolat noir/i,
]
export function echangesPour(repas: Repas): Echange[] {
  const texte = [...(repas.portion_recette ? [repas.titre] : []), ...repas.ingredients.map((i) => i.nom)].join(' ; ')
  return plan.echanges.filter((_, i) => FAMILLES[i]?.test(texte))
}

// --- Eau et pas -------------------------------------------------------------

export const objectifEau = (minutesSport: number) =>
  plan.eau.objectif_ml + Math.round((plan.eau.par_heure_de_sport_ml * minutesSport) / 60)

/** Le plan ne donne pas de nombre de départ : c'est toi qui le choisis. */
export function objectifPas(depart: number | null, semaine: number): number | null {
  if (depart === null) return null
  const monte = depart + plan.pas.ajout_toutes_les_2_semaines * Math.floor((semaine - 1) / 2)
  return Math.max(depart, Math.min(plan.pas.plafond, monte))
}

/** Pour une semaine donnée : jour réel -> jour du plan, seulement là où tu as changé quelque chose. */
export type Permutation = Record<number, number>
export const jourSource = (js: number, p?: Permutation) => (p?.[js] ?? js) as JourSemaine
export function permuter(p: Permutation | undefined, a: number, b: number): Permutation {
  const suite: Permutation = { ...p, [a]: jourSource(b, p), [b]: jourSource(a, p) }
  for (const j of Object.keys(suite)) if (suite[Number(j)] === Number(j)) delete suite[Number(j)]
  return suite
}

export const jourDuPlan = (date: DateJour, p?: Permutation) => plan.programme[String(jourSource(jourSemaine(date), p))]!
export const titreProgramme = (pr: JourProgramme) =>
  pr.seance ? `Séance ${pr.seance} : ${plan.seances[pr.seance].titre}` : nomCardio(pr.cardio!)
