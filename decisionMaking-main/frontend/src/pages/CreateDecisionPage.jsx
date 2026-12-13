import React, { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { apiRequest } from '../utils/api';
import { VoiceInputButton } from '../components/VoiceControls';

const EXAMPLE_PROBLEMS = [
  'I am confused about whether to choose Java or Python for my career.',
  'Should I rent an apartment near work or buy a house in the suburbs?',
  'Should I accept the startup job offer or stay at my current company?',
  'Which laptop should I buy for software development within my budget?',
];

const SUGGESTED_FACTORS = [
  'Long-term growth',
  'Cost & budget fit',
  'Time required',
  'Risk & stability',
  'Ease of use',
  'Personal enjoyment',
];

const STEPS = [
  { id: 1, label: 'Your Problem' },
  { id: 2, label: 'Options & Pros/Cons' },
  { id: 3, label: 'Goal & Priorities' },
  { id: 4, label: 'Restrictions & Ratings' },
];

function inferCategory(text) {
  const lower = String(text || '').toLowerCase();
  if (/(job|career|java|python|company|salary|offer|work)/.test(lower)) return 'Career';
  if (/(house|apartment|rent|buy|home|suburb)/.test(lower)) return 'Housing';
  if (/(budget|invest|loan|save|money|finance)/.test(lower)) return 'Finance';
  if (/(laptop|software|tech|phone|framework|cloud)/.test(lower)) return 'Technology';
  if (/(degree|college|course|study|university|learn)/.test(lower)) return 'Education';
  return 'Other';
}

function buildTitleFromProblem(text) {
  const clean = String(text || '').trim().replace(/\s+/g, ' ');
  if (!clean) return 'Untitled Decision';
  return clean.length > 72 ? `${clean.slice(0, 69)}...` : clean;
}

export function CreateDecisionPage() {
  const navigate = useNavigate();
  const [step, setStep] = useState(1);
  const [problemStatement, setProblemStatement] = useState('');
  const [options, setOptions] = useState([
    { key: 'opt-1', name: '', advantagesText: '', disadvantagesText: '', scores: {} },
    { key: 'opt-2', name: '', advantagesText: '', disadvantagesText: '', scores: {} },
  ]);
  const [mainGoal, setMainGoal] = useState('');
  const [criteria, setCriteria] = useState([
    { key: 'crit-1', name: 'Long-term growth', weight: 40, direction: 'benefit' },
    { key: 'crit-2', name: 'Cost & budget fit', weight: 35, direction: 'benefit' },
    { key: 'crit-3', name: 'Time required', weight: 25, direction: 'benefit' },
  ]);
  const [newFactor, setNewFactor] = useState('');
  const [restrictions, setRestrictions] = useState({ budget: '', time: '', personal: '' });
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  const validOptions = useMemo(
    () => options.filter((o) => o.name.trim().length > 0),
    [options]
  );

  const handleAddOption = () => {
    setOptions((prev) => [
      ...prev,
      {
        key: `opt-${Date.now().toString(36)}`,
        name: '',
        advantagesText: '',
        disadvantagesText: '',
        scores: {},
      },
    ]);
  };

  const handleRemoveOption = (key) => {
    if (options.length <= 2) return;
    setOptions((prev) => prev.filter((o) => o.key !== key));
  };

  const updateOption = (key, field, value) => {
    setOptions((prev) => prev.map((o) => (o.key === key ? { ...o, [field]: value } : o)));
  };

  const updateScore = (optKey, critKey, value) => {
    const num = Math.max(1, Math.min(10, Number(value) || 5));
    setOptions((prev) =>
      prev.map((o) =>
        o.key === optKey ? { ...o, scores: { ...o.scores, [critKey]: num } } : o
      )
    );
  };

  const addFactor = (name) => {
    const clean = String(name || '').trim();
    if (!clean) return;
    if (criteria.some((c) => c.name.toLowerCase() === clean.toLowerCase())) return;
    setCriteria((prev) => [
      ...prev,
      { key: `crit-${Date.now().toString(36)}`, name: clean, weight: 25, direction: 'benefit' },
    ]);
    setNewFactor('');
  };

  const removeFactor = (key) => {
    if (criteria.length <= 1) return;
    setCriteria((prev) => prev.filter((c) => c.key !== key));
  };

  const updateWeight = (key, weight) => {
    const num = Math.max(0, Math.min(100, Number(weight) || 0));
    setCriteria((prev) => prev.map((c) => (c.key === key ? { ...c, weight: num } : c)));
  };

  const canAdvance = () => {
    if (step === 1) return problemStatement.trim().length >= 5;
    if (step === 2) return validOptions.length >= 2;
    if (step === 3) return criteria.length >= 1;
    return true;
  };

  const handleSubmit = async () => {
    setError('');
    if (validOptions.length < 2) {
      setError('Please enter at least 2 options to compare.');
      return;
    }
    setSubmitting(true);
    try {
      const payload = {
        title: buildTitleFromProblem(problemStatement),
        description: mainGoal.trim() || problemStatement.trim(),
        problemStatement: problemStatement.trim(),
        category: inferCategory(problemStatement),
        guidedContext: {
          mainGoal: mainGoal.trim(),
          topFactors: criteria.map((c) => c.name),
          restrictions,
        },
        criteria: criteria.map((c) => ({
          key: c.key,
          name: c.name,
          weight: c.weight,
          direction: c.direction,
        })),
        options: validOptions.map((o) => {
          const scores = {};
          for (const c of criteria) {
            scores[c.key] = o.scores[c.key] ?? 5;
          }
          return {
            key: o.key,
            name: o.name.trim(),
            advantages: o.advantagesText
              .split(/\n|;/)
              .map((s) => s.trim())
              .filter(Boolean),
            disadvantages: o.disadvantagesText
              .split(/\n|;/)
              .map((s) => s.trim())
              .filter(Boolean),
            scores,
          };
        }),
      };

      const data = await apiRequest('/decisions', {
        method: 'POST',
        body: JSON.stringify(payload),
      });
      navigate(`/decisions/${data.decision.id}`);
    } catch (err) {
      setError(err.message || 'Could not save your decision.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div style={{ maxWidth: 820, margin: '0 auto', padding: '24px 16px' }}>
      <div style={{ marginBottom: 24 }}>
        <h1 style={{ fontSize: 28, fontWeight: 700, marginBottom: 6 }}>
          Guided Decision Assistant
        </h1>
        <p style={{ color: 'var(--text-muted)', margin: 0 }}>
          Explain your situation naturally. We will guide you step by step and calculate a clear, transparent recommendation.
        </p>
      </div>

      {/* Progress indicator */}
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(4, 1fr)',
          gap: 8,
          marginBottom: 24,
        }}
      >
        {STEPS.map((s) => {
          const active = s.id === step;
          const done = s.id < step;
          return (
            <button
              key={s.id}
              type="button"
              onClick={() => s.id < step && setStep(s.id)}
              style={{
                padding: '10px 12px',
                borderRadius: 10,
                border: active ? '2px solid var(--accent-primary, #1f6feb)' : '1px solid var(--border-subtle, #e2e8f0)',
                background: done ? 'var(--bg-subtle, #f1f5f9)' : '#fff',
                textAlign: 'left',
                cursor: s.id < step ? 'pointer' : 'default',
              }}
            >
              <div style={{ fontSize: 11, fontWeight: 600, color: 'var(--text-muted)' }}>
                Step {s.id} of {STEPS.length}
              </div>
              <div style={{ fontSize: 13, fontWeight: active ? 700 : 500 }}>{s.label}</div>
            </button>
          );
        })}
      </div>

      <div className="dm-card" style={{ padding: 24 }}>
        {step === 1 && (
          <div>
            <h2 style={{ fontSize: 20, marginBottom: 8 }}>What decision are you trying to make?</h2>
            <p style={{ color: 'var(--text-muted)', marginBottom: 16 }}>
              Type your problem or use the microphone button to speak naturally.
            </p>
            <textarea
              rows={4}
              value={problemStatement}
              onChange={(e) => setProblemStatement(e.target.value)}
              placeholder="Example: I am confused about whether to choose Java or Python for my career."
              style={{ width: '100%', padding: 12, borderRadius: 8, border: '1px solid #cbd5e1', fontSize: 15, marginBottom: 12 }}
            />
            <div style={{ marginBottom: 20 }}>
              <VoiceInputButton
                label="Speak your problem"
                onTranscript={(text) => setProblemStatement(text)}
              />
            </div>

            <div>
              <div style={{ fontSize: 13, fontWeight: 600, marginBottom: 8, color: 'var(--text-muted)' }}>
                Try an example:
              </div>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
                {EXAMPLE_PROBLEMS.map((ex) => (
                  <button
                    key={ex}
                    type="button"
                    className="dm-btn dm-btn-ghost"
                    style={{ fontSize: 12, border: '1px solid #e2e8f0' }}
                    onClick={() => setProblemStatement(ex)}
                  >
                    {ex}
                  </button>
                ))}
              </div>
            </div>
          </div>
        )}

        {step === 2 && (
          <div>
            <h2 style={{ fontSize: 20, marginBottom: 8 }}>What options are you considering?</h2>
            <p style={{ color: 'var(--text-muted)', marginBottom: 16 }}>
              Add at least two options, along with their advantages and disadvantages.
            </p>

            <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
              {options.map((opt, idx) => (
                <div
                  key={opt.key}
                  style={{ padding: 16, borderRadius: 10, border: '1px solid #e2e8f0', background: '#fafafa' }}
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 }}>
                    <strong>Option {idx + 1}</strong>
                    {options.length > 2 && (
                      <button
                        type="button"
                        className="dm-btn dm-btn-ghost"
                        onClick={() => handleRemoveOption(opt.key)}
                      >
                        Remove
                      </button>
                    )}
                  </div>
                  <input
                    type="text"
                    value={opt.name}
                    onChange={(e) => updateOption(opt.key, 'name', e.target.value)}
                    placeholder={`Option ${idx + 1} name (e.g., Python)`}
                    style={{ width: '100%', padding: 10, borderRadius: 8, border: '1px solid #cbd5e1', marginBottom: 10 }}
                  />
                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
                    <div>
                      <label style={{ display: 'block', fontSize: 12, fontWeight: 600, marginBottom: 4 }}>
                        Advantages (one per line)
                      </label>
                      <textarea
                        rows={3}
                        value={opt.advantagesText}
                        onChange={(e) => updateOption(opt.key, 'advantagesText', e.target.value)}
                        placeholder="Easy to learn&#10;Strong in AI & data"
                        style={{ width: '100%', padding: 8, borderRadius: 8, border: '1px solid #cbd5e1', fontSize: 13 }}
                      />
                    </div>
                    <div>
                      <label style={{ display: 'block', fontSize: 12, fontWeight: 600, marginBottom: 4 }}>
                        Disadvantages (one per line)
                      </label>
                      <textarea
                        rows={3}
                        value={opt.disadvantagesText}
                        onChange={(e) => updateOption(opt.key, 'disadvantagesText', e.target.value)}
                        placeholder="Slower runtime&#10;Less mobile support"
                        style={{ width: '100%', padding: 8, borderRadius: 8, border: '1px solid #cbd5e1', fontSize: 13 }}
                      />
                    </div>
                  </div>
                </div>
              ))}
            </div>

            <button
              type="button"
              className="dm-btn dm-btn-secondary"
              style={{ marginTop: 14 }}
              onClick={handleAddOption}
            >
              + Add Another Option
            </button>
          </div>
        )}

        {step === 3 && (
          <div>
            <h2 style={{ fontSize: 20, marginBottom: 8 }}>What is your main goal &amp; what matters most?</h2>
            <div style={{ marginBottom: 18 }}>
              <label style={{ display: 'block', fontSize: 13, fontWeight: 600, marginBottom: 6 }}>
                Main goal
              </label>
              <input
                type="text"
                value={mainGoal}
                onChange={(e) => setMainGoal(e.target.value)}
                placeholder="e.g., Land a stable, well-paying job within 6 months"
                style={{ width: '100%', padding: 10, borderRadius: 8, border: '1px solid #cbd5e1', marginBottom: 8 }}
              />
              <VoiceInputButton label="Speak goal" onTranscript={(t) => setMainGoal(t)} />
            </div>

            <div>
              <label style={{ display: 'block', fontSize: 13, fontWeight: 600, marginBottom: 6 }}>
                Factors that matter most (adjust importance weights)
              </label>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, marginBottom: 12 }}>
                {SUGGESTED_FACTORS.map((f) => (
                  <button
                    key={f}
                    type="button"
                    className="dm-btn dm-btn-ghost"
                    style={{ fontSize: 12, border: '1px solid #e2e8f0' }}
                    onClick={() => addFactor(f)}
                  >
                    + {f}
                  </button>
                ))}
              </div>

              <div style={{ display: 'flex', gap: 8, marginBottom: 14 }}>
                <input
                  type="text"
                  value={newFactor}
                  onChange={(e) => setNewFactor(e.target.value)}
                  placeholder="Add custom factor..."
                  style={{ flex: 1, padding: 8, borderRadius: 8, border: '1px solid #cbd5e1' }}
                />
                <button type="button" className="dm-btn dm-btn-secondary" onClick={() => addFactor(newFactor)}>
                  Add
                </button>
              </div>

              <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                {criteria.map((c) => (
                  <div
                    key={c.key}
                    style={{ display: 'flex', alignItems: 'center', gap: 12, padding: 10, border: '1px solid #e2e8f0', borderRadius: 8 }}
                  >
                    <span style={{ flex: 1, fontWeight: 500 }}>{c.name}</span>
                    <input
                      type="range"
                      min={0}
                      max={100}
                      value={c.weight}
                      onChange={(e) => updateWeight(c.key, e.target.value)}
                    />
                    <span style={{ width: 42, textAlign: 'right', fontSize: 13 }}>{c.weight}%</span>
                    {criteria.length > 1 && (
                      <button type="button" className="dm-btn dm-btn-ghost" onClick={() => removeFactor(c.key)}>
                        ✕
                      </button>
                    )}
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}

        {step === 4 && (
          <div>
            <h2 style={{ fontSize: 20, marginBottom: 8 }}>Restrictions &amp; Option Ratings</h2>
            <p style={{ color: 'var(--text-muted)', marginBottom: 16 }}>
              Note any budget, time, or personal restrictions, then rate each option (1–10) on your factors.
            </p>

            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: 12, marginBottom: 20 }}>
              <div>
                <label style={{ display: 'block', fontSize: 12, fontWeight: 600, marginBottom: 4 }}>Budget restriction</label>
                <input
                  type="text"
                  value={restrictions.budget}
                  onChange={(e) => setRestrictions((r) => ({ ...r, budget: e.target.value }))}
                  placeholder="e.g., Under $500"
                  style={{ width: '100%', padding: 8, borderRadius: 8, border: '1px solid #cbd5e1' }}
                />
              </div>
              <div>
                <label style={{ display: 'block', fontSize: 12, fontWeight: 600, marginBottom: 4 }}>Time restriction</label>
                <input
                  type="text"
                  value={restrictions.time}
                  onChange={(e) => setRestrictions((r) => ({ ...r, time: e.target.value }))}
                  placeholder="e.g., 3 months"
                  style={{ width: '100%', padding: 8, borderRadius: 8, border: '1px solid #cbd5e1' }}
                />
              </div>
              <div>
                <label style={{ display: 'block', fontSize: 12, fontWeight: 600, marginBottom: 4 }}>Personal restriction</label>
                <input
                  type="text"
                  value={restrictions.personal}
                  onChange={(e) => setRestrictions((r) => ({ ...r, personal: e.target.value }))}
                  placeholder="e.g., Remote only"
                  style={{ width: '100%', padding: 8, borderRadius: 8, border: '1px solid #cbd5e1' }}
                />
              </div>
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
              {validOptions.map((opt) => (
                <div key={opt.key} style={{ padding: 14, borderRadius: 10, border: '1px solid #e2e8f0' }}>
                  <strong style={{ display: 'block', marginBottom: 10 }}>{opt.name}</strong>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                    {criteria.map((c) => {
                      const val = opt.scores[c.key] ?? 5;
                      return (
                        <div key={c.key} style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                          <span style={{ flex: 1, fontSize: 13 }}>{c.name}</span>
                          <input
                            type="range"
                            min={1}
                            max={10}
                            value={val}
                            onChange={(e) => updateScore(opt.key, c.key, e.target.value)}
                          />
                          <span style={{ width: 32, textAlign: 'right', fontWeight: 600 }}>{val}/10</span>
                        </div>
                      );
                    })}
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {error && (
          <div style={{ marginTop: 16, padding: 10, borderRadius: 8, background: '#fef2f2', color: '#b42318', fontSize: 13 }}>
            {error}
          </div>
        )}

        <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: 24 }}>
          <button
            type="button"
            className="dm-btn dm-btn-ghost"
            disabled={step === 1}
            onClick={() => setStep((s) => Math.max(1, s - 1))}
          >
            Back
          </button>

          {step < 4 ? (
            <button
              type="button"
              className="dm-btn dm-btn-primary"
              disabled={!canAdvance()}
              onClick={() => setStep((s) => Math.min(4, s + 1))}
            >
              Next Step
            </button>
          ) : (
            <button
              type="button"
              className="dm-btn dm-btn-primary"
              disabled={submitting}
              onClick={handleSubmit}
            >
              {submitting ? 'Analyzing...' : 'Get Recommendation'}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
