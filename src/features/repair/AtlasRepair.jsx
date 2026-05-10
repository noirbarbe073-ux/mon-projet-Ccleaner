import { useState } from 'react';

const REPAIR_TOOLS = [
  {
    id: 'sfc',
    icon: 'SFC',
    label: 'Verification des fichiers systeme',
    desc: 'Trouve puis repare automatiquement les fichiers Windows corrompus ou manquants.',
    whenToUse:
      "Utilise si Windows plante, affiche des erreurs au demarrage, ou si des applications refusent de s'ouvrir.",
    estimatedTime: '5-10 min',
    command: 'sfc /scannow',
  },
  {
    id: 'dism',
    icon: 'DISM',
    label: 'Reparation image Windows',
    desc: "Repare l'image de Windows en profondeur, la ou SFC ne suffit plus.",
    whenToUse:
      'Utilise si SFC echoue, ou si Windows reste tres instable apres une premiere verification.',
    estimatedTime: '10-20 min',
    command: 'DISM /Online /Cleanup-Image /RestoreHealth',
  },
  {
    id: 'chkdsk',
    icon: 'CHK',
    label: 'Verification du disque',
    desc: 'Detecte les erreurs de disque et corrige les incoherences du systeme de fichiers.',
    whenToUse:
      'Utilise si le PC est tres lent au demarrage, ou si des erreurs disque reviennent regulierement.',
    estimatedTime: '5-15 min',
    command: 'chkdsk C: /f /scan',
  },
  {
    id: 'wsreset',
    icon: 'STORE',
    label: 'Reinitialiser Microsoft Store',
    desc: 'Vide le cache du Store pour corriger les blocages de telechargement.',
    whenToUse:
      "Utilise si Microsoft Store ne s'ouvre pas, se ferme seul, ou reste bloque sur une mise a jour.",
    estimatedTime: '1-2 min',
    command: 'wsreset.exe',
  },
];

export default function AtlasRepair() {
  const [running, setRunning] = useState(null);
  const [results, setResults] = useState({});

  const runRepair = async (tool) => {
    if (!window.electronAPI?.runCommand) {
      setResults((previous) => ({
        ...previous,
        [tool.id]: {
          success: false,
          output: 'Commande indisponible hors Electron.',
          timestamp: new Date().toLocaleTimeString('fr-FR'),
        },
      }));
      return;
    }

    setRunning(tool.id);
    try {
      const result = await window.electronAPI.runCommand(tool.command);
      const output =
        (result?.stdout || result?.output || result?.stderr || '').slice(0, 1400) ||
        'Operation terminee.';
      setResults((previous) => ({
        ...previous,
        [tool.id]: {
          success: !!result?.success,
          output: output,
          timestamp: new Date().toLocaleTimeString('fr-FR'),
        },
      }));
    } catch (error) {
      setResults((previous) => ({
        ...previous,
        [tool.id]: {
          success: false,
          output: error.message || 'Erreur inconnue.',
          timestamp: new Date().toLocaleTimeString('fr-FR'),
        },
      }));
    } finally {
      setRunning(null);
    }
  };

  return (
    <section className="stats-card">
      <div className="atlas-feature-header">
        <h2 className="atlas-feature-title">Reparateur Windows</h2>
        <p className="atlas-feature-desc">
          Utilise les outils officiels Windows pour corriger un systeme lent, instable ou partiellement corrompu.
        </p>
      </div>

      <div className="mb-5 rounded-2xl border border-electric-blue/20 bg-electric-blue/10 p-4 text-sm text-slate-100">
        <p>
          Conseille: commence par la verification SFC. Si le probleme persiste, enchaine avec DISM.
          Ces outils peuvent demander des droits administrateur et parfois un redemarrage.
        </p>
      </div>

      <div className="space-y-3">
        {REPAIR_TOOLS.map((tool) => {
          const result = results[tool.id];
          const isRunning = running === tool.id;
          return (
            <div key={tool.id} className="rounded-2xl border border-dark-border bg-black/20 p-4">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-semibold text-white">
                    {tool.icon} {tool.label}
                  </p>
                  <p className="mt-1 text-xs text-slate-300">{tool.desc}</p>
                  <p className="mt-1 text-[11px] text-amber-200">{`Conseil: ${tool.whenToUse}`}</p>
                  <p className="mt-1 text-[11px] text-slate-400">{`Duree estimee: ${tool.estimatedTime}`}</p>
                </div>
                <button
                  className="btn-atlas btn-atlas-primary rounded-lg border border-electric-blue/40 px-4 py-2 text-xs font-semibold text-electric-blue disabled:opacity-60"
                  onClick={() => runRepair(tool)}
                  disabled={!!running}
                >
                  {isRunning ? 'En cours...' : 'Lancer'}
                </button>
              </div>

              {result && (
                <div className="mt-3">
                  <div
                    className={`mb-2 inline-flex rounded-full border px-2 py-1 text-[10px] uppercase tracking-[0.2em] ${
                      result.success
                        ? 'border-green-500/35 bg-green-500/10 text-green-300'
                        : 'border-red-500/35 bg-red-500/10 text-red-300'
                    }`}
                  >
                    {result.success ? 'OK' : 'Echec'}
                    {result.timestamp ? ` - ${result.timestamp}` : ''}
                  </div>
                  <pre
                    className={`max-h-44 overflow-auto rounded-lg border p-3 text-xs ${
                      result.success
                        ? 'border-green-500/25 bg-green-500/10 text-green-100'
                        : 'border-red-500/25 bg-red-500/10 text-red-100'
                    }`}
                  >
                    {result.output}
                  </pre>
                </div>
              )}
            </div>
          );
        })}
      </div>
    </section>
  );
}
