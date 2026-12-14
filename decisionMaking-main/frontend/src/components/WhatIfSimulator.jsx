import React, { useMemo, useState } from 'react';
import { evaluateDecisionLocal as evaluateDecision } from '../utils/mathEngine';
import { VoiceReadoutBar } from './VoiceControls';
import { apiRequest } from '../utils/api';

const SCENARIO_PRESETS = [
  { id: 'another-option', label: 'What if I choose another option?' },
  { id: 'budget-change', label: 'What if my budget changes?' },
  { id: 'less-time', label: 'What if I have less time?' },
  { id: 'priorities-change', label: 'What if my priorities change?' },
  { id: 'fallback', label: 'What if my first choice does not work out?' },
];

export function WhatIfSimulator({ decision, baseEvaluation, onScenarioSaved }) {
  const [selectedPreset, setSelectedPreset] = useState('priorities-change');
  const [presentationMode, setPresentationMode] = useState('text'); // text | voice | tree
  const [weightOverrides, setWeightOverrides] = useState(() => {
    const map = {};
    for (const c of decision.criteria || []) {
      map[c.key] = c.weight;
    }
    return map;
  });
  const [forcedOptionKey, setForcedOptionKey] = useState('');
  const [saving, setSaving] = useState(false);
  const [saveMessage, setSaveMessage] = useState('');

  const baseTop = baseEvaluation?.rankings?.[0] || null;
  const secondOption = baseEvaluation?.rankings?.[1] || null;

  const applyPreset = (presetId) => {
    setSelectedPreset(presetId);
    setSaveMessage('');
    const nextWeights = {};
    for (const c of decision.criteria || []) {
      nextWeights[c.key] = c.weight;
    }

    if (presetId === 'another-option' && secondOption) {
      setForcedOptionKey(secondOption.optionKey);
    } else if (presetId === 'fallback' && secondOption) {
      setForcedOptionKey(secondOption.optionKey);
    } else {
      setForcedOptionKey('');
    }

    if (presetId === 'budget-change') {
      for (const c of decision.criteria || []) {
        if (/(cost|budget|price|money|salary|finance)/i.test(c.name)) {
          nextWeights[c.key] = Math.min(100, c.weight + 30);
        }
      }
    } else if (presetId === 'less-time') {
      for (const c of decision.criteria || []) {
        if (/(time|speed|ease|convenience|quick)/i.test(c.name)) {
          nextWeights[c.key] = Math.min(100, c.weight + 30);
        }
      }
    } else if (presetId === 'priorities-change') {
      const list = decision.criteria || [];
      if (list.length >= 2) {
        nextWeights[list[0].key] = list[list.length - 1].weight;
        nextWeights[list[list.length - 1].key] = list[0].weight;
      }
    }

    setWeightOverrides(nextWeights);
  };

  const simEvaluation = useMemo(() => {
    const modifiedCriteria = (decision.criteria || []).map((c) => ({
      ...c,
      weight: weightOverrides[c.key] ?? c.weight,
    }));
    return evaluateDecision({
      criteria: modifiedCriteria,
      options: decision.options || [],
    });
  }, [decision.criteria, decision.options, weightOverrides]);

  const simTop = useMemo(() => {
    if (forcedOptionKey) {
      return simEvaluation.rankings.find((r) => r.optionKey === forcedOptionKey) || simEvaluation.rankings[0];
    }
    return simEvaluation.rankings[0];
  }, [forcedOptionKey, simEvaluation.rankings]);

  const recommendationChanged = Boolean(baseTop && simTop && baseTop.optionKey !== simTop.optionKey);

  const scenarioNarrative = useMemo(() => {
    if (!baseTop || !simTop) return 'Add at least two options to simulate scenarios.';
    const presetLabel = SCENARIO_PRESETS.find((p) => p.id === selectedPreset)?.label || 'Custom scenario';
    const changeLine = recommendationChanged
      ? `Under "${presetLabel}", the recommended option shifts from ${baseTop.name} (${baseTop.weightedScore.toFixed(2)}/10) to ${simTop.name} (${simTop.weightedScore.toFixed(2)}/10).`
      : `Under "${presetLabel}", ${simTop.name} remains the top choice with a score of ${simTop.weightedScore.toFixed(2)}/10 (originally ${baseTop.weightedScore.toFixed(2)}/10).`;

    const optObj = (decision.options || []).find((o) => o.key === simTop.optionKey);
    const adv = optObj?.advantages?.length ? `Key advantages: ${optObj.advantages.slice(0, 2).join('; ')}.` : '';
    const disadv = optObj?.disadvantages?.length ? `Trade-offs to watch: ${optObj.disadvantages.slice(0, 2).join('; ')}.` : '';
    return `${changeLine} ${adv} ${disadv} This simulation does not overwrite your original decision.`.trim();
  }, [baseTop, simTop, selectedPreset, recommendationChanged, decision.options]);

  const handleSaveScenario = async () => {
    setSaving(true);
    setSaveMessage('');
    try {
      const presetLabel = SCENARIO_PRESETS.find((p) => p.id === selectedPreset)?.label || 'Custom What-if';
      const res = await apiRequest(`/decisions/${decision.id}/scenarios`, {
        method: 'POST',
        body: JSON.stringify({
          name: presetLabel,
          type: selectedPreset,
          assumptions: { weightOverrides, forcedOptionKey },
          summary: scenarioNarrative,
          recommendedOptionName: simTop?.name || '',
          rankings: simEvaluation.rankings,
        }),
      });
      setSaveMessage('Scenario saved to your decision.');
      onScenarioSaved?.(res.decision);
    } catch (err) {
      setSaveMessage(err.message || 'Could not save scenario.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="dm-card" style={{ padding: 24, marginTop: 24 }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: 12, marginBottom: 16 }}>
        <div>
          <h2 style={{ fontSize: 20, margin: 0 }}>What-If Scenario Simulator</h2>
          <p style={{ color: 'var(--text-muted)', fontSize: 13, margin: '4px 0 0' }}>
            Explore how changes in priorities, budget, time, or fallback choices affect your recommendation.
          </p>
        </div>
        <button type="button" className="dm-btn dm-btn-secondary" disabled={saving} onClick={handleSaveScenario}>
          {saving ? 'Saving...' : 'Save Scenario'}
        </button>
      </div>

      {saveMessage && (
        <div style={{ marginBottom: 12, fontSize: 13, color: '#0f5132', background: '#d1e7dd', padding: '8px 12px', borderRadius: 8 }}>
          {saveMessage}
        </div>
      )}

      {/* Preset scenario buttons */}
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, marginBottom: 16 }}>
        {SCENARIO_PRESETS.map((preset) => (
          <button
            key={preset.id}
            type="button"
            className={`dm-btn ${selectedPreset === preset.id ? 'dm-btn-primary' : 'dm-btn-ghost'}`}
            style={{ fontSize: 12, border: '1px solid #cbd5e1' }}
            onClick={() => applyPreset(preset.id)}
          >
            {preset.label}
          </button>
        ))}
      </div>

      {/* Live weight sliders */}
      <div style={{ padding: 14, borderRadius: 10, background: '#f8fafc', border: '1px solid #e2e8f0', marginBottom: 18 }}>
        <div style={{ fontSize: 13, fontWeight: 600, marginBottom: 10 }}>Adjust Scenario Weights</div>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: 10 }}>
          {(decision.criteria || []).map((c) => (
            <div key={c.key} style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <span style={{ flex: 1, fontSize: 12 }}>{c.name}</span>
              <input
                type="range"
                min={0}
                max={100}
                value={weightOverrides[c.key] ?? c.weight}
                onChange={(e) => {
                  setForcedOptionKey('');
                  setWeightOverrides((prev) => ({ ...prev, [c.key]: Number(e.target.value) }));
                }}
              />
              <span style={{ width: 34, fontSize: 12, textAlign: 'right' }}>{weightOverrides[c.key] ?? c.weight}%</span>
            </div>
          ))}
        </div>
      </div>

      {/* Presentation mode tabs */}
      <div style={{ display: 'flex', gap: 8, marginBottom: 16 }}>
        {[
          { id: 'text', label: 'A. Text Explanation' },
          { id: 'voice', label: 'B. Voice Explanation' },
          { id: 'tree', label: 'C. Animated Decision Tree' },
        ].map((tab) => (
          <button
            key={tab.id}
            type="button"
            className={`dm-btn ${presentationMode === tab.id ? 'dm-btn-primary' : 'dm-btn-secondary'}`}
            onClick={() => setPresentationMode(tab.id)}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {presentationMode === 'text' && (
        <div style={{ padding: 16, borderRadius: 10, border: '1px solid #e2e8f0' }}>
          <div style={{ fontWeight: 600, marginBottom: 8 }}>
            {recommendationChanged ? 'Recommendation Changed' : 'Original Recommendation Holds'}
          </div>
          <p style={{ margin: '0 0 12px', lineHeight: 1.6 }}>{scenarioNarrative}</p>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
            <div style={{ padding: 10, borderRadius: 8, background: '#f8fafc' }}>
              <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>Original Top Choice</div>
              <strong>{baseTop?.name || '—'}</strong> ({baseTop?.weightedScore?.toFixed(2) || '0.00'}/10)
            </div>
            <div style={{ padding: 10, borderRadius: 8, background: recommendationChanged ? '#eff6ff' : '#f8fafc' }}>
              <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>Simulated Outcome</div>
              <strong>{simTop?.name || '—'}</strong> ({simTop?.weightedScore?.toFixed(2) || '0.00'}/10)
            </div>
          </div>
        </div>
      )}

      {presentationMode === 'voice' && (
        <div style={{ padding: 16, borderRadius: 10, border: '1px solid #e2e8f0' }}>
          <p style={{ margin: '0 0 12px', lineHeight: 1.6 }}>{scenarioNarrative}</p>
          <VoiceReadoutBar text={scenarioNarrative} label="Listen to Scenario Outcome" />
        </div>
      )}

      {presentationMode === 'tree' && (
        <div style={{ padding: 16, borderRadius: 10, border: '1px solid #e2e8f0', overflowX: 'auto' }}>
          <div style={{ fontSize: 13, color: 'var(--text-muted)', marginBottom: 12 }}>
            Animated branching decision tree — highlighted path shows the active scenario outcome.
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 24, minWidth: 520 }}>
            <div style={{ padding: '12px 16px', borderRadius: 10, background: '#0f172a', color: '#fff', fontWeight: 600, fontSize: 13 }}>
              {decision.title}
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 12, flex: 1 }}>
              {simEvaluation.rankings.map((r) => {
                const isSelected = simTop?.optionKey === r.optionKey;
                return (
                  <div
                    key={r.optionKey}
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      gap: 12,
                      padding: '10px 14px',
                      borderRadius: 10,
                      border: isSelected ? '2px solid #1f6feb' : '1px solid #e2e8f0',
                      background: isSelected ? '#eff6ff' : '#fff',
                      transition: 'all 0.3s ease',
                      transform: isSelected ? 'translateX(6px)' : 'none',
                    }}
                  >
                    <span style={{ fontWeight: isSelected ? 700 : 500, flex: 1 }}>{r.name}</span>
                    <span style={{ fontSize: 13, fontWeight: 600 }}>{r.weightedScore.toFixed(2)} / 10</span>
                    {isSelected && (
                      <span style={{ fontSize: 11, fontWeight: 700, color: '#1f6feb', background: '#dbeafe', padding: '2px 8px', borderRadius: 999 }}>
                        Active Path
                      </span>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
