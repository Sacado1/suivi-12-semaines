import 'fake-indexeddb/auto'
import { describe, expect, it } from 'vitest'
import { db, modifierJour, modifierMesure, modifierReglages, modifierSeance, modifierSemaine, modifierSerie } from '../db/db'
import { exporter, importer, lireSauvegarde, toutEffacer } from '../db/sauvegarde'
import { fichierRappels } from './calendrier'
import { ajouterJours, lundiDe } from './dates'
import { jourDuPlan, permuter } from './plan'
import { conseils, moyennes, resumeMedecin, type Mesure } from './suivi'

const DEBUT = '2027-01-04'
const poids = (...vs: number[]): Mesure[] => vs.map((v, i) => ({ date: ajouterJours(DEBUT, i * 7), poids: v }))
const demander = (semaine: number, mesures: Mesure[], plus = {}) => conseils({
  date: ajouterJours(DEBUT, (semaine - 1) * 7), debut: DEBUT, mesures, palierKcal: 0, pasDepart: 6000, fermes: [], ...plus })

describe('déplacements', () => {
  it('échange deux jours puis revient à l’ordre du plan', () => {
    const p = permuter(undefined, 1, 3)
    expect(p).toEqual({ 1: 3, 3: 1 })
    expect(jourDuPlan('2027-01-04', p).seance).toBe('B')
    expect(permuter(p, 1, 3)).toEqual({})
    expect(permuter(p, 1, 2)).toEqual({ 1: 2, 2: 3, 3: 1 })
    expect(lundiDe('2027-01-10')).toBe('2027-01-04')
  })
})

describe('moyennes', () => {
  it('regroupe par semaine et ignore l’avant-plan', () => {
    const m = [{ date: '2027-01-03', poids: 99 }, { date: '2027-01-04', poids: 80 }, { date: '2027-01-10', poids: 82 }, { date: '2027-01-11', poids: 70 }]
    expect(moyennes(m, 'poids', DEBUT)).toEqual([{ semaine: 1, valeur: 81, n: 2 }, { semaine: 2, valeur: 70, n: 1 }])
  })
})

describe('messages d’aide', () => {
  it('propose le palier supérieur après une perte de plus de 1 %, pas avant la semaine 3', () => {
    expect(demander(3, poids(100, 98))).toEqual([])
    expect(demander(4, poids(100, 99.5, 98))).toEqual([{ id: 'perte-3', genre: 'palier', ajout: 200 }])
    expect(demander(4, poids(100, 99.5, 98), { palierKcal: 200 })[0]).toMatchObject({ ajout: 400 })
    expect(demander(4, poids(100, 99.5, 98), { palierKcal: 400 })[0]).toMatchObject({ genre: 'dieteticien' })
    expect(demander(4, poids(100, 100, 99))).toEqual([])
  })
  it('ne juge pas la semaine en cours', () => expect(demander(3, poids(100, 99.5, 90))).toEqual([]))
  it('propose des pas si c’est stable deux semaines de suite', () => {
    expect(demander(4, poids(80, 80.1, 80))).toEqual([{ id: 'stable-3', genre: 'pas' }])
    expect(demander(4, poids(80, 79.5, 79.5))).toEqual([])
    expect(demander(4, poids(80, 80, 80), { pasDepart: 9500 })).toEqual([])
  })
  it('propose le médecin si les jambes ne vont pas mieux après 4 semaines', () => {
    const l = (a: number, b: number): Mesure[] => [{ date: DEBUT, lourdeur: a }, { date: ajouterJours(DEBUT, 21), lourdeur: b }]
    expect(demander(4, l(5, 5))).toEqual([])
    expect(demander(5, l(5, 5))).toEqual([{ id: 'jambes', genre: 'medecin' }])
    expect(demander(5, l(5, 3))).toEqual([])
    expect(demander(5, l(5, 5), { fermes: ['jambes'] })).toEqual([])
  })
})

it('résume les 4 dernières semaines', () => {
  const r = resumeMedecin('2027-01-31', [{ date: '2027-01-03', crampes: 9 }, { date: '2027-01-04', crampes: 2 }, { date: '2027-01-05', crampes: 1, poids: 80 }],
    [{ date: '2027-01-30', faite: true, douleur: 4, crampeEffort: true }])
  expect(r.depuis).toBe('2027-01-04')
  expect(r.semaines[0]).toMatchObject({ crampes: 3, soirs: 2, lourdeur: null })
  expect(r.semaines[3]).toMatchObject({ douleur: 4, crampesEffort: 1 })
  expect(r.mesuresCorps).toHaveLength(1)
})

it('écrit un calendrier valide, en heure locale', () => {
  const ics = fichierRappels(DEBUT, { reveil: '07:00', midi: '12:30', soir: '21:00', seances: '18:00' })
  expect(ics.match(/BEGIN:VEVENT/g)).toHaveLength(10)
  expect(ics).toContain('DTSTART:20270104T070000\r\n')
  expect(ics).toContain('RRULE:FREQ=DAILY;COUNT=84')
  for (const l of ics.split('\r\n')) expect(new TextEncoder().encode(l).length).toBeLessThanOrEqual(75)
  expect(ics.replaceAll('\r\n ', '')).toContain('SUMMARY:Séance A : bas du corps et dos')
})

it('export, effacement puis import rendent les mêmes données', async () => {
  await modifierJour(DEBUT, (j) => { j.coches['reveil:0'] = true; j.eau = [250, 500]; j.repas.diner = { mange: true, note: 'été, œuf 🍳' } })
  await modifierSeance('2027-01-09', { type: 'cardio', palierCourse: undefined, douleur: 0 })
  await Promise.all([modifierSerie(DEBUT, 'A', 'Presse à cuisses', 1, { charge: 42.5 }), modifierSerie(DEBUT, 'A', 'Presse à cuisses', 0, { fait: true })])
  await modifierSemaine(DEBUT, (s) => { s.menus = { 1: 2, 2: 1 }; s.courses = { '0:1': true } })
  await modifierMesure(DEBUT, { poids: 71.3, lourdeur: 0 })
  await modifierReglages({ palierKcal: 200 })
  await db.objectifs.put({ id: 'x', texte: 'Lire', jours: [1], ordre: 0 })
  await db.articles.put({ id: 'y', texte: 'Thé' })
  await db.messages.put({ id: 'jambes' })
  expect((await db.seances.get(DEBUT))!.series!['Presse à cuisses']).toEqual([{ fait: true, charge: null, reps: null }, { fait: false, charge: 42.5, reps: null }])
  const avant = await exporter()
  for (const lignes of Object.values(avant.donnees)) expect(lignes.length).toBeGreaterThan(0)
  const texte = JSON.stringify(avant)
  await toutEffacer()
  expect(Object.values((await exporter()).donnees).flat()).toEqual([])
  await importer(lireSauvegarde(texte))
  expect(await exporter()).toStrictEqual(avant)
})

it('refuse un fichier abîmé', () => {
  for (const t of ['', '{}', '{"app":"suivi-12-semaines","format":1,"donnees":{"jours":[{}]}}']) expect(() => lireSauvegarde(t)).toThrow()
})
