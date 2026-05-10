import { useEffect, useMemo, useState } from 'react';

const STORAGE_KEY = 'atlas-privacy-config';

const DEFAULT_PRIVACY_OPTIONS = {
  telemetry: true,
  adId: true,
  activityHistory: true,
  locationAccess: false,
  appDiagnostics: true,
};

export default function AtlasPrivacyCenter(props) {
  const { onLogAction } = props;
  const [options, setOptions] = useState(DEFAULT_PRIVACY_OPTIONS);
  const [message, setMessage] = useState('');
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    try {
      const rawValue = window.localStorage.getItem(STORAGE_KEY);
      if (rawValue) {
        const parsed = JSON.parse(rawValue);
        setOptions((previous) => ({ ...previous, ...parsed }));
      }
    } catch (error) {
      // Ignore invalid localStorage.
    }
  }, []);

  useEffect(() => {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(options));
  }, [options]);

  const enabledCount = useMemo(() => Object.values(options).filter(Boolean).length, [options]);

  const toggle = (key) => {
    setOptions((previous) => ({
      ...previous,
      [key]: !previous[key],
    }));
  };

  const applyWindowsPrivacy = async () => {
    setLoading(true);
    setMessage('Application des reglages...');
    try {
      if (!window.electronAPI?.runCommand) {
        setMessage('Disponible uniquement dans la version Electron.');
        return;
      }

      const commands = [];
      commands.push(`reg add "HKCU\\Software\\Microsoft\\Windows\\CurrentVersion\\Privacy" /v TailoredExperiencesWithDiagnosticDataEnabled /t REG_DWORD /d ${options.telemetry ? 1 : 0} /f`);
      commands.push(`reg add "HKCU\\Software\\Microsoft\\Windows\\CurrentVersion\\AdvertisingInfo" /v Enabled /t REG_DWORD /d ${options.adId ? 1 : 0} /f`);
      commands.push(`reg add "HKCU\\Software\\Microsoft\\Windows\\CurrentVersion\\Privacy" /v ActivityFeed /t REG_DWORD /d ${options.activityHistory ? 1 : 0} /f`);
      commands.push(`reg add "HKCU\\Software\\Microsoft\\Windows\\CurrentVersion\\CapabilityAccessManager\\ConsentStore\\location" /v Value /t REG_SZ /d ${options.locationAccess ? 'Allow' : 'Deny'} /f`);

      for (const command of commands) {
        await window.electronAPI.runCommand(command);
      }

      const finalMessage = 'Reglages vie privee appliques (certaines options peuvent demander deconnexion).';
      setMessage(finalMessage);
      if (onLogAction) {
        onLogAction('privacy:apply', finalMessage);
      }
    } catch (error) {
      setMessage(error.message || 'Application impossible.');
    } finally {
      setLoading(false);
    }
  };

  const rows = [
    { key: 'telemetry', title: 'Telemetrie Windows', desc: 'Diagnostic et remontes d usage.' },
    { key: 'adId', title: 'Identifiant publicitaire', desc: 'Personnalisation publicitaire globale.' },
    { key: 'activityHistory', title: 'Historique activite', desc: 'Synchronisation des activites recentes.' },
    { key: 'locationAccess', title: 'Localisation systeme', desc: 'Autoriser la geolocalisation globale.' },
    { key: 'appDiagnostics', title: 'Diagnostics applis', desc: 'Partage d informations techniques applicatives.' },
  ];

  return (
    <section className="stats-card">
      <div className="atlas-feature-header">
        <h2 className="atlas-feature-title">Vie Privee</h2>
        <p className="atlas-feature-desc">
          Regroupe les controles de confidentialite les plus utiles et memorise tes choix.
        </p>
      </div>

      <div className="atlas-alert atlas-alert-info">
        {enabledCount} option(s) active(s) sur {rows.length}. Un niveau faible reduit la collecte de donnees.
      </div>

      <div className="rounded-2xl border border-dark-border bg-black/20 p-5">
        <div className="space-y-3">
          {rows.map((row) => (
            <button
              key={row.key}
              className="atlas-action-card flex w-full items-center justify-between gap-3 text-left"
              onClick={() => toggle(row.key)}
            >
              <div>
                <p className="text-sm font-semibold text-white">{row.title}</p>
                <p className="mt-1 text-xs text-slate-400">{row.desc}</p>
              </div>
              <span className={`atlas-toggle ${options[row.key] ? 'bg-green-500' : 'bg-slate-600'}`}>
                <span className="atlas-toggle-thumb" style={{ left: options[row.key] ? '23px' : '3px' }} />
              </span>
            </button>
          ))}
        </div>
      </div>

      <div className="mt-4 flex flex-wrap items-center gap-3">
        <button
          className="btn-atlas rounded-full border border-electric-blue/45 bg-electric-blue/10 px-5 py-2 text-sm font-semibold text-electric-blue disabled:opacity-60"
          onClick={applyWindowsPrivacy}
          disabled={loading}
        >
          {loading ? 'Application...' : 'Appliquer dans Windows'}
        </button>
        {message && <span className="text-sm text-slate-300">{message}</span>}
      </div>
    </section>
  );
}

