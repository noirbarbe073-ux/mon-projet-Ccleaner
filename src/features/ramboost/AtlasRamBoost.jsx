import { useMemo, useState } from 'react';

function toNumber(value) {
  const parsed = Number(value || 0);
  return Number.isFinite(parsed) ? parsed : 0;
}

export default function AtlasRamBoost(props) {
  const { systemInfo } = props;
  const [flushed, setFlushed] = useState(false);
  const [message, setMessage] = useState('');
  const [runningAction, setRunningAction] = useState('');

  const ramPercent = toNumber(systemInfo?.memory?.percentage || systemInfo?.memUsedPercent);
  const ramUsedGb = toNumber(systemInfo?.memory?.used || systemInfo?.memUsed);
  const ramTotalGb = toNumber(systemInfo?.memory?.total || systemInfo?.memTotal);

  const ramColor = useMemo(() => {
    if (ramPercent >= 85) {
      return 'text-red-400';
    }
    if (ramPercent >= 65) {
      return 'text-amber-300';
    }
    return 'text-green-400';
  }, [ramPercent]);

  const runFlushDns = async () => {
    if (!window.electronAPI?.runCommand) {
      setMessage('Action disponible uniquement dans Electron.');
      return;
    }
    setRunningAction('flush-dns');
    setMessage('');
    try {
      await window.electronAPI.runCommand('ipconfig /flushdns');
      setFlushed(true);
      setMessage('Cache DNS vide. Cela peut aider si des pages ne chargent pas correctement.');
      window.setTimeout(() => setFlushed(false), 3000);
    } catch (error) {
      setMessage(error.message || 'Impossible de vider le cache DNS.');
    } finally {
      setRunningAction('');
    }
  };

  const planRestart = async () => {
    if (!window.electronAPI?.runCommand) {
      setMessage('Action disponible uniquement dans Electron.');
      return;
    }
    setRunningAction('restart');
    setMessage('');
    try {
      await window.electronAPI.runCommand(
        'shutdown /r /t 60 /c "Redemarrage planifie par ATLAS-CLEANER"',
      );
      setMessage('Redemarrage planifie dans 60 secondes.');
    } catch (error) {
      setMessage(error.message || 'Impossible de planifier le redemarrage.');
    } finally {
      setRunningAction('');
    }
  };

  return (
    <section className="stats-card">
      <div className="atlas-feature-header">
        <h2 className="atlas-feature-title">Memoire RAM</h2>
        <p className="atlas-feature-desc">
          Suivi clair de la RAM avec actions utiles et recommandations reelles.
        </p>
      </div>

      <div className="rounded-2xl border border-dark-border bg-black/20 p-5">
        <div className="flex items-center justify-between">
          <span className="text-sm text-slate-300">RAM utilisee</span>
          <span className={`text-2xl font-black ${ramColor}`}>{Math.round(ramPercent)}%</span>
        </div>
        <div className="mt-3 h-2 overflow-hidden rounded-full bg-dark-border">
          <div
            className="h-full rounded-full bg-gradient-to-r from-electric-blue to-neon-cyan transition-all duration-500"
            style={{ width: `${Math.min(ramPercent, 100)}%` }}
          />
        </div>
        <div className="mt-2 flex justify-between text-xs text-slate-400">
          <span>{ramUsedGb.toFixed(2)} GB utilises</span>
          <span>{ramTotalGb.toFixed(2)} GB total</span>
        </div>
      </div>

      <div className="mt-4 space-y-3">
        <div className="rounded-xl border border-dark-border bg-black/20 p-4">
          <p className="text-sm font-semibold text-white">Fermer les applications inutiles</p>
          <p className="mt-1 text-xs text-slate-400">
            Le gain principal vient de la fermeture des applications lourdes (navigateur, jeux, montage).
          </p>
        </div>

        <div className="rounded-xl border border-dark-border bg-black/20 p-4">
          <p className="text-sm font-semibold text-white">Verifier les apps au demarrage</p>
          <p className="mt-1 text-xs text-slate-400">
            Moins il y a d apps lancees au boot, plus la RAM reste disponible au quotidien.
          </p>
        </div>

        <div className="rounded-xl border border-dark-border bg-black/20 p-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <p className="text-sm font-semibold text-white">Rafraichir la navigation internet</p>
              <p className="mt-1 text-xs text-slate-400">
                Vide le cache DNS de Windows. Utile si certains sites ne repondent plus correctement.
              </p>
            </div>
            <button
              title="Le cache DNS memorise des adresses web. Le vider force Windows a les redemander."
              className="rounded-lg border border-electric-blue/35 bg-electric-blue/10 px-4 py-2 text-xs font-semibold text-electric-blue disabled:opacity-60"
              onClick={runFlushDns}
              disabled={runningAction === 'flush-dns'}
            >
              {runningAction === 'flush-dns'
                ? 'Execution...'
                : flushed
                  ? 'Cache vide'
                  : 'Rafraichir la navigation internet'}
            </button>
          </div>
        </div>

        <div className="rounded-xl border border-dark-border bg-black/20 p-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <p className="text-sm font-semibold text-white">Planifier un redemarrage propre</p>
              <p className="mt-1 text-xs text-slate-400">
                Le redemarrage reste la methode la plus fiable pour purger completement la RAM.
              </p>
            </div>
            <button
              className="rounded-lg border border-amber-500/35 bg-amber-500/10 px-4 py-2 text-xs font-semibold text-amber-300 disabled:opacity-60"
              onClick={planRestart}
              disabled={runningAction === 'restart'}
            >
              {runningAction === 'restart' ? 'Planification...' : 'Planifier (60s)'}
            </button>
          </div>
        </div>
      </div>

      {message && (
        <div className="mt-4 rounded-xl border border-electric-blue/25 bg-electric-blue/10 px-4 py-3 text-sm text-slate-100">
          {message}
        </div>
      )}
    </section>
  );
}
