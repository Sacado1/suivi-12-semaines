// Forme de src/data/plan.json. Aucun code d'interface ici.
export type JourSemaine = 1 | 2 | 3 | 4 | 5 | 6 | 7
export type NomSeance = 'A' | 'B' | 'C'

export interface Exercice { nom: string; series: number; reps: string; point_cle: string }
export interface Seance { titre: string; exercices: Exercice[] }
export interface JourProgramme {
  seance?: NomSeance
  extra?: string
  cardio?: string
  duree?: string
  bloc_mollets?: boolean
  remplacable_par?: string
}
export interface PalierMarche { semaines: number[]; duree: string; vitesse: string; pente: string }
export interface PalierCourse { palier: number; seance: string }
export interface ExerciceMollets { nom: string; s1_4: string | null; s5_8: string | null; s9_12: string | null }
export interface MomentJambes { id: string; moment: string; duree?: string; compteur?: number; etapes: string[] }
export interface Ingredient { nom: string; g: number }
export interface Repas {
  id: string; moment: string; titre: string; kcal: number; repere: string
  portion_recette: boolean; ingredients: Ingredient[]
}
export interface Menu { jour: number; nom: string; kcal: number; proteines_g: number; repas: Repas[] }
export interface Echange { pour: string; choix: string[] }
export interface PalierKcal { ajout: number; texte: string }
export interface Plan {
  debut_par_defaut: string
  duree_semaines: number
  programme: Record<string, JourProgramme>
  seances: Record<NomSeance, Seance>
  consignes_seance: string[]
  marche_inclinee: PalierMarche[]
  course: PalierCourse[]
  bloc_mollets: ExerciceMollets[]
  routine_jambes: MomentJambes[]
  eau: { objectif_ml: number; par_heure_de_sport_ml: number }
  pas: { ajout_toutes_les_2_semaines: number; plafond: number }
  preparation_cuisine: Record<string, string[]>
  paliers_kcal: PalierKcal[]
  echanges: Echange[]
  courses: { rayon: string; articles: string[] }[]
  menus: Menu[]
}
