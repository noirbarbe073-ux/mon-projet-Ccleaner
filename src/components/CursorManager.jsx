import { useCallback, useEffect, useMemo, useState } from 'react';

function buildFriendlyLabel(pack) {
  if (!pack) {
    return 'Pack';
  }
  if (pack.label) {
    return String(pack.label);
  }
  return String(pack.id || 'Pack')
    .replace(/-/g, ' ')
    .replace(/\b\w/g, (char) => char.toUpperCase());
}

function statusBadgeClass(type) {
  if (type === 'success') {
    return 'border-green-500/35 bg-green-500/10 text-green-300';
  }
  if (type === 'error') {
    return 'border-red-500/35 bg-red-500/10 text-red-300';
  }
  return 'border-electric-blue/35 bg-electric-blue/10 text-electric-blue';
}

export default function CursorManager() {
  const [packs, setPacks] = useState([]);
  const [activePack, setActivePack] = useState(() => {
    if (typeof window === 'undefined') {
      return 'system';
    }
    return window.localStorage.getItem('atlas-cursor-pack') || 'system';
  });
  const [adding, setAdding] = useState(false);
  const [applying, setApplying] = useState('');
  const [deleting, setDeleting] = useState('');
  const [feedback, setFeedback] = useState(null);
  const [cursorSize, setCursorSize] = useState(() => {
    if (typeof window === 'undefined') {
      return 1;
    }
    return parseFloat(window.localStorage.getItem('atlas-cursor-size') || '1');
  });
  const [appliedCursorSize, setAppliedCursorSize] = useState(() => {
    if (typeof window === 'undefined') {
      return 1;
    }
    return parseFloat(window.localStorage.getItem('atlas-cursor-size') || '1');
  });
  const [sizeSaving, setSizeSaving] = useState(false);
  const [sizeFeedback, setSizeFeedback] = useState(null);

  const api = useMemo(() => {
    if (typeof window === 'undefined') {
      return {};
    }
    return window.electronAPI || {};
  }, []);

  const clearFeedbackLater = useCallback(() => {
    window.setTimeout(() => setFeedback(null), 4500);
  }, []);

  const loadPacks = useCallback(async () => {
    const listFn = api.cursorListPacks || api.listCursorPacks;
    if (!listFn) {
      setPacks([]);
      return;
    }
    try {
      const result = await listFn();
      setPacks(Array.isArray(result) ? result : []);
    } catch (error) {
      setPacks([]);
      setFeedback({
        type: 'error',
        text: "Impossible de lire les packs de curseurs.",
      });
      clearFeedbackLater();
    }
  }, [api, clearFeedbackLater]);

  useEffect(() => {
    loadPacks();
  }, [loadPacks]);

  useEffect(() => {
    const syncCursorSize = async () => {
      if (!api.cursorGetSize) {
        return;
      }
      try {
        const result = await api.cursorGetSize();
        if (!result?.success || !Number.isFinite(result.multiplier)) {
          return;
        }
        setCursorSize(result.multiplier);
        setAppliedCursorSize(result.multiplier);
        if (typeof window !== 'undefined') {
          window.localStorage.setItem('atlas-cursor-size', String(result.multiplier));
        }
      } catch (error) {
        // Silent fallback to local value.
      }
    };

    syncCursorSize();
  }, [api]);

  const handleAddPack = async () => {
    const pickFn = api.cursorPickFiles;
    const addFn = api.cursorAddPack;
    if (!pickFn || !addFn) {
      setFeedback({
        type: 'error',
        text: 'Cette version ne supporte pas encore l import automatique.',
      });
      clearFeedbackLater();
      return;
    }

    setAdding(true);
    setFeedback(null);
    try {
      const selectedFiles = await pickFn();
      if (!selectedFiles || selectedFiles.length === 0) {
        setAdding(false);
        return;
      }

      const addResult = await addFn(selectedFiles);
      if (addResult?.success) {
        const packLabel = buildFriendlyLabel(addResult.pack);
        setFeedback({
          type: 'success',
          text: `Pack ajoute: ${packLabel}`,
        });
        await loadPacks();
      } else {
        setFeedback({
          type: 'error',
          text: addResult?.error || 'Ajout impossible.',
        });
      }
    } catch (error) {
      setFeedback({
        type: 'error',
        text: error.message || 'Ajout impossible.',
      });
    } finally {
      setAdding(false);
      clearFeedbackLater();
    }
  };

  const handleApplyPack = async (packId) => {
    if (applying) {
      return;
    }
    const applyFn = api.cursorApplyPack || api.applyCursorPack;
    const restoreFn = api.cursorRestoreDefault || api.restoreDefaultCursor;
    if (!applyFn || !restoreFn) {
      setFeedback({
        type: 'error',
        text: 'Application du curseur indisponible dans ce mode.',
      });
      clearFeedbackLater();
      return;
    }

    setApplying(packId);
    setFeedback(null);
    try {
      const result =
        packId === 'system' ? await restoreFn() : await applyFn(packId);

      if (result?.success) {
        setActivePack(packId);
        window.localStorage.setItem('atlas-cursor-pack', packId);
        setFeedback({
          type: 'success',
          text:
            packId === 'system'
              ? 'Curseur Windows par defaut restaure.'
              : result.message || 'Curseur applique.',
        });
      } else {
        setFeedback({
          type: 'error',
          text: result?.error || 'Application impossible.',
        });
      }
    } catch (error) {
      setFeedback({
        type: 'error',
        text: error.message || 'Application impossible.',
      });
    } finally {
      setApplying('');
      clearFeedbackLater();
    }
  };

  const handleDeletePack = async (event, packId) => {
    event.stopPropagation();
    const deleteFn = api.cursorDeletePack;
    if (!deleteFn) {
      setFeedback({
        type: 'error',
        text: 'Suppression non disponible dans cette version.',
      });
      clearFeedbackLater();
      return;
    }

    if (!window.confirm('Supprimer ce pack de curseurs ?')) {
      return;
    }

    setDeleting(packId);
    setFeedback(null);
    try {
      const result = await deleteFn(packId);
      if (!result?.success) {
        setFeedback({
          type: 'error',
          text: result?.error || 'Suppression impossible.',
        });
        return;
      }

      if (activePack === packId) {
        setActivePack('system');
        window.localStorage.setItem('atlas-cursor-pack', 'system');
      }
      await loadPacks();
      setFeedback({
        type: 'success',
        text: 'Pack supprime.',
      });
    } catch (error) {
      setFeedback({
        type: 'error',
        text: error.message || 'Suppression impossible.',
      });
    } finally {
      setDeleting('');
      clearFeedbackLater();
    }
  };

  const applySize = async (nextValue) => {
    const safeValue = Number.isFinite(nextValue) ? nextValue : 1;
    if (Math.abs(safeValue - appliedCursorSize) < 0.01) {
      return;
    }

    setCursorSize(safeValue);
    if (typeof window !== 'undefined') {
      window.localStorage.setItem('atlas-cursor-size', String(safeValue));
    }

    if (!api.cursorSetSize) {
      setAppliedCursorSize(safeValue);
      return;
    }

    setSizeSaving(true);
    setSizeFeedback(null);
    try {
      const result = await api.cursorSetSize(safeValue);
      if (result?.success) {
        const appliedMultiplier = Number.isFinite(result.multiplier)
          ? result.multiplier
          : safeValue;
        setCursorSize(appliedMultiplier);
        setAppliedCursorSize(appliedMultiplier);
        if (typeof window !== 'undefined') {
          window.localStorage.setItem('atlas-cursor-size', String(appliedMultiplier));
        }
        setSizeFeedback({
          type: 'success',
          text: `Taille appliquee: ${result.appliedSizePx || result.size || '?'}px`,
        });
      } else {
        setSizeFeedback({
          type: 'error',
          text: result?.error || 'Impossible de changer la taille du curseur.',
        });
      }
    } catch (error) {
      setSizeFeedback({
        type: 'error',
        text: error.message || 'Impossible de changer la taille du curseur.',
      });
    } finally {
      setSizeSaving(false);
      window.setTimeout(() => setSizeFeedback(null), 4000);
    }
  };

  return (
    <div>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="text-sm font-semibold text-white">Curseurs Windows</p>
          <p className="mt-1 text-xs text-slate-400">
            Import automatique de fichiers .cur / .ani puis application directe dans Windows.
          </p>
        </div>
        <button
          className="rounded-lg border border-electric-blue/35 bg-electric-blue/10 px-4 py-2 text-xs font-semibold text-electric-blue disabled:opacity-60"
          onClick={handleAddPack}
          disabled={adding}
        >
          {adding ? 'Ajout en cours...' : '+ Ajouter un curseur'}
        </button>
      </div>

      {feedback && (
        <div
          className={`mt-3 rounded-lg border px-3 py-2 text-xs ${statusBadgeClass(feedback.type)}`}
        >
          {feedback.text}
        </div>
      )}

      <div className="mt-4 grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3">
        <button
          className={`rounded-xl border px-3 py-3 text-left transition ${
            activePack === 'system'
              ? 'border-electric-blue/45 bg-electric-blue/10'
              : 'border-dark-border bg-black/20 hover:border-electric-blue/35'
          }`}
          disabled={!!applying}
          onClick={() => handleApplyPack('system')}
        >
          <p className="text-sm font-semibold text-white">
            {applying === 'system' ? 'Application...' : 'Windows'}
          </p>
          <p className="mt-1 text-[11px] text-slate-400">Curseur par defaut</p>
        </button>

        {packs.map((pack) => {
          const packId = String(pack.id || '');
          const packLabel = buildFriendlyLabel(pack);
          const isActive = activePack === packId;
          const isApplying = applying === packId;
          const isDeleting = deleting === packId;
          return (
            <div
              key={packId}
              role="button"
              tabIndex={0}
              className={`relative rounded-xl border px-3 py-3 text-left transition ${
                isActive
                  ? 'border-electric-blue/45 bg-electric-blue/10'
                  : 'border-dark-border bg-black/20 hover:border-electric-blue/35'
              }`}
              onClick={() => handleApplyPack(packId)}
              onKeyDown={(event) => {
                if (event.key === 'Enter' || event.key === ' ') {
                  event.preventDefault();
                  handleApplyPack(packId);
                }
              }}
            >
              <p className="pr-6 text-sm font-semibold text-white">
                {isApplying ? 'Application...' : packLabel}
              </p>
              <p className="mt-1 text-[11px] text-slate-400">
                {pack.workingFile ? 'Pointer + animation' : 'Pointer uniquement'}
              </p>
              {isActive && (
                <p className="mt-2 text-[10px] uppercase tracking-[0.2em] text-electric-blue">Actif</p>
              )}
              <span
                className={`absolute right-2 top-2 text-[10px] ${isDeleting ? 'text-red-300' : 'text-slate-500'}`}
              >
                {isDeleting ? '...' : ''}
              </span>
              <span className="absolute bottom-2 right-2">
                <button
                  className="rounded-full border border-red-500/35 px-2 py-[2px] text-[10px] text-red-300 hover:bg-red-500/10"
                  onClick={(event) => handleDeletePack(event, packId)}
                  disabled={isActive || isDeleting || !!applying}
                  title={isActive ? 'Impossible de supprimer le pack actif' : 'Supprimer ce pack'}
                >
                  Supprimer
                </button>
              </span>
            </div>
          );
        })}
      </div>

      <div className="mt-5 rounded-xl border border-dark-border bg-black/20 p-4">
        <div className="mb-3 flex items-center justify-between gap-2">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.14em] text-slate-300">
              Taille du curseur
            </p>
            <p className="mt-1 text-[11px] text-slate-400">
              Ajuste la taille reelle appliquee dans Windows.
            </p>
          </div>
          <span className="text-xs font-semibold text-electric-blue">
            {sizeSaving ? 'Application...' : `x${cursorSize.toFixed(1)}`}
          </span>
        </div>

        <input
          type="range"
          min="1"
          max="3"
          step="0.5"
          value={cursorSize}
          onChange={(event) => setCursorSize(parseFloat(event.target.value))}
          onPointerUp={(event) => applySize(parseFloat(event.currentTarget.value))}
          onMouseUp={(event) => applySize(parseFloat(event.currentTarget.value))}
          onTouchEnd={(event) => applySize(parseFloat(event.currentTarget.value))}
          onKeyUp={(event) => {
            if (event.key === 'Enter' || event.key === ' ') {
              applySize(parseFloat(event.currentTarget.value));
            }
          }}
          className="atlas-cursor-size-slider"
        />

        <div className="mt-2 flex justify-between text-[10px] text-slate-500">
          <span>Normal</span>
          <span>Grand</span>
          <span>Tres grand</span>
          <span>Geant</span>
          <span>Max</span>
        </div>

        {sizeFeedback && (
          <div
            className={`mt-3 rounded-lg border px-3 py-2 text-[11px] ${
              sizeFeedback.type === 'success'
                ? 'border-green-500/35 bg-green-500/10 text-green-300'
                : 'border-red-500/35 bg-red-500/10 text-red-300'
            }`}
          >
            {sizeFeedback.text}
          </div>
        )}
      </div>
    </div>
  );
}
