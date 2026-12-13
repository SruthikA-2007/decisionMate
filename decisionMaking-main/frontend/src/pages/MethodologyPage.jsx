import React from 'react';
import { Calculator, CheckCircle2, Compass, Layers } from 'lucide-react';

export function MethodologyPage() {
  return (
    <div>
      <div className="page-header">
        <div>
          <span className="dm-badge dm-badge-peach" style={{ marginBottom: 8 }}>
            Zero AI • Pure Mathematical Transparency
          </span>
          <h1 className="page-title">Mathematical Methodology</h1>
          <p>
            Every score, rank, trade-off delta, and Pareto boundary in DecideMate is derived deterministically
            from classical Multi-Criteria Decision Analysis (MCDA).
          </p>
        </div>
      </div>

      <div className="grid-2" style={{ marginBottom: 20 }}>
        <div className="dm-card">
          <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 10 }}>
            <Compass size={20} color="#A95F46" />
            <h2 style={{ fontSize: '1.15rem' }}>1. TOPSIS (Ideal Distance)</h2>
          </div>
          <p style={{ fontSize: '0.88rem', marginBottom: 12 }}>
            <strong>Technique for Order of Preference by Similarity to Ideal Solution</strong> identifies the
            alternative closest to the mathematical Ideal Best (A+) and farthest from the Ideal Worst (A-).
          </p>
          <div
            style={{
              padding: 12,
              borderRadius: 'var(--radius-sm)',
              backgroundColor: 'var(--bg-cream)',
              fontFamily: 'var(--font-mono)',
              fontSize: '0.8rem',
              border: '1px solid var(--border-subtle)',
            }}
          >
            r_ij = x_ij / sqrt(sum(x_ij^2))
            <br />
            v_ij = w_j * r_ij
            <br />
            C_i = S_i^- / (S_i^+ + S_i^-) * 100
          </div>
          <p style={{ fontSize: '0.82rem', marginTop: 10 }}>
            Best when you want a balanced winner that avoids catastrophic weakness on any key criterion.
          </p>
        </div>

        <div className="dm-card">
          <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 10 }}>
            <Calculator size={20} color="#A95F46" />
            <h2 style={{ fontSize: '1.15rem' }}>2. WSM (Weighted Sum Model)</h2>
          </div>
          <p style={{ fontSize: '0.88rem', marginBottom: 12 }}>
            <strong>Simple Additive Weighting</strong> maps each criterion linearly onto [0, 1] using min-max
            normalization (inverting cost criteria so lower raw cost yields 1.0) and computes a weighted sum.
          </p>
          <div
            style={{
              padding: 12,
              borderRadius: 'var(--radius-sm)',
              backgroundColor: 'var(--bg-cream)',
              fontFamily: 'var(--font-mono)',
              fontSize: '0.8rem',
              border: '1px solid var(--border-subtle)',
            }}
          >
            Benefit: n_ij = (x_ij - min_j) / (max_j - min_j)
            <br />
            Cost: n_ij = (max_j - x_ij) / (max_j - min_j)
            <br />
            Score_i = sum(w_j * n_ij) * 100
          </div>
          <p style={{ fontSize: '0.82rem', marginTop: 10 }}>
            Best for crisp linear point attribution where strengths on one criterion can directly compensate for another.
          </p>
        </div>

        <div className="dm-card">
          <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 10 }}>
            <Layers size={20} color="#A95F46" />
            <h2 style={{ fontSize: '1.15rem' }}>3. WPM (Weighted Product Model)</h2>
          </div>
          <p style={{ fontSize: '0.88rem', marginBottom: 12 }}>
            <strong>Weighted Product Model</strong> combines normalized criteria multiplicatively using
            normalized weights as exponents.
          </p>
          <div
            style={{
              padding: 12,
              borderRadius: 'var(--radius-sm)',
              backgroundColor: 'var(--bg-cream)',
              fontFamily: 'var(--font-mono)',
              fontSize: '0.8rem',
              border: '1px solid var(--border-subtle)',
            }}
          >
            P_i = prod_j ( (0.1 + 0.9 * n_ij) ^ w_j )
          </div>
          <p style={{ fontSize: '0.82rem', marginTop: 10 }}>
            Naturally penalizes lopsided options with very low scores on important criteria.
          </p>
        </div>

        <div className="dm-card-peach">
          <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 10 }}>
            <CheckCircle2 size={20} color="#59443B" />
            <h2 style={{ fontSize: '1.15rem' }}>4. Pareto Dominance &amp; Consensus</h2>
          </div>
          <p style={{ fontSize: '0.88rem', marginBottom: 10, color: 'var(--cocoa)' }}>
            An option is <strong>Pareto-optimal</strong> when no competing option equals or beats it on every
            criterion while strictly outperforming it on at least one.
          </p>
          <p style={{ fontSize: '0.85rem', color: 'var(--cocoa-muted)' }}>
            DecideMate also runs WSM, TOPSIS, and WPM simultaneously on your matrix. When the same option
            ranks #1 across all three algorithms, DecideMate awards a <strong>3-Method Consensus</strong> badge,
            signaling mathematical robustness independent of aggregation choice.
          </p>
        </div>
      </div>
    </div>
  );
}
