import { useState } from 'react';

async function measurePing() {
  const start = performance.now();
  try {
    await fetch('https://1.1.1.1/cdn-cgi/trace', { cache: 'no-store' });
    return Math.round(performance.now() - start);
  } catch (error) {
    return null;
  }
}

async function measureDownloadSpeed() {
  const urls = [
    'https://speed.cloudflare.com/__down?bytes=10000000',
    'https://httpbin.org/bytes/10000000',
  ];

  for (const url of urls) {
    try {
      const startedAt = performance.now();
      const response = await fetch(url, { cache: 'no-store' });
      const data = await response.arrayBuffer();
      const elapsed = Math.max((performance.now() - startedAt) / 1000, 0.1);
      const mbps = (data.byteLength * 8) / (1024 * 1024) / elapsed;
      return Math.round(mbps * 10) / 10;
    } catch (error) {
      continue;
    }
  }
  return null;
}

function qualityFromSpeed(speed) {
  if (speed === null) {
    return { label: 'Inconnu', color: 'text-slate-300', desc: 'Test indisponible sur cette connexion.' };
  }
  if (speed >= 100) {
    return { label: 'Tres rapide', color: 'text-green-400', desc: 'Excellent pour 4K, cloud et gaming.' };
  }
  if (speed >= 30) {
    return { label: 'Rapide', color: 'text-green-300', desc: 'Tres bon niveau pour streaming et jeux.' };
  }
  if (speed >= 10) {
    return { label: 'Correct', color: 'text-amber-300', desc: 'Navigation fluide, streaming HD possible.' };
  }
  return { label: 'Lent', color: 'text-red-300', desc: 'Possible latence. Pense a changer DNS ou reseau.' };
}

export default function AtlasSpeedTest() {
  const [testing, setTesting] = useState(false);
  const [step, setStep] = useState('');
  const [result, setResult] = useState(null);

  const runTest = async () => {
    setTesting(true);
    setResult(null);
    setStep('Mesure du ping...');
    const ping = await measurePing();
    setStep('Mesure du telechargement...');
    const download = await measureDownloadSpeed();
    setResult({ ping, download });
    setStep('');
    setTesting(false);
  };

  const quality = result ? qualityFromSpeed(result.download) : null;

  return (
    <section className="stats-card">
      <div className="atlas-feature-header">
        <h2 className="atlas-feature-title">Vitesse Internet</h2>
        <p className="atlas-feature-desc">
          Mesure ping et telechargement en condition reelle.
        </p>
      </div>

      <div className="rounded-2xl border border-dark-border bg-black/20 p-5">
        <button
          className="btn-atlas btn-atlas-primary rounded-lg border border-electric-blue/40 px-5 py-2 text-sm font-semibold text-electric-blue"
          onClick={runTest}
          disabled={testing}
        >
          {testing ? 'Test en cours...' : result ? 'Retester' : 'Lancer le test'}
        </button>
        {step && <p className="mt-2 text-xs text-slate-400">{step}</p>}
      </div>

      {result && (
        <div className="mt-4 grid grid-cols-1 gap-3 md:grid-cols-2">
          <div className="rounded-xl border border-dark-border bg-black/20 p-4">
            <p className="text-xs uppercase tracking-[0.2em] text-slate-500">Download</p>
            <p className="mt-2 text-3xl font-black text-electric-blue">
              {result.download === null ? '--' : result.download} <span className="text-base">Mb/s</span>
            </p>
          </div>
          <div className="rounded-xl border border-dark-border bg-black/20 p-4">
            <p className="text-xs uppercase tracking-[0.2em] text-slate-500">Ping</p>
            <p className="mt-2 text-3xl font-black text-white">
              {result.ping === null ? '--' : result.ping} <span className="text-base">ms</span>
            </p>
          </div>
        </div>
      )}

      {quality && (
        <div className="mt-4 rounded-xl border border-dark-border bg-black/20 p-4">
          <p className={`text-sm font-semibold ${quality.color}`}>{quality.label}</p>
          <p className="mt-1 text-sm text-slate-300">{quality.desc}</p>
          {result?.ping !== null && result.ping >= 80 && (
            <p className="mt-2 text-xs text-amber-300">
              Ping eleve: teste Cloudflare DNS (1.1.1.1 / 1.0.0.1).
            </p>
          )}
        </div>
      )}
    </section>
  );
}
