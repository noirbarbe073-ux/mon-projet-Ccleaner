import { useEffect, useMemo, useState } from 'react';

function clamp(value, min, max) {
  return Math.min(max, Math.max(min, value));
}

function computeHealthScore(systemInfo) {
  const cpu = Number(systemInfo?.cpu?.load || 0);
  const ram = Number(systemInfo?.memory?.percentage || 0);
  const disk = Number(systemInfo?.disk?.percentage || 0);
  const temp = Number(systemInfo?.temperatures?.cpu || 0);
  const alerts = Number(systemInfo?.insights?.alertCount || 0);

  let score = 100;
  score -= cpu > 85 ? 20 : cpu > 65 ? 10 : cpu > 40 ? 4 : 0;
  score -= ram > 90 ? 20 : ram > 75 ? 10 : ram > 60 ? 4 : 0;
  score -= disk > 92 ? 20 : disk > 80 ? 8 : disk > 70 ? 3 : 0;
  score -= temp > 90 ? 20 : temp > 80 ? 12 : temp > 70 ? 5 : 0;
  score -= alerts * 4;

  return clamp(Math.round(score), 5, 100);
}

function getScoreLabel(score) {
  if (score >= 85) return 'Excellent';
  if (score >= 70) return 'Correct';
  if (score >= 50) return 'A surveiller';
  return 'A optimiser';
}

const TIPS = [
  "Nettoie les fichiers temporaires une fois par semaine.",
  "Garde 15 a 20% d'espace disque libre pour eviter les ralentissements.",
  "Limite les applications au demarrage pour accelerer Windows.",
  "Un redemarrage regulier aide a vider la memoire et stabiliser les services.",
  "Mets a jour les pilotes GPU pour les jeux et logiciels 3D.",
];

export default function AtlasDashboard(props) {
  const { systemInfo, onLogAction } = props;
  const [historyEntries, setHistoryEntries] = useState([]);
  const [tipIndex, setTipIndex] = useState(0);

  const score = useMemo(() => computeHealthScore(systemInfo), [systemInfo]);
  const scoreLabel = useMemo(() => getScoreLabel(score), [score]);

  useEffect(() => {
    try {
      const rawValue = window.localStorage.getItem('atlas-history');
      const parsed = rawValue ? JSON.parse(rawValue) : [];
      setHistoryEntries(Array.isArray(parsed) ? parsed.slice(0, 6) : []);
    } catch (error) {
      setHistoryEntries([]);
    }
  }, []);

  useEffect(() => {
    const timer = window.setInterval(() => {
      setTipIndex((previous) => (previous + 1) % TIPS.length);
    }, 8000);
    return () => window.clearInterval(timer);
  }, []);

  const cards = [
    { label: 'CPU', value: `${Math.round(systemInfo?.cpu?.load || 0)}%`, sub: systemInfo?.cpu?.brand || 'N/A' },
    { label: 'RAM', value: `${Math.round(systemInfo?.memory?.percentage || 0)}%`, sub: `${Math.round(systemInfo?.memory?.used || 0)} / ${Math.round(systemInfo?.memory?.total || 0)} GB` },
    { label: 'DISK', value: `${Math.round(systemInfo?.disk?.percentage || 0)}%`, sub: `${Math.round(systemInfo?.disk?.available || 0)} GB libres` },
    { label: 'TEMP', value: `${Math.round(systemInfo?.temperatures?.cpu || 0)} C`, sub: `GPU ${Math.round(systemInfo?.temperatures?.gpu || 0)} C` },
    { label: 'PROC', value: String(systemInfo?.insights?.processCount || 0), sub: 'processus actifs' },
    { label: 'SERV', value: String(systemInfo?.insights?.runningServices || 0), sub: 'services en cours' },
  ];

  return (
    <section className="stats-card">
      <div className="atlas-feature-header">
        <h2 className="atlas-feature-title">Dashboard</h2>
        <p className="atlas-feature-desc">
          Vue globale en temps reel: score sante, metriques systeme et historique rapide.
        </p>
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-12 gap-4">
        <div className="xl:col-span-4 rounded-2xl border border-dark-border bg-black/20 p-5">
          <span className="atlas-section-label">Sante globale</span>
          <div className="flex items-end gap-2">
            <span className="text-5xl font-black text-white">{score}</span>
            <span className="text-xl text-slate-400 pb-1">/100</span>
          </div>
          <p className="mt-2 text-sm text-electric-blue">{scoreLabel}</p>
          <p className="mt-4 text-xs text-slate-400">
            Ce score combine charge CPU, RAM, disque, temperature et alertes.
          </p>
          <button
            className="btn-atlas mt-5 rounded-full border border-electric-blue/40 px-4 py-2 text-xs uppercase tracking-[0.2em] text-electric-blue"
            onClick={() => onLogAction && onLogAction('dashboard:refresh', 'Rafraichissement du dashboard')}
          >
            Marquer rafraichi
          </button>
        </div>

        <div className="xl:col-span-8 rounded-2xl border border-dark-border bg-black/20 p-5">
          <span className="atlas-section-label">Metriques cle</span>
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3">
            {cards.map((card) => (
              <div key={card.label} className="rounded-xl border border-dark-border bg-black/30 p-3">
                <p className="text-[11px] uppercase tracking-[0.2em] text-slate-500">{card.label}</p>
                <p className="mt-1 text-2xl font-black text-white">{card.value}</p>
                <p className="mt-1 text-xs text-slate-400 line-clamp-2">{card.sub}</p>
              </div>
            ))}
          </div>
        </div>
      </div>

      <div className="mt-4 grid grid-cols-1 xl:grid-cols-12 gap-4">
        <div className="xl:col-span-7 rounded-2xl border border-dark-border bg-black/20 p-5">
          <span className="atlas-section-label">Historique recent</span>
          {historyEntries.length === 0 ? (
            <p className="text-sm text-slate-400">Aucune action enregistree pour le moment.</p>
          ) : (
            <div className="space-y-2">
              {historyEntries.map((entry) => (
                <div key={entry.id || `${entry.timestamp}-${entry.type}`} className="rounded-lg border border-dark-border bg-black/30 px-3 py-2">
                  <p className="text-sm text-white">{entry.label || entry.type || 'Action'}</p>
                  <p className="text-xs text-slate-400">
                    {entry.timestamp ? new Date(entry.timestamp).toLocaleString('fr-FR') : 'Date inconnue'}
                  </p>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="xl:col-span-5 rounded-2xl border border-dark-border bg-black/20 p-5">
          <span className="atlas-section-label">Conseil du moment</span>
          <p className="text-sm text-slate-200">{TIPS[tipIndex]}</p>
        </div>
      </div>
    </section>
  );
}

