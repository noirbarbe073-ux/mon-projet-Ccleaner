import { useEffect, useState } from 'react';

const STORAGE_KEY = 'atlas-maintenance-auto';
const SIMPLE_TASKS = [
  {
    id: 'weekly-clean',
    icon: 'CLEAN',
    label: 'Nettoyage hebdomadaire',
    desc: 'Chaque lundi matin, ATLAS nettoie les fichiers temporaires.',
    schedule: 'Lundi a 09h00',
    action: 'cleanup',
  },
  {
    id: 'monthly-boost',
    icon: 'BOOST',
    label: 'Boost mensuel',
    desc: 'Le 1er du mois, optimisation demarrage + registre.',
    schedule: '1er du mois a 08h00',
    action: 'boost',
  },
  {
    id: 'daily-dns',
    icon: 'DNS',
    label: 'Rafraichir navigation internet',
    desc: 'Vide le cache DNS chaque jour pour corriger les adresses web mises en cache.',
    schedule: 'Tous les jours a 06h00',
    action: 'dns',
  },
];

export default function AtlasScheduler(props) {
  const { onLogAction } = props;
  const [enabledTasks, setEnabledTasks] = useState({});
  const [message, setMessage] = useState('');

  useEffect(() => {
    try {
      const raw = window.localStorage.getItem(STORAGE_KEY);
      setEnabledTasks(raw ? JSON.parse(raw) : {});
    } catch (error) {
      setEnabledTasks({});
    }
  }, []);

  useEffect(() => {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(enabledTasks));
  }, [enabledTasks]);

  const toggleTask = (task) => {
    const nextState = !enabledTasks[task.id];
    setEnabledTasks((prev) => ({ ...prev, [task.id]: nextState }));
    const text = `${task.label}: ${nextState ? 'active' : 'desactive'}`;
    setMessage(text);
    if (onLogAction) {
      onLogAction('maintenance:auto', text);
    }
  };

  const runNow = async (task) => {
    if (!window.electronAPI) {
      setMessage('Action indisponible hors Electron.');
      return;
    }

    if (task.action === 'cleanup') {
      window.electronAPI.startQuickClean();
      setMessage('Nettoyage rapide lance.');
      return;
    }
    if (task.action === 'boost') {
      window.electronAPI.startSystemBoost();
      setMessage('Boost systeme lance.');
      return;
    }
    if (task.action === 'dns') {
      await window.electronAPI.runCommand('ipconfig /flushdns');
      setMessage('Cache DNS vide, navigation internet rafraichie.');
    }
  };

  return (
    <section className="stats-card">
      <div className="atlas-feature-header">
        <h2 className="atlas-feature-title">Maintenance Auto</h2>
        <p className="atlas-feature-desc">
          Programme des routines simples pour garder un PC propre sans y penser.
        </p>
      </div>

      <div className="space-y-3">
        {SIMPLE_TASKS.map((task) => {
          const active = !!enabledTasks[task.id];
          return (
            <div key={task.id} className="rounded-2xl border border-dark-border bg-black/20 p-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="min-w-0">
                  <p className="text-sm font-semibold text-white">{task.icon} {task.label}</p>
                  <p className="mt-1 text-xs text-slate-300">{task.desc}</p>
                  <p className="mt-1 text-[11px] text-slate-400">Planning: {task.schedule}</p>
                </div>
                <div className="flex gap-2">
                  <button
                    className="rounded-lg border border-dark-border px-3 py-2 text-xs text-slate-200"
                    onClick={() => runNow(task)}
                    title={
                      task.action === 'dns'
                        ? 'Vide le cache des adresses web memorisees par Windows.'
                        : 'Lancer cette tache maintenant'
                    }
                  >
                    Lancer
                  </button>
                  <button
                    className={`rounded-lg border px-3 py-2 text-xs ${
                      active
                        ? 'border-green-500/40 bg-green-500/10 text-green-300'
                        : 'border-dark-border bg-black/20 text-slate-300'
                    }`}
                    onClick={() => toggleTask(task)}
                  >
                    {active ? 'Desactiver' : 'Activer'}
                  </button>
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {message && <p className="mt-4 text-sm text-slate-300">{message}</p>}
    </section>
  );
}
