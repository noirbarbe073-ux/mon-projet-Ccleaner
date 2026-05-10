import { useEffect, useMemo, useState } from 'react';

const DNS_PRESETS = [
  { id: 'cloudflare', label: 'Cloudflare (rapide)', primary: '1.1.1.1', secondary: '1.0.0.1' },
  { id: 'adguard', label: 'AdGuard (anti pubs)', primary: '94.140.14.14', secondary: '94.140.15.15' },
  { id: 'google', label: 'Google', primary: '8.8.8.8', secondary: '8.8.4.4' },
  { id: 'quad9', label: 'Quad9', primary: '9.9.9.9', secondary: '149.112.112.112' },
];

function isWireless(type) {
  const normalized = String(type || '').toLowerCase();
  return normalized.includes('wireless') || normalized.includes('wifi') || normalized.includes('wlan');
}

export default function AtlasNetworkManager(props) {
  const { onLogAction } = props;
  const [networkInfo, setNetworkInfo] = useState({ interfaces: [] });
  const [selectedDns, setSelectedDns] = useState('cloudflare');
  const [message, setMessage] = useState('');
  const [loading, setLoading] = useState(false);
  const [actionLoading, setActionLoading] = useState('');

  const loadNetworkInfo = async () => {
    setLoading(true);
    setMessage('');
    try {
      if (!window.electronAPI?.getNetworkInfo) {
        setNetworkInfo({ interfaces: [] });
        setMessage('Mode navigateur: informations reseau limitees.');
      } else {
        const result = await window.electronAPI.getNetworkInfo();
        const interfaces = Array.isArray(result?.interfaces)
          ? result.interfaces
          : Array.isArray(result?.adapters)
            ? result.adapters
            : [];
        setNetworkInfo({ interfaces });
      }
    } catch (error) {
      setNetworkInfo({ interfaces: [] });
      setMessage(error.message || 'Impossible de lire les informations reseau.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadNetworkInfo();
  }, []);

  const interfaces = useMemo(() => {
    return Array.isArray(networkInfo?.interfaces) ? networkInfo.interfaces : [];
  }, [networkInfo]);

  const runCommand = async (command, okMessage, actionId) => {
    if (!window.electronAPI?.runCommand) {
      setMessage('Commande disponible uniquement via Electron.');
      return false;
    }
    setActionLoading(actionId || '');
    setMessage('');
    try {
      const result = await window.electronAPI.runCommand(command);
      if (result?.success) {
        setMessage(okMessage);
        if (onLogAction) {
          onLogAction('network:action', okMessage);
        }
        return true;
      }
      setMessage(result?.stderr || result?.error || 'Commande echouee.');
      return false;
    } catch (error) {
      setMessage(error.message || 'Erreur reseau.');
      return false;
    } finally {
      setActionLoading('');
    }
  };

  const applyDns = async () => {
    const preset = DNS_PRESETS.find((item) => item.id === selectedDns) || DNS_PRESETS[0];
    const command = `powershell -NoProfile -Command "Get-NetAdapter | Where-Object {$_.Status -eq 'Up'} | ForEach-Object { Set-DnsClientServerAddress -InterfaceIndex $_.ifIndex -ServerAddresses @('${preset.primary}','${preset.secondary}') }"`;
    const ok = await runCommand(command, `DNS applique: ${preset.label}.`, 'apply-dns');
    if (ok) {
      loadNetworkInfo();
    }
  };

  const flushDns = async () => {
    await runCommand(
      'ipconfig /flushdns',
      'Cache DNS vide. Navigation internet rafraichie.',
      'flush-dns',
    );
  };

  return (
    <section className="stats-card">
      <div className="atlas-feature-header">
        <h2 className="atlas-feature-title">Reseau & Vitesse</h2>
        <p className="atlas-feature-desc">
          Connexions actives reelles, DNS explique clairement, et actions reseau simples.
        </p>
      </div>

      <div className="mb-5 rounded-2xl border border-electric-blue/20 bg-electric-blue/10 p-4">
        <p className="text-sm font-semibold text-white">Qu est-ce que le DNS ?</p>
        <p className="mt-2 text-xs leading-6 text-slate-200">
          Le DNS est l annuaire du web: il traduit les noms de sites (ex: google.com) en adresses
          techniques. Un DNS rapide rend la navigation plus reactive. Cloudflare privilegie la vitesse,
          AdGuard ajoute un filtrage anti pubs et trackers.
        </p>
      </div>

      <div className="rounded-2xl border border-dark-border bg-black/20 p-4">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <p className="text-sm font-semibold text-white">Connexions actives</p>
          <button
            className="rounded-lg border border-electric-blue/35 px-3 py-1 text-xs text-electric-blue disabled:opacity-60"
            onClick={loadNetworkInfo}
            disabled={loading}
          >
            {loading ? 'Chargement...' : 'Rafraichir'}
          </button>
        </div>

        {interfaces.length === 0 ? (
          <p className="text-sm text-slate-400">Aucune connexion active detectee.</p>
        ) : (
          <div className="space-y-2">
            {interfaces.map((iface, index) => (
              <div
                key={`${iface.iface || iface.name || 'iface'}-${index}`}
                className="flex items-center gap-3 rounded-lg border border-dark-border bg-black/20 px-3 py-2"
              >
                <span className="text-lg">{isWireless(iface.type) ? 'WiFi' : 'ETH'}</span>
                <div className="min-w-0">
                  <p className="truncate text-sm text-white">{iface.name || iface.iface || 'Interface'}</p>
                  <p className="text-xs text-slate-400">
                    IP: {iface.ip4 || '-'}
                    {iface.speed ? ` - Capacite: ${iface.speed} Mb/s` : ''}
                  </p>
                </div>
                <span className="ml-auto text-xs font-semibold text-green-400">Connecte</span>
              </div>
            ))}
          </div>
        )}
      </div>

      <div className="mt-4 rounded-2xl border border-dark-border bg-black/20 p-4">
        <p className="text-sm font-semibold text-white">Actions DNS</p>
        <div className="mt-3 flex flex-wrap items-center gap-2">
          <select
            className="atlas-select min-w-[240px]"
            value={selectedDns}
            onChange={(event) => setSelectedDns(event.target.value)}
          >
            {DNS_PRESETS.map((preset) => (
              <option key={preset.id} value={preset.id}>
                {preset.label} - {preset.primary}
              </option>
            ))}
          </select>
          <button
            title="Applique ce serveur DNS a tes interfaces actives pour accelerer la resolution des sites."
            className="btn-atlas btn-atlas-primary rounded-lg border border-electric-blue/40 px-4 py-2 text-sm text-electric-blue disabled:opacity-60"
            onClick={applyDns}
            disabled={actionLoading === 'apply-dns'}
          >
            {actionLoading === 'apply-dns' ? 'Application...' : 'Appliquer ce DNS'}
          </button>
          <button
            title="Le cache DNS memorise les sites visites. Le vider force Windows a redemander les adresses web."
            className="btn-atlas rounded-lg border border-dark-border px-4 py-2 text-sm text-slate-300 disabled:opacity-60"
            onClick={flushDns}
            disabled={actionLoading === 'flush-dns'}
          >
            {actionLoading === 'flush-dns'
              ? 'Execution...'
              : 'Rafraichir la navigation internet'}
          </button>
        </div>
      </div>

      <div className="mt-4 rounded-xl border border-amber-500/25 bg-amber-500/10 px-4 py-3 text-xs text-amber-200">
        La vitesse affichee ici correspond a la capacite de la carte reseau. Pour mesurer ta vraie
        vitesse internet, utilise l onglet "Vitesse Internet".
      </div>

      {message && <p className="mt-4 text-sm text-slate-300">{message}</p>}
    </section>
  );
}
