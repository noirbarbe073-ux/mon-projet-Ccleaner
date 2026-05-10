import { useEffect, useMemo, useState } from 'react';

export default function AtlasDriversCenter(props) {
  const { onLogAction } = props;
  const [drivers, setDrivers] = useState([]);
  const [query, setQuery] = useState('');
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState('');

  const loadDrivers = async () => {
    setLoading(true);
    setMessage('');
    try {
      if (!window.electronAPI?.getDriversList) {
        setMessage('Lecture pilotes disponible uniquement via Electron.');
        setDrivers([]);
        return;
      }
      const result = await window.electronAPI.getDriversList();
      setDrivers(Array.isArray(result?.drivers) ? result.drivers : []);
      if (result?.warning) {
        setMessage(result.warning);
      }
    } catch (error) {
      setMessage(error.message || 'Impossible de lire les pilotes.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadDrivers();
  }, []);

  const filteredDrivers = useMemo(() => {
    const normalized = query.trim().toLowerCase();
    if (!normalized) {
      return drivers;
    }
    return drivers.filter((driver) => {
      const text = `${driver.device || ''} ${driver.provider || ''} ${driver.version || ''}`.toLowerCase();
      return text.includes(normalized);
    });
  }, [drivers, query]);

  const openWindowsUpdate = async () => {
    try {
      if (window.electronAPI?.openWindowsSettingsPage) {
        await window.electronAPI.openWindowsSettingsPage('windowsUpdate');
      }
      if (onLogAction) {
        onLogAction('drivers:update', 'Ouverture Windows Update pour verification pilotes.');
      }
    } catch (error) {
      setMessage(error.message || 'Impossible d ouvrir Windows Update.');
    }
  };

  return (
    <section className="stats-card">
      <div className="atlas-feature-header">
        <h2 className="atlas-feature-title">Pilotes et Mises a jour</h2>
        <p className="atlas-feature-desc">
          Inventaire des pilotes detectes et acces rapide vers la mise a jour systeme.
        </p>
      </div>

      <div className="rounded-2xl border border-dark-border bg-black/20 p-5">
        <div className="flex flex-wrap items-center gap-2">
          <input
            className="atlas-input min-w-[220px] flex-1"
            placeholder="Rechercher un pilote..."
            value={query}
            onChange={(event) => setQuery(event.target.value)}
          />
          <button
            className="rounded-lg border border-dark-border px-3 py-2 text-xs text-slate-300"
            onClick={loadDrivers}
            disabled={loading}
          >
            {loading ? 'Chargement...' : 'Rafraichir'}
          </button>
          <button className="rounded-lg border border-electric-blue/40 px-3 py-2 text-xs text-electric-blue" onClick={openWindowsUpdate}>
            Ouvrir Windows Update
          </button>
        </div>
      </div>

      <div className="mt-4 rounded-2xl border border-dark-border bg-black/20 p-5">
        {filteredDrivers.length === 0 ? (
          <p className="text-sm text-slate-400">Aucun pilote detaille detecte.</p>
        ) : (
          <div className="overflow-auto max-h-[560px]">
            <table className="atlas-table">
              <thead>
                <tr>
                  <th>Peripherique</th>
                  <th>Editeur</th>
                  <th>Version</th>
                  <th>Date</th>
                </tr>
              </thead>
              <tbody>
                {filteredDrivers.map((driver, index) => (
                  <tr key={`${driver.device || 'driver'}-${index}`}>
                    <td>{driver.device || '-'}</td>
                    <td>{driver.provider || '-'}</td>
                    <td>{driver.version || '-'}</td>
                    <td>{driver.date || '-'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {message && <p className="mt-4 text-sm text-slate-300">{message}</p>}
    </section>
  );
}

