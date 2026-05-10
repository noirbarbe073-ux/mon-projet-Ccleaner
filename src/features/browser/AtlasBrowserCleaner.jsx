import { useEffect, useMemo, useState } from 'react';

const BROWSERS = [
  {
    id: 'chrome',
    label: 'Google Chrome',
    localPath: 'Google\\Chrome',
    cachePath: '%LOCALAPPDATA%\\Google\\Chrome\\User Data\\Default\\Cache\\*',
  },
  {
    id: 'edge',
    label: 'Microsoft Edge',
    localPath: 'Microsoft\\Edge',
    cachePath: '%LOCALAPPDATA%\\Microsoft\\Edge\\User Data\\Default\\Cache\\*',
  },
  {
    id: 'firefox',
    label: 'Mozilla Firefox',
    localPath: 'Mozilla\\Firefox',
    cachePath: '%APPDATA%\\Mozilla\\Firefox\\Profiles\\*\\cache2\\entries\\*',
  },
  {
    id: 'brave',
    label: 'Brave',
    localPath: 'BraveSoftware\\Brave-Browser',
    cachePath: '%LOCALAPPDATA%\\BraveSoftware\\Brave-Browser\\User Data\\Default\\Cache\\*',
  },
  {
    id: 'opera',
    label: 'Opera',
    localPath: 'Opera Software',
    cachePath: '%APPDATA%\\Opera Software\\Opera Stable\\Cache\\*',
  },
];

const CLEAN_TYPES_EXPLAINED = [
  {
    id: 'cache',
    label: 'Cache (recommande)',
    desc: 'Fichiers temporaires utilises pour accelerer les pages.',
    safe: true,
  },
  {
    id: 'history',
    label: 'Historique',
    desc: 'Liste des sites visites. Mot de passe non supprimes.',
    safe: false,
  },
  {
    id: 'cookies',
    label: 'Cookies',
    desc: 'Peut deconnecter des sites. A utiliser avec prudence.',
    safe: false,
  },
];

export default function AtlasBrowserCleaner(props) {
  const { onLogAction } = props;
  const [detected, setDetected] = useState([]);
  const [selectedBrowserIds, setSelectedBrowserIds] = useState([]);
  const [cleanType, setCleanType] = useState('cache');
  const [running, setRunning] = useState(false);
  const [message, setMessage] = useState('');

  const detectBrowsersReal = async () => {
    if (!window.electronAPI?.runCommand) {
      setDetected([]);
      return;
    }

    const found = [];
    for (const browser of BROWSERS) {
      try {
        const command = `powershell -NoProfile -Command "Test-Path \\\"$env:LOCALAPPDATA\\\\${browser.localPath}\\\" -ErrorAction SilentlyContinue"`;
        const res = await window.electronAPI.runCommand(command);
        const output = String(res?.stdout || res?.output || '').trim().toLowerCase();
        if (output === 'true') {
          found.push(browser);
          continue;
        }
        const roamingCmd = `powershell -NoProfile -Command "Test-Path \\\"$env:APPDATA\\\\${browser.localPath}\\\" -ErrorAction SilentlyContinue"`;
        const roamingRes = await window.electronAPI.runCommand(roamingCmd);
        const roamingOutput = String(roamingRes?.stdout || roamingRes?.output || '').trim().toLowerCase();
        if (roamingOutput === 'true') {
          found.push(browser);
        }
      } catch (error) {
        continue;
      }
    }

    setDetected(found);
    setSelectedBrowserIds(found.map((browser) => browser.id));
  };

  useEffect(() => {
    detectBrowsersReal();
  }, []);

  const selectedBrowsers = useMemo(
    () => detected.filter((browser) => selectedBrowserIds.includes(browser.id)),
    [detected, selectedBrowserIds],
  );

  const toggleBrowser = (browserId) => {
    setSelectedBrowserIds((previous) =>
      previous.includes(browserId)
        ? previous.filter((id) => id !== browserId)
        : [...previous, browserId],
    );
  };

  const runCleaner = async () => {
    if (cleanType !== 'cache') {
      setMessage('Pour securite, ATLAS nettoie uniquement le cache automatiquement.');
      return;
    }
    if (selectedBrowsers.length === 0) {
      setMessage('Aucun navigateur selectionne.');
      return;
    }
    if (!window.electronAPI?.runCommand) {
      setMessage('Fonction disponible uniquement via Electron.');
      return;
    }

    setRunning(true);
    setMessage('');
    try {
      for (const browser of selectedBrowsers) {
        const command = `powershell -NoProfile -Command "Remove-Item -Force -Recurse -ErrorAction SilentlyContinue '${browser.cachePath}'"`;
        await window.electronAPI.runCommand(command);
      }
      const text = 'Nettoyage cache navigateur termine.';
      setMessage(text);
      if (onLogAction) {
        onLogAction('browser:clean', text);
      }
    } catch (error) {
      setMessage(error.message || 'Nettoyage impossible.');
    } finally {
      setRunning(false);
    }
  };

  return (
    <section className="stats-card">
      <div className="atlas-feature-header">
        <h2 className="atlas-feature-title">Nettoyage Navigateurs</h2>
        <p className="atlas-feature-desc">
          Detecte les navigateurs installes et nettoie leur cache sans risque.
        </p>
      </div>

      <div className="rounded-2xl border border-dark-border bg-black/20 p-4">
        <div className="flex items-center justify-between">
          <p className="text-sm font-semibold text-white">Navigateurs detectes</p>
          <button
            className="rounded-lg border border-electric-blue/35 px-3 py-1 text-xs text-electric-blue"
            onClick={detectBrowsersReal}
          >
            Detecter
          </button>
        </div>

        {detected.length === 0 ? (
          <p className="mt-2 text-sm text-slate-400">Aucun navigateur detecte.</p>
        ) : (
          <div className="mt-3 grid grid-cols-1 gap-2 md:grid-cols-2">
            {detected.map((browser) => (
              <button
                key={browser.id}
                className={`rounded-xl border px-3 py-3 text-left ${
                  selectedBrowserIds.includes(browser.id)
                    ? 'border-electric-blue/45 bg-electric-blue/10'
                    : 'border-dark-border bg-black/20'
                }`}
                onClick={() => toggleBrowser(browser.id)}
              >
                <p className="text-sm font-semibold text-white">{browser.label}</p>
              </button>
            ))}
          </div>
        )}
      </div>

      <div className="mt-4 rounded-2xl border border-dark-border bg-black/20 p-4">
        <p className="text-sm font-semibold text-white">Types de nettoyage</p>
        <div className="mt-3 space-y-2">
          {CLEAN_TYPES_EXPLAINED.map((entry) => (
            <button
              key={entry.id}
              className={`w-full rounded-xl border px-3 py-3 text-left ${
                cleanType === entry.id
                  ? 'border-electric-blue/45 bg-electric-blue/10'
                  : 'border-dark-border bg-black/20'
              }`}
              onClick={() => setCleanType(entry.id)}
            >
              <p className="text-sm font-semibold text-white">{entry.label}</p>
              <p className="mt-1 text-xs text-slate-400">{entry.desc}</p>
              {!entry.safe && <p className="mt-1 text-[11px] text-amber-300">Action sensible</p>}
            </button>
          ))}
        </div>
      </div>

      <div className="mt-4 flex items-center gap-3">
        <button
          className="btn-atlas btn-atlas-primary rounded-full border border-electric-blue/45 bg-electric-blue/10 px-5 py-2 text-sm font-semibold text-electric-blue disabled:opacity-60"
          onClick={runCleaner}
          disabled={running}
        >
          {running ? 'Nettoyage...' : 'Lancer nettoyage'}
        </button>
      </div>

      {message && <p className="mt-3 text-sm text-slate-300">{message}</p>}
    </section>
  );
}
