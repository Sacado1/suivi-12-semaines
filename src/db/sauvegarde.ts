import { versDateJour } from '../logic/dates'
import { db as baseApp, type Base } from './db'

const APP = 'suivi-12-semaines'
const FORMAT = 1
const TABLES = { jours: 'date', seances: 'date', objectifs: 'id', reglages: 'id', semaines: 'lundi', articles: 'id', mesures: 'date', messages: 'id' } as const
type NomTable = keyof typeof TABLES
const NOMS = Object.keys(TABLES) as NomTable[]

export interface Sauvegarde { app: string; format: number; exporteLe: string; donnees: Record<NomTable, object[]> }

export async function exporter(db: Base = baseApp): Promise<Sauvegarde> {
  const donnees = {} as Sauvegarde['donnees']
  await db.transaction('r', db.tables, async () => { for (const n of NOMS) donnees[n] = await db.table(n).toArray() })
  return { app: APP, format: FORMAT, exporteLe: versDateJour(new Date()), donnees }
}

/** Vérifie tout avant d'écrire : un fichier abîmé ne touche pas aux données en place. */
export function lireSauvegarde(texte: string): Sauvegarde {
  let s: Sauvegarde
  try { s = JSON.parse(texte) } catch { throw new Error('Ce fichier n’est pas une sauvegarde lisible.') }
  if (s?.app !== APP || !s.donnees) throw new Error('Ce fichier ne vient pas de cette app.')
  if (s.format !== FORMAT) throw new Error('Cette sauvegarde vient d’une autre version de l’app.')
  for (const n of NOMS) {
    const lignes = s.donnees[n]
    if (!Array.isArray(lignes) || lignes.some((l) => typeof (l as Record<string, unknown> | null)?.[TABLES[n]] !== 'string'))
      throw new Error('Cette sauvegarde est incomplète ou abîmée.')
  }
  return s
}

export const importer = (s: Sauvegarde, db: Base = baseApp) =>
  db.transaction('rw', db.tables, async () => {
    for (const n of NOMS) { await db.table(n).clear(); await db.table(n).bulkPut(s.donnees[n]) }
  })

export const toutEffacer = (db: Base = baseApp) =>
  db.transaction('rw', db.tables, async () => { for (const n of NOMS) await db.table(n).clear() })
