import React from 'react';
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
import { SUNSET_CHART_COLORS } from '../utils/mathEngine';

const TOOLTIP_STYLE = {
  backgroundColor: '#FCF2E6',
  border: '1px solid #9D6B53',
  borderRadius: '10px',
  color: '#59443B',
  fontSize: '0.84rem',
  boxShadow: '0 8px 20px rgba(89, 68, 59, 0.12)',
};

export function DecisionCharts({ evaluation }) {
  const { rankings, normalizedCriteria } = evaluation;

  if (!evaluation?.summary?.ready) {
    return null;
  }

  const totalScoreData = rankings.map((opt) => ({
    name: opt.name,
    'Weighted Score': opt.score,
  }));

  const contributionData = rankings.map((opt) => {
    const row = { name: opt.name };
    normalizedCriteria.forEach((c) => {
      row[c.name] = opt.contributions[c.key] ?? 0;
    });
    return row;
  });

  return (
    <div className="grid-2">
      <div className="dm-card">
        <div style={{ marginBottom: 14 }}>
          <h3 style={{ fontFamily: 'var(--font-display)', fontSize: '1.12rem' }}>
            Weighted Score Comparison
          </h3>
          <p style={{ fontSize: '0.82rem' }}>
            Total weighted score out of 10.00 across all options
          </p>
        </div>
        <div style={{ width: '100%', height: 260 }}>
          <ResponsiveContainer>
            <BarChart data={totalScoreData} margin={{ top: 8, right: 16, left: -14, bottom: 8 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="rgba(157, 107, 83, 0.2)" />
              <XAxis dataKey="name" tick={{ fill: '#59443B', fontSize: 12 }} />
              <YAxis domain={[0, 10]} tick={{ fill: '#7B6256', fontSize: 12 }} />
              <Tooltip contentStyle={TOOLTIP_STYLE} />
              <Bar dataKey="Weighted Score" fill="#D58B70" radius={[6, 6, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>

      <div className="dm-card">
        <div style={{ marginBottom: 14 }}>
          <h3 style={{ fontFamily: 'var(--font-display)', fontSize: '1.12rem' }}>
            Criterion Contribution Breakdown
          </h3>
          <p style={{ fontSize: '0.82rem' }}>
            Exact points contributed by each criterion (Normalized Weight × Rating)
          </p>
        </div>
        <div style={{ width: '100%', height: 260 }}>
          <ResponsiveContainer>
            <BarChart data={contributionData} layout="vertical" margin={{ top: 8, right: 20, left: 10, bottom: 8 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="rgba(157, 107, 83, 0.2)" />
              <XAxis type="number" domain={[0, 10]} tick={{ fill: '#7B6256', fontSize: 12 }} />
              <YAxis type="category" dataKey="name" width={115} tick={{ fill: '#59443B', fontSize: 12 }} />
              <Tooltip contentStyle={TOOLTIP_STYLE} />
              <Legend wrapperStyle={{ fontSize: '0.78rem' }} />
              {normalizedCriteria.map((c, idx) => (
                <Bar
                  key={c.key}
                  dataKey={c.name}
                  stackId="contrib"
                  fill={SUNSET_CHART_COLORS[idx % SUNSET_CHART_COLORS.length]}
                />
              ))}
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>
    </div>
  );
}
