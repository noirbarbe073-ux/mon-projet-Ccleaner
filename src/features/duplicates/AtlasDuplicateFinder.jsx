import { useMemo, useState } from 'react';

function formatBytes(value) {
  const size = Number(value || 0);
  const units = ['B', 'KB', 'MB', 'GB', 'TB'];
  let current = size;
  let index = 0;
  while (current >= 1024 && index < units.length - 1) {
    current /= 1024;
    index += 1;
  }
  return `${current.toFixed(index === 0 ? 0 : 2)} ${units[index]}`;
}

export default function AtlasDuplicateFinder(props) {
  const { onLogAction } = props;
  const [folder, setFolder] = useState('C:\\');
  const [result, setResult] = useState(null);
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState('');

  const duplicateGroups = useMemo(() => {
    const groups = Array.isArray(result?.groups) ? result.groups : [];
    return groups.slice(0, 200);
  }, [result]);

  const chooseFolder = async () => {
    if (!window.electronAPI?.chooseFolderForAnalysis) {
      return;
    }
    const selected = await window.electronAPI.chooseFolderForAnalysis();
    if (selected?.path) {
      setFolder(selected.path);
    }
  };

  const runScan = async () => {
    setLoading(true);
    setMessage('Analyse des doublons en cours...');
    try {
      if (!window.electronAPI?.findDuplicates) {
        setMessage('Scan doublons disponible uniquement via Electron.');
        return;
      }
      const scanResult = await window.electronAPI.findDuplicates(folder);
      if (scanResult?.success) {
        setResult(scanResult);
        const text = `${scanResult.totalDuplicates || 0} doublons detectes.`;
        setMessage(text);
        if (onLogAction) {
          onLogAction('duplicates:scan', text);
        }
      } else {
        setMessage(scanResult?.error || 'Analyse impossible.');
      }
    } catch (error) {
      setMessage(error.message || 'Analyse impossible.');
    } finally {
      setLoading(false);
    }
  };

  const openFileLocation = async (targetPath) => {
    if (window.electronAPI?.openFileLocation) {
      await window.electronAPI.openFileLocation(targetPath);
    }
  };

  return (
    <section className="stats-card">
      <div className="atlas-feature-header">
        <h2 className="atlas-feature-title">Detecteur de Doublons</h2>
        <p className="atlas-feature-desc">
          Compare les fichiers par hash/poids pour identifier les copies inutiles.
        </p>
      </div>

      <div className="rounded-2xl border border-dark-border bg-black/20 p-5">
        <div className="flex flex-wrap gap-2">
          <input
            className="atlas-input flex-1 min-w-[250px]"
            value={folder}
            onChange={(event) => setFolder(event.target.value)}
            placeholder="Dossier cible (ex: C:\\Users\\...)"
          />
          <button className="rounded-lg border border-dark-border px-3 py-2 text-xs text-slate-300" onClick={chooseFolder}>
            Choisir
          </button>
          <button
            className="rounded-lg border border-electric-blue/40 px-3 py-2 text-xs text-electric-blue disabled:opacity-60"
            onClick={runScan}
            disabled={loading}
          >
            {loading ? 'Scan...' : 'Analyser'}
          </button>
        </div>
      </div>

      <div className="mt-4 rounded-2xl border border-dark-border bg-black/20 p-5">
        {!result ? (
          <p className="text-sm text-slate-400">Aucun resultat pour le moment.</p>
        ) : (
          <>
            <p className="text-sm text-slate-300">
              Groupes: {result.totalGroups || duplicateGroups.length} - Doublons: {result.totalDuplicates || 0} - Gain potentiel: {formatBytes(result.potentialSavings || 0)}
            </p>
            <div className="mt-3 space-y-3 max-h-[560px] overflow-auto pr-1">
              {duplicateGroups.map((group, index) => (
                <div key={`${group.hash || 'hash'}-${index}`} className="rounded-xl border border-dark-border bg-black/30 p-3">
                  <p className="text-xs text-slate-500">
                    Hash: {group.hash || 'N/A'} - Taille: {formatBytes(group.size || 0)}
                  </p>
                  <div className="mt-2 space-y-1">
                    {(group.files || []).map((filePath) => (
                      <button
                        key={filePath}
                        className="block w-full truncate rounded-md border border-dark-border px-3 py-2 text-left text-xs text-slate-300 hover:border-electric-blue/40 hover:text-electric-blue"
                        onClick={() => openFileLocation(filePath)}
                      >
                        {filePath}
                      </button>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          </>
        )}
      </div>

      {message && <p className="mt-4 text-sm text-slate-300">{message}</p>}
    </section>
  );
}

