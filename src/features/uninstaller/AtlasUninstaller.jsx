import { useEffect, useMemo, useState } from 'react';

function toNumber(value) {
  const parsed = Number(value || 0);
  return Number.isFinite(parsed) ? parsed : 0;
}

function formatSizeFromKb(sizeKb) {
  const kb = toNumber(sizeKb);
  if (!kb) {
    return 'Taille inconnue';
  }
  const mb = kb / 1024;
  if (mb < 1024) {
    return `${mb.toFixed(0)} MB`;
  }
  return `${(mb / 1024).toFixed(2)} GB`;
}

function getImpact(app) {
  const sizeKb = toNumber(app.size);
  if (sizeKb > 2_000_000) {
    return { label: 'Tres lourd', color: 'text-red-300', weight: 4 };
  }
  if (sizeKb > 500_000) {
    return { label: 'Lourd', color: 'text-amber-300', weight: 3 };
  }
  if (sizeKb > 120_000) {
    return { label: 'Moyen', color: 'text-yellow-300', weight: 2 };
  }
  return { label: 'Leger', color: 'text-green-300', weight: 1 };
}

function buildUninstallCommand(app) {
  if (!app) {
    return '';
  }
  if (app.quietUninstall) {
    return app.quietUninstall;
  }
  if (app.uninstallString) {
    return app.uninstallString;
  }
  if (app.name) {
    return `winget uninstall --name "${String(app.name).replace(/"/g, '\\"')}" --silent`;
  }
  return '';
}

export default function AtlasUninstaller(props) {
  const { onLogAction } = props;
  const [apps, setApps] = useState([]);
  const [loading, setLoading] = useState(false);
  const [loadError, setLoadError] = useState(false);
  const [query, setQuery] = useState('');
  const [sortBy, setSortBy] = useState('impact');
  const [message, setMessage] = useState('');
  const [inFlight, setInFlight] = useState('');

  const loadApps = async () => {
    setLoading(true);
    setLoadError(false);
    setMessage('');
    try {
      if (!window.electronAPI?.getInstalledApps) {
        setApps([]);
        setMessage('Liste indisponible hors Electron.');
        return;
      }

      const result = await window.electronAPI.getInstalledApps();
      const appList = Array.isArray(result?.apps)
        ? result.apps
        : Array.isArray(result)
          ? result
          : [];

      setApps(appList);
      if (result?.warning) {
        setMessage(result.warning);
      } else if (appList.length > 0) {
        setMessage('');
      }
    } catch (error) {
      setApps([]);
      setMessage(error.message || 'Impossible de charger les applications.');
    } finally {
      setLoading(false);
    }
  };

  const openWindowsUninstallPanel = async () => {
    if (!window.electronAPI?.runCommand) {
      setMessage('Ouverture du panneau Windows indisponible dans ce mode.');
      return;
    }
    try {
      await window.electronAPI.runCommand('control appwiz.cpl');
      setMessage('Panneau Windows de desinstallation ouvert.');
    } catch (error) {
      setMessage(error.message || 'Impossible d ouvrir le panneau Windows.');
    }
  };

  const directAccessBanner = (
    <div className="mb-4 rounded-xl border border-electric-blue/25 bg-electric-blue/5 p-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="text-sm font-semibold text-white">Acces direct au gestionnaire Windows</p>
          <p className="mt-1 text-xs text-slate-400">
            Ouvre le panneau officiel Ajout/Suppression de programmes Windows.
          </p>
        </div>
        <button
          className="rounded-lg border border-electric-blue/40 bg-electric-blue/10 px-4 py-2 text-xs font-semibold text-electric-blue"
          onClick={openWindowsUninstallPanel}
        >
          Ouvrir appwiz.cpl
        </button>
      </div>
    </div>
  );

  useEffect(() => {
    let completed = false;
    const timeoutId = window.setTimeout(() => {
      if (!completed) {
        setLoading(false);
        setLoadError(true);
        setMessage('Detection trop longue. Utilise le panneau Windows direct ci-dessus.');
      }
    }, 25000);

    loadApps().finally(() => {
      completed = true;
      window.clearTimeout(timeoutId);
    });

    return () => {
      completed = true;
      window.clearTimeout(timeoutId);
    };
  }, []);

  const filteredApps = useMemo(() => {
    const normalized = query.trim().toLowerCase();
    const base = apps.filter((app) => {
      if (!normalized) {
        return true;
      }
      const name = String(app.name || '').toLowerCase();
      const publisher = String(app.publisher || '').toLowerCase();
      return name.includes(normalized) || publisher.includes(normalized);
    });

    if (sortBy === 'name') {
      return base.slice().sort((a, b) => String(a.name || '').localeCompare(String(b.name || ''), 'fr', { sensitivity: 'base' }));
    }

    return base.slice().sort((a, b) => {
      const impactA = getImpact(a);
      const impactB = getImpact(b);
      if (impactB.weight !== impactA.weight) {
        return impactB.weight - impactA.weight;
      }
      return toNumber(b.size) - toNumber(a.size);
    });
  }, [apps, query, sortBy]);

  const uninstallApp = async (app) => {
    if (!window.electronAPI?.runCommand || !app) {
      return;
    }
    const displayName = app.name || 'Application';
    if (!window.confirm(`Desinstaller "${displayName}" ?`)) {
      return;
    }

    const command = buildUninstallCommand(app);
    if (!command) {
      setMessage(`Impossible de trouver une commande de desinstallation pour ${displayName}.`);
      return;
    }

    const target = String(app.id || `${displayName}-${app.version || ''}`);
    setInFlight(target);
    setMessage('Desinstallation en cours...');
    try {
      const result = await window.electronAPI.runCommand(command);
      if (result?.success) {
        setApps((previous) =>
          previous.filter((entry) => String(entry.id || `${entry.name || ''}-${entry.version || ''}`) !== target),
        );
        const successMessage = `Desinstallation lancee: ${displayName}`;
        setMessage(successMessage);
        if (onLogAction) {
          onLogAction('uninstaller:run', successMessage);
        }
      } else {
        setMessage(result?.stderr || result?.error || 'Desinstallation echouee.');
      }
    } catch (error) {
      setMessage(error.message || 'Erreur de desinstallation.');
    } finally {
      setInFlight('');
    }
  };

  if (loading) {
    return (
      <section className="stats-card">
        {directAccessBanner}
        <div className="flex flex-col items-center justify-center py-12 text-center">
          <div className="loader-atlas" />
          <p className="mt-4 text-sm text-slate-200">Analyse des logiciels installes...</p>
          <p className="mt-1 text-xs text-slate-500">Cela peut prendre entre 10 et 20 secondes.</p>
        </div>
      </section>
    );
  }

  if (!loading && apps.length === 0) {
    return (
      <section className="stats-card">
        {directAccessBanner}
        <div className="atlas-feature-header">
          <h2 className="atlas-feature-title">Desinstalleur Pro</h2>
          <p className="atlas-feature-desc">
            Detection des applications installees pour suppression guidee.
          </p>
        </div>
        <div className="atlas-empty-state">
          <span className="emoji">[]</span>
          <p>Aucun logiciel detecte.</p>
          <p className="mt-2 text-xs text-slate-500">
            Clique sur Rafraichir ou verifie les droits administrateur.
          </p>
          <button
            className="mt-4 rounded-lg border border-electric-blue/40 bg-electric-blue/10 px-4 py-2 text-sm text-electric-blue"
            onClick={loadApps}
          >
            Rafraichir
          </button>
        </div>
        {loadError && (
          <div className="mt-4 rounded-xl border border-amber-500/30 bg-amber-500/10 p-4 text-center">
            <p className="text-sm text-amber-200">
              La detection des logiciels a pris trop de temps sur cette machine.
            </p>
            <button
              className="mt-3 rounded-lg border border-electric-blue/40 bg-electric-blue/10 px-4 py-2 text-sm text-electric-blue"
              onClick={openWindowsUninstallPanel}
            >
              Ouvrir Ajout/Suppression de programmes
            </button>
          </div>
        )}
        {message && <p className="mt-4 text-sm text-slate-300">{message}</p>}
      </section>
    );
  }

  return (
    <section className="stats-card">
      {directAccessBanner}
      <div className="atlas-feature-header">
        <h2 className="atlas-feature-title">Desinstalleur Pro</h2>
        <p className="atlas-feature-desc">
          Tri par impact pour retirer en priorite les applications les plus lourdes.
        </p>
      </div>

      <div className="rounded-2xl border border-dark-border bg-black/20 p-5">
        <div className="flex flex-wrap gap-2">
          <input
            className="atlas-input min-w-[220px] flex-1"
            placeholder="Rechercher une application..."
            value={query}
            onChange={(event) => setQuery(event.target.value)}
          />
          <select
            className="atlas-select min-w-[160px]"
            value={sortBy}
            onChange={(event) => setSortBy(event.target.value)}
          >
            <option value="impact">Trier par impact</option>
            <option value="name">Trier par nom</option>
          </select>
          <button
            className="rounded-lg border border-electric-blue/40 px-4 py-2 text-sm text-electric-blue"
            onClick={loadApps}
            disabled={loading}
          >
            Rafraichir
          </button>
        </div>
      </div>

      <div className="mt-4 rounded-2xl border border-dark-border bg-black/20 p-5">
        <div className="max-h-[560px] space-y-2 overflow-auto pr-1">
          {filteredApps.map((app) => {
            const impact = getImpact(app);
            const key = String(app.id || `${app.name || 'app'}-${app.version || ''}`);
            return (
              <div key={key} className="rounded-xl border border-dark-border bg-black/25 p-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="min-w-0">
                    <p className="truncate text-sm font-semibold text-white">
                      {app.name || 'Application inconnue'}
                    </p>
                    <p className="mt-1 text-xs text-slate-400">
                      {app.publisher || 'Editeur inconnu'} - {app.version || 'Version N/A'}
                    </p>
                    <p className="mt-1 text-[11px] text-slate-500">{formatSizeFromKb(app.size)}</p>
                    <p className={`mt-1 text-[11px] font-semibold ${impact.color}`}>{impact.label}</p>
                  </div>
                  <button
                    className="rounded-full border border-red-500/40 px-3 py-1 text-xs text-red-300 disabled:opacity-60"
                    disabled={inFlight === key}
                    onClick={() => uninstallApp(app)}
                  >
                    {inFlight === key ? '...' : 'Desinstaller'}
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {message && <p className="mt-4 text-sm text-slate-300">{message}</p>}
    </section>
  );
}
