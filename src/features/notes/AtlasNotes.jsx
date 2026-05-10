import { useEffect, useMemo, useState } from 'react';

const STORAGE_KEY = 'atlas-notes-items';

function createNotePayload(title, content) {
  return {
    id: `${Date.now()}-${Math.random().toString(16).slice(2)}`,
    title: title || 'Note rapide',
    content: content || '',
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
    pinned: false,
  };
}

export default function AtlasNotes(props) {
  const { onLogAction } = props;
  const [notes, setNotes] = useState([]);
  const [title, setTitle] = useState('');
  const [content, setContent] = useState('');
  const [query, setQuery] = useState('');

  useEffect(() => {
    try {
      const rawValue = window.localStorage.getItem(STORAGE_KEY);
      const parsed = rawValue ? JSON.parse(rawValue) : [];
      setNotes(Array.isArray(parsed) ? parsed : []);
    } catch (error) {
      setNotes([]);
    }
  }, []);

  useEffect(() => {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(notes));
  }, [notes]);

  const filteredNotes = useMemo(() => {
    const normalized = query.trim().toLowerCase();
    const sorted = [...notes].sort((a, b) => {
      if (a.pinned !== b.pinned) {
        return a.pinned ? -1 : 1;
      }
      return new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime();
    });
    if (!normalized) {
      return sorted;
    }
    return sorted.filter((note) => {
      const text = `${note.title} ${note.content}`.toLowerCase();
      return text.includes(normalized);
    });
  }, [notes, query]);

  const addNote = () => {
    const payload = createNotePayload(title.trim(), content.trim());
    setNotes((previous) => [payload, ...previous]);
    setTitle('');
    setContent('');
    if (onLogAction) {
      onLogAction('notes:create', `Note creee: ${payload.title}`);
    }
  };

  const removeNote = (id) => {
    setNotes((previous) => previous.filter((note) => note.id !== id));
  };

  const togglePin = (id) => {
    setNotes((previous) =>
      previous.map((note) =>
        note.id === id ? { ...note, pinned: !note.pinned, updatedAt: new Date().toISOString() } : note,
      ),
    );
  };

  return (
    <section className="stats-card">
      <div className="atlas-feature-header">
        <h2 className="atlas-feature-title">Notes Systeme</h2>
        <p className="atlas-feature-desc">
          Stocke des pense-betes techniques (drivers, actions a refaire, infos utiles).
        </p>
      </div>

      <div className="rounded-2xl border border-dark-border bg-black/20 p-5">
        <span className="atlas-section-label">Nouvelle note</span>
        <div className="space-y-2">
          <input
            className="atlas-input w-full"
            placeholder="Titre de la note"
            value={title}
            onChange={(event) => setTitle(event.target.value)}
          />
          <textarea
            className="atlas-input w-full min-h-[120px]"
            placeholder="Contenu de la note..."
            value={content}
            onChange={(event) => setContent(event.target.value)}
          />
          <button className="rounded-lg border border-electric-blue/40 px-4 py-2 text-sm text-electric-blue" onClick={addNote}>
            Ajouter
          </button>
        </div>
      </div>

      <div className="mt-4 rounded-2xl border border-dark-border bg-black/20 p-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="atlas-section-label mb-0">Mes notes</span>
          <input
            className="atlas-input min-w-[220px]"
            placeholder="Rechercher une note..."
            value={query}
            onChange={(event) => setQuery(event.target.value)}
          />
        </div>

        {filteredNotes.length === 0 ? (
          <p className="mt-3 text-sm text-slate-400">Aucune note.</p>
        ) : (
          <div className="mt-3 space-y-2">
            {filteredNotes.map((note) => (
              <div key={note.id} className="rounded-xl border border-dark-border bg-black/30 p-3">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <p className="text-sm font-semibold text-white">
                      {note.pinned ? '[PIN] ' : ''}
                      {note.title}
                    </p>
                    <p className="mt-1 whitespace-pre-wrap text-xs text-slate-300">{note.content}</p>
                    <p className="mt-2 text-[11px] text-slate-500">
                      MAJ: {note.updatedAt ? new Date(note.updatedAt).toLocaleString('fr-FR') : 'N/A'}
                    </p>
                  </div>
                  <div className="flex flex-col gap-2">
                    <button className="rounded-full border border-dark-border px-3 py-1 text-xs text-slate-300" onClick={() => togglePin(note.id)}>
                      {note.pinned ? 'Unpin' : 'Pin'}
                    </button>
                    <button className="rounded-full border border-red-500/40 px-3 py-1 text-xs text-red-300" onClick={() => removeNote(note.id)}>
                      Supprimer
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </section>
  );
}

