import React, { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowLeft, Plus, Trash2 } from 'lucide-react';
import { apiRequest } from '../utils/api';
import { normalizeWeights } from '../utils/mathEngine';

function slugKey(prefix, index) {
  return `${prefix}-${index}-${Date.now().toString(36).slice(-4)}`;
}

export function CreateDecisionPage() {
  const navigate = useNavigate();
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [options, setOptions] = useState([
    { key: 'opt-1', name: '' },
    { key: 'opt-2', name: '' },
  ]);
  const [criteria, setCriteria] = useState([
    { key: 'crit-1', name: '', weight: 50 },
    { key: 'crit-2', name: '', weight: 50 },
  ]);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  const normalizedCriteria = useMemo(() => normalizeWeights(criteria), [criteria]);

  function handleAddOption() {
    const idx = options.length + 1;
    setOptions((prev) => [...prev, { key: slugKey('opt', idx), name: '' }]);
  }

  function handleRemoveOption(key) {
    if (options.length <= 2) return;
    setOptions((prev) => prev.filter((o) => o.key !== key));
  }

  function handleAddCriterion() {
    const idx = criteria.length + 1;
    setCriteria((prev) => [...prev, { key: slugKey('crit', idx), name: '', weight: 25 }]);
  }

  function handleRemoveCriterion(key) {
    if (criteria.length <= 1) return;
    setCriteria((prev) => prev.filter((c) => c.key !== key));
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setError('');

    if (!title.trim()) {
      setError('Please enter a decision title.');
      return;
    }

    const cleanedOptions = options.map((o) => ({ ...o, name: o.name.trim() }));
    if (cleanedOptions.length < 2 || cleanedOptions.some((o) => !o.name)) {
      setError('Please provide names for at least 2 options.');
      return;
    }
    const uniqueOptionNames = new Set(cleanedOptions.map((o) => o.name.toLowerCase()));
    if (uniqueOptionNames.size !== cleanedOptions.length) {
      setError('Option names must be unique.');
      return;
    }

    const cleanedCriteria = criteria.map((c) => ({
      ...c,
      name: c.name.trim(),
      weight: Number(c.weight) || 0,
    }));
    if (cleanedCriteria.length < 1 || cleanedCriteria.some((c) => !c.name)) {
      setError('Every evaluation criterion must have a name.');
      return;
    }
    const uniqueCriterionNames = new Set(cleanedCriteria.map((c) => c.name.toLowerCase()));
    if (uniqueCriterionNames.size !== cleanedCriteria.length) {
      setError('Criterion names must be unique.');
      return;
    }
    const totalWeight = cleanedCriteria.reduce((acc, c) => acc + c.weight, 0);
    if (totalWeight <= 0) {
      setError('Assign a positive weight to at least one criterion.');
      return;
    }

    setSubmitting(true);
    try {
      const defaultScores = {};
      cleanedCriteria.forEach((c) => {
        defaultScores[c.key] = 5;
      });

      const payload = {
        title: title.trim(),
        description: description.trim(),
        status: 'evaluating',
        criteria: cleanedCriteria.map((c) => ({
          key: c.key,
          name: c.name,
          weight: c.weight,
          direction: 'benefit',
          unit: '/10',
          scaleMin: 1,
          scaleMax: 10,
        })),
        options: cleanedOptions.map((o) => ({
          key: o.key,
          name: o.name,
          subtitle: '',
          scores: defaultScores,
        })),
      };

      const data = await apiRequest('/decisions', {
        method: 'POST',
        body: JSON.stringify(payload),
      });
      navigate(`/decisions/${data.decision.id}`);
    } catch (err) {
      setError(err.message);
      setSubmitting(false);
    }
  }

  return (
    <div>
      <div style={{ marginBottom: 18 }}>
        <button
          type="button"
          className="dm-btn dm-btn-ghost dm-btn-sm"
          onClick={() => navigate('/dashboard')}
        >
          <ArrowLeft size={15} />
          Back to Dashboard
        </button>
      </div>

      <div className="page-header">
        <div>
          <h1 className="page-title">Create New Decision</h1>
          <p style={{ marginTop: 4 }}>
            Define your options, evaluation criteria, and priority weights, then rate each option on a 1–10 scale.
          </p>
        </div>
      </div>

      {error && (
        <div
          role="alert"
          style={{
            padding: '12px 14px',
            borderRadius: 'var(--radius-sm)',
            backgroundColor: 'var(--status-danger-bg)',
            color: 'var(--status-danger-text)',
            marginBottom: 18,
          }}
        >
          {error}
        </div>
      )}

      <form onSubmit={handleSubmit} noValidate style={{ display: 'flex', flexDirection: 'column', gap: 22 }}>
        <section className="dm-card">
          <h2 style={{ fontFamily: 'var(--font-display)', fontSize: '1.25rem', marginBottom: 14 }}>
            1. Decision Details
          </h2>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
            <div>
              <label className="dm-label" htmlFor="create-title">
                Decision Title *
              </label>
              <input
                id="create-title"
                className="dm-input"
                required
                placeholder="e.g., Choosing Between Apartment Offers"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
              />
            </div>
            <div>
              <label className="dm-label" htmlFor="create-desc">
                Short Description
              </label>
              <textarea
                id="create-desc"
                className="dm-textarea"
                rows={2}
                placeholder="Briefly describe the goal or constraints of this decision..."
                value={description}
                onChange={(e) => setDescription(e.target.value)}
              />
            </div>
          </div>
        </section>

        <div className="grid-2">
          <section className="dm-card">
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14 }}>
              <div>
                <h2 style={{ fontFamily: 'var(--font-display)', fontSize: '1.25rem' }}>2. Options</h2>
                <p style={{ fontSize: '0.84rem' }}>Add at least two alternatives to compare.</p>
              </div>
              <button type="button" className="dm-btn dm-btn-secondary dm-btn-sm" onClick={handleAddOption}>
                <Plus size={14} />
                Add Option
              </button>
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              {options.map((opt, idx) => (
                <div key={opt.key} style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
                  <input
                    className="dm-input"
                    required
                    aria-label={`Option ${idx + 1} name`}
                    placeholder={`Option ${idx + 1} (e.g., Option ${String.fromCharCode(65 + idx)})`}
                    value={opt.name}
                    onChange={(e) =>
                      setOptions((prev) =>
                        prev.map((item, i) => (i === idx ? { ...item, name: e.target.value } : item))
                      )
                    }
                  />
                  <button
                    type="button"
                    className="dm-btn dm-btn-danger dm-btn-sm"
                    disabled={options.length <= 2}
                    aria-label={`Remove option ${idx + 1}`}
                    onClick={() => handleRemoveOption(opt.key)}
                  >
                    <Trash2 size={14} />
                  </button>
                </div>
              ))}
            </div>
          </section>

          <section className="dm-card">
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14 }}>
              <div>
                <h2 style={{ fontFamily: 'var(--font-display)', fontSize: '1.25rem' }}>
                  3. Evaluation Criteria &amp; Weights
                </h2>
                <p style={{ fontSize: '0.84rem' }}>Weights normalize automatically to total 100%.</p>
              </div>
              <button type="button" className="dm-btn dm-btn-secondary dm-btn-sm" onClick={handleAddCriterion}>
                <Plus size={14} />
                Add Criterion
              </button>
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
              {criteria.map((crit, idx) => {
                const normPct = normalizedCriteria[idx]?.weightPercent ?? 0;
                return (
                  <div
                    key={crit.key}
                    style={{
                      padding: 12,
                      borderRadius: 'var(--radius-md)',
                      backgroundColor: 'var(--bg-cream)',
                      border: '1px solid var(--border-subtle)',
                    }}
                  >
                    <div style={{ display: 'flex', gap: 8, alignItems: 'center', marginBottom: 8 }}>
                      <input
                        className="dm-input"
                        required
                        aria-label={`Criterion ${idx + 1} name`}
                        placeholder={`Criterion ${idx + 1} (e.g., Cost, Quality)`}
                        value={crit.name}
                        onChange={(e) =>
                          setCriteria((prev) =>
                            prev.map((item, i) => (i === idx ? { ...item, name: e.target.value } : item))
                          )
                        }
                      />
                      <span className="dm-badge dm-badge-peach" style={{ fontFamily: 'var(--font-mono)' }}>
                        {normPct}%
                      </span>
                      <button
                        type="button"
                        className="dm-btn dm-btn-danger dm-btn-sm"
                        disabled={criteria.length <= 1}
                        aria-label={`Remove criterion ${idx + 1}`}
                        onClick={() => handleRemoveCriterion(crit.key)}
                      >
                        <Trash2 size={14} />
                      </button>
                    </div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                      <span style={{ fontSize: '0.78rem', color: 'var(--cocoa-muted)', minWidth: 82 }}>
                        Weight: {crit.weight}
                      </span>
                      <input
                        type="range"
                        min="0"
                        max="100"
                        step="5"
                        className="dm-slider"
                        value={crit.weight}
                        onChange={(e) =>
                          setCriteria((prev) =>
                            prev.map((item, i) =>
                              i === idx ? { ...item, weight: Number(e.target.value) } : item
                            )
                          )
                        }
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          </section>
        </div>

        <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 12 }}>
          <button type="button" className="dm-btn dm-btn-ghost" onClick={() => navigate('/dashboard')}>
            Cancel
          </button>
          <button type="submit" className="dm-btn dm-btn-primary" disabled={submitting}>
            {submitting ? 'Creating...' : 'Continue to Rating & Comparison'}
          </button>
        </div>
      </form>
    </div>
  );
}
