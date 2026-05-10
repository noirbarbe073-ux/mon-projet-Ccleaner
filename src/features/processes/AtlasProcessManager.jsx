import { useEffect, useMemo, useState } from 'react';

const SAFE_TO_CLOSE_FOR_GAMING = [
  'onedrive.exe',
  'dropbox.exe',
  'googledrivefs.exe',
  'teams.exe',
  'slack.exe',
  'discord.exe',
  'spotify.exe',
  'skype.exe',
];

const IMPACT_FILTERS = [
  { id: 'all', label: 'Tous', filter: () => true },
  { id: 'high-impact', label: 'Impact eleve', filter: (p) => (p.cpu || 0) > 5 || (p.mem || 0) > 300 * 1024 },
  { id: 'background', label: 'Arriere-plan', filter: (p) => (p.cpu || 0) < 1 && (p.mem || 0) > 50 * 1024 },
  {
    id: 'gaming-safe',
    label: 'A fermer pour jeux',
    filter: (p) => SAFE_TO_CLOSE_FOR_GAMING.includes(String(p.name || '').toLowerCase()),
  },
];

function getProcessImpact(proc) {
  const cpu = Number(proc.cpu || 0);
  const memMb = Math.round((Number(proc.mem || 0) || 0) / 1024);
  if (cpu > 20 || memMb > 1000) {
    return { label: 'Eleve', color: 'text-red-300', weight: 3 };
  }
  if (cpu > 5 || memMb > 300) {
    return { label: 'Moyen', color: 'text-amber-300', weight: 2 };
  }
  return { label: 'Faible', color: 'text-green-300', weight: 1 };
}

export default function AtlasProcessManager(props) {
  const { systemInfo, onLogAction } = props;
  const [processes, setProcesses] = useState([]);
  const [query, setQuery] = useState('');
  const [message, setMessage] = useState('');
  const [loading, setLoading] = useState(false);
  const [inFlightPid, setInFlightPid] = useState(null);
  const [activeFilter, setActiveFilter] = useState('all');

  const loadProcesses = async () => {
    setLoading(true);
    setMessage('');
    try {
      if (!window.electronAPI?.getProcessList) {
        setMessage('Liste detaillee indisponible hors Electron.');
        setProcesses([]);
        return;
      }
      const result = await window.electronAPI.getProcessList();
      const raw = Array.isArray(result?.processes) ? result.processes : [];
      const normalized = raw.map((proc) => ({
        ...proc,
        mem: Number(proc.mem || proc.memoryMb || 0) * (proc.mem ? 1 : 1024),
      }));
      setProcesses(normalized);
      if (result?.warning) {
        setMessage(result.warning);
      }
    } catch (error) {
      setMessage(error.message || 'Impossible de charger les processus.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadProcesses();
  }, []);

  const filteredProcesses = useMemo(() => {
    const selectedFilter = IMPACT_FILTERS.find((filter) => filter.id === activeFilter) || IMPACT_FILTERS[0];
    const normalizedQuery = query.trim().toLowerCase();
    return processes
      .filter((proc) => selectedFilter.filter(proc))
      .filter((proc) => {
        if (!normalizedQuery) {
          return true;
        }
        const text = `${proc.name || ''} ${proc.path || ''}`.toLowerCase();
        return text.includes(normalizedQuery);
      })
      .sort((a, b) =>
        ((Number(b.cpu || 0) * 2) + (Number(b.mem || 0) / 1024 / 100)) -
        ((Number(a.cpu || 0) * 2) + (Number(a.mem || 0) / 1024 / 100)),
      )
      .slice(0, 250);
  }, [activeFilter, processes, query]);

  const terminate = async (processInfo) => {
    if (!processInfo?.pid || !window.electronAPI?.terminateProcess) {
      return;
    }
    if (!window.confirm(`Arreter ${processInfo.name} (PID ${processInfo.pid}) ?`)) {
      return;
    }
    setInFlightPid(processInfo.pid);
    setMessage('Arret du processus...');
    try {
      const result = await window.electronAPI.terminateProcess({
        pid: processInfo.pid,
        name: processInfo.name,
      });
      if (result?.success) {
        const text = `${processInfo.name} arrete.`;
        setMessage(text);
        setProcesses((previous) => previous.filter((item) => item.pid !== processInfo.pid));
        if (onLogAction) {
          onLogAction('processes:terminate', text);
        }
      } else {
        setMessage(result?.message || 'Arret refuse ou impossible.');
      }
    } catch (error) {
      setMessage(error.message || 'Erreur arret processus.');
    } finally {
      setInFlightPid(null);
    }
  };

  return (
    <section className="stats-card">
      <div className="atlas-feature-header">
        <h2 className="atlas-feature-title">Gestionnaire Processus Pro</h2>
        <p className="atlas-feature-desc">
          Trie les processus par impact CPU/RAM avec categories faciles a comprendre.
        </p>
      </div>

      <div className="atlas-alert atlas-alert-info">
        Processus detectes: {systemInfo?.insights?.processCount || 0}. Les processus systeme peuvent etre proteges.
      </div>

      <div className="rounded-2xl border border-dark-border bg-black/20 p-4">
        <div className="flex flex-wrap gap-2">
          <input
            className="atlas-input min-w-[220px] flex-1"
            placeholder="Filtrer par nom..."
            value={query}
            onChange={(event) => setQuery(event.target.value)}
          />
          <button
            className="rounded-lg border border-electric-blue/40 px-3 py-2 text-xs text-electric-blue"
            onClick={loadProcesses}
            disabled={loading}
          >
            {loading ? 'Chargement...' : 'Rafraichir'}
          </button>
        </div>

        <div className="mt-3 flex flex-wrap gap-2">
          {IMPACT_FILTERS.map((filter) => (
            <button
              key={filter.id}
              className={`rounded-full border px-3 py-1 text-xs ${
                activeFilter === filter.id
                  ? 'border-electric-blue/45 bg-electric-blue/10 text-electric-blue'
                  : 'border-dark-border bg-black/20 text-slate-300'
              }`}
              onClick={() => setActiveFilter(filter.id)}
            >
              {filter.label}
            </button>
          ))}
        </div>

        <div className="mt-3 max-h-[560px] overflow-auto">
          <table className="atlas-table">
            <thead>
              <tr>
                <th>Nom</th>
                <th>PID</th>
                <th>CPU</th>
                <th>RAM</th>
                <th>Impact</th>
                <th>Action</th>
              </tr>
            </thead>
            <tbody>
              {filteredProcesses.map((processInfo) => {
                const impact = getProcessImpact(processInfo);
                return (
                  <tr key={`${processInfo.pid}-${processInfo.name}`}>
                    <td>{processInfo.name || 'N/A'}</td>
                    <td>{processInfo.pid}</td>
                    <td>{Number(processInfo.cpu || 0).toFixed(1)}%</td>
                    <td>{Math.round((Number(processInfo.mem || 0) || 0) / 1024)} MB</td>
                    <td className={impact.color}>{impact.label}</td>
                    <td>
                      <button
                        className="rounded-full border border-red-500/40 px-3 py-1 text-[11px] text-red-300 disabled:opacity-60"
                        onClick={() => terminate(processInfo)}
                        disabled={inFlightPid === processInfo.pid}
                      >
                        {inFlightPid === processInfo.pid ? '...' : 'Arreter'}
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {message && <p className="mt-4 text-sm text-slate-300">{message}</p>}
    </section>
  );
}
