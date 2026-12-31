import { describe, expect, it } from 'vitest'
import { ajouterJours, ecartJours, jourSemaine, versDateJour } from './dates'
import {
  blocMollets, echangesPour, etatCourse, menuDuJour, momentEnCours, nombreSeries, objectifEau, objectifPas,
  palierCourse, palierMarche, plan, position, routineDuJour, type SeancePassee,
} from './plan'

const DEBUT = '2027-01-04'
const semaine = (d: string) => { const p = position(d, DEBUT); return p.phase === 'avant' ? 0 : p.numero }

describe('plan.json', () => {
  it('totalise 11 760 kcal sur 7 menus', () => {
    expect(plan.menus).toHaveLength(7)
    expect(plan.menus.reduce((t, m) => t + m.kcal, 0)).toBe(11760)
    for (const m of plan.menus) expect(m.repas.reduce((t, r) => t + r.kcal, 0)).toBe(m.kcal)
  })
})

describe('dates', () => {
  it('reste en heure locale juste après minuit', () => {
    expect(versDateJour(new Date(2027, 0, 5, 0, 5))).toBe('2027-01-05')
    expect(versDateJour(new Date(2027, 6, 5, 0, 5))).toBe('2027-07-05')
  })
  it('numérote les jours de lundi à dimanche', () => {
    expect(jourSemaine('2027-01-04')).toBe(1)
    expect(jourSemaine('2027-01-10')).toBe(7)
  })
  it('traverse le passage à l’heure d’été', () => {
    expect(ajouterJours('2027-03-27', 1)).toBe('2027-03-28')
    expect(ajouterJours('2027-03-28', 1)).toBe('2027-03-29')
    expect(ecartJours('2027-03-27', '2027-03-29')).toBe(2)
    expect(versDateJour(new Date(2027, 2, 28, 3, 30))).toBe('2027-03-28')
  })
})

describe('semaine du plan', () => {
  it('compte à rebours avant le début', () => {
    expect(position('2027-01-03', DEBUT)).toEqual({ phase: 'avant', joursRestants: 1, semaine: 1 })
    expect(position('2026-12-31', DEBUT)).toMatchObject({ joursRestants: 4 })
  })
  it('change la veille, le jour et le lendemain', () => {
    expect(['2027-01-04', '2027-01-10', '2027-01-11', '2027-01-12'].map(semaine)).toEqual([1, 1, 2, 2])
  })
  it('garde les réglages de la semaine 12 ensuite, heure d’été comprise', () => {
    expect(['2027-03-27', '2027-03-28', '2027-03-29'].map(semaine)).toEqual([12, 12, 13])
    expect(position('2027-03-29', DEBUT)).toEqual({ phase: 'apres', numero: 13, semaine: 12 })
  })
  it('change bien de semaine le 28 mars si elle commence ce jour-là', () => {
    const s = (d: string) => position(d, '2027-03-21')
    expect(s('2027-03-27')).toMatchObject({ numero: 1 })
    expect(s('2027-03-28')).toMatchObject({ numero: 2 })
    expect(s('2027-03-29')).toMatchObject({ numero: 2 })
  })
})

describe('sport', () => {
  it('donne le bon nombre de séries', () => {
    const attendu: [number, number, number][] = [
      [1, 2, 2], [2, 2, 2], [3, 3, 2], [4, 2, 1], [5, 3, 2], [8, 2, 1], [12, 3, 2],
    ]
    for (const [s, trois, deux] of attendu) expect([nombreSeries(3, s), nombreSeries(2, s)]).toEqual([trois, deux])
  })
  it('choisit la colonne du bloc mollets', () => {
    expect(blocMollets(4).map((e) => e.nom)).not.toContain('Montée une jambe')
    expect(blocMollets(4)).toHaveLength(4)
    expect(blocMollets(5)).toHaveLength(5)
    expect(blocMollets(9)[4]!.consigne).toBe('2 × 45 s yeux fermés')
  })
  it('choisit le palier de marche', () => {
    expect([1, 2, 3, 4, 5, 8, 9, 12].map((s) => palierMarche(s).pente)).toEqual([
      '3 à 5 %', '3 à 5 %', '5 à 6 %', '5 à 6 %', '6 à 8 %', '6 à 8 %', '8 à 10 %', '8 à 10 %'])
  })
})

describe('course', () => {
  const samediS5 = '2027-02-06'
  const base = { date: samediS5, debut: DEBUT, accordMedecin: true, seances: [] as SeancePassee[] }
  it('est ouverte si les trois conditions sont réunies', () => {
    expect(etatCourse(base)).toEqual({ autorisee: true, manque: [], palier: 1 })
  })
  it('est bloquée tant qu’une condition manque', () => {
    const crampe = (date: string) => [{ date, faite: true, crampeEffort: true }]
    expect(etatCourse({ ...base, date: '2027-01-30' }).autorisee).toBe(false)
    expect(etatCourse({ ...base, date: '2027-01-02' }).autorisee).toBe(false)
    expect(etatCourse({ ...base, accordMedecin: false }).autorisee).toBe(false)
    expect(etatCourse({ ...base, seances: crampe(ajouterJours(samediS5, -14)) }).autorisee).toBe(false)
    expect(etatCourse({ ...base, seances: crampe(samediS5) }).autorisee).toBe(false)
    expect(etatCourse({ ...base, seances: crampe(ajouterJours(samediS5, -15)) }).autorisee).toBe(true)
  })
  it('nomme tout ce qui manque', () => {
    expect(etatCourse({ ...base, date: '2027-01-09', accordMedecin: false }).manque).toHaveLength(2)
  })
  it('ne monte qu’après deux séances sous 3/10', () => {
    const c = (date: string, douleur: number | undefined, palierCourse = 1) => ({ date, faite: true, douleur, palierCourse })
    const p = (...s: SeancePassee[]) => palierCourse('2027-03-20', s)
    expect(p(c('2027-02-06', 2))).toBe(1)
    expect(p(c('2027-02-06', 2), c('2027-02-13', 3))).toBe(1)
    expect(p(c('2027-02-06', 2), c('2027-02-13', undefined))).toBe(1)
    expect(p(c('2027-02-06', 2), c('2027-02-13', 0))).toBe(2)
    expect(p(c('2027-02-06', 2), c('2027-02-13', 0), c('2027-02-20', 1, 2), c('2027-02-27', 1, 2))).toBe(3)
  })
})

describe('journée', () => {
  it('masque compression et pauses hors jour statique', () => {
    const textes = (s: boolean) => routineDuJour(s).flatMap((m) => m.etapes.map((e) => e.texte)).join()
    expect(textes(true)).toMatch(/compression/)
    expect(textes(false)).not.toMatch(/compression/)
    expect(routineDuJour(false).some((m) => m.id === 'pauses')).toBe(false)
    // Les clés ne bougent pas quand on change l'interrupteur.
    expect(routineDuJour(false).find((m) => m.id === 'retour')!.etapes[0]!.cle).toBe('retour:0')
  })
  it('ouvre toujours un moment visible', () => {
    for (const s of [true, false]) for (let h = 0; h < 24; h++)
      expect(routineDuJour(s).map((m) => m.id)).toContain(momentEnCours(h, s))
  })
  it('calcule l’eau et les pas', () => {
    expect(objectifEau(0)).toBe(2000)
    expect(objectifEau(60)).toBe(2500)
    expect(objectifEau(45)).toBe(2375)
    expect(objectifPas(null, 5)).toBeNull()
    expect([1, 2, 3, 5].map((s) => objectifPas(6000, s))).toEqual([6000, 6000, 7000, 8000])
    expect(objectifPas(9500, 12)).toBe(10000)
    expect(objectifPas(12000, 12)).toBe(12000)
  })
  it('propose les échanges qui concernent le repas', () => {
    const pour = (j: 1 | 2 | 4, i: number) => echangesPour(menuDuJour(j).repas[i]!).map((e) => e.pour)
    expect(pour(1, 1)).toEqual(['100 g de poulet ou dinde', '60 g de riz cru', '1 orange (150 g)'])
    expect(pour(2, 3)).toEqual(['100 g de poulet ou dinde', '60 g de riz cru', '1 orange (150 g)'])
  })
})
