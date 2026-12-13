/**
 * DecideMate Deterministic Mathematical Decision Engine
 * Zero AI, zero LLM APIs, zero positional or name-based bias.
 *
 * Core Formula:
 *   Normalized Weight w_j = rawWeight_j / sum(rawWeight_k)   [sums to 100%]
 *   Weighted Score_i = sum_j (w_j * rating_ij)              [on 1.00 - 10.00 scale]
 */

const SCORE_EPSILON = 0.005;
const VERY_CLOSE_THRESHOLD = 0.35;

function toPlainScores(scores) {
  if (!scores) return {};
  if (scores instanceof Map) return Object.fromEntries(scores.entries());
  if (typeof scores.toObject === 'function') return scores.toObject();
  return { ...scores };
}

function roundTo(value, decimals = 2) {
  const factor = 10 ** decimals;
  return Math.round((Number(value) + Number.EPSILON) * factor) / factor;
}

function clampRating(val) {
  const num = Number(val);
  if (!Number.isFinite(num)) return 5;
  return Math.max(1, Math.min(10, num));
}

function scoresEqual(a, b) {
  return Math.abs(Number(a) - Number(b)) < SCORE_EPSILON;
}

function normalizeWeights(criteria, weightOverrides = null) {
  const plainCriteria = criteria.map((c) => (c && typeof c.toObject === 'function' ? c.toObject() : c));
  const rawWeights = plainCriteria.map((c) => {
    const override =
      weightOverrides && Object.prototype.hasOwnProperty.call(weightOverrides, c.key)
        ? Number(weightOverrides[c.key])
        : Number(c.weight);
    return Number.isFinite(override) && override >= 0 ? override : 0;
  });

  const sum = rawWeights.reduce((acc, w) => acc + w, 0);
  if (sum <= 0) {
    const equal = plainCriteria.length > 0 ? 1 / plainCriteria.length : 0;
    return plainCriteria.map((c) => ({
      ...c,
      effectiveWeight: 1,
      normalizedWeight: equal,
      weightPercent: roundTo(equal * 100, 1),
    }));
  }

  return plainCriteria.map((c, idx) => ({
    ...c,
    effectiveWeight: rawWeights[idx],
    normalizedWeight: rawWeights[idx] / sum,
    weightPercent: roundTo((rawWeights[idx] / sum) * 100, 1),
  }));
}

function buildInsights(rankings, normalizedCriteria, summary) {
  if (!rankings.length || !normalizedCriteria.length) {
    return {
      headline: 'Add criteria and options to generate mathematical insights.',
      rules: [],
    };
  }

  const topCriterion = [...normalizedCriteria].sort((a, b) => b.normalizedWeight - a.normalizedWeight)[0];
  const rules = [];

  if (summary.isTie) {
    const tiedNames = summary.tiedOptions.map((o) => o.name).join(' and ');
    rules.push(
      `${tiedNames} achieved the exact same weighted score of ${summary.topScore} / 10 under the current weights and ratings.`
    );
    rules.push(
      'Because the total weighted scores are mathematically equal, neither option is recommended over the other. Adjust criterion weights in the What-If Simulator or refine ratings if you wish to break the tie.'
    );
  } else if (summary.isVeryClose && summary.winner && summary.runnerUp) {
    rules.push(
      `${summary.winner.name} (${summary.winner.score} / 10) edges out ${summary.runnerUp.name} (${summary.runnerUp.score} / 10) by only ${summary.scoreGap} points on a 1–10 scale.`
    );
    rules.push(
      'Because this margin is very small, minor shifts in criterion weights could reverse the outcome. Test priority changes in the What-If Simulator before finalizing.'
    );
  } else if (summary.winner && summary.runnerUp) {
    rules.push(
      `${summary.winner.name} (${summary.winner.score} / 10) leads ${summary.runnerUp.name} (${summary.runnerUp.score} / 10) by ${summary.scoreGap} points (${summary.marginBand.toLowerCase()}).`
    );
  } else if (summary.winner) {
    rules.push(`${summary.winner.name} has a weighted score of ${summary.winner.score} / 10.`);
  }

  if (topCriterion) {
    if (summary.isTie) {
      const topRatingsSummary = summary.tiedOptions
        .map((opt) => `${opt.name}: ${opt.ratings[topCriterion.key] ?? 0}/10`)
        .join(', ');
      rules.push(
        `Highest-weighted criterion is "${topCriterion.name}" (${topCriterion.weightPercent}% weight) — ratings: ${topRatingsSummary}.`
      );
    } else if (summary.winner) {
      const winnerTopRating = summary.winner.ratings[topCriterion.key] ?? 0;
      rules.push(
        `Highest-weighted criterion is "${topCriterion.name}" (${topCriterion.weightPercent}% weight), where ${summary.winner.name} is rated ${winnerTopRating}/10.`
      );
    }
  }

  if (!summary.isTie && summary.winner && summary.winner.weakestCriteria.length > 0) {
    const weakest = summary.winner.weakestCriteria[0];
    if (weakest.rating <= 6) {
      rules.push(
        `Trade-off note: ${summary.winner.name}'s lowest score is in "${weakest.name}" (${weakest.rating}/10).`
      );
    }
  }

  const dominated = rankings.filter((o) => !o.pareto.isParetoOptimal);
  if (dominated.length > 0) {
    rules.push(
      `Pareto check: ${dominated.map((d) => d.name).join(', ')} scored equal or lower across every single criterion compared to another option.`
    );
  }

  return {
    headline: summary.outcomeLabel,
    rules,
  };
}

function computeParetoFrontier(options, criteria, ratingsByOpt) {
  const result = {};
  for (const optB of options) {
    const dominatedBy = [];
    for (const optA of options) {
      if (optA.key === optB.key) continue;
      let atLeastAsGoodEverywhere = true;
      let strictlyBetterSomewhere = false;
      for (const c of criteria) {
        const aVal = ratingsByOpt[optA.key][c.key];
        const bVal = ratingsByOpt[optB.key][c.key];
        if (aVal < bVal) {
          atLeastAsGoodEverywhere = false;
          break;
        }
        if (aVal > bVal) strictlyBetterSomewhere = true;
      }
      if (atLeastAsGoodEverywhere && strictlyBetterSomewhere) {
        dominatedBy.push({ key: optA.key, name: optA.name });
      }
    }
    result[optB.key] = {
      isParetoOptimal: dominatedBy.length === 0,
      dominatedBy,
    };
  }
  return result;
}

/**
 * Evaluate a decision using:
 *   Weighted Score = Sum of (Normalized Criterion Weight * Option Rating)
 * Assigns competition ranks (e.g. 1, 1, 3 on ties) and never selects a positional winner when scores are equal.
 */
function evaluateDecision(decision, weightOverrides = null) {
  const criteria = Array.isArray(decision?.criteria) ? decision.criteria : [];
  const options = Array.isArray(decision?.options) ? decision.options : [];
  const normalizedCriteria = normalizeWeights(criteria, weightOverrides);

  if (options.length === 0 || criteria.length === 0) {
    return {
      algorithm: 'weighted-sum',
      normalizedCriteria,
      rankings: [],
      byOption: {},
      insights: { headline: 'Incomplete decision model.', rules: [] },
      summary: {
        ready: false,
        outcomeType: 'incomplete',
        outcomeLabel: 'Incomplete Decision',
        recommendationText: 'Add criteria and options to compare',
        isTie: false,
        isVeryClose: false,
        topScore: 0,
        tiedOptions: [],
        winner: null,
        runnerUp: null,
        scoreGap: 0,
        fullSpread: 0,
        marginBand: 'Incomplete',
      },
    };
  }

  const ratingsByOpt = {};
  for (const opt of options) {
    const plain = toPlainScores(opt.scores);
    ratingsByOpt[opt.key] = {};
    for (const c of normalizedCriteria) {
      ratingsByOpt[opt.key][c.key] = clampRating(plain[c.key]);
    }
  }

  const paretoMap = computeParetoFrontier(options, normalizedCriteria, ratingsByOpt);

  const evaluated = options.map((opt) => {
    const ratings = ratingsByOpt[opt.key];
    const contributions = {};
    let totalScore = 0;

    for (const c of normalizedCriteria) {
      const pts = c.normalizedWeight * ratings[c.key];
      contributions[c.key] = roundTo(pts, 2);
      totalScore += pts;
    }

    const criterionRatings = normalizedCriteria.map((c) => ({
      key: c.key,
      name: c.name,
      rating: ratings[c.key],
      weightPercent: c.weightPercent,
      contribution: contributions[c.key],
    }));

    const maxRating = Math.max(...criterionRatings.map((item) => item.rating));
    const minRating = Math.min(...criterionRatings.map((item) => item.rating));
    const finalScore = roundTo(totalScore, 2);

    return {
      key: opt.key,
      name: opt.name,
      subtitle: opt.subtitle || '',
      notes: opt.notes || '',
      rawTotal: totalScore,
      score: finalScore,
      scorePercent: roundTo(totalScore * 10, 1),
      ratings,
      rawScores: ratings,
      contributions,
      strongestCriteria: criterionRatings.filter((item) => item.rating === maxRating),
      weakestCriteria: criterionRatings.filter((item) => item.rating === minRating),
      pareto: paretoMap[opt.key],
      rank: 1,
      isTied: false,
    };
  });

  // Sort strictly by raw weighted total descending (no positional bias)
  evaluated.sort((a, b) => {
    const diff = b.rawTotal - a.rawTotal;
    if (Math.abs(diff) < 1e-9) return 0;
    return diff;
  });

  // Assign standard competition ranks (1, 1, 3 for ties)
  for (let i = 0; i < evaluated.length; i += 1) {
    if (i > 0 && scoresEqual(evaluated[i].score, evaluated[i - 1].score)) {
      evaluated[i].rank = evaluated[i - 1].rank;
    } else {
      evaluated[i].rank = i + 1;
    }
  }

  // Mark tied options
  evaluated.forEach((item) => {
    const sameRankCount = evaluated.filter((other) => other.rank === item.rank).length;
    item.isTied = sameRankCount > 1;
  });

  const topScore = evaluated[0].score;
  const tiedTopOptions = evaluated.filter((o) => scoresEqual(o.score, topScore));
  const isTie = tiedTopOptions.length > 1;

  const winner = isTie ? null : evaluated[0];
  const nextDistinct = evaluated.find((o) => !scoresEqual(o.score, topScore)) || null;
  const runnerUp = isTie ? null : nextDistinct;
  const last = evaluated[evaluated.length - 1] || null;

  const scoreGap = !isTie && winner && runnerUp ? roundTo(winner.score - runnerUp.score, 2) : 0;
  const fullSpread = last ? roundTo(topScore - last.score, 2) : 0;
  const isVeryClose = Boolean(!isTie && winner && runnerUp && scoreGap <= VERY_CLOSE_THRESHOLD);

  let outcomeType = 'recommended';
  let outcomeLabel = '';
  let recommendationText = '';
  let marginBand = 'Single Option';

  if (isTie) {
    outcomeType = 'tie';
    outcomeLabel = "It's a Tie";
    recommendationText = "It's a Tie";
    marginBand = "It's a Tie";
  } else if (isVeryClose) {
    outcomeType = 'very-close';
    outcomeLabel = 'Very Close Comparison';
    recommendationText = `Recommended Option: ${winner.name}`;
    marginBand = 'Very Close Comparison';
  } else {
    outcomeType = 'recommended';
    outcomeLabel = `Recommended Option: ${winner.name}`;
    recommendationText = `Recommended Option: ${winner.name}`;
    if (runnerUp) {
      marginBand = scoreGap >= 1.0 ? 'Clear Lead' : 'Moderate Lead';
    }
  }

  const summary = {
    ready: true,
    outcomeType,
    outcomeLabel,
    recommendationText,
    isTie,
    isVeryClose,
    topScore,
    tiedOptions: isTie ? tiedTopOptions : [],
    winner,
    runnerUp,
    scoreGap,
    fullSpread,
    marginBand,
    paretoOptimalCount: evaluated.filter((o) => o.pareto.isParetoOptimal).length,
  };

  return {
    algorithm: 'weighted-sum',
    normalizedCriteria,
    rankings: evaluated,
    byOption: Object.fromEntries(evaluated.map((o) => [o.key, o])),
    insights: buildInsights(evaluated, normalizedCriteria, summary),
    summary,
  };
}

function compareOptions(decision, optionAKey, optionBKey, weightOverrides = null) {
  const evaluation = evaluateDecision(decision, weightOverrides);
  const optA = evaluation.byOption[optionAKey];
  const optB = evaluation.byOption[optionBKey];
  if (!optA || !optB) return null;

  const criterionComparisons = evaluation.normalizedCriteria.map((c) => {
    const rA = optA.ratings[c.key] ?? 0;
    const rB = optB.ratings[c.key] ?? 0;
    const weightedDelta = roundTo((rA - rB) * c.normalizedWeight, 2);

    let winnerSide = 'tie';
    if (weightedDelta > 0.005) winnerSide = 'A';
    else if (weightedDelta < -0.005) winnerSide = 'B';

    return {
      criterionKey: c.key,
      criterionName: c.name,
      weightPercent: c.weightPercent,
      ratingA: rA,
      ratingB: rB,
      weightedDelta,
      winnerSide,
    };
  });

  const netWeightedDelta = roundTo(optA.score - optB.score, 2);

  return {
    optionA: optA,
    optionB: optB,
    netWeightedDelta: Math.abs(netWeightedDelta) < SCORE_EPSILON ? 0 : netWeightedDelta,
    isEqual: Math.abs(netWeightedDelta) < SCORE_EPSILON,
    advantagesA: criterionComparisons.filter((c) => c.winnerSide === 'A'),
    advantagesB: criterionComparisons.filter((c) => c.winnerSide === 'B'),
    ties: criterionComparisons.filter((c) => c.winnerSide === 'tie'),
    criterionComparisons,
  };
}

function computeWeightSensitivity(decision, criterionKey, baseWeights = null) {
  const criteria = Array.isArray(decision?.criteria) ? decision.criteria : [];
  if (!criteria.some((c) => c.key === criterionKey)) return [];

  const steps = [0, 20, 40, 60, 80, 100];
  return steps.map((w) => {
    const overrides = { ...(baseWeights || {}), [criterionKey]: w };
    const result = evaluateDecision(decision, overrides);
    const point = { weight: w, label: `${w} wt` };
    result.rankings.forEach((opt) => {
      point[opt.key] = opt.score;
    });
    return point;
  });
}

module.exports = {
  evaluateDecision,
  compareOptions,
  computeWeightSensitivity,
  normalizeWeights,
};
