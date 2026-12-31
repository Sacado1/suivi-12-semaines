import Dexie, { type Table } from 'dexie'
import type { DateJour } from '../logic/dates'
import { plan } from '../logic/plan'
import type { Permutation } from '../logic/plan'
import type { Mesure } from '../logic/suivi'
import type { NomSeance } from '../logic/types'

// Tout reste sur le téléphone. Ne jamais écrire ces données dans la console.

export interface Jour {
  date: DateJour
  statique?: boolean
  coches: Record<string, true>
  pauses: number
  repas: Record<string, { mange?: boolean; note?: string }>
  /** Chaque ajout, dans l'ordre, pour pouvoir annuler le dernier. */
  eau: number[]
  pas: number | null
  cuisine: Record<string, true>
  objectifs: Record<string, true>
}

export interface SerieNotee { fait: boolean; charge: number | null; reps: number | null }

export interface SeanceNotee {
  date: DateJour
  type: NomSeance | 'cardio' | 'course'
  faite: boolean
  minutes: number | null
  palierCourse?: number
  douleur?: number
  crampeEffort?: boolean
  mollets?: boolean
  /** Heure de départ, pour proposer la durée. */
  debutA?: number
  /** Séries par nom d'exercice. */
  series?: Record<string, SerieNotee[]>
}

export interface Objectif { id: string; texte: string; jours: number[]; ordre: number; supprimeLe?: DateJour }

/** Ce qui ne vaut que pour une semaine de calendrier. */
export interface Semaine { lundi: DateJour; menus?: Permutation; sport?: Permutation; courses?: Record<string, true> }
export interface Article { id: string; texte: string }

export interface Reglages {
  id: 'moi'
  debut: DateJour
  joursStatiques: number[]
  pasDepart: number | null
  palierKcal: number
  accordMedecin: boolean
  continuerApres12: boolean
  theme: 'auto' | 'clair' | 'sombre'
  rappels: { reveil: string; midi: string; soir: string; seances: string }
}

export class Base extends Dexie {
  jours!: Table<Jour, string>
  seances!: Table<SeanceNotee, string>
  objectifs!: Table<Objectif, string>
  reglages!: Table<Reglages, string>
  semaines!: Table<Semaine, string>
  articles!: Table<Article, string>
  mesures!: Table<Mesure, string>
  messages!: Table<{ id: string }, string>
  constructor(nom = 'suivi-12-semaines') {
    super(nom)
    this.version(1).stores({ jours: 'date', seances: 'date', objectifs: 'id', reglages: 'id' })
    // Le thème clair devient celui par défaut.
    this.version(2).upgrade((t) => t.table('reglages').toCollection().modify({ theme: 'clair' }))
    this.version(3).stores({ semaines: 'lundi', articles: 'id', mesures: 'date', messages: 'id' })
  }
}
export const db = new Base()

export const jourVide = (date: DateJour): Jour =>
  ({ date, coches: {}, pauses: 0, repas: {}, eau: [], pas: null, cuisine: {}, objectifs: {} })

export const REGLAGES_DEFAUT: Reglages = {
  id: 'moi', debut: plan.debut_par_defaut, joursStatiques: [1, 2, 3, 4, 5], pasDepart: null,
  palierKcal: 0, accordMedecin: false, continuerApres12: false, theme: 'clair',
  rappels: { reveil: '07:00', midi: '12:30', soir: '21:00', seances: '18:00' },
}

/** Relit puis écrit dans une transaction : deux appuis rapprochés ne s'écrasent pas. */
export const modifierJour = (date: DateJour, change: (j: Jour) => void) =>
  db.transaction('rw', db.jours, async () => {
    const jour = { ...jourVide(date), ...(await db.jours.get(date)) }
    change(jour)
    await db.jours.put(jour)
  })

export const modifierSeance = (date: DateJour, champs: Partial<SeanceNotee> & Pick<SeanceNotee, 'type'>) =>
  db.transaction('rw', db.seances, async () => {
    const avant = await db.seances.get(date)
    await db.seances.put(sansVide({ faite: false, minutes: null, ...avant, ...champs, date }))
  })

export const modifierSerie = (date: DateJour, type: NomSeance, exercice: string, i: number, champs: Partial<SerieNotee>) =>
  db.transaction('rw', db.seances, async () => {
    const s: SeanceNotee = { type, faite: false, minutes: null, ...(await db.seances.get(date)), date }
    const series = [...(s.series?.[exercice] ?? [])]
    for (let k = 0; k <= i; k++) series[k] ??= { fait: false, charge: null, reps: null }
    series[i] = { ...series[i]!, ...champs }
    await db.seances.put({ ...s, series: { ...s.series, [exercice]: series } })
  })

export const modifierSemaine = (lundi: DateJour, change: (s: Semaine) => void) =>
  db.transaction('rw', db.semaines, async () => {
    const s = (await db.semaines.get(lundi)) ?? { lundi }
    change(s)
    await db.semaines.put(s)
  })

export const modifierMesure = (date: DateJour, champs: Partial<Mesure>) =>
  db.transaction('rw', db.mesures, async () => {
    await db.mesures.put(sansVide({ ...(await db.mesures.get(date)), ...champs, date }))
  })

export const fermerMessage = (id: string) => db.messages.put({ id })

/** Une clé `undefined` disparaît à l'export : on ne l'enregistre jamais. */
function sansVide<T extends object>(o: T): T {
  return Object.fromEntries(Object.entries(o).filter(([, v]) => v !== undefined)) as T
}

export const modifierReglages = (champs: Partial<Reglages>) =>
  db.transaction('rw', db.reglages, async () => {
    await db.reglages.put({ ...REGLAGES_DEFAUT, ...(await db.reglages.get('moi')), ...champs, id: 'moi' })
  })

export function basculer(table: Record<string, true>, cle: string) {
  if (table[cle]) delete table[cle]
  else table[cle] = true
}
