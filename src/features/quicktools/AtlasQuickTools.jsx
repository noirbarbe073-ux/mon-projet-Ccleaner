import { useState } from 'react';

const QUICK_TOOLS = [
  { id: 'msconfig', label: 'Configuration systeme', desc: 'Demarrage et services', cmd: 'powershell -NoProfile -Command "Start-Process msconfig"' },
  { id: 'regedit', label: 'Editeur registre', desc: 'Reglages avances Windows', cmd: 'powershell -NoProfile -Command "Start-Process regedit"' },
  { id: 'eventvwr', label: 'Observateur evenements', desc: 'Logs et erreurs systeme', cmd: 'powershell -NoProfile -Command "Start-Process eventvwr.msc"' },
  { id: 'resmon', label: 'Moniteur ressources', desc: 'CPU, RAM, reseau, disque', cmd: 'powershell -NoProfile -Command "Start-Process resmon"' },
  { id: 'ncpa', label: 'Connexions reseau', desc: 'Gestion adaptateurs reseau', cmd: 'powershell -NoProfile -Command "Start-Process ncpa.cpl"' },
  { id: 'firewall', label: 'Pare-feu Windows', desc: 'Regles entrantes/sortantes', cmd: 'powershell -NoProfile -Command "Start-Process wf.msc"' },
  { id: 'diskmgmt', label: 'Gestion disques', desc: 'Partitions et volumes', cmd: 'powershell -NoProfile -Command "Start-Process diskmgmt.msc"' },
  { id: 'cleanmgr', label: 'Nettoyage disque', desc: 'Outil Microsoft officiel', cmd: 'powershell -NoProfile -Command "Start-Process cleanmgr"' },
  { id: 'msinfo32', label: 'Infos systeme', desc: 'Rapport materiel complet', cmd: 'powershell -NoProfile -Command "Start-Process msinfo32"' },
  { id: 'dxdiag', label: 'Diagnostic DirectX', desc: 'GPU, audio, jeux', cmd: 'powershell -NoProfile -Command "Start-Process dxdiag"' },
];

export default function AtlasQuickTools() {
  const [running, setRunning] = useState('');
  const [message, setMessage] = useState('');

  const launchTool = async (tool) => {
    if (!window.electronAPI?.runCommand) {
      setMessage('Electron requis pour lancer ces outils.');
      return;
    }

    setRunning(tool.id);
    setMessage('');
    try {
      const result = await window.electronAPI.runCommand(tool.cmd);
      if (result?.success) {
        setMessage(`${tool.label} ouvert.`);
      } else {
        setMessage(result?.stderr || result?.error || `Impossible d ouvrir ${tool.label}.`);
      }
    } catch (error) {
      setMessage(error.message || `Erreur lancement ${tool.label}.`);
    } finally {
      window.setTimeout(() => setRunning(''), 800);
    }
  };

  return (
    <section className="stats-card">
      <div className="atlas-feature-header">
        <h2 className="atlas-feature-title">Outils systeme rapides</h2>
        <p className="atlas-feature-desc">
          Ouvre les utilitaires Windows utiles en un clic.
        </p>
      </div>

      <div className="grid grid-cols-1 gap-2 md:grid-cols-2 xl:grid-cols-3">
        {QUICK_TOOLS.map((tool) => (
          <button
            key={tool.id}
            className={`btn-atlas rounded-xl border px-4 py-3 text-left ${
              running === tool.id
                ? 'border-electric-blue/45 bg-electric-blue/10'
                : 'border-dark-border bg-black/20'
            }`}
            onClick={() => launchTool(tool)}
          >
            <p className="text-sm font-semibold text-white">
              {running === tool.id ? 'Ouverture...' : tool.label}
            </p>
            <p className="mt-1 text-xs text-slate-400">{tool.desc}</p>
          </button>
        ))}
      </div>

      {message && <p className="mt-4 text-sm text-slate-300">{message}</p>}
    </section>
  );
}
