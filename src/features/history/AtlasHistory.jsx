import { useEffect, useMemo, useState } from 'react';

const STORAGE_KEY = 'atlas-history';

export default function AtlasHistory() {
  const [entries, setEntries] = useState([]);
  const [query, setQuery] = useState('');
  const [typeFilter, setTypeFilter] = useState('all');

  const loadEntries = () => {
    try {
      const rawValue = window.localStorage.getItem(STORAGE_KEY);
      const parsed = rawValue ? JSON.parse(rawValue) : [];
      setEntries(Array.isArray(parsed) ? parsed : []);
    } catch (error) {
      setEntries([]);
    }
  };

  useEffect(() => {
    loadEntries();
  }, []);

  const filteredEntries = useMemo(() => {
    const normalized = query.trim().toLowerCase();
    return entries
      .filter((entry) => (typeFilter === 'all' ? true : String(entry.type || '').includes(typeFilter)))
      .filter((entry) => {
        if (!normalized) return true;
        const full = `${entry.type || ''} ${entry.label || ''}`.toLowerCase();
        return full.includes(normalized);
      })
      .sort((a, b) => new Date(b.timestamp || 0).getTime() - new Date(a.timestamp || 0).getTime());
  }, [entries, query, typeFilter]);

  const clearHistory = () => {
    if (!window.confirm('Supprimer tout l historique Atlas ?')) {
      return;
    }
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify([]));
    setEntries([]);
  };

  return (
    <section className="stats-card">
      <div className="atlas-feature-header">
        <h2 className="atlas-feature-title">Historique Atlas</h2>
        <p className="atlas-feature-desc">
          Suit les actions lancees depuis l application (nettoyage, boost, modules).
        </p>
      </div>

      <div className="rounded-2xl border border-dark-border bg-black/20 p-5">
        <div className="flex flex-wrap items-center gap-2">
          <input
            className="atlas-input min-w-[220px] flex-1"
            placeholder="Rechercher..."
            value={query}
            onChange={(event) => setQuery(event.target.value)}
          />
          <select className="atlas-select min-w-[160px]" value={typeFilter} onChange={(event) => setTypeFilter(event.target.value)}>
            <option value="all">Tous types</option>
            <option value="quick">quick</option>
            <option value="registry">registry</option>
            <option value="boost">boost</option>
            <option value="feature">feature</option>
          </select>
          <button className="rounded-lg border border-dark-border px-3 py-2 text-xs text-slate-300" onClick={loadEntries}>
            Recharger
          </button>
          <button className="rounded-lg border border-red-500/40 px-3 py-2 text-xs text-red-300" onClick={clearHistory}>
            Vider
          </button>
        </div>
      </div>

      <div className="mt-4 rounded-2xl border border-dark-border bg-black/20 p-5">
        {filteredEntries.length === 0 ? (
          <p className="text-sm text-slate-400">Aucune entree historique.</p>
        ) : (
          <div className="space-y-2 max-h-[560px] overflow-auto pr-1">
            {filteredEntries.map((entry) => (
              <div key={entry.id || `${entry.type}-${entry.timestamp}`} className="rounded-xl border border-dark-border bg-black/30 p-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="text-sm font-semibold text-white">{entry.label || entry.type || 'Action'}</p>
                  <p className="text-xs text-slate-500">
                    {entry.timestamp ? new Date(entry.timestamp).toLocaleString('fr-FR') : 'N/A'}
                  </p>
                </div>
                {entry.details && (
                  <pre className="mt-2 overflow-auto rounded-lg bg-black/30 p-2 text-[11px] text-slate-300">
                    {typeof entry.details === 'string' ? entry.details : JSON.stringify(entry.details, null, 2)}
                  </pre>
                )}
              </div>
            ))}
          </div>
        )}
      </div>
    </section>
  );
}

