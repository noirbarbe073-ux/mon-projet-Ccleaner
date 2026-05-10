import { useEffect, useState } from 'react';

export default function AtlasAbout() {
  const year = new Date().getFullYear();
  const [version, setVersion] = useState('2.0.0');

  useEffect(() => {
    if (typeof window === 'undefined' || !window.electronAPI?.getAppVersion) {
      return;
    }
    window.electronAPI
      .getAppVersion()
      .then((resolvedVersion) => {
        if (resolvedVersion) {
          setVersion(String(resolvedVersion));
        }
      })
      .catch(() => {});
  }, []);

  const chips = [
    'Electron',
    'React 18',
    'Vite',
    'TailwindCSS',
    'Node.js',
    'systeminformation',
    'Framer Motion',
    'WebGL / OGL',
  ];

  return (
    <div className="stats-card">
      <div className="mx-auto max-w-4xl">
        <div className="rounded-2xl border border-dark-border bg-black/20 p-6">
          <div className="text-center">
            <div
              className="text-5xl font-black tracking-tight"
              style={{
                background:
                  'linear-gradient(135deg, rgb(var(--atlas-glow-rgb,79,142,247)), var(--atlas-accent-secondary, #38bdf8))',
                WebkitBackgroundClip: 'text',
                WebkitTextFillColor: 'transparent',
                backgroundClip: 'text',
              }}
            >
              ATLAS
            </div>
            <p className="mt-2 text-xs uppercase tracking-[0.22em] text-slate-400">
              Cleaner & Optimizer
            </p>
            <div className="mt-4 inline-flex items-center rounded-full border border-electric-blue/30 bg-electric-blue/10 px-4 py-1 text-[11px] font-semibold uppercase tracking-[0.15em] text-electric-blue">
              v{version}
            </div>
          </div>
        </div>

        <div className="mt-4 rounded-2xl border border-dark-border bg-black/20 p-6">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center">
            <div
              className="flex h-16 w-16 shrink-0 items-center justify-center rounded-full text-2xl font-black text-white"
              style={{
                background:
                  'linear-gradient(135deg, rgb(var(--atlas-glow-rgb,79,142,247)), var(--atlas-accent-secondary, #38bdf8))',
                boxShadow: '0 0 24px rgba(var(--atlas-glow-rgb,79,142,247),0.45)',
              }}
            >
              S
            </div>
            <div>
              <p className="text-lg font-bold text-white">Sidik</p>
              <p className="text-xs uppercase tracking-[0.14em] text-slate-400">
                Developpeur & Fondateur
              </p>
              <span className="mt-2 inline-flex rounded-md border border-electric-blue/30 bg-electric-blue/10 px-2 py-1 text-[11px] font-semibold tracking-[0.08em] text-electric-blue">
                M.A.S.A.T.Y
              </span>
            </div>
          </div>
        </div>

        <div className="mt-4 rounded-2xl border border-dark-border bg-black/20 p-6">
          <p className="text-sm leading-7 text-slate-300">
            <strong className="text-white">ATLAS-CLEANER</strong> est un outil
            d optimisation Windows pense pour rester clair, rapide et utilisable
            meme sur des configurations modestes. L objectif est de proposer un
            nettoyage, des diagnostics et une personnalisation avances sans noyer
            l utilisateur dans du jargon technique.
          </p>
        </div>

        <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-3">
          {[
            { value: '40+', label: 'Themes' },
            { value: '20+', label: 'Fonctionnalites' },
            { value: 'Win 10/11', label: 'Compatibilite' },
          ].map((item) => (
            <div
              key={item.label}
              className="rounded-xl border border-dark-border bg-black/20 p-4 text-center"
            >
              <p className="text-xl font-black text-electric-blue">{item.value}</p>
              <p className="mt-1 text-[11px] uppercase tracking-[0.14em] text-slate-400">
                {item.label}
              </p>
            </div>
          ))}
        </div>

        <div className="mt-4 rounded-2xl border border-dark-border bg-black/20 p-6">
          <p className="text-xs font-bold uppercase tracking-[0.16em] text-electric-blue">
            Technologies
          </p>
          <div className="mt-3 flex flex-wrap gap-2">
            {chips.map((chip) => (
              <span
                key={chip}
                className="rounded-full border border-electric-blue/25 bg-electric-blue/10 px-3 py-1 text-[11px] text-slate-300"
              >
                {chip}
              </span>
            ))}
          </div>
        </div>

        <div className="mt-4 text-center text-xs text-slate-500">
          <p>
            (c) {year} M.A.S.A.T.Y - Developpe avec soin par Sidik
          </p>
          <p className="mt-1">
            ATLAS-CLEANER est un logiciel independant non affilie a Microsoft.
          </p>
        </div>
      </div>
    </div>
  );
}
