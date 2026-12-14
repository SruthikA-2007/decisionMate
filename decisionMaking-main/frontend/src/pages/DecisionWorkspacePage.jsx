import React, { useEffect, useMemo, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import {
  ArrowDown,
  ArrowLeft,
  ArrowUp,
  Award,
  CheckCircle2,
  Lightbulb,
  Plus,
  RotateCcw,
  Save,
  Sliders,
  Table2,
  Trash2,
} from 'lucide-react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
} from 'recharts';
import { apiRequest } from '../utils/api';
import { compareOptionsLocal, evaluateDecisionLocal } from '../utils/mathEngine';
import { DecisionCharts } from '../components/DecisionCharts';
import { VoiceReadoutBar } from '../components/VoiceControls';
import { WhatIfSimulator } from '../components/WhatIfSimulator';

function makeKey(prefix) {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 5)}`;
}

export function DecisionWorkspacePage() {
  const { id } = useParams();
  const navigate = useNavigate();

  const [decision, setDecision] = useState(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [dirty, setDirty] = useState(false);
  const [activeTab, setActiveTab] = useState('comparison');
  const [notice, setNotice] = useState('');
  const [error, setError] = useState('');

  // Signature What-If Simulator state (temporary weights)
  const [simWeights, setSimWeights] = useState({});
  const [optionAKey, setOptionAKey] = useState('');
  const [optionBKey, setOptionBKey] = useState('');

  useEffect(() => {
    setLoading(true);
    setError('');
    apiRequest(`/decisions/${id}`)
      .then((data) => {
        const dec = data.decision;
        setDecision(dec);
        setDirty(false);
        const initWeights = {};
        (dec.criteria || []).forEach((c) => {
          initWeights[c.key] = c.weight;
        });
        setSimWeights(initWeights);
        const rankings = dec.evaluation?.rankings || [];
        if (rankings[0]) setOptionAKey(rankings[0].key);
        if (rankings[1]) setOptionBKey(rankings[1].key);
      })
      .catch((err) => setError(err.message))
      .finally(() => setLoading(false));
  }, [id]);

  // Original saved/matrix evaluation
  const evaluation = useMemo(() => {
    if (!decision) return null;
    return evaluateDecisionLocal(decision);
  }, [decision]);

  // Live What-If Simulator evaluation
  const simEvaluation = useMemo(() => {
    if (!decision) return null;
    return evaluateDecisionLocal(decision, simWeights);
  }, [decision, simWeights]);

  // Pairwise difference for Insights tab
  const pairwise = useMemo(() => {
    if (!decision || !optionAKey || !optionBKey) return null;
    return compareOptionsLocal(decision, optionAKey, optionBKey);
  }, [decision, optionAKey, optionBKey]);

  function updateField(patch) {
    setDecision((prev) => ({ ...prev, ...patch }));
    setDirty(true);
  }

  function handleCriterionChange(idx, patch) {
    const cKey = decision.criteria[idx].key;
    setDecision((prev) => ({
      ...prev,
      criteria: prev.criteria.map((c, i) => (i === idx ? { ...c, ...patch } : c)),
    }));
    if (patch.weight !== undefined) {
      setSimWeights((prev) => ({ ...prev, [cKey]: patch.weight }));
    }
    setDirty(true);
  }

  function handleAddCriterion() {
    const key = makeKey('crit');
    setDecision((prev) => ({
      ...prev,
      criteria: [
        ...prev.criteria,
        { key, name: `Criterion ${prev.criteria.length + 1}`, weight: 20, direction: 'benefit', unit: '/10' },
      ],
      options: prev.options.map((opt) => ({
        ...opt,
        scores: { ...(opt.scores || {}), [key]: 5 },
      })),
    }));
    setSimWeights((prev) => ({ ...prev, [key]: 20 }));
    setDirty(true);
  }

  function handleRemoveCriterion(key) {
    setDecision((prev) => ({
      ...prev,
      criteria: prev.criteria.filter((c) => c.key !== key),
    }));
    setDirty(true);
  }

  function handleAddOption() {
    const key = makeKey('opt');
    const defaults = {};
    decision.criteria.forEach((c) => {
      defaults[c.key] = 5;
    });
    setDecision((prev) => ({
      ...prev,
      options: [
        ...prev.options,
        { key, name: `Option ${String.fromCharCode(65 + prev.options.length)}`, subtitle: '', scores: defaults },
      ],
    }));
    setDirty(true);
  }

  function handleRemoveOption(key) {
    setDecision((prev) => ({
      ...prev,
      options: prev.options.filter((o) => o.key !== key),
    }));
    setDirty(true);
  }

  function handleOptionChange(idx, patch) {
    setDecision((prev) => ({
      ...prev,
      options: prev.options.map((o, i) => (i === idx ? { ...o, ...patch } : o)),
    }));
    setDirty(true);
  }

  function handleRatingChange(optIdx, critKey, value) {
    const parsed = Number(value);
    const clamped = Number.isFinite(parsed) ? Math.max(1, Math.min(10, parsed)) : 1;
    setDecision((prev) => ({
      ...prev,
      options: prev.options.map((o, i) =>
        i === optIdx ? { ...o, scores: { ...(o.scores || {}), [critKey]: clamped } } : o
      ),
    }));
    setDirty(true);
  }

  function resetPriorities() {
    const reset = {};
    decision.criteria.forEach((c) => {
      reset[c.key] = c.weight;
    });
    setSimWeights(reset);
  }

  function applySimulatedPriorities() {
    setDecision((prev) => ({
      ...prev,
      criteria: prev.criteria.map((c) => ({
        ...c,
        weight: simWeights[c.key] ?? c.weight,
      })),
    }));
    setDirty(true);
    setNotice('Updated priorities applied to your comparison. Click Save Decision to store them.');
    setTimeout(() => setNotice(''), 3200);
  }

  function validateDecisionState() {
    if (!decision.title || !decision.title.trim()) {
      return 'Decision title cannot be empty.';
    }
    if (!decision.criteria.length || decision.criteria.some((c) => !c.name || !c.name.trim())) {
      return 'Every criterion must have a name.';
    }
    if (!decision.options.length || decision.options.some((o) => !o.name || !o.name.trim())) {
      return 'Every option must have a name.';
    }
    const totalWeight = decision.criteria.reduce((acc, c) => acc + (Number(c.weight) || 0), 0);
    if (totalWeight <= 0) {
      return 'Assign a positive priority weight to at least one criterion.';
    }
    return '';
  }

  async function handleSave() {
    const validationError = validateDecisionState();
    if (validationError) {
      setError(validationError);
      return;
    }
    setSaving(true);
    setError('');
    setNotice('');
    try {
      const data = await apiRequest(`/decisions/${id}`, {
        method: 'PUT',
        body: JSON.stringify({
          title: decision.title.trim(),
          description: decision.description,
          status: decision.status,
          criteria: decision.criteria,
          options: decision.options,
          decisionLog: {
            ...(decision.decisionLog || {}),
            chosenOptionKey: evaluation?.summary?.winner?.key || '',
          },
        }),
      });
      setDecision(data.decision);
      setDirty(false);
      setNotice('Decision and calculated results saved.');
      setTimeout(() => setNotice(''), 2800);
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  }

  async function handleSaveResults() {
    const validationError = validateDecisionState();
    if (validationError) {
      setError(validationError);
      return;
    }
    setSaving(true);
    setError('');
    setNotice('');
    try {
      const data = await apiRequest(`/decisions/${id}/results`, {
        method: 'PUT',
        body: JSON.stringify({
          criteria: decision.criteria,
          options: decision.options,
        }),
      });
      setDecision(data.decision);
      setDirty(false);
      setNotice('Comparison results saved to history.');
      setTimeout(() => setNotice(''), 2800);
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  }

  async function handleMarkCompleted() {
    const validationError = validateDecisionState();
    if (validationError) {
      setError(validationError);
      return;
    }
    setSaving(true);
    setError('');
    setNotice('');
    try {
      if (dirty) {
        await apiRequest(`/decisions/${id}`, {
          method: 'PUT',
          body: JSON.stringify({
            title: decision.title.trim(),
            description: decision.description,
            criteria: decision.criteria,
            options: decision.options,
          }),
        });
      }
      const data = await apiRequest(`/decisions/${id}/status`, {
        method: 'PATCH',
        body: JSON.stringify({ status: 'completed' }),
      });
      setDecision(data.decision);
      setDirty(false);
      setNotice('Decision marked as completed.');
      setTimeout(() => setNotice(''), 2800);
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  }

  if (loading) {
    return (
      <div className="dm-card">
        <p>Loading decision workspace...</p>
      </div>
    );
  }

  if (error && !decision) {
    return (
      <div className="dm-card">
        <h2 style={{ marginBottom: 8 }}>Could not load decision</h2>
        <p style={{ marginBottom: 16 }}>{error}</p>
        <button type="button" className="dm-btn dm-btn-primary" onClick={() => navigate('/history')}>
          Back to Decision History
        </button>
      </div>
    );
  }

  const isCompleted = decision.status === 'completed' || decision.status === 'decided';
  const summary = evaluation?.summary;
  const winner = summary?.winner;
  const simSummary = simEvaluation?.summary;

  // Original vs Simulated comparison chart data
  const simulatorChartData = (simEvaluation?.rankings || []).map((simOpt) => {
    const origOpt = evaluation?.byOption?.[simOpt.key];
    return {
      name: simOpt.name,
      Original: origOpt?.score ?? 0,
      Simulated: simOpt.score,
    };
  });

  return (
    <div>
      {/* Top Action Bar */}
      <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', gap: 12, marginBottom: 18 }}>
        <button type="button" className="dm-btn dm-btn-ghost dm-btn-sm" onClick={() => navigate('/history')}>
          <ArrowLeft size={15} />
          Decision History
        </button>

        <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 8 }}>
          {dirty && <span className="dm-badge dm-badge-warning">Unsaved edits</span>}
          {notice && <span className="dm-badge dm-badge-positive">{notice}</span>}
          {!isCompleted && (
            <button
              type="button"
              className="dm-btn dm-btn-secondary dm-btn-sm"
              disabled={saving}
              onClick={handleMarkCompleted}
            >
              <CheckCircle2 size={15} />
              Mark as Completed
            </button>
          )}
          <button
            type="button"
            className="dm-btn dm-btn-ghost dm-btn-sm"
            disabled={saving}
            onClick={handleSaveResults}
          >
            Save Comparison Results
          </button>
          <button
            type="button"
            className="dm-btn dm-btn-primary dm-btn-sm"
            disabled={saving}
            onClick={handleSave}
          >
            <Save size={15} />
            {saving ? 'Saving...' : 'Save Decision'}
          </button>
        </div>
      </div>

      {error && (
        <div
          style={{
            padding: '10px 14px',
            borderRadius: 'var(--radius-sm)',
            backgroundColor: 'var(--status-danger-bg)',
            color: 'var(--status-danger-text)',
            marginBottom: 14,
          }}
        >
          {error}
        </div>
      )}

      {/* Editorial Header */}
      <div className="dm-card" style={{ marginBottom: 20 }}>
        <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', gap: 14, alignItems: 'flex-start' }}>
          <div style={{ flex: '1 1 360px' }}>
            <input
              aria-label="Decision title"
              value={decision.title}
              onChange={(e) => updateField({ title: e.target.value })}
              style={{
                width: '100%',
                border: 'none',
                background: 'transparent',
                fontFamily: 'var(--font-display)',
                fontSize: '1.85rem',
                fontWeight: 700,
                color: 'var(--cocoa)',
                padding: 0,
              }}
            />
            <input
              aria-label="Decision description"
              value={decision.description || ''}
              placeholder="Add a short description..."
              onChange={(e) => updateField({ description: e.target.value })}
              style={{
                width: '100%',
                border: 'none',
                background: 'transparent',
                fontSize: '0.94rem',
                color: 'var(--cocoa-muted)',
                padding: '6px 0 0',
              }}
            />
          </div>

          <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 10 }}>
            <span className={`dm-badge ${isCompleted ? 'dm-badge-positive' : 'dm-badge-peach'}`}>
              {isCompleted ? 'Completed' : 'In Progress'}
            </span>
            {summary?.ready && (
              <span className="dm-badge" style={{ fontFamily: 'var(--font-mono)' }}>
                {summary.isTie
                  ? `It's a Tie (${summary.topScore}/10)`
                  : summary.isVeryClose
                    ? `Very Close Comparison • ${winner.name} (${winner.score}/10)`
                    : `Recommended Option: ${winner.name} (${winner.score}/10)`}
              </span>
            )}
          </div>
        </div>
      </div>

      {/* Section Navigation Tabs */}
      <div className="workspace-tabs" role="tablist">
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'comparison'}
          className={`workspace-tab ${activeTab === 'comparison' ? 'active' : ''}`}
          onClick={() => setActiveTab('comparison')}
        >
          <Table2 size={16} />
          Decision Comparison
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'simulator'}
          className={`workspace-tab ${activeTab === 'simulator' ? 'active' : ''}`}
          onClick={() => setActiveTab('simulator')}
        >
          <Sliders size={16} />
          What-If Simulator
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'insights'}
          className={`workspace-tab ${activeTab === 'insights' ? 'active' : ''}`}
          onClick={() => setActiveTab('insights')}
        >
          <Lightbulb size={16} />
          Decision Insights
        </button>
      </div>

      {/* E. DECISION COMPARISON */}
      {activeTab === 'comparison' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 22 }}>
          {/* Formula & Live Result Banner */}
          <div className="dm-card-peach" style={{ padding: '16px 20px' }}>
            <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', gap: 12 }}>
              <div style={{ fontSize: '0.9rem', color: 'var(--cocoa)' }}>
                <strong>Formula:</strong>{' '}
                <span style={{ fontFamily: 'var(--font-mono)', fontSize: '0.84rem' }}>
                  Weighted Score = Sum of (Normalized Criterion Weight × Option Rating [1–10])
                </span>
              </div>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, alignItems: 'center' }}>
                <span className="dm-badge" style={{ backgroundColor: 'var(--bg-surface)', fontFamily: 'var(--font-mono)' }}>
                  Weights Total: 100%
                </span>
                {summary?.ready && (
                  <span
                    className="dm-badge"
                    style={{
                      backgroundColor: summary.isTie ? 'var(--bg-surface)' : 'var(--terracotta)',
                      color: 'var(--cocoa-dark)',
                    }}
                  >
                    {summary.isTie
                      ? `It's a Tie (${summary.topScore}/10)`
                      : summary.isVeryClose
                        ? `Very Close Comparison • Recommended Option: ${winner.name}`
                        : `Recommended Option: ${winner.name}`}
                  </span>
                )}
              </div>
            </div>
          </div>

          {/* Criteria Priority Weights */}
          <div className="dm-card">
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14 }}>
              <div>
                <h2 style={{ fontFamily: 'var(--font-display)', fontSize: '1.22rem' }}>
                  Criteria &amp; Priority Weights
                </h2>
                <p style={{ fontSize: '0.84rem' }}>
                  Adjust priority weights; normalized percentages always sum to 100%.
                </p>
              </div>
              <button type="button" className="dm-btn dm-btn-secondary dm-btn-sm" onClick={handleAddCriterion}>
                <Plus size={14} />
                Add Criterion
              </button>
            </div>

            <div className="grid-2" style={{ gap: 12 }}>
              {decision.criteria.map((c, idx) => {
                const normPct = evaluation?.normalizedCriteria?.[idx]?.weightPercent ?? 0;
                return (
                  <div
                    key={c.key}
                    style={{
                      padding: 14,
                      borderRadius: 'var(--radius-md)',
                      backgroundColor: 'var(--bg-cream)',
                      border: '1px solid var(--border-subtle)',
                    }}
                  >
                    <div style={{ display: 'flex', gap: 8, alignItems: 'center', marginBottom: 8 }}>
                      <input
                        className="dm-input"
                        value={c.name}
                        aria-label="Criterion name"
                        onChange={(e) => handleCriterionChange(idx, { name: e.target.value })}
                      />
                      <span className="dm-badge dm-badge-peach" style={{ fontFamily: 'var(--font-mono)' }}>
                        {normPct}%
                      </span>
                      <button
                        type="button"
                        className="dm-btn dm-btn-danger dm-btn-sm"
                        disabled={decision.criteria.length <= 1}
                        aria-label={`Remove ${c.name}`}
                        onClick={() => handleRemoveCriterion(c.key)}
                      >
                        <Trash2 size={14} />
                      </button>
                    </div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                      <span style={{ fontSize: '0.78rem', color: 'var(--cocoa-muted)', minWidth: 82 }}>
                        Priority: {c.weight}
                      </span>
                      <input
                        type="range"
                        min="0"
                        max="100"
                        step="1"
                        className="dm-slider"
                        value={c.weight}
                        onChange={(e) => handleCriterionChange(idx, { weight: Number(e.target.value) })}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Comparison Table (1-10 Ratings + Weighted Scores) */}
          <div className="dm-card">
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14 }}>
              <div>
                <h2 style={{ fontFamily: 'var(--font-display)', fontSize: '1.22rem' }}>
                  Option Comparison Table (1–10 Scale)
                </h2>
                <p style={{ fontSize: '0.84rem' }}>
                  Rate each option from 1 to 10 against every criterion to calculate total weighted scores.
                </p>
              </div>
              <button type="button" className="dm-btn dm-btn-secondary dm-btn-sm" onClick={handleAddOption}>
                <Plus size={14} />
                Add Option
              </button>
            </div>

            <div className="matrix-scroll">
              <table className="matrix-table">
                <thead>
                  <tr>
                    <th style={{ minWidth: 190 }}>Option</th>
                    {evaluation.normalizedCriteria.map((c) => (
                      <th key={c.key} style={{ minWidth: 135 }}>
                        <div>{c.name}</div>
                        <div style={{ fontSize: '0.74rem', fontWeight: 600, color: 'var(--muted-brown)' }}>
                          Weight: {c.weightPercent}%
                        </div>
                      </th>
                    ))}
                    <th style={{ minWidth: 130 }}>Weighted Score</th>
                    <th />
                  </tr>
                </thead>
                <tbody>
                  {decision.options.map((opt, optIdx) => {
                    const evalOpt = evaluation.byOption[opt.key];
                    const isTop = evalOpt?.rank === 1;
                    return (
                      <tr
                        key={opt.key}
                        style={isTop ? { backgroundColor: 'rgba(235, 196, 165, 0.25)' } : undefined}
                      >
                        <td>
                          <input
                            className="dm-input"
                            style={{ fontWeight: 700 }}
                            value={opt.name}
                            onChange={(e) => handleOptionChange(optIdx, { name: e.target.value })}
                          />
                        </td>

                        {evaluation.normalizedCriteria.map((c) => {
                          const rating = evalOpt?.ratings?.[c.key] ?? 5;
                          const contrib = evalOpt?.contributions?.[c.key] ?? 0;
                          return (
                            <td key={c.key}>
                              <select
                                className="dm-select"
                                aria-label={`${opt.name} rating for ${c.name}`}
                                value={rating}
                                onChange={(e) => handleRatingChange(optIdx, c.key, e.target.value)}
                                style={{ fontFamily: 'var(--font-mono)', padding: '8px 10px' }}
                              >
                                {[1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map((num) => (
                                  <option key={num} value={num}>
                                    {num} / 10
                                  </option>
                                ))}
                              </select>
                              <div style={{ fontSize: '0.74rem', color: 'var(--cocoa-muted)', marginTop: 4 }}>
                                +{contrib} pts
                              </div>
                            </td>
                          );
                        })}

                        <td>
                          <div style={{ fontFamily: 'var(--font-mono)', fontWeight: 700, fontSize: '1.15rem' }}>
                            {evalOpt?.score ?? 0} <span style={{ fontSize: '0.78rem', fontWeight: 500 }}>/ 10</span>
                          </div>
                          <span className={`dm-badge ${isTop ? 'dm-badge-peach' : ''}`} style={{ marginTop: 4 }}>
                            {evalOpt?.isTied ? `Tied #${evalOpt.rank}` : `Rank #${evalOpt?.rank ?? '-'}`}
                          </span>
                        </td>

                        <td>
                          <button
                            type="button"
                            className="dm-btn dm-btn-danger dm-btn-sm"
                            disabled={decision.options.length <= 2}
                            aria-label={`Remove ${opt.name}`}
                            onClick={() => handleRemoveOption(opt.key)}
                          >
                            <Trash2 size={14} />
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* F. SIGNATURE FEATURE: WHAT-IF SIMULATOR */}
      {activeTab === 'simulator' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 22 }}>
          <div className="dm-card-peach" style={{ padding: '16px 22px' }}>
            <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', gap: 12 }}>
              <div>
                <h2 style={{ fontFamily: 'var(--font-display)', fontSize: '1.35rem' }}>
                  What-If Priority Simulator
                </h2>
                <p style={{ fontSize: '0.88rem', color: 'var(--cocoa)' }}>
                  Adjust criterion weight sliders to test how changing priorities immediately alters scores and rankings.
                </p>
                {simSummary?.ready && (
                  <div style={{ marginTop: 8, display: 'flex', flexWrap: 'wrap', gap: 8 }}>
                    <span className="dm-badge" style={{ backgroundColor: 'var(--bg-surface)' }}>
                      {simSummary.isTie
                        ? `Simulated Result: It's a Tie (${simSummary.topScore}/10)`
                        : simSummary.isVeryClose
                          ? `Simulated Result: Very Close Comparison — Recommended Option: ${simSummary.winner.name} (${simSummary.winner.score}/10)`
                          : `Simulated Result: Recommended Option: ${simSummary.winner.name} (${simSummary.winner.score}/10)`}
                    </span>
                  </div>
                )}
              </div>
              <div style={{ display: 'flex', gap: 8 }}>
                <button type="button" className="dm-btn dm-btn-ghost dm-btn-sm" onClick={resetPriorities}>
                  <RotateCcw size={14} />
                  Reset Priorities
                </button>
                <button type="button" className="dm-btn dm-btn-primary dm-btn-sm" onClick={applySimulatedPriorities}>
                  Apply Updated Weights
                </button>
              </div>
            </div>
          </div>

          <div className="grid-2">
            {/* Weight Sliders */}
            <div className="dm-card">
              <h3 style={{ fontFamily: 'var(--font-display)', fontSize: '1.15rem', marginBottom: 14 }}>
                Adjust Criterion Priorities
              </h3>

              <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
                {decision.criteria.map((c, idx) => {
                  const origPct = evaluation?.normalizedCriteria?.[idx]?.weightPercent ?? 0;
                  const simWeight = simWeights[c.key] ?? c.weight;
                  const simPct = simEvaluation?.normalizedCriteria?.[idx]?.weightPercent ?? 0;

                  return (
                    <div
                      key={c.key}
                      style={{
                        padding: 12,
                        borderRadius: 'var(--radius-md)',
                        backgroundColor: 'var(--bg-cream)',
                        border: '1px solid var(--border-subtle)',
                      }}
                    >
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 }}>
                        <strong style={{ fontSize: '0.94rem' }}>{c.name}</strong>
                        <div style={{ fontFamily: 'var(--font-mono)', fontSize: '0.82rem' }}>
                          <span style={{ color: 'var(--cocoa-muted)' }}>{origPct}%</span> →{' '}
                          <strong style={{ color: 'var(--terracotta-deep)' }}>{simPct}%</strong>
                        </div>
                      </div>
                      <input
                        type="range"
                        min="0"
                        max="100"
                        step="1"
                        className="dm-slider"
                        aria-label={`Simulate weight for ${c.name}`}
                        value={simWeight}
                        onChange={(e) =>
                          setSimWeights((prev) => ({ ...prev, [c.key]: Number(e.target.value) }))
                        }
                      />
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Original vs Updated Chart */}
            <div className="dm-card">
              <h3 style={{ fontFamily: 'var(--font-display)', fontSize: '1.15rem', marginBottom: 4 }}>
                Original vs. Simulated Scores
              </h3>
              <p style={{ fontSize: '0.84rem', marginBottom: 14 }}>
                Real-time JavaScript recalculation comparing saved weights against simulated weights
              </p>
              <div style={{ width: '100%', height: 270 }}>
                <ResponsiveContainer>
                  <BarChart data={simulatorChartData} margin={{ top: 8, right: 16, left: -14, bottom: 8 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="rgba(157, 107, 83, 0.2)" />
                    <XAxis dataKey="name" tick={{ fill: '#59443B', fontSize: 12 }} />
                    <YAxis domain={[0, 10]} tick={{ fill: '#7B6256', fontSize: 12 }} />
                    <Tooltip
                      contentStyle={{
                        backgroundColor: '#FCF2E6',
                        border: '1px solid #9D6B53',
                        borderRadius: '10px',
                      }}
                    />
                    <Legend wrapperStyle={{ fontSize: '0.8rem' }} />
                    <Bar dataKey="Original" fill="#9D6B53" radius={[6, 6, 0, 0]} />
                    <Bar dataKey="Simulated" fill="#D58B70" radius={[6, 6, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>
          </div>

          {/* Original vs Updated Results Table */}
          <div className="dm-card">
            <h3 style={{ fontFamily: 'var(--font-display)', fontSize: '1.15rem', marginBottom: 14 }}>
              Original vs. Updated Rankings
            </h3>
            <div className="matrix-scroll">
              <table className="matrix-table">
                <thead>
                  <tr>
                    <th>Option</th>
                    <th>Original Rank</th>
                    <th>Original Score</th>
                    <th>Simulated Rank</th>
                    <th>Simulated Score</th>
                    <th>Change</th>
                  </tr>
                </thead>
                <tbody>
                  {simEvaluation.rankings.map((simOpt) => {
                    const origOpt = evaluation.byOption[simOpt.key];
                    const rankShift = (origOpt?.rank ?? simOpt.rank) - simOpt.rank;
                    const scoreShift = Number((simOpt.score - (origOpt?.score ?? 0)).toFixed(2));
                    return (
                      <tr
                        key={simOpt.key}
                        style={simOpt.rank === 1 ? { backgroundColor: 'rgba(235, 196, 165, 0.25)' } : undefined}
                      >
                        <td style={{ fontWeight: 700 }}>{simOpt.name}</td>
                        <td style={{ fontFamily: 'var(--font-mono)' }}>#{origOpt?.rank ?? '-'}</td>
                        <td style={{ fontFamily: 'var(--font-mono)' }}>{origOpt?.score ?? 0} / 10</td>
                        <td>
                          <span className={`dm-badge ${simOpt.rank === 1 ? 'dm-badge-peach' : ''}`}>
                            {simOpt.isTied ? `Tied #${simOpt.rank}` : `#${simOpt.rank}`}
                          </span>
                        </td>
                        <td style={{ fontFamily: 'var(--font-mono)', fontWeight: 700 }}>{simOpt.score} / 10</td>
                        <td>
                          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                            {rankShift > 0 && (
                              <span className="dm-badge dm-badge-positive">
                                <ArrowUp size={12} /> +{rankShift} rank
                              </span>
                            )}
                            {rankShift < 0 && (
                              <span className="dm-badge dm-badge-warning">
                                <ArrowDown size={12} /> {rankShift} rank
                              </span>
                            )}
                            {rankShift === 0 && <span className="dm-badge">No rank change</span>}
                            <span style={{ fontFamily: 'var(--font-mono)', fontSize: '0.82rem', color: 'var(--cocoa-muted)' }}>
                              ({scoreShift >= 0 ? `+${scoreShift}` : scoreShift} pts)
                            </span>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* G. DECISION INSIGHTS */}
      {activeTab === 'insights' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 22 }}>
          {summary?.ready && (
            <div className="dm-card-peach">
              <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', gap: 16 }}>
                <div>
                  <span className="dm-badge" style={{ backgroundColor: 'var(--terracotta)', color: 'var(--cocoa-dark)', marginBottom: 8 }}>
                    <Award size={13} />
                    {summary.isTie
                      ? 'Equal Weighted Scores'
                      : summary.isVeryClose
                        ? 'Very Close Comparison'
                        : summary.marginBand}
                  </span>
                  <h2 style={{ fontFamily: 'var(--font-display)', fontSize: '1.75rem' }}>
                    {summary.isTie
                      ? "It's a Tie"
                      : `Recommended Option: ${winner.name}`}
                  </h2>
                  <p style={{ color: 'var(--cocoa)', fontSize: '0.94rem', marginTop: 4 }}>
                    {summary.isTie
                      ? `${summary.tiedOptions.map((o) => o.name).join(' and ')} both scored ${summary.topScore} / 10.`
                      : summary.isVeryClose
                        ? `Very Close Comparison: ${winner.name} leads ${summary.runnerUp.name} by only ${summary.scoreGap} points.`
                        : summary.runnerUp
                          ? `${winner.name} leads ${summary.runnerUp.name} by ${summary.scoreGap} points.`
                          : `${winner.name} scored ${winner.score} / 10 across your criteria.`}
                  </p>
                </div>

                <div
                  style={{
                    padding: '14px 22px',
                    borderRadius: 'var(--radius-md)',
                    backgroundColor: 'var(--bg-surface)',
                    border: '1px solid var(--border-strong)',
                    textAlign: 'center',
                  }}
                >
                  <div style={{ fontSize: '0.72rem', fontWeight: 700, color: 'var(--muted-brown)' }}>
                    {summary.isTie ? 'TIED SCORE' : 'WEIGHTED SCORE'}
                  </div>
                  <div style={{ fontFamily: 'var(--font-mono)', fontSize: '2rem', fontWeight: 700 }}>
                    {summary.topScore}
                  </div>
                  <div style={{ fontSize: '0.74rem', color: 'var(--cocoa-muted)' }}>out of 10.00</div>
                </div>
              </div>

              {evaluation.insights.rules.length > 0 && (
                <div
                  style={{
                    marginTop: 16,
                    paddingTop: 14,
                    borderTop: '1px solid rgba(157, 107, 83, 0.25)',
                  }}
                >
                  <div style={{ fontSize: '0.76rem', fontWeight: 700, color: 'var(--muted-brown)', marginBottom: 8 }}>
                    MATHEMATICAL SUMMARY (RULE-BASED)
                  </div>
                  <ul style={{ margin: '0 0 0 18px', padding: 0, fontSize: '0.9rem', color: 'var(--cocoa)' }}>
                    {evaluation.insights.rules.map((rule, i) => (
                      <li key={i} style={{ marginBottom: 5 }}>
                        {rule}
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </div>
          )}

          {/* Strongest & Weakest Criteria for Each Option */}
          <div className="dm-card">
            <h3 style={{ fontFamily: 'var(--font-display)', fontSize: '1.2rem', marginBottom: 14 }}>
              Strengths, Weaknesses &amp; Score Differences
            </h3>

            <div className="grid-2" style={{ gap: 14 }}>
              {evaluation.rankings.map((opt) => {
                const diffFromTop = Number(((summary?.topScore ?? 0) - opt.score).toFixed(2));
                return (
                  <div
                    key={opt.key}
                    style={{
                      padding: 16,
                      borderRadius: 'var(--radius-md)',
                      backgroundColor: 'var(--bg-cream)',
                      border: '1px solid var(--border-subtle)',
                    }}
                  >
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 }}>
                      <div>
                        <span className="dm-badge dm-badge-peach" style={{ marginRight: 8 }}>
                          {opt.isTied ? `Tied #${opt.rank}` : `#${opt.rank}`}
                        </span>
                        <strong style={{ fontSize: '1.02rem' }}>{opt.name}</strong>
                      </div>
                      <div style={{ textAlign: 'right', fontFamily: 'var(--font-mono)' }}>
                        <strong>{opt.score} / 10</strong>
                        {diffFromTop > 0 && (
                          <div style={{ fontSize: '0.74rem', color: 'var(--cocoa-muted)' }}>
                            -{diffFromTop} vs #1
                          </div>
                        )}
                      </div>
                    </div>

                    <div style={{ fontSize: '0.86rem', marginBottom: 6 }}>
                      <strong style={{ color: 'var(--status-positive-text)' }}>Strongest:</strong>{' '}
                      {opt.strongestCriteria.map((c) => `${c.name} (${c.rating}/10)`).join(', ')}
                    </div>
                    <div style={{ fontSize: '0.86rem' }}>
                      <strong style={{ color: 'var(--terracotta-deep)' }}>Weakest:</strong>{' '}
                      {opt.weakestCriteria.map((c) => `${c.name} (${c.rating}/10)`).join(', ')}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Score Differences Between Two Options */}
          {decision.options.length >= 2 && (
            <div className="dm-card">
              <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', gap: 12, marginBottom: 14 }}>
                <div>
                  <h3 style={{ fontFamily: 'var(--font-display)', fontSize: '1.18rem' }}>
                    Pairwise Score Difference
                  </h3>
                  <p style={{ fontSize: '0.84rem' }}>
                    Compare exact criterion-by-criterion score differences between any two options.
                  </p>
                </div>
                <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                  <select
                    className="dm-select"
                    style={{ width: 'auto' }}
                    value={optionAKey}
                    onChange={(e) => setOptionAKey(e.target.value)}
                  >
                    {decision.options.map((o) => (
                      <option key={o.key} value={o.key}>
                        {o.name}
                      </option>
                    ))}
                  </select>
                  <span style={{ fontWeight: 700, color: 'var(--muted-brown)' }}>vs</span>
                  <select
                    className="dm-select"
                    style={{ width: 'auto' }}
                    value={optionBKey}
                    onChange={(e) => setOptionBKey(e.target.value)}
                  >
                    {decision.options.map((o) => (
                      <option key={o.key} value={o.key}>
                        {o.name}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {pairwise && (
                <div className="matrix-scroll">
                  <table className="matrix-table">
                    <thead>
                      <tr>
                        <th>Criterion</th>
                        <th>Weight</th>
                        <th>{pairwise.optionA.name}</th>
                        <th>{pairwise.optionB.name}</th>
                        <th>Weighted Difference</th>
                      </tr>
                    </thead>
                    <tbody>
                      {pairwise.criterionComparisons.map((row) => (
                        <tr key={row.criterionKey}>
                          <td style={{ fontWeight: 600 }}>{row.criterionName}</td>
                          <td style={{ fontFamily: 'var(--font-mono)' }}>{row.weightPercent}%</td>
                          <td style={{ fontFamily: 'var(--font-mono)' }}>{row.ratingA} / 10</td>
                          <td style={{ fontFamily: 'var(--font-mono)' }}>{row.ratingB} / 10</td>
                          <td>
                            <span
                              className={`dm-badge ${
                                row.winnerSide === 'A'
                                  ? 'dm-badge-positive'
                                  : row.winnerSide === 'B'
                                    ? 'dm-badge-terracotta'
                                    : ''
                              }`}
                              style={{ fontFamily: 'var(--font-mono)' }}
                            >
                              {row.weightedDelta > 0 ? `+${row.weightedDelta}` : row.weightedDelta} pts
                            </span>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          )}

          {/* Comparison Charts */}
          <DecisionCharts evaluation={evaluation} />

          {/* Guided Recommendation Explanation & Voice Readout */}
          {evaluation?.rankings?.length > 0 && (
            <div className="dm-card" style={{ padding: 24, marginTop: 24 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 12, marginBottom: 12 }}>
                <h2 style={{ fontSize: 20, margin: 0 }}>
                  Recommendation: {evaluation.rankings[0].name} ({evaluation.rankings[0].weightedScore.toFixed(2)}/10)
                </h2>
                <VoiceReadoutBar
                  label="Listen to Recommendation"
                  text={`Based on the information and priorities you entered, ${evaluation.rankings[0].name} is the highest-scoring option with ${evaluation.rankings[0].weightedScore.toFixed(2)} out of 10. This recommendation is calculated from your weights and ratings, not external AI reasoning.`}
                />
              </div>
              <p style={{ color: 'var(--text-muted)', fontSize: 13, margin: '0 0 12px' }}>
                Note: This recommendation is calculated mathematically from the options, weights, and ratings you entered — not from external knowledge or AI reasoning.
              </p>
            </div>
          )}

          {/* What-If Scenario Simulator */}
          <WhatIfSimulator
            decision={decision}
            baseEvaluation={evaluation}
            onScenarioSaved={(updated) => setDecision(updated)}
          />
        </div>
      )}
    </div>
  );
}
