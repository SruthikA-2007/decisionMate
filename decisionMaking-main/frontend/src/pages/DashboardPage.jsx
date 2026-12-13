import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowRight, CheckCircle2, History, Plus, Scale } from 'lucide-react';
import { apiRequest } from '../utils/api';
import { useAuth } from '../context/AuthContext';

export function DashboardPage() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [decisions, setDecisions] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  function fetchDecisions() {
    setLoading(true);
    setError('');
    apiRequest('/decisions')
      .then((data) => setDecisions(data.decisions || []))
      .catch((err) => setError(err.message || 'Could not load your decisions.'))
      .finally(() => setLoading(false));
  }

  useEffect(() => {
    fetchDecisions();
  }, []);

  const totalDecisions = decisions.length;
  const completedDecisions = decisions.filter(
    (d) => d.status === 'completed' || d.status === 'decided'
  ).length;
  const recentDecisions = decisions.slice(0, 4);

  return (
    <div>
      <div className="page-header">
        <div>
          <h1 className="page-title">Welcome, {user?.name?.split(' ')[0]}</h1>
          <p style={{ marginTop: 4 }}>
            Compare options calmly, test priorities in the What-If Simulator, and track your decisions.
          </p>
        </div>
        <button
          type="button"
          className="dm-btn dm-btn-primary"
          onClick={() => navigate('/decisions/new')}
        >
          <Plus size={16} />
          Create New Decision
        </button>
      </div>

      {error && (
        <div
          role="alert"
          className="dm-card"
          style={{
            marginBottom: 20,
            backgroundColor: 'var(--status-danger-bg)',
            color: 'var(--status-danger-text)',
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            gap: 12,
          }}
        >
          <span>{error}</span>
          <button type="button" className="dm-btn dm-btn-ghost dm-btn-sm" onClick={fetchDecisions}>
            Retry
          </button>
        </div>
      )}

      <div className="grid-2" style={{ marginBottom: 24 }}>
        <div className="dm-card">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <span style={{ fontSize: '0.86rem', fontWeight: 600, color: 'var(--cocoa-muted)' }}>
              Total Decisions Created
            </span>
            <Scale size={19} color="#9D6B53" />
          </div>
          <div style={{ fontFamily: 'var(--font-display)', fontSize: '2.3rem', fontWeight: 700, marginTop: 10 }}>
            {totalDecisions}
          </div>
          <p style={{ fontSize: '0.84rem', marginTop: 4 }}>
            Saved comparisons in your personal workspace
          </p>
        </div>

        <div className="dm-card-peach">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <span style={{ fontSize: '0.86rem', fontWeight: 600, color: 'var(--cocoa-dark)' }}>
              Completed Decisions
            </span>
            <CheckCircle2 size={19} color="#59443B" />
          </div>
          <div style={{ fontFamily: 'var(--font-display)', fontSize: '2.3rem', fontWeight: 700, marginTop: 10 }}>
            {completedDecisions}
          </div>
          <p style={{ fontSize: '0.84rem', marginTop: 4, color: 'var(--cocoa)' }}>
            Finalized choices marked complete
          </p>
        </div>
      </div>

      <div className="dm-card">
        <div
          style={{
            display: 'flex',
            flexWrap: 'wrap',
            justifyContent: 'space-between',
            alignItems: 'center',
            gap: 12,
            marginBottom: 18,
          }}
        >
          <div>
            <h2 style={{ fontFamily: 'var(--font-display)', fontSize: '1.35rem' }}>
              Recent Decisions
            </h2>
            <p style={{ fontSize: '0.86rem', marginTop: 2 }}>
              Open an active comparison or browse your full decision history.
            </p>
          </div>
          <button
            type="button"
            className="dm-btn dm-btn-ghost dm-btn-sm"
            onClick={() => navigate('/history')}
          >
            <History size={15} />
            Decision History
          </button>
        </div>

        {loading ? (
          <p>Loading your decisions...</p>
        ) : recentDecisions.length === 0 ? (
          <div style={{ padding: '32px 16px', textAlign: 'center' }}>
            <h3 style={{ fontFamily: 'var(--font-display)', fontSize: '1.15rem', marginBottom: 6 }}>
              Your workspace is ready
            </h3>
            <p style={{ marginBottom: 16 }}>
              You haven&apos;t created any decisions yet. Start by adding your options and criteria.
            </p>
            <button
              type="button"
              className="dm-btn dm-btn-primary dm-btn-sm"
              onClick={() => navigate('/decisions/new')}
            >
              <Plus size={15} />
              Create New Decision
            </button>
          </div>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
            {recentDecisions.map((d) => {
              const summary = d.evaluation?.summary;
              const isCompleted = d.status === 'completed' || d.status === 'decided';
              return (
                <button
                  key={d.id}
                  type="button"
                  onClick={() => navigate(`/decisions/${d.id}`)}
                  style={{
                    display: 'flex',
                    flexWrap: 'wrap',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    gap: 12,
                    padding: '16px 18px',
                    borderRadius: 'var(--radius-md)',
                    border: '1px solid var(--border-subtle)',
                    backgroundColor: 'var(--bg-cream)',
                    cursor: 'pointer',
                    textAlign: 'left',
                    transition: 'background-color 0.15s ease, border-color 0.15s ease',
                  }}
                >
                  <div>
                    <div style={{ fontWeight: 700, color: 'var(--cocoa)', fontSize: '1rem' }}>
                      {d.title}
                    </div>
                    <div style={{ fontSize: '0.82rem', color: 'var(--cocoa-muted)', marginTop: 4 }}>
                      Created {new Date(d.createdAt).toLocaleDateString()} • {d.options?.length || 0} options •{' '}
                      {d.criteria?.length || 0} criteria
                    </div>
                  </div>

                  <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                    {summary?.ready && (
                      <span className="dm-badge dm-badge-peach">
                        {summary.isTie
                          ? `It's a Tie (${summary.topScore}/10)`
                          : summary.isVeryClose
                            ? `Very Close: ${summary.winner.name} (${summary.winner.score}/10)`
                            : `Recommended: ${summary.winner.name} (${summary.winner.score}/10)`}
                      </span>
                    )}
                    <span className={`dm-badge ${isCompleted ? 'dm-badge-positive' : ''}`}>
                      {isCompleted ? 'Completed' : 'In Progress'}
                    </span>
                    <ArrowRight size={16} color="#9D6B53" />
                  </div>
                </button>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
