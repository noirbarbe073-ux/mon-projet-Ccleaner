import { useMemo, useState } from 'react';

function pauseFrame() {
  return new Promise((resolve) => {
    window.requestAnimationFrame(() => resolve());
  });
}

function clamp(value, min, max) {
  return Math.min(max, Math.max(min, value));
}

function getHardwareHints(systemInfo) {
  const memoryTotal = Number(systemInfo?.memory?.total || 0);
  const cpuCores = Number(systemInfo?.cpu?.cores || 0);
  const cpuBrand = String(systemInfo?.cpu?.brand || '');
  const isLowEnd = memoryTotal > 0
    ? memoryTotal <= 8 || cpuCores <= 4
    : cpuCores > 0
      ? cpuCores <= 4
      : false;
  return {
    isLowEnd,
    memoryTotal,
    cpuCores,
    cpuBrand,
  };
}

async function benchmarkCPU(isLowEnd) {
  const iterations = isLowEnd ? 1_600_000 : 3_600_000;
  const chunkSize = isLowEnd ? 80_000 : 120_000;
  const start = performance.now();
  let accumulator = 0;
  let index = 1;

  while (index <= iterations) {
    const limit = Math.min(index + chunkSize, iterations + 1);
    for (let cursor = index; cursor < limit; cursor += 1) {
      accumulator += Math.sqrt(cursor) * Math.sin(cursor * 0.00021) / Math.log(cursor + 1);
    }
    index = limit;
    await pauseFrame();
  }

  const ms = Math.round(performance.now() - start);
  const score = Math.round((iterations / Math.max(ms, 1)) * 0.3);
  return {
    score,
    ms,
    checksum: Number(accumulator.toFixed(2)),
  };
}

async function benchmarkRAM(isLowEnd) {
  const mbToTouch = isLowEnd ? 24 : 64;
  const bytes = mbToTouch * 1024 * 1024;
  const buffer = new Float32Array(bytes / 4);

  const writeStart = performance.now();
  for (let i = 0; i < buffer.length; i += 1) {
    buffer[i] = i * 1.17;
  }
  const writeMs = performance.now() - writeStart;

  const readStart = performance.now();
  let sum = 0;
  for (let i = 0; i < buffer.length; i += 1) {
    sum += buffer[i];
  }
  const readMs = performance.now() - readStart;

  await pauseFrame();

  const totalMs = Math.max(writeMs + readMs, 1);
  const gbPerSec = ((mbToTouch * 2) / 1024) / (totalMs / 1000);
  const score = Math.round(gbPerSec * 12);
  return {
    score,
    gbPerSec: Number(gbPerSec.toFixed(1)),
    ms: Math.round(totalMs),
    checksum: Number(sum.toFixed(2)),
  };
}

async function benchmarkDisk(isLowEnd) {
  const payloadSize = isLowEnd ? 180_000 : 420_000;
  const data = 'X'.repeat(payloadSize);
  const start = performance.now();
  localStorage.setItem('__atlas_bench_disk__', data);
  const read = localStorage.getItem('__atlas_bench_disk__');
  localStorage.removeItem('__atlas_bench_disk__');
  const ms = Math.round(performance.now() - start);
  const score = Math.round((payloadSize / Math.max(ms, 1)) * 0.02);
  return {
    score,
    ms,
    bytes: data.length + (read?.length || 0),
  };
}

function computeGlobalScore(parts, hardware) {
  const cpuNorm = clamp((parts.cpu.score / 45) * 100, 1, 100);
  const ramNorm = clamp((parts.ram.score / 200) * 100, 1, 100);
  const diskNorm = clamp((parts.disk.score / 800) * 100, 1, 100);

  const specNorm = clamp(
    ((hardware.cpuCores || 0) / 12) * 60 + ((hardware.memoryTotal || 0) / 32) * 40,
    1,
    100,
  );

  const raw = (
    cpuNorm * 0.35 +
    ramNorm * 0.25 +
    diskNorm * 0.1 +
    specNorm * 0.3
  );

  return clamp(Math.round(raw), 1, 100);
}

function getPcProfile(score) {
  if (score >= 85) {
    return {
      label: 'PC gaming haute performance',
      color: 'text-green-400',
      description: 'A l aise sur jeux AAA, creation lourde et multitache soutenu.',
      compatible: ['Cyberpunk 2077 (High/Ultra)', 'Montage 4K', 'Streaming + jeu'],
      limited: [],
    };
  }
  if (score >= 70) {
    return {
      label: 'PC gaming performant',
      color: 'text-electric-blue',
      description: 'Tres bon niveau general pour la plupart des usages exigeants.',
      compatible: ['GTA V (High/Ultra)', 'Photoshop', 'Streaming 1080p60'],
      limited: ['Rendu 3D pro tres lourd'],
    };
  }
  if (score >= 55) {
    return {
      label: 'PC polyvalent',
      color: 'text-electric-blue',
      description: 'Bon compromis pour jeu courant, travail et navigation intensive.',
      compatible: ['Fortnite (Medium)', 'Bureautique avancee', 'Multitache quotidien'],
      limited: ['AAA recents en Ultra'],
    };
  }
  if (score >= 38) {
    return {
      label: 'PC entree de gamme',
      color: 'text-amber-300',
      description: 'Correct en usage standard, mais limiter les charges lourdes.',
      compatible: ['League of Legends', 'Office', 'Streaming 1080p'],
      limited: ['AAA recents', 'Montage video lourd'],
    };
  }
  return {
    label: 'PC limite / ancien',
    color: 'text-red-300',
    description: 'Profil adapte a navigation et bureautique legere.',
    compatible: ['Web', 'Office leger', 'Streaming 720p'],
    limited: ['Jeux recents', 'Virtualisation', 'Montage video'],
  };
}

function formatResultDate(isoDate) {
  if (!isoDate) {
    return '';
  }
  try {
    return new Date(isoDate).toLocaleString('fr-FR');
  } catch {
    return String(isoDate);
  }
}

export default function AtlasBenchmark(props) {
  const { systemInfo, onLogAction } = props;
  const [running, setRunning] = useState(false);
  const [step, setStep] = useState('');
  const [results, setResults] = useState(null);
  const [history, setHistory] = useState(() => {
    if (typeof window === 'undefined') {
      return [];
    }
    try {
      return JSON.parse(window.localStorage.getItem('atlas-bench-history-v2') || '[]');
    } catch {
      return [];
    }
  });

  const hardware = useMemo(() => getHardwareHints(systemInfo), [systemInfo]);
  const profile = results ? getPcProfile(results.global) : null;

  const runBenchmark = async () => {
    setRunning(true);
    setResults(null);
    setStep('Preparation...');

    try {
      setStep('Test CPU...');
      const cpu = await benchmarkCPU(hardware.isLowEnd);
      setStep('Test RAM...');
      const ram = await benchmarkRAM(hardware.isLowEnd);
      setStep('Test stockage...');
      const disk = await benchmarkDisk(hardware.isLowEnd);

      const global = computeGlobalScore({ cpu, ram, disk }, hardware);
      const payload = {
        cpu,
        ram,
        disk,
        global,
        executedAt: new Date().toISOString(),
        hardware,
      };

      setResults(payload);

      const entry = {
        executedAt: payload.executedAt,
        global,
        cpu: cpu.score,
        ram: ram.score,
        disk: disk.score,
      };
      const nextHistory = [entry, ...history].slice(0, 8);
      setHistory(nextHistory);
      window.localStorage.setItem('atlas-bench-history-v2', JSON.stringify(nextHistory));

      if (onLogAction) {
        onLogAction('benchmark:run', `Benchmark execute - score ${global}/100`);
      }
    } catch (error) {
      if (onLogAction) {
        onLogAction('benchmark:error', error.message || 'Erreur benchmark');
      }
    } finally {
      setRunning(false);
      setStep('');
    }
  };

  return (
    <section className="stats-card">
      <div className="atlas-feature-header">
        <h2 className="atlas-feature-title">Benchmark Systeme</h2>
        <p className="atlas-feature-desc">
          Score sur 100 base sur CPU, RAM, stockage et contexte materiel reel.
        </p>
      </div>

      <div className="rounded-2xl border border-dark-border bg-black/20 p-5">
        <button
          className="btn-atlas btn-atlas-primary rounded-full border border-electric-blue/45 bg-electric-blue/10 px-5 py-2 text-sm font-semibold text-electric-blue disabled:opacity-60"
          onClick={runBenchmark}
          disabled={running}
        >
          {running ? `Benchmark en cours (${step})` : results ? 'Relancer le benchmark' : 'Lancer le benchmark'}
        </button>
        <p className="mt-3 text-xs text-slate-400">
          CPU: {hardware.cpuBrand || 'Inconnu'} · Coeurs: {hardware.cpuCores || 'N/A'} · RAM: {hardware.memoryTotal || 'N/A'} GB
        </p>
      </div>

      {results && profile && (
        <>
          <div className="mt-4 rounded-2xl border border-dark-border bg-black/20 p-5">
            <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
              <div>
                <p className={`text-lg font-black ${profile.color}`}>{profile.label}</p>
                <p className="mt-1 text-sm text-slate-300">{profile.description}</p>
              </div>
              <p className="text-4xl font-black text-white">{results.global}/100</p>
            </div>
          </div>

          <div className="mt-4 grid grid-cols-1 gap-3 md:grid-cols-3">
            <div className="rounded-xl border border-dark-border bg-black/20 p-4">
              <p className="text-xs uppercase tracking-[0.2em] text-slate-500">CPU</p>
              <p className="mt-2 text-2xl font-black text-electric-blue">{results.cpu.score}</p>
              <p className="mt-1 text-xs text-slate-400">{results.cpu.ms} ms</p>
            </div>
            <div className="rounded-xl border border-dark-border bg-black/20 p-4">
              <p className="text-xs uppercase tracking-[0.2em] text-slate-500">RAM</p>
              <p className="mt-2 text-2xl font-black text-neon-cyan">{results.ram.score}</p>
              <p className="mt-1 text-xs text-slate-400">{results.ram.gbPerSec} GB/s</p>
            </div>
            <div className="rounded-xl border border-dark-border bg-black/20 p-4">
              <p className="text-xs uppercase tracking-[0.2em] text-slate-500">Stockage</p>
              <p className="mt-2 text-2xl font-black text-green-400">{results.disk.score}</p>
              <p className="mt-1 text-xs text-slate-400">{results.disk.ms} ms</p>
            </div>
          </div>

          <div className="mt-4 grid grid-cols-1 gap-3 md:grid-cols-2">
            <div className="rounded-xl border border-dark-border bg-black/20 p-4">
              <p className="text-xs uppercase tracking-[0.2em] text-slate-500">Compatible avec</p>
              <div className="mt-2 space-y-1 text-sm text-slate-200">
                {profile.compatible.map((item) => (
                  <p key={item}>OK {item}</p>
                ))}
              </div>
            </div>
            <div className="rounded-xl border border-dark-border bg-black/20 p-4">
              <p className="text-xs uppercase tracking-[0.2em] text-slate-500">A surveiller</p>
              <div className="mt-2 space-y-1 text-sm text-slate-200">
                {profile.limited.length > 0 ? (
                  profile.limited.map((item) => (
                    <p key={item}>- {item}</p>
                  ))
                ) : (
                  <p>Aucune limite majeure detectee.</p>
                )}
              </div>
            </div>
          </div>
        </>
      )}

      {history.length > 0 && (
        <div className="mt-4 rounded-2xl border border-dark-border bg-black/20 p-4">
          <p className="text-xs uppercase tracking-[0.2em] text-slate-500">Historique recent</p>
          <div className="mt-3 space-y-2 text-sm">
            {history.map((entry) => (
              <div
                key={`${entry.executedAt}-${entry.global}`}
                className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-dark-border bg-black/20 px-3 py-2"
              >
                <p className="text-slate-300">{formatResultDate(entry.executedAt)}</p>
                <p className="text-electric-blue font-semibold">{entry.global}/100</p>
                <p className="text-slate-400 text-xs">
                  CPU {entry.cpu} · RAM {entry.ram} · DISK {entry.disk}
                </p>
              </div>
            ))}
          </div>
        </div>
      )}
    </section>
  );
}
