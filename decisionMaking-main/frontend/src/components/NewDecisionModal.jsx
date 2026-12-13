import React, { useEffect, useState } from 'react';
import { X, Sparkles, FilePlus2 } from 'lucide-react';
import { apiRequest } from '../utils/api';

const CATEGORIES = [
  'Career',
  'Housing',
  'Finance',
  'Technology',
  'Education',
  'Lifestyle',
  'Business',
  'Other',
];

export function NewDecisionModal({ isOpen, onClose, onCreated }) {
  const [mode, setMode] = useState('blank');
  const [templates, setTemplates] = useState([]);
  const [selectedTemplateId, setSelectedTemplateId] = useState('');
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [category, setCategory] = useState('Career');
  const [algorithm, setAlgorithm] = useState('topsis');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!isOpen) return;
    setError('');
    apiRequest('/decisions/templates')
      .then((data) => {
        setTemplates(data.templates || []);
        if (data.templates?.length && !selectedTemplateId) {
          setSelectedTemplateId(data.templates[0].id);
        }
      })
      .catch(() => {});
  }, [isOpen]);

  if (!isOpen) return null;

  async function handleSubmit(e) {
    e.preventDefault();
    setError('');
    setSubmitting(true);

    try {
      const payload =
        mode === 'template'
          ? {
              templateId: selectedTemplateId,
              title: title.trim() || undefined,
            }
          : {
              title: title.trim() || 'Untitled Decision',
              description: description.trim(),
              category,
              algorithm,
            };

      const data = await apiRequest('/decisions', {
        method: 'POST',
        body: JSON.stringify(payload),
      });

      setTitle('');
      setDescription('');
      onCreated(data.decision);
      onClose();
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="modal-backdrop" role="dialog" aria-modal="true" aria-labelledby="new-decision-title">
      <div className="modal-box">
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 18 }}>
          <div>
            <h2 id="new-decision-title" style={{ fontFamily: 'var(--font-display)', fontSize: '1.45rem' }}>
              Create New Decision
            </h2>
            <p style={{ fontSize: '0.88rem' }}>
              Start with a blank evaluation matrix or load a structured preset.
            </p>
          </div>
          <button type="button" className="dm-btn dm-btn-ghost dm-btn-sm" onClick={onClose} aria-label="Close modal">
            <X size={18} />
          </button>
        </div>

        <div className="auth-tabs" style={{ marginBottom: 18 }}>
          <button
            type="button"
            className={`auth-tab ${mode === 'blank' ? 'active' : ''}`}
            onClick={() => setMode('blank')}
          >
            <FilePlus2 size={14} style={{ marginRight: 6, verticalAlign: '-2px' }} />
            Custom Matrix
          </button>
          <button
            type="button"
            className={`auth-tab ${mode === 'template' ? 'active' : ''}`}
            onClick={() => setMode('template')}
          >
            <Sparkles size={14} style={{ marginRight: 6, verticalAlign: '-2px' }} />
            Structured Template
          </button>
        </div>

        {error && (
          <div
            style={{
              padding: '10px 12px',
              borderRadius: 'var(--radius-sm)',
              backgroundColor: 'var(--status-danger-bg)',
              color: 'var(--status-danger-text)',
              fontSize: '0.86rem',
              marginBottom: 14,
            }}
          >
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          {mode === 'template' ? (
            <>
              <div>
                <label className="dm-label">Choose Template</label>
                <div style={{ display: 'grid', gap: 10 }}>
                  {templates.map((tpl) => (
                    <button
                      type="button"
                      key={tpl.id}
                      onClick={() => setSelectedTemplateId(tpl.id)}
                      style={{
                        textAlign: 'left',
                        padding: '12px 14px',
                        borderRadius: 'var(--radius-md)',
                        border:
                          selectedTemplateId === tpl.id
                            ? '2px solid var(--terracotta-deep)'
                            : '1px solid var(--border-subtle)',
                        backgroundColor:
                          selectedTemplateId === tpl.id ? 'var(--bg-peach-soft)' : 'var(--bg-cream)',
                        cursor: 'pointer',
                      }}
                    >
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                        <strong style={{ color: 'var(--cocoa)', fontSize: '0.95rem' }}>{tpl.title}</strong>
                        <span className="dm-badge">{tpl.category}</span>
                      </div>
                      <p style={{ fontSize: '0.82rem', marginTop: 4 }}>{tpl.description}</p>
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="dm-label" htmlFor="tpl-custom-title">
                  Custom Title (optional)
                </label>
                <input
                  id="tpl-custom-title"
                  className="dm-input"
                  placeholder="Leave blank to use template title"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                />
              </div>
            </>
          ) : (
            <>
              <div>
                <label className="dm-label" htmlFor="dec-title">
                  Decision Title
                </label>
                <input
                  id="dec-title"
                  className="dm-input"
                  required
                  placeholder="e.g., Choosing Between Cloud Providers"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                />
              </div>

              <div>
                <label className="dm-label" htmlFor="dec-desc">
                  Context & Goal
                </label>
                <textarea
                  id="dec-desc"
                  className="dm-textarea"
                  rows={2}
                  placeholder="Briefly describe what outcome matters most..."
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                />
              </div>

              <div className="grid-2" style={{ gap: 12 }}>
                <div>
                  <label className="dm-label" htmlFor="dec-cat">
                    Category
                  </label>
                  <select
                    id="dec-cat"
                    className="dm-select"
                    value={category}
                    onChange={(e) => setCategory(e.target.value)}
                  >
                    {CATEGORIES.map((cat) => (
                      <option key={cat} value={cat}>
                        {cat}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="dm-label" htmlFor="dec-algo">
                    Scoring Method
                  </label>
                  <select
                    id="dec-algo"
                    className="dm-select"
                    value={algorithm}
                    onChange={(e) => setAlgorithm(e.target.value)}
                  >
                    <option value="topsis">TOPSIS (Ideal Distance)</option>
                    <option value="wsm">WSM (Weighted Sum)</option>
                    <option value="wpm">WPM (Weighted Product)</option>
                  </select>
                </div>
              </div>
            </>
          )}

          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10, marginTop: 8 }}>
            <button type="button" className="dm-btn dm-btn-ghost" onClick={onClose}>
              Cancel
            </button>
            <button type="submit" className="dm-btn dm-btn-primary" disabled={submitting}>
              {submitting ? 'Creating...' : 'Create Decision'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
