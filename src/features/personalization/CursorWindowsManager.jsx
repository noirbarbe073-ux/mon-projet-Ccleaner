import { useEffect, useState } from 'react';

export default function CursorWindowsManager() {
  const [packs, setPacks] = useState([]);
  const [activePack, setActivePack] = useState(() => {
    if (typeof window === 'undefined') {
      return 'system';
    }
    return window.localStorage.getItem('atlas-windows-cursor') || 'system';
  });
  const [applying, setApplying] = useState(false);
  const [message, setMessage] = useState(null);

  const loadPacks = async () => {
    if (!window.electronAPI?.listCursorPacks) {
      return;
    }
    const detectedPacks = await window.electronAPI.listCursorPacks();
    setPacks(Array.isArray(detectedPacks) ? detectedPacks : []);
  };

  useEffect(() => {
    loadPacks();
  }, []);

  const applyPack = async (packId) => {
    if (!window.electronAPI) {
      setMessage({ type: 'error', text: 'Electron requis pour appliquer les curseurs Windows.' });
      return;
    }

    setApplying(true);
    setMessage(null);
    try {
      if (packId === 'system') {
        const result = await window.electronAPI.restoreDefaultCursor();
        if (result?.success) {
          setActivePack('system');
          window.localStorage.setItem('atlas-windows-cursor', 'system');
          setMessage({ type: 'success', text: 'Curseur Windows par defaut restaure.' });
        } else {
          setMessage({ type: 'error', text: result?.error || 'Restauration impossible.' });
        }
      } else {
        const result = await window.electronAPI.applyCursorPack(packId);
        if (result?.success) {
          setActivePack(packId);
          window.localStorage.setItem('atlas-windows-cursor', packId);
          setMessage({ type: 'success', text: result.message || `${packId} applique.` });
        } else {
          setMessage({ type: 'error', text: result?.error || 'Application impossible.' });
        }
      }
    } catch (error) {
      setMessage({ type: 'error', text: error.message || 'Impossible d appliquer ce curseur.' });
    } finally {
      setApplying(false);
      window.setTimeout(() => setMessage(null), 5000);
    }
  };

  const openFolder = async () => {
    if (!window.electronAPI?.openCursorsFolder) {
      return;
    }
    const result = await window.electronAPI.openCursorsFolder();
    if (result?.success) {
      setMessage({ type: 'info', text: `Dossier curseurs ouvert: ${result.path}` });
      window.setTimeout(() => setMessage(null), 5000);
    }
  };

  return (
    <div className="mt-6 rounded-2xl border border-dark-border bg-black/20 p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <p className="text-sm font-semibold text-white">Curseurs Windows (.cur/.ani)</p>
          <p className="mt-1 text-xs text-slate-400">
            Applique un pack curseur directement dans Windows.
          </p>
        </div>
        <div className="flex gap-2">
          <button
            className="rounded-lg border border-dark-border px-3 py-2 text-xs text-slate-300"
            onClick={openFolder}
          >
            Ouvrir dossier
          </button>
          <button
            className="rounded-lg border border-dark-border px-3 py-2 text-xs text-slate-300"
            onClick={loadPacks}
          >
            Scanner
          </button>
        </div>
      </div>

      <div className="mt-3 rounded-xl border border-electric-blue/20 bg-electric-blue/10 p-3 text-xs text-slate-200">
        <p className="font-semibold text-white">Guide d'installation rapide</p>
        <p className="mt-2">
          1. Telecharge un pack curseur (ex: {' '}
          <a
            href="https://sweezy-cursors.com"
            target="_blank"
            rel="noreferrer"
            className="text-electric-blue underline decoration-electric-blue/50"
          >
            sweezy-cursors.com
          </a>
          ).<br />
          2. Ouvre le dossier curseurs puis cree un sous-dossier par pack.<br />
          3. Place <code className="rounded bg-black/30 px-1 py-0.5">pointer.cur</code> ou <code className="rounded bg-black/30 px-1 py-0.5">pointer.ani</code>, puis optionnellement <code className="rounded bg-black/30 px-1 py-0.5">working.ani</code>.<br />
          4. Clique Scanner puis applique le pack detecte.
        </p>
      </div>

      {message && (
        <div
          className={`mt-3 rounded-lg border px-3 py-2 text-xs ${
            message.type === 'success'
              ? 'border-green-500/35 bg-green-500/10 text-green-300'
              : message.type === 'error'
                ? 'border-red-500/35 bg-red-500/10 text-red-300'
                : 'border-electric-blue/35 bg-electric-blue/10 text-electric-blue'
          }`}
        >
          {message.text}
        </div>
      )}

      <div className="mt-3 grid grid-cols-2 gap-2 md:grid-cols-3">
        <button
          className={`rounded-xl border px-3 py-3 text-left ${
            activePack === 'system'
              ? 'border-electric-blue/45 bg-electric-blue/10'
              : 'border-dark-border bg-black/20'
          }`}
          disabled={applying}
          onClick={() => applyPack('system')}
        >
          <p className="text-sm font-semibold text-white">Systeme</p>
          <p className="mt-1 text-[11px] text-slate-400">Curseur Windows par defaut</p>
        </button>

        {packs.map((pack) => (
          <button
            key={pack.id}
            className={`rounded-xl border px-3 py-3 text-left ${
              activePack === pack.id
                ? 'border-electric-blue/45 bg-electric-blue/10'
                : 'border-dark-border bg-black/20'
            }`}
            disabled={applying}
            onClick={() => applyPack(pack.id)}
          >
            <p className="text-sm font-semibold text-white">{pack.label || pack.id}</p>
            <p className="mt-1 text-[11px] text-slate-400">
              {pack.hasAnimated ? 'Anime' : 'Statique'}
            </p>
          </button>
        ))}
      </div>
    </div>
  );
}
