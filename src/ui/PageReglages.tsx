import { useState } from 'react'
import { modifierReglages, type Reglages } from '../db/db'
import { exporter, importer, lireSauvegarde, toutEffacer, type Sauvegarde } from '../db/sauvegarde'
import { fichierRappels } from '../logic/calendrier'
import { dateLisible, versDateJour } from '../logic/dates'
import { plan } from '../logic/plan'
import { Carte, Case, ChampNombre, JOURS } from './composants'

const KCAL_MOYEN = plan.menus.reduce((t, m) => t + m.kcal, 0) / 7
const THEMES = [['clair', 'Clair'], ['sombre', 'Sombre'], ['auto', 'Automatique']] as const
const RAPPELS = [['reveil', 'Réveil'], ['midi', 'Midi'], ['soir', 'Soir'], ['seances', 'Séances']] as const

/** Sur iPhone, la feuille de partage est le chemin le plus sûr pour garder un fichier. */
async function donner(nom: string, contenu: string, type: string) {
  const fichier = new File([contenu], nom, { type })
  if (matchMedia('(pointer: coarse)').matches && navigator.canShare?.({ files: [fichier] })) {
    try { await navigator.share({ files: [fichier] }); return true }
    catch (e) { if ((e as Error).name === 'AbortError') return false }
  }
  const url = URL.createObjectURL(fichier)
  const a = document.createElement('a')
  a.href = url; a.download = nom; a.click()
  setTimeout(() => URL.revokeObjectURL(url), 60_000)
  return true
}

export function PageReglages({ reglages: r }: { reglages: Reglages }) {
  return (
    <>
      <div className="entete"><h1>Réglages</h1></div>
      <Carte titre="Mon plan" genre="jambes">
        <label className="champ"><span>Date de début</span>
          <input type="date" value={r.debut} onChange={(e) => e.target.value && void modifierReglages({ debut: e.target.value })} /></label>
        <ChampNombre etiquette="Objectif de pas au départ" valeur={r.pasDepart} onChange={(v) => void modifierReglages({ pasDepart: v || null })} />
        <Case texte="J’ai l’accord du médecin pour courir" coche={r.accordMedecin} onChange={() => void modifierReglages({ accordMedecin: !r.accordMedecin })} />
        <details className="moment"><summary><b>Jours statiques</b></summary>
          {JOURS.map((nom, i) => <Case key={nom} texte={nom} coche={r.joursStatiques.includes(i + 1)} onChange={() => void modifierReglages({
            joursStatiques: r.joursStatiques.includes(i + 1) ? r.joursStatiques.filter((j) => j !== i + 1) : [...r.joursStatiques, i + 1].sort() })} />)}
        </details>
      </Carte>

      <Carte titre="Palier de calories" genre="repas-jour">
        <fieldset className="options"><legend className="cache">Palier de calories</legend>
          {plan.paliers_kcal.map((p) => (
            <label className="case" key={p.ajout}><input type="radio" name="palier" checked={r.palierKcal === p.ajout} onChange={() => void modifierReglages({ palierKcal: p.ajout })} />
              <span>{(KCAL_MOYEN + p.ajout).toLocaleString('fr-FR')} kcal en moyenne{p.ajout > 0 && ` (+${p.ajout})`}{p.texte && <small>{p.texte}</small>}</span></label>
          ))}
        </fieldset>
      </Carte>

      <Carte titre="Thème" genre="objectifs">
        <fieldset className="options"><legend className="cache">Thème</legend>
          {THEMES.map(([id, nom]) => <label className="case" key={id}><input type="radio" name="theme" checked={r.theme === id} onChange={() => void modifierReglages({ theme: id })} /><span>{nom}</span></label>)}
        </fieldset>
      </Carte>

      <Carte titre="Rappels" genre="sport">
        <p className="consigne">L’app ne peut pas envoyer de notifications programmées. Elle crée un fichier que ton calendrier transforme en rappels, pour les {plan.duree_semaines} semaines.</p>
        {RAPPELS.map(([id, nom]) => <label className="champ" key={id}><span>{nom}</span>
          <input type="time" value={r.rappels[id]} onChange={(e) => e.target.value && void modifierReglages({ rappels: { ...r.rappels, [id]: e.target.value } })} /></label>)}
        <button type="button" className="principal" onClick={() => void donner('rappels.ics', fichierRappels(r.debut, r.rappels), 'text/calendar')}>Créer le fichier de rappels</button>
        <p className="consigne">Enregistre-le, puis ouvre-le pour l’ajouter à ton calendrier. Les séances y suivent l’ordre du plan.</p>
      </Carte>
      <Donnees />
    </>
  )
}

function Donnees() {
  const [message, setMessage] = useState('')
  const [aImporter, setAImporter] = useState<Sauvegarde | null>(null)
  const [effacement, setEffacement] = useState<0 | 1 | 2>(0)
  return (
    <Carte titre="Mes données" genre="eau">
      <p className="consigne">Elles restent sur ce téléphone. Exporte-les de temps en temps et garde le fichier en lieu sûr : il contient tes données de santé.</p>
      <button type="button" className="principal" onClick={async () => {
        const s = await exporter()
        if (await donner(`sauvegarde-${versDateJour(new Date())}.json`, JSON.stringify(s), 'application/json')) setMessage('Sauvegarde créée.')
      }}>Exporter mes données</button>
      <label className="secondaire bouton-fichier">Importer une sauvegarde
        <input type="file" accept=".json,application/json" onChange={async (e) => {
          const champ = e.target, f = champ.files?.[0]
          if (!f) return
          setMessage('')
          try { setAImporter(lireSauvegarde(await f.text())) } catch (err) { setAImporter(null); setMessage((err as Error).message) }
          champ.value = ''
        }} /></label>
      {aImporter && <div className="info"><p>Sauvegarde du {dateLisible(aImporter.exporteLe, { year: 'numeric' })}. Elle remplacera toutes les données de l’app.</p>
        <button type="button" className="principal" onClick={async () => {
          try { await importer(aImporter); setMessage('Données importées.') } catch { setMessage('L’import a échoué. Tes données n’ont pas changé.') }
          setAImporter(null)
        }}>Remplacer mes données</button>
        <button type="button" className="discret" onClick={() => setAImporter(null)}>Annuler</button></div>}
      {effacement === 0 && <button type="button" className="discret" onClick={() => { setMessage(''); setEffacement(1) }}>Effacer toutes mes données</button>}
      {effacement > 0 && <div className="info">
        <p>{effacement === 1 ? 'Tu vas effacer tout ton suivi. As-tu exporté une sauvegarde ?' : 'Dernière confirmation : l’effacement est définitif.'}</p>
        <button type="button" className="secondaire" onClick={async () => {
          if (effacement === 1) return setEffacement(2)
          await toutEffacer(); setEffacement(0); setMessage('Toutes tes données sont effacées.')
        }}>{effacement === 1 ? 'Continuer' : 'Effacer définitivement'}</button>
        <button type="button" className="discret" onClick={() => setEffacement(0)}>Annuler</button></div>}
      <p role="status">{message}</p>
    </Carte>
  )
}
