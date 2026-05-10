import { useEffect, useState } from 'react';

const DEFAULT_HOSTS_SNIPPET = `# Blocage rapide telemetry/ads
0.0.0.0 telemetry.microsoft.com
0.0.0.0 ads.microsoft.com
`;

export default function AtlasHostsEditor(props) {
  const { onLogAction } = props;
  const [content, setContent] = useState('');
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState('');

  const loadHosts = async () => {
    setLoading(true);
    setMessage('');
    try {
      if (!window.electronAPI?.readHostsFile) {
        setMessage('Lecture hosts disponible uniquement via Electron.');
        return;
      }
      const result = await window.electronAPI.readHostsFile();
      if (result?.success) {
        setContent(result.content || '');
      } else {
        setMessage(result?.error || 'Lecture hosts impossible.');
      }
    } catch (error) {
      setMessage(error.message || 'Lecture hosts impossible.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadHosts();
  }, []);

  const saveHosts = async () => {
    setSaving(true);
    setMessage('Sauvegarde en cours...');
    try {
      if (!window.electronAPI?.writeHostsFile) {
        setMessage('Sauvegarde disponible uniquement via Electron.');
        return;
      }
      const result = await window.electronAPI.writeHostsFile(content);
      if (result?.success) {
        const text = 'Hosts enregistre avec succes.';
        setMessage(text);
        if (onLogAction) {
          onLogAction('hosts:save', text);
        }
      } else {
        setMessage(result?.error || 'Ecriture hosts impossible.');
      }
    } catch (error) {
      setMessage(error.message || 'Sauvegarde impossible.');
    } finally {
      setSaving(false);
    }
  };

  const appendSnippet = () => {
    setContent((previous) => `${previous.trimEnd()}\n\n${DEFAULT_HOSTS_SNIPPET}`);
  };

  return (
    <section className="stats-card">
      <div className="atlas-feature-header">
        <h2 className="atlas-feature-title">Editeur Hosts</h2>
        <p className="atlas-feature-desc">
          Lis et modifie le fichier hosts Windows depuis une interface centralisee.
        </p>
      </div>

      <div className="rounded-2xl border border-dark-border bg-black/20 p-5">
        <div className="flex flex-wrap items-center gap-2 mb-3">
          <button
            className="rounded-lg border border-dark-border px-3 py-1 text-xs text-slate-300"
            onClick={loadHosts}
            disabled={loading}
          >
            {loading ? 'Chargement...' : 'Recharger'}
          </button>
          <button className="rounded-lg border border-dark-border px-3 py-1 text-xs text-slate-300" onClick={appendSnippet}>
            Ajouter snippet blocage
          </button>
          <button
            className="rounded-lg border border-electric-blue/40 bg-electric-blue/10 px-3 py-1 text-xs text-electric-blue disabled:opacity-60"
            onClick={saveHosts}
            disabled={saving}
          >
            {saving ? 'Sauvegarde...' : 'Sauvegarder'}
          </button>
        </div>
        <textarea
          className="atlas-input w-full min-h-[420px] font-mono text-xs leading-5"
          value={content}
          onChange={(event) => setContent(event.target.value)}
          spellCheck={false}
        />
      </div>

      {message && <p className="mt-4 text-sm text-slate-300">{message}</p>}
    </section>
  );
}

