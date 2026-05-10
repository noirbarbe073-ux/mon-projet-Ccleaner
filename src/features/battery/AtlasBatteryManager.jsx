import { useEffect, useState } from 'react';

export default function AtlasBatteryManager(props) {
  const { systemInfo, onLogAction } = props;
  const [battery, setBattery] = useState(null);
  const [message, setMessage] = useState('');
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    let batteryRef = null;
    let mounted = true;
    let updateHandler = null;

    const bindBattery = async () => {
      if (!navigator.getBattery) {
        setMessage('API batterie non disponible sur cette machine.');
        return;
      }
      try {
        batteryRef = await navigator.getBattery();
        updateHandler = () => {
          if (!mounted) return;
          setBattery({
            level: Math.round((batteryRef.level || 0) * 100),
            charging: !!batteryRef.charging,
            chargingTime: batteryRef.chargingTime,
            dischargingTime: batteryRef.dischargingTime,
          });
        };
        updateHandler();
        batteryRef.addEventListener('chargingchange', updateHandler);
        batteryRef.addEventListener('levelchange', updateHandler);
      } catch (error) {
        setMessage(error.message || 'Lecture batterie impossible.');
      }
    };

    bindBattery();

    return () => {
      mounted = false;
      if (batteryRef && updateHandler) {
        batteryRef.removeEventListener('chargingchange', updateHandler);
        batteryRef.removeEventListener('levelchange', updateHandler);
      }
    };
  }, []);

  const applyPowerMode = async (mode) => {
    setLoading(true);
    setMessage('Application du mode energie...');
    try {
      if (!window.electronAPI?.setPowerMode) {
        setMessage('Mode energie disponible uniquement via Electron.');
        return;
      }
      const result = await window.electronAPI.setPowerMode(mode);
      const text = result?.message || `Mode ${mode} applique.`;
      setMessage(text);
      if (onLogAction) {
        onLogAction('battery:mode', text);
      }
    } catch (error) {
      setMessage(error.message || 'Impossible de changer le mode energie.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <section className="stats-card">
      <div className="atlas-feature-header">
        <h2 className="atlas-feature-title">Batterie et Energie</h2>
        <p className="atlas-feature-desc">
          Visualise la batterie en temps reel et change le plan d alimentation.
        </p>
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-2 gap-4">
        <div className="rounded-2xl border border-dark-border bg-black/20 p-5">
          <span className="atlas-section-label">Etat batterie</span>
          <p className="text-4xl font-black text-white">{battery ? `${battery.level}%` : '--%'}</p>
          <p className="mt-2 text-sm text-slate-400">
            {battery ? (battery.charging ? 'En charge' : 'Sur batterie') : 'Information indisponible'}
          </p>
          <p className="mt-3 text-xs text-slate-500">
            CPU actuel: {Math.round(systemInfo?.cpu?.load || 0)}% - RAM: {Math.round(systemInfo?.memory?.percentage || 0)}%
          </p>
        </div>

        <div className="rounded-2xl border border-dark-border bg-black/20 p-5">
          <span className="atlas-section-label">Modes rapides</span>
          <div className="space-y-2">
            <button className="w-full rounded-lg border border-dark-border px-4 py-2 text-left text-sm text-slate-200" onClick={() => applyPowerMode('performance')} disabled={loading}>
              Haute performance
            </button>
            <button className="w-full rounded-lg border border-dark-border px-4 py-2 text-left text-sm text-slate-200" onClick={() => applyPowerMode('balanced')} disabled={loading}>
              Equilibre
            </button>
            <button className="w-full rounded-lg border border-dark-border px-4 py-2 text-left text-sm text-slate-200" onClick={() => applyPowerMode('saver')} disabled={loading}>
              Economie d energie
            </button>
          </div>
        </div>
      </div>

      {message && <p className="mt-4 text-sm text-slate-300">{message}</p>}
    </section>
  );
}
