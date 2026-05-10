import { useEffect, useMemo, useState } from 'react';

const PRESETS = [
  {
    id: 'competition',
    label: 'Competition',
    description: 'Priorite FPS et latence minimale.',
  },
  {
    id: 'equilibre',
    label: 'Equilibre',
    description: 'Compromis entre performance, chaleur et stabilite.',
  },
  {
    id: 'streaming',
    label: 'Streaming',
    description: 'Optimise reseau et reactivite pour stream + jeu.',
  },
];

export default function AtlasGamingMode(props) {
  const { onLogAction } = props;
  const [activePreset, setActivePreset] = useState(() => {
    if (typeof window === 'undefined') {
      return null;
    }
    return window.localStorage.getItem('atlas-gaming-preset') || null;
  });
  const [selectedPreset, setSelectedPreset] = useState('competition');
  const [applying, setApplying] = useState(false);
  const [feedback, setFeedback] = useState(null);

  useEffect(() => {
    if (!activePreset && PRESETS[0]) {
      setSelectedPreset(PRESETS[0].id);
      return;
    }
    if (activePreset) {
      setSelectedPreset(activePreset);
    }
  }, [activePreset]);

  const currentPreset = useMemo(() => {
    return PRESETS.find((preset) => preset.id === selectedPreset) || PRESETS[0];
  }, [selectedPreset]);

  const applyPreset = async (presetId) => {
    if (!window.electronAPI?.applyGamingPreset) {
      setFeedback({
        success: false,
        text: 'API gaming indisponible dans ce mode.',
      });
      return;
    }

    setApplying(true);
    setFeedback(null);
    try {
      const result = await window.electronAPI.applyGamingPreset(presetId);
      if (!result?.success) {
        setFeedback({
          success: false,
          text: result?.error || 'Application du preset impossible.',
        });
        return;
      }

      setActivePreset(presetId === 'restore' ? null : presetId);
      if (presetId === 'restore') {
        window.localStorage.removeItem('atlas-gaming-preset');
        setFeedback({
          success: true,
          text: 'Parametres Windows restaures a la normale.',
        });
      } else {
        window.localStorage.setItem('atlas-gaming-preset', presetId);
        setFeedback({
          success: true,
          text: `Preset "${presetId}" applique - ${result.applied}/${result.total} optimisations actives.`,
        });
      }

      if (onLogAction) {
        onLogAction(
          'gaming:preset',
          presetId === 'restore'
            ? 'Mode gaming restaure'
            : `Preset gaming applique: ${presetId} (${result.applied}/${result.total})`,
        );
      }
    } catch (error) {
      setFeedback({
        success: false,
        text: error.message || 'Erreur pendant l application du preset.',
      });
    } finally {
      setApplying(false);
    }
  };

  return (
    <section className="stats-card">
      <div className="atlas-feature-header">
        <h2 className="atlas-feature-title">Mode Gaming</h2>
        <p className="atlas-feature-desc">
          Presets Windows reels pour reduire la latence et stabiliser le jeu.
        </p>
      </div>

      <div className="rounded-2xl border border-dark-border bg-black/20 p-5">
        <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
          {PRESETS.map((preset) => {
            const selected = selectedPreset === preset.id;
            const active = activePreset === preset.id;
            return (
              <button
                key={preset.id}
                className={`rounded-xl border px-4 py-3 text-left ${
                  selected
                    ? 'border-electric-blue/45 bg-electric-blue/10'
                    : 'border-dark-border bg-black/20'
                }`}
                onClick={() => setSelectedPreset(preset.id)}
              >
                <div className="flex items-center justify-between gap-2">
                  <p className="text-sm font-semibold text-white">{preset.label}</p>
                  {active && (
                    <span className="rounded-full border border-green-500/40 bg-green-500/10 px-2 py-[2px] text-[10px] font-semibold uppercase tracking-[0.16em] text-green-300">
                      Actif
                    </span>
                  )}
                </div>
                <p className="mt-1 text-xs text-slate-400">{preset.description}</p>
              </button>
            );
          })}
        </div>

        <div className="mt-4 flex flex-wrap items-center gap-3">
          <button
            className="btn-atlas rounded-full border border-electric-blue/45 bg-electric-blue/10 px-5 py-2 text-sm font-semibold text-electric-blue disabled:opacity-60"
            onClick={() => applyPreset(currentPreset.id)}
            disabled={applying}
          >
            {applying ? 'Application...' : `Appliquer ${currentPreset.label}`}
          </button>
          <button
            className="rounded-full border border-amber-400/35 bg-amber-500/10 px-4 py-2 text-xs font-semibold uppercase tracking-[0.16em] text-amber-300 disabled:opacity-60"
            onClick={() => applyPreset('restore')}
            disabled={applying}
          >
            Restaurer
          </button>
        </div>
      </div>

      {feedback && (
        <div
          className={`mt-4 rounded-xl border px-4 py-3 text-sm ${
            feedback.success
              ? 'border-green-500/35 bg-green-500/10 text-green-300'
              : 'border-red-500/35 bg-red-500/10 text-red-300'
          }`}
        >
          {feedback.text}
        </div>
      )}
    </section>
  );
}
