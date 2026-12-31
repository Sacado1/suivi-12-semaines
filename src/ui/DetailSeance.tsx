import { useLiveQuery } from 'dexie-react-hooks'
import { db, modifierReglages, modifierSeance, type Reglages, type SeanceNotee } from '../db/db'
import type { DateJour } from '../logic/dates'
import {
  ALERTE_MARCHE, blocMollets, contientMarcheInclinee, etatCourse, nomCardio, palierMarche, plan, position,
} from '../logic/plan'
import type { JourProgramme } from '../logic/types'
import { Case, ChampNombre, Echelle, Feuille } from './composants'
import { ModeSeance } from './ModeSeance'

interface Props { date: DateJour; programme: JourProgramme; seance?: SeanceNotee; reglages: Reglages; onFermer: () => void }

export const SeanceDuJour = (p: Props) => (p.programme.seance ? <ModeSeance {...p} nom={p.programme.seance} /> : <Cardio {...p} />)

function Cardio({ date, programme, seance, reglages, onFermer }: Props) {
  const { semaine } = position(date, reglages.debut)
  const toutes = useLiveQuery(() => db.seances.toArray(), [])
  if (!toutes) return null
  const cardio = programme.cardio!
  const course = programme.remplacable_par === 'course'
    ? etatCourse({ date, debut: reglages.debut, accordMedecin: reglages.accordMedecin,
      // Une crampe pendant la course du jour bloque les suivantes, pas celle qu'on est en train de noter.
      seances: seance?.type === 'course' ? toutes.filter((s) => s.date !== date) : toutes }) : null
  const enCourse = seance?.type === 'course' && (course?.autorisee || seance.faite)
  const type = enCourse ? 'course' : 'cardio'
  const noter = (champs: Partial<SeanceNotee>) => void modifierSeance(date, { type, ...(!enCourse && { palierCourse: undefined }), ...champs })
  const marche = palierMarche(semaine)
  const velo = cardio === 'velo_ou_marche_inclinee'

  return (
    <Feuille titre={enCourse ? 'Course' : nomCardio(cardio)} onFermer={onFermer}>
      {!enCourse && <>
        {programme.duree && <p>{velo && 'À vélo : '}{programme.duree}</p>}
        {contientMarcheInclinee(cardio) && <>
          <p>{velo && 'En marche inclinée : '}{marche.duree}, {marche.vitesse}, pente {marche.pente}</p>
          <p className="info">{ALERTE_MARCHE}</p>
        </>}
      </>}

      {course && <>
        <h3>Remplacer par la course</h3>
        {course.autorisee || enCourse
          ? <Case texte="Je cours aujourd’hui" detail={plan.course[(seance?.palierCourse ?? course.palier) - 1]!.seance} coche={enCourse}
            onChange={() => void modifierSeance(date, enCourse
              ? { type: 'cardio', palierCourse: undefined } : { type: 'course', palierCourse: course.palier })} />
          : <div className="info"><p>Pas encore disponible. Il reste à :</p>
            <ul className="choix">{course.manque.map((m) => <li key={m}>{m}</li>)}</ul></div>}
        <Case texte="J’ai l’accord du médecin" coche={reglages.accordMedecin}
          onChange={() => void modifierReglages({ accordMedecin: !reglages.accordMedecin })} />
      </>}

      {programme.bloc_mollets && <>
        <h3>Bloc mollets</h3>
        <ul className="ingredients">{blocMollets(semaine).map((e) => <li key={e.nom}><span>{e.nom}</span><b>{e.consigne}</b></li>)}</ul>
        <Case texte="Bloc mollets fait" coche={!!seance?.mollets} onChange={() => noter({ mollets: !seance?.mollets })} />
      </>}
      <ApresSeance seance={seance} noter={noter} />
    </Feuille>
  )
}

export function ApresSeance({ seance, noter }: { seance?: SeanceNotee; noter: (c: Partial<SeanceNotee>) => void }) {
  return (
    <>
      <h3>Après la séance</h3>
      <Case texte="Séance faite" coche={!!seance?.faite} onChange={() => {
        const minutes = seance?.debutA ? Math.round((Date.now() - seance.debutA) / 60_000) : 0
        // Au-delà de 3 h, l'app est sans doute restée ouverte : on ne propose rien.
        noter({ faite: !seance?.faite, ...(!seance?.faite && seance?.minutes == null && minutes > 0 && minutes <= 180 && { minutes }) })
      }} />
      {seance?.faite && <>
        <ChampNombre etiquette="Durée en minutes" valeur={seance.minutes} onChange={(v) => noter({ minutes: v === null ? null : Math.min(v, 600) })} />
        <p className="consigne">La durée ajuste ton objectif d’eau.</p>
      </>}
      <Echelle legende="Douleur aux jambes, sur 10" valeur={seance?.douleur} onChange={(douleur) => noter({ douleur })} />
      <Case texte="Crampe pendant l’effort" coche={!!seance?.crampeEffort} onChange={() => noter({ crampeEffort: !seance?.crampeEffort })} />
    </>
  )
}
