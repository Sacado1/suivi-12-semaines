import { ajouterJours, ecartJours, type DateJour } from './dates'
import { objectifPas, plan, position } from './plan'

export interface Mesure {
  date: DateJour
  poids?: number; taille?: number; hanches?: number
  cuisseG?: number; cuisseD?: number; molletG?: number; molletD?: number
  lourdeur?: number; crampes?: number
}
export type ChampMesure = Exclude<keyof Mesure, 'date'>
export const TOURS: [ChampMesure, string][] = [
  ['taille', 'Taille'], ['hanches', 'Hanches'], ['cuisseG', 'Cuisse gauche'], ['cuisseD', 'Cuisse droite'],
  ['molletG', 'Mollet gauche'], ['molletD', 'Mollet droit'],
]

export interface Point { semaine: number; valeur: number; n: number }

/** Moyenne par semaine du plan. Les jours avant le début ne comptent pas. */
export function moyennes(mesures: Mesure[], champ: ChampMesure, debut: DateJour): Point[] {
  const parSemaine = new Map<number, number[]>()
  for (const m of mesures) {
    const v = m[champ]
    const ecart = ecartJours(debut, m.date)
    if (v === undefined || ecart < 0) continue
    const s = Math.floor(ecart / 7) + 1
    parSemaine.set(s, [...(parSemaine.get(s) ?? []), v])
  }
  return [...parSemaine].sort((a, b) => a[0] - b[0])
    .map(([semaine, vs]) => ({ semaine, valeur: vs.reduce((t, v) => t + v, 0) / vs.length, n: vs.length }))
}

// --- Messages d'aide --------------------------------------------------------

/** Le plan dit « stable » sans chiffre. Ici : moins de 0,25 % d'écart entre deux moyennes. */
export const SEUIL_STABLE = 0.0025
export const PAS_EN_PLUS = 1500

export type Conseil =
  | { id: string; genre: 'palier'; ajout: number }
  | { id: string; genre: 'dieteticien' }
  | { id: string; genre: 'pas' }
  | { id: string; genre: 'medecin' }

/** On ne compare que des semaines terminées. */
export function conseils(p: {
  date: DateJour; debut: DateJour; mesures: Mesure[]; palierKcal: number; pasDepart: number | null; fermes: string[]
}): Conseil[] {
  const pos = position(p.date, p.debut)
  if (pos.phase === 'avant') return []
  const n = pos.numero - 1
  const liste: Conseil[] = []
  const poids = new Map(moyennes(p.mesures, 'poids', p.debut).map((x) => [x.semaine, x.valeur]))
  const variation = (s: number) => {
    const avant = poids.get(s - 1), apres = poids.get(s)
    return avant === undefined || apres === undefined ? null : (apres - avant) / avant
  }
  const v = variation(n), precedente = variation(n - 1)
  if (n > 2 && v !== null && v < -0.01) {
    const suivant = plan.paliers_kcal.find((x) => x.ajout > p.palierKcal)
    liste.push(suivant ? { id: `perte-${n}`, genre: 'palier', ajout: suivant.ajout } : { id: `perte-${n}`, genre: 'dieteticien' })
  }
  const stable = (x: number | null) => x !== null && Math.abs(x) < SEUIL_STABLE
  const but = objectifPas(p.pasDepart, pos.semaine)
  if (stable(v) && stable(precedente) && (but === null || but + PAS_EN_PLUS <= plan.pas.plafond))
    liste.push({ id: `stable-${n}`, genre: 'pas' })
  if (n >= 4) {
    const pasMieux = (['lourdeur', 'crampes'] as const).some((c) => {
      const m = moyennes(p.mesures, c, p.debut)
      const debut = m.find((x) => x.semaine === 1), fin = m.find((x) => x.semaine === n)
      return debut && fin && fin.valeur > 0 && fin.valeur >= debut.valeur
    })
    if (pasMieux) liste.push({ id: 'jambes', genre: 'medecin' })
  }
  return liste.filter((c) => !p.fermes.includes(c.id))
}

// --- Résumé pour le médecin -------------------------------------------------

export interface SeancePourResume { date: DateJour; faite: boolean; douleur?: number; crampeEffort?: boolean }

export function resumeMedecin(date: DateJour, mesures: Mesure[], seances: SeancePourResume[]) {
  const depuis = ajouterJours(date, -27)
  const dans = (d: DateJour) => d >= depuis && d <= date
  const moyenne = (vs: number[]) => (vs.length ? vs.reduce((a, b) => a + b, 0) / vs.length : null)
  const semaines = [0, 1, 2, 3].map((i) => {
    const du = ajouterJours(depuis, i * 7), au = ajouterJours(du, 6)
    const m = mesures.filter((x) => x.date >= du && x.date <= au)
    const s = seances.filter((x) => x.date >= du && x.date <= au)
    const crampes = m.flatMap((x) => x.crampes ?? [])
    return {
      du, au,
      lourdeur: moyenne(m.flatMap((x) => x.lourdeur ?? [])),
      crampes: crampes.length ? crampes.reduce((a, b) => a + b, 0) : null, soirs: crampes.length,
      douleur: moyenne(s.flatMap((x) => x.douleur ?? [])),
      crampesEffort: s.filter((x) => x.crampeEffort).length,
    }
  })
  const mesuresCorps = mesures
    .filter((m) => dans(m.date) && (m.poids !== undefined || TOURS.some(([c]) => m[c] !== undefined)))
    .sort((a, b) => a.date.localeCompare(b.date))
  return { depuis, jusque: date, semaines, mesuresCorps }
}
