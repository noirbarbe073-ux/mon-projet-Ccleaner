import { useEffect, useState } from 'react';

function getHealthClass(status) {
  const normalized = String(status || '').toLowerCase();
  if (normalized.includes('ok') || normalized.includes('good') || normalized.includes('bon')) {
    return 'text-green-400';
  }
  if (normalized.includes('warn') || normalized.includes('attention') || normalized.includes('caution')) {
    return 'text-amber-300';
  }
  if (normalized.includes('bad') || normalized.includes('critical') || normalized.includes('erreur')) {
    return 'text-red-300';
  }
  return 'text-slate-300';
}

export default function AtlasDiskHealth() {
  const [drives, setDrives] = useState([]);
  const [loading, setLoading] = useState(true);

  const loadDiskHealth = async () => {
    setLoading(true);
    try {
      if (!window.electronAPI?.getDiskHealth) {
        setDrives([]);
      } else {
        const result = await window.electronAPI.getDiskHealth();
        setDrives(Array.isArray(result) ? result : []);
      }
    } catch (error) {
      setDrives([]);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadDiskHealth();
  }, []);

  return (
    <section className="stats-card">
      <div className="atlas-feature-header">
        <h2 className="atlas-feature-title">Sante des disques</h2>
        <p className="atlas-feature-desc">
          Verification SMART rapide des SSD/HDD detectes.
        </p>
      </div>

      <div className="rounded-2xl border border-dark-border bg-black/20 p-5">
        <button
          className="rounded-lg border border-electric-blue/40 px-3 py-2 text-xs text-electric-blue"
          onClick={loadDiskHealth}
          disabled={loading}
        >
          {loading ? 'Analyse...' : 'Rafraichir'}
        </button>
      </div>

      {loading ? (
        <div className="mt-4 rounded-xl border border-dark-border bg-black/20 p-6 text-center text-sm text-slate-400">
          Lecture SMART en cours...
        </div>
      ) : drives.length === 0 ? (
        <div className="mt-4 rounded-xl border border-dark-border bg-black/20 p-6 text-center text-sm text-slate-400">
          Donnees SMART indisponibles. Lance ATLAS en administrateur.
        </div>
      ) : (
        <div className="mt-4 space-y-3">
          {drives.map((drive, index) => (
            <div key={`${drive.name || 'disk'}-${index}`} className="rounded-xl border border-dark-border bg-black/20 p-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-sm font-semibold text-white">{drive.name || `Disque ${index + 1}`}</p>
                <span className={`text-xs font-semibold ${getHealthClass(drive.health)}`}>
                  {drive.health || 'Inconnu'}
                </span>
              </div>
              <p className="mt-1 text-xs text-slate-400">
                {drive.type || 'SSD/HDD'} - {drive.size || '?'} {drive.temperature ? `- ${Math.round(drive.temperature)} deg` : ''}
              </p>

              {Array.isArray(drive.attributes) && drive.attributes.length > 0 && (
                <div className="mt-3 grid grid-cols-2 gap-2 md:grid-cols-3">
                  {drive.attributes.slice(0, 6).map((attribute, attrIndex) => (
                    <div key={`${attribute.name}-${attrIndex}`} className="rounded-lg border border-dark-border bg-black/20 p-2">
                      <p className="text-[10px] uppercase tracking-[0.15em] text-slate-500">{attribute.name}</p>
                      <p className="mt-1 text-xs font-semibold text-slate-200">{String(attribute.value)}</p>
                    </div>
                  ))}
                </div>
              )}
            </div>
          ))}
        </div>
      )}
    </section>
  );
}
