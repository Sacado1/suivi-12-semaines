import { ajouterJours, jourSemaine, type DateJour } from './dates'
import { plan, titreProgramme } from './plan'

const echapper = (t: string) => t.replace(/[\\;,]/g, (c) => `\\${c}`)

/** Lignes de 75 octets au plus, comme le demande le format. */
function plier(ligne: string): string {
  const morceaux: string[] = []
  let courant = '', taille = 0
  for (const c of ligne) {
    const octets = new TextEncoder().encode(c).length
    if (taille + octets > (morceaux.length ? 74 : 75)) { morceaux.push(courant); courant = ''; taille = 0 }
    courant += c; taille += octets
  }
  return [...morceaux, courant].join('\r\n ')
}

/** Heures « flottantes », sans fuseau : 7 h reste 7 h après le changement d'heure. */
export function fichierRappels(debut: DateJour, heures: { reveil: string; midi: string; soir: string; seances: string }): string {
  const evenement = (id: string, titre: string, date: DateJour, heure: string, regle: string) => {
    const quand = `${date.replaceAll('-', '')}T${heure.replace(':', '')}00`
    return ['BEGIN:VEVENT', `UID:${id}@suivi-12-semaines`, `DTSTAMP:${debut.replaceAll('-', '')}T000000Z`, `DTSTART:${quand}`,
      'DURATION:PT10M', `RRULE:${regle}`, `SUMMARY:${echapper(titre)}`, 'TRANSP:TRANSPARENT',
      'BEGIN:VALARM', 'ACTION:DISPLAY', `DESCRIPTION:${echapper(titre)}`, 'TRIGGER:PT0M', 'END:VALARM', 'END:VEVENT']
  }
  const jours = plan.duree_semaines * 7
  const quotidien = (id: 'reveil' | 'midi' | 'soir') =>
    evenement(id, `Jambes : ${plan.routine_jambes.find((m) => m.id === id)!.moment.toLowerCase()}`, debut, heures[id], `FREQ=DAILY;COUNT=${jours}`)
  const seances = Array.from({ length: 7 }, (_, i) => {
    const date = ajouterJours(debut, i), js = jourSemaine(date)
    return evenement(`seance-${js}`, titreProgramme(plan.programme[String(js)]!), date, heures.seances, `FREQ=WEEKLY;COUNT=${plan.duree_semaines}`)
  }).flat()
  return ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//suivi-12-semaines//FR', 'CALSCALE:GREGORIAN',
    ...quotidien('reveil'), ...quotidien('midi'), ...quotidien('soir'), ...seances, 'END:VCALENDAR'].map(plier).join('\r\n') + '\r\n'
}
