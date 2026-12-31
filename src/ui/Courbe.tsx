import { useId, useState } from 'react'
import type { Point } from '../logic/suivi'

const L = 340, H = 180, G = 44, D = 14, HAUT = 22, BAS = 28

/** Une seule série par courbe : le titre la nomme, sans légende. */
export function Courbe({ titre, unite, points, zero }: { titre: string; unite: string; points: Point[]; zero?: number }) {
  const id = useId()
  const [choisi, setChoisi] = useState<number | null>(null)
  if (points.length === 0) return <figure className="courbe"><figcaption>{titre}</figcaption><p className="consigne">La courbe apparaîtra après ta première saisie du plan.</p></figure>
  const vs = points.map((p) => p.valeur)
  const min = zero !== undefined ? 0 : Math.floor(Math.min(...vs) - 1)
  const max = zero !== undefined ? Math.max(zero, Math.ceil(Math.max(...vs))) : Math.ceil(Math.max(...vs) + 1)
  const dernier = Math.max(12, points.at(-1)!.semaine)
  const x = (s: number) => G + ((s - 1) / (dernier - 1)) * (L - G - D)
  const y = (v: number) => HAUT + (1 - (v - min) / (max - min)) * (H - HAUT - BAS)
  const actif = points.find((p) => p.semaine === choisi) ?? points.at(-1)!
  const nombre = (v: number) => v.toLocaleString('fr-FR', { maximumFractionDigits: 1 })
  const plusProche = (e: React.PointerEvent<SVGSVGElement>) => {
    const r = e.currentTarget.getBoundingClientRect()
    const px = ((e.clientX - r.left) / r.width) * L
    setChoisi(points.reduce((a, b) => (Math.abs(x(b.semaine) - px) < Math.abs(x(a.semaine) - px) ? b : a)).semaine)
  }
  return (
    <figure className="courbe">
      <figcaption id={id}>{titre}</figcaption>
      <p aria-live="polite"><strong>{nombre(actif.valeur)}</strong> {unite}, semaine {actif.semaine}</p>
      <svg viewBox={`0 0 ${L} ${H}`} role="img" aria-labelledby={id} onPointerDown={plusProche} onPointerMove={plusProche}>
        {[min, (min + max) / 2, max].map((v) => <g key={v}><line className="grille" x1={G} x2={L - D} y1={y(v)} y2={y(v)} />
          <text x={G - 8} y={y(v) + 5} textAnchor="end">{nombre(v)}</text></g>)}
        {[1, Math.ceil(dernier / 2), dernier].map((s) => <text key={s} x={x(s)} y={H - 6} textAnchor={s === 1 ? 'start' : s === dernier ? 'end' : 'middle'}>S{s}</text>)}
        <line className="repere" x1={x(actif.semaine)} x2={x(actif.semaine)} y1={HAUT} y2={H - BAS} />
        <polyline points={points.map((p) => `${x(p.semaine)},${y(p.valeur)}`).join(' ')} />
        {points.map((p) => <circle key={p.semaine} cx={x(p.semaine)} cy={y(p.valeur)} r={p === actif ? 6 : 4} />)}
      </svg>
      <details className="moment"><summary><b>Voir les chiffres</b></summary>
        <ul className="ingredients">{points.map((p) => <li key={p.semaine}><span>Semaine {p.semaine}</span><b>{nombre(p.valeur)} {unite}</b></li>)}</ul></details>
    </figure>
  )
}
