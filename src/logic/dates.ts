import type { JourSemaine } from './types'

// Un jour est toujours une chaîne AAAA-MM-JJ en heure locale.
// Les écarts se comptent en jours de calendrier : le changement d'heure n'a aucun effet.
export type DateJour = string

const deuxChiffres = (n: number) => String(n).padStart(2, '0')

export const versDateJour = (d: Date): DateJour =>
  `${d.getFullYear()}-${deuxChiffres(d.getMonth() + 1)}-${deuxChiffres(d.getDate())}`

function numero(date: DateJour): number {
  const [a, m, j] = date.split('-').map(Number)
  return Math.round(Date.UTC(a!, m! - 1, j!) / 86_400_000)
}

function depuisNumero(n: number): DateJour {
  const d = new Date(n * 86_400_000)
  return `${d.getUTCFullYear()}-${deuxChiffres(d.getUTCMonth() + 1)}-${deuxChiffres(d.getUTCDate())}`
}

export const ajouterJours = (date: DateJour, n: number) => depuisNumero(numero(date) + n)
/** Nombre de jours de `a` à `b` (positif si `b` est après). */
export const ecartJours = (a: DateJour, b: DateJour) => numero(b) - numero(a)
/** 1 = lundi, 7 = dimanche. Le jour 0 (1er janvier 1970) était un jeudi. */
export const jourSemaine = (date: DateJour) => ((((numero(date) + 3) % 7) + 7) % 7 + 1) as JourSemaine

/** Le lundi de la semaine de calendrier. */
export const lundiDe = (date: DateJour) => ajouterJours(date, 1 - jourSemaine(date))

export function dateLisible(date: DateJour, options: Intl.DateTimeFormatOptions = {}): string {
  const [a, m, j] = date.split('-').map(Number)
  return new Intl.DateTimeFormat('fr-FR', { weekday: 'long', day: 'numeric', month: 'long', ...options })
    .format(new Date(a!, m! - 1, j!, 12))
}
