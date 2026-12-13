const express = require('express');
const mongoose = require('mongoose');
const Decision = require('../models/Decision');
const { requireAuth } = require('../middleware/auth');
const { STARTER_TEMPLATES } = require('../data/templates');
const {
  evaluateDecision,
  compareOptions,
  computeWeightSensitivity,
} = require('../engine/decisionEngine');

const router = express.Router();

const ALLOWED_STATUSES = ['draft', 'evaluating', 'completed', 'decided', 'archived'];

function sanitizeKey(text, fallbackPrefix = 'item') {
  const slug = String(text || '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 32);
  return slug || `${fallbackPrefix}-${Date.now().toString(36)}`;
}

function validateAndNormalizePayload(body) {
  if (body.title !== undefined && !String(body.title).trim()) {
    return { error: 'Decision title cannot be empty.' };
  }

  if (body.status !== undefined && !ALLOWED_STATUSES.includes(body.status)) {
    return { error: `Invalid status. Allowed values: ${ALLOWED_STATUSES.join(', ')}.` };
  }

  let criteria;
  if (body.criteria !== undefined) {
    if (!Array.isArray(body.criteria) || body.criteria.length === 0) {
      return { error: 'At least one evaluation criterion is required.' };
    }
    criteria = [];
    for (let idx = 0; idx < body.criteria.length; idx += 1) {
      const c = body.criteria[idx];
      if (!c || !String(c.name || '').trim()) {
        return { error: `Criterion #${idx + 1} must have a valid name.` };
      }
      const weightNum = Number(c.weight ?? 25);
      if (!Number.isFinite(weightNum) || weightNum < 0 || weightNum > 100) {
        return { error: `Criterion "${c.name}" weight must be between 0 and 100.` };
      }
      criteria.push({
        key: c.key ? String(c.key).trim() : sanitizeKey(c.name, `crit-${idx + 1}`),
        name: String(c.name).trim(),
        description: String(c.description || '').trim(),
        weight: weightNum,
        direction: c.direction === 'cost' ? 'cost' : 'benefit',
        unit: String(c.unit || '/10').trim(),
        scaleMin: 1,
        scaleMax: 10,
      });
    }
  }

  let options;
  if (body.options !== undefined) {
    if (!Array.isArray(body.options) || body.options.length === 0) {
      return { error: 'At least one option is required.' };
    }
    options = [];
    for (let idx = 0; idx < body.options.length; idx += 1) {
      const o = body.options[idx];
      if (!o || !String(o.name || '').trim()) {
        return { error: `Option #${idx + 1} must have a valid name.` };
      }
      const cleanScores = {};
      const incomingScores = o.scores || {};
      const criteriaList = criteria || [];
      for (const crit of criteriaList) {
        const raw = incomingScores[crit.key];
        if (raw !== undefined) {
          const val = Number(raw);
          if (!Number.isFinite(val) || val < 1 || val > 10) {
            return {
              error: `Rating for "${o.name}" on "${crit.name}" must be between 1 and 10.`,
            };
          }
          cleanScores[crit.key] = val;
        } else {
          cleanScores[crit.key] = 5;
        }
      }
      // Preserve any existing score keys if criteria wasn't passed in the same payload
      if (!criteria) {
        for (const [k, v] of Object.entries(incomingScores)) {
          const val = Number(v);
          if (!Number.isFinite(val) || val < 1 || val > 10) {
            return { error: `Rating for "${o.name}" on "${k}" must be between 1 and 10.` };
          }
          cleanScores[k] = val;
        }
      }

      options.push({
        key: o.key ? String(o.key).trim() : sanitizeKey(o.name, `opt-${idx + 1}`),
        name: String(o.name).trim(),
        subtitle: String(o.subtitle || '').trim(),
        notes: String(o.notes || '').trim(),
        advantages: Array.isArray(o.advantages) ? o.advantages.map((a) => String(a).trim()).filter(Boolean) : [],
        disadvantages: Array.isArray(o.disadvantages) ? o.disadvantages.map((d) => String(d).trim()).filter(Boolean) : [],
        scores: cleanScores,
      });
    }
  }

  return { criteria, options };
}

function buildCalculatedResults(criteria, options) {
  const plainCriteria = (criteria || []).map((c) => (typeof c.toObject === 'function' ? c.toObject() : c));
  const plainOptions = (options || []).map((o) =>
    typeof o.toObject === 'function' ? o.toObject({ flattenMaps: true }) : o
  );
  const evalResult = evaluateDecision({ criteria: plainCriteria, options: plainOptions });
  return {
    algorithm: evalResult.algorithm,
    normalizedCriteria: evalResult.normalizedCriteria,
    rankings: evalResult.rankings,
    insights: evalResult.insights,
    summary: evalResult.summary,
    calculatedAt: new Date(),
  };
}

function serializeDecisionWithEval(doc) {
  const obj = doc.toObject({ flattenMaps: true });
  const evaluation = evaluateDecision(obj);
  return {
    ...obj,
    id: doc._id.toString(),
    calculatedResults: obj.calculatedResults?.rankings?.length
      ? obj.calculatedResults
      : buildCalculatedResults(obj.criteria, obj.options),
    evaluation,
  };
}

function ensureValidId(req, res) {
  if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
    res.status(400).json({ error: 'Invalid decision identifier.' });
    return false;
  }
  return true;
}

// GET /api/decisions/templates
router.get('/templates', requireAuth, (req, res) => {
  res.json({ templates: STARTER_TEMPLATES });
});

// GET /api/decisions - retrieve authenticated user's decisions only
router.get('/', requireAuth, async (req, res) => {
  try {
    const { status, category, search } = req.query;
    const query = { userId: req.user._id };

    if (status && status !== 'all') query.status = status;
    if (category && category !== 'all') query.category = category;
    if (search && String(search).trim()) {
      const regex = new RegExp(String(search).trim(), 'i');
      query.$or = [{ title: regex }, { description: regex }];
    }

    const docs = await Decision.find(query).sort({ updatedAt: -1 });
    return res.json({ decisions: docs.map(serializeDecisionWithEval) });
  } catch (err) {
    return res.status(500).json({ error: 'Failed to load decisions.' });
  }
});

// POST /api/decisions - create a decision and persist calculatedResults
router.post('/', requireAuth, async (req, res) => {
  try {
    const body = req.body || {};
    const { templateId, title, description, problemStatement, guidedContext, category, status, algorithm } = body;

    if (!templateId && (!title || !String(title).trim())) {
      return res.status(400).json({ error: 'Decision title is required.' });
    }

    const validated = validateAndNormalizePayload(body);
    if (validated.error) {
      return res.status(400).json({ error: validated.error });
    }

    let baseData = {
      title: title ? String(title).trim() : 'Untitled Decision',
      description: description ? String(description).trim() : '',
      problemStatement: problemStatement ? String(problemStatement).trim() : '',
      guidedContext: guidedContext && typeof guidedContext === 'object' ? guidedContext : undefined,
      category: category || 'Other',
      status: status && ALLOWED_STATUSES.includes(status) ? status : 'evaluating',
      algorithm: ['wsm', 'topsis', 'wpm'].includes(algorithm) ? algorithm : 'wsm',
      criteria: [],
      options: [],
    };

    if (templateId) {
      const tpl = STARTER_TEMPLATES.find((t) => t.id === templateId);
      if (!tpl) {
        return res.status(404).json({ error: 'Template not found.' });
      }
      baseData = {
        ...baseData,
        title: title ? String(title).trim() : tpl.title,
        description: description !== undefined ? String(description).trim() : tpl.description,
        category: category || tpl.category,
        algorithm: algorithm || tpl.algorithm,
        criteria: tpl.criteria,
        options: tpl.options,
      };
    } else if (validated.criteria || validated.options) {
      baseData.criteria = validated.criteria || [
        { key: 'crit-1', name: 'Value & Impact', weight: 50, direction: 'benefit', unit: '/10', scaleMin: 1, scaleMax: 10 },
        { key: 'crit-2', name: 'Feasibility', weight: 50, direction: 'benefit', unit: '/10', scaleMin: 1, scaleMax: 10 },
      ];
      baseData.options = validated.options || [
        { key: 'opt-1', name: 'Option A', subtitle: '', notes: '', scores: { 'crit-1': 5, 'crit-2': 5 } },
        { key: 'opt-2', name: 'Option B', subtitle: '', notes: '', scores: { 'crit-1': 5, 'crit-2': 5 } },
      ];
    } else {
      baseData.criteria = [
        { key: 'impact', name: 'Long-Term Impact', description: '', weight: 40, direction: 'benefit', unit: '/10', scaleMin: 1, scaleMax: 10 },
        { key: 'value', name: 'Cost & Value', description: '', weight: 35, direction: 'benefit', unit: '/10', scaleMin: 1, scaleMax: 10 },
        { key: 'ease', name: 'Convenience', description: '', weight: 25, direction: 'benefit', unit: '/10', scaleMin: 1, scaleMax: 10 },
      ];
      baseData.options = [
        { key: 'option-a', name: 'Option A', subtitle: '', notes: '', scores: { impact: 7, value: 6, ease: 8 } },
        { key: 'option-b', name: 'Option B', subtitle: '', notes: '', scores: { impact: 8, value: 7, ease: 6 } },
      ];
    }

    const calculatedResults = buildCalculatedResults(baseData.criteria, baseData.options);

    const doc = await Decision.create({
      ...baseData,
      userId: req.user._id,
      calculatedResults,
    });

    return res.status(201).json({ decision: serializeDecisionWithEval(doc) });
  } catch (err) {
    if (err.name === 'ValidationError') {
      const firstMsg = Object.values(err.errors)[0]?.message || 'Invalid decision data.';
      return res.status(400).json({ error: firstMsg });
    }
    return res.status(500).json({ error: 'Failed to create decision.' });
  }
});

// GET /api/decisions/:id - retrieve a single decision owned by user
router.get('/:id', requireAuth, async (req, res) => {
  if (!ensureValidId(req, res)) return;
  try {
    const doc = await Decision.findOne({ _id: req.params.id, userId: req.user._id });
    if (!doc) {
      return res.status(404).json({ error: 'Decision not found.' });
    }
    return res.json({ decision: serializeDecisionWithEval(doc) });
  } catch (err) {
    return res.status(500).json({ error: 'Failed to retrieve decision.' });
  }
});

// PUT /api/decisions/:id - update decision details, criteria, options, and recalculate results
router.put('/:id', requireAuth, async (req, res) => {
  if (!ensureValidId(req, res)) return;
  try {
    const doc = await Decision.findOne({ _id: req.params.id, userId: req.user._id });
    if (!doc) {
      return res.status(404).json({ error: 'Decision not found.' });
    }

    const body = req.body || {};
    const validated = validateAndNormalizePayload(body);
    if (validated.error) {
      return res.status(400).json({ error: validated.error });
    }

    if (body.title !== undefined) doc.title = String(body.title).trim();
    if (body.description !== undefined) doc.description = String(body.description).trim();
    if (body.category !== undefined) doc.category = body.category;
    if (body.status !== undefined) doc.status = body.status;
    if (body.algorithm !== undefined && ['wsm', 'topsis', 'wpm'].includes(body.algorithm)) {
      doc.algorithm = body.algorithm;
    }

    if (validated.criteria !== undefined) doc.criteria = validated.criteria;
    if (validated.options !== undefined) doc.options = validated.options;

    if (body.decisionLog !== undefined && typeof body.decisionLog === 'object') {
      doc.decisionLog = {
        ...doc.decisionLog?.toObject?.(),
        ...body.decisionLog,
      };
    }

    if ((doc.status === 'completed' || doc.status === 'decided') && !doc.decisionLog?.decidedAt) {
      doc.decisionLog = { ...(doc.decisionLog?.toObject?.() || {}), decidedAt: new Date() };
    }

    doc.calculatedResults = buildCalculatedResults(doc.criteria, doc.options);
    await doc.save();

    return res.json({ decision: serializeDecisionWithEval(doc) });
  } catch (err) {
    if (err.name === 'ValidationError') {
      const firstMsg = Object.values(err.errors)[0]?.message || 'Invalid decision update.';
      return res.status(400).json({ error: firstMsg });
    }
    return res.status(500).json({ error: 'Failed to update decision.' });
  }
});

// PUT /api/decisions/:id/results - explicitly save comparison criteria/ratings & calculatedResults
router.put('/:id/results', requireAuth, async (req, res) => {
  if (!ensureValidId(req, res)) return;
  try {
    const doc = await Decision.findOne({ _id: req.params.id, userId: req.user._id });
    if (!doc) {
      return res.status(404).json({ error: 'Decision not found.' });
    }

    const body = req.body || {};
    const validated = validateAndNormalizePayload(body);
    if (validated.error) {
      return res.status(400).json({ error: validated.error });
    }

    if (validated.criteria !== undefined) doc.criteria = validated.criteria;
    if (validated.options !== undefined) doc.options = validated.options;

    doc.calculatedResults = buildCalculatedResults(doc.criteria, doc.options);
    await doc.save();

    return res.json({
      decision: serializeDecisionWithEval(doc),
      calculatedResults: doc.calculatedResults,
    });
  } catch (err) {
    return res.status(500).json({ error: 'Failed to save comparison results.' });
  }
});

// PATCH /api/decisions/:id/status - dedicated endpoint to update decision status
router.patch('/:id/status', requireAuth, async (req, res) => {
  if (!ensureValidId(req, res)) return;
  try {
    const { status } = req.body || {};
    if (!status || !ALLOWED_STATUSES.includes(status)) {
      return res.status(400).json({
        error: `Invalid status. Allowed values: ${ALLOWED_STATUSES.join(', ')}.`,
      });
    }

    const doc = await Decision.findOne({ _id: req.params.id, userId: req.user._id });
    if (!doc) {
      return res.status(404).json({ error: 'Decision not found.' });
    }

    doc.status = status;
    if ((status === 'completed' || status === 'decided') && !doc.decisionLog?.decidedAt) {
      doc.decisionLog = { ...(doc.decisionLog?.toObject?.() || {}), decidedAt: new Date() };
    }
    await doc.save();

    return res.json({ decision: serializeDecisionWithEval(doc) });
  } catch (err) {
    return res.status(500).json({ error: 'Failed to update decision status.' });
  }
});

// POST /api/decisions/:id/duplicate
router.post('/:id/duplicate', requireAuth, async (req, res) => {
  if (!ensureValidId(req, res)) return;
  try {
    const source = await Decision.findOne({ _id: req.params.id, userId: req.user._id });
    if (!source) {
      return res.status(404).json({ error: 'Decision not found.' });
    }

    const copy = await Decision.create({
      userId: req.user._id,
      title: `${source.title} (Copy)`,
      description: source.description,
      category: source.category,
      status: 'evaluating',
      algorithm: source.algorithm,
      criteria: source.criteria,
      options: source.options,
      calculatedResults: buildCalculatedResults(source.criteria, source.options),
      decisionLog: {},
    });

    return res.status(201).json({ decision: serializeDecisionWithEval(copy) });
  } catch (err) {
    return res.status(500).json({ error: 'Failed to duplicate decision.' });
  }
});

// POST /api/decisions/:id/analyze - run deterministic what-if simulation on owned decision
router.post('/:id/analyze', requireAuth, async (req, res) => {
  if (!ensureValidId(req, res)) return;
  try {
    const doc = await Decision.findOne({ _id: req.params.id, userId: req.user._id });
    if (!doc) {
      return res.status(404).json({ error: 'Decision not found.' });
    }

    const obj = doc.toObject({ flattenMaps: true });
    const { weightOverrides, optionAKey, optionBKey, sweepCriterionKey } = req.body || {};

    const evaluation = evaluateDecision(obj, weightOverrides || null);
    const keyA = optionAKey || evaluation.rankings[0]?.key;
    const keyB = optionBKey || evaluation.rankings[1]?.key;
    const pairwise = keyA && keyB ? compareOptions(obj, keyA, keyB, weightOverrides || null) : null;
    const sweepKey = sweepCriterionKey || obj.criteria[0]?.key;
    const sensitivityCurve = sweepKey
      ? computeWeightSensitivity(obj, sweepKey, weightOverrides || null)
      : [];

    return res.json({
      evaluation,
      pairwise,
      sensitivityCurve,
      sweepCriterionKey: sweepKey || null,
    });
  } catch (err) {
    return res.status(500).json({ error: 'Analysis failed.' });
  }
});

// POST /api/decisions/:id/scenarios - save a What-if scenario without overwriting the original decision
router.post('/:id/scenarios', requireAuth, async (req, res) => {
  if (!ensureValidId(req, res)) return;
  try {
    const doc = await Decision.findOne({ _id: req.params.id, userId: req.user._id });
    if (!doc) {
      return res.status(404).json({ error: 'Decision not found.' });
    }
    const scenario = {
      id: `scen-${Date.now().toString(36)}`,
      name: String(req.body?.name || 'What-if Scenario').trim().slice(0, 120),
      type: String(req.body?.type || 'custom').trim(),
      assumptions: req.body?.assumptions || {},
      summary: String(req.body?.summary || '').trim().slice(0, 1000),
      recommendedOptionName: String(req.body?.recommendedOptionName || '').trim(),
      rankings: Array.isArray(req.body?.rankings) ? req.body.rankings : [],
      createdAt: new Date().toISOString(),
    };
    doc.savedScenarios = [scenario, ...(doc.savedScenarios || [])].slice(0, 20);
    await doc.save();
    return res.status(201).json({ scenario, decision: serializeDecisionWithEval(doc) });
  } catch (err) {
    return res.status(500).json({ error: 'Failed to save scenario.' });
  }
});

// DELETE /api/decisions/:id - delete decision owned by user
router.delete('/:id', requireAuth, async (req, res) => {
  if (!ensureValidId(req, res)) return;
  try {
    const deleted = await Decision.findOneAndDelete({ _id: req.params.id, userId: req.user._id });
    if (!deleted) {
      return res.status(404).json({ error: 'Decision not found.' });
    }
    return res.json({ deletedId: req.params.id });
  } catch (err) {
    return res.status(500).json({ error: 'Failed to delete decision.' });
  }
});

module.exports = router;
