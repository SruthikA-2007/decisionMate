import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { CheckCircle2, Edit3, Plus, Search, Trash2 } from 'lucide-react';
import { apiRequest } from '../utils/api';

export function DecisionHistoryPage() {
  const navigate = useNavigate();
  const [decisions, setDecisions] = useState([]);
  const [filter, setFilter] = useState('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  async function loadHistory() {
    setLoading(true);
    setError('');
    try {
      const data = await apiRequest('/decisions');
      setDecisions(data.decisions || []);
    } catch (err) {
      setError(err.message || 'Failed to load decision history.');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadHistory();
  }, []);

  async function handleToggleComplete(decision) {
    setError('');
    try {
      const isCompleted = decision.status === 'completed' || decision.status === 'decided';
      const nextStatus = isCompleted ? 'evaluating' : 'completed';
      const data = await apiRequest(`/decisions/${decision.id}/status`, {
        method: 'PATCH',
        body: JSON.stringify({ status: nextStatus }),
      });
      setDecisions((prev) => prev.map((d) => (d.id === decision.id ? data.decision : d)));
    } catch (err) {
      setError(err.message || 'Could not update decision status.');
    }
  }

  async function handleDelete(decision) {
    if (!window.confirm(`Delete "${decision.title}"? This action cannot be undone.`)) return;
    setError('');
    try {
      await apiRequest(`/decisions/${decision.id}`, { method: 'DELETE' });
      setDecisions((prev) => prev.filter((d) => d.id !== decision.id));
    } catch (err) {
      setError(err.message || 'Could not delete decision.');
    }
  }

  const visible = decisions.filter((d) => {
    const isCompleted = d.status === 'completed' || d.status === 'decided';
    if (filter === 'completed' && !isCompleted) return false;
    if (filter === 'active' && isCompleted) return false;
    if (searchQuery.trim()) {
      const q = searchQuery.trim().toLowerCase();
      return (
        d.title.toLowerCase().includes(q) ||
        (d.description || '').toLowerCase().includes(q)
      );
    }
    return true;
  });

  return (
    <div>
      <div className="page-header">
        <div>
          <h1 className="page-title">Decision History</h1>
          <p style={{ marginTop: 4 }}>
            Review previously calculated results, edit criteria or ratings, delete entries, or mark decisions completed.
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
            marginBottom: 18,
            backgroundColor: 'var(--status-danger-bg)',
            color: 'var(--status-danger-text)',
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            gap: 12,
          }}
        >
          <span>{error}</span>
          <button type="button" className="dm-btn dm-btn-ghost dm-btn-sm" onClick={loadHistory}>
            Retry
          </button>
        </div>
      )}

      <div
        className="dm-card"
        style={{
          marginBottom: 20,
          padding: 16,
          display: 'flex',
          flexWrap: 'wrap',
          justifyContent: 'space-between',
          alignItems: 'center',
          gap: 12,
        }}
      >
        <div style={{ display: 'flex', gap: 8 }}>
          {[
            { id: 'all', label: 'All Decisions' },
            { id: 'active', label: 'In Progress' },
            { id: 'completed', label: 'Completed' },
          ].map((tab) => (
            <button
              key={tab.id}
              type="button"
              className={`dm-btn dm-btn-sm ${filter === tab.id ? 'dm-btn-secondary' : 'dm-btn-ghost'}`}
              onClick={() => setFilter(tab.id)}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <div style={{ position: 'relative', minWidth: 250 }}>
          <Search
            size={15}
            style={{
              position: 'absolute',
              left: 11,
              top: '50%',
              transform: 'translateY(-50%)',
              color: 'var(--cocoa-muted)',
            }}
          />
          <input
            className="dm-input"
            placeholder="Search by title..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            style={{ paddingLeft: 34 }}
          />
        </div>
      </div>

      {loading ? (
        <div className="dm-card">
          <p>Loading decision history...</p>
        </div>
      ) : decisions.length === 0 ? (
        <div className="dm-card" style={{ textAlign: 'center', padding: 44 }}>
          <h3 style={{ fontFamily: 'var(--font-display)', marginBottom: 6 }}>No decisions saved yet</h3>
          <p style={{ marginBottom: 16 }}>
            Create your first decision to compare options and save results to your history.
          </p>
          <button type="button" className="dm-btn dm-btn-primary" onClick={() => navigate('/decisions/new')}>
            <Plus size={15} />
            Create New Decision
          </button>
        </div>
      ) : visible.length === 0 ? (
        <div className="dm-card" style={{ textAlign: 'center', padding: 40 }}>
          <h3 style={{ fontFamily: 'var(--font-display)', marginBottom: 6 }}>No matching decisions</h3>
          <p style={{ marginBottom: 16 }}>Try clearing your search term or switching the status filter.</p>
          <button
            type="button"
            className="dm-btn dm-btn-ghost"
            onClick={() => {
              setFilter('all');
              setSearchQuery('');
            }}
          >
            Reset Filters
          </button>
        </div>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          {visible.map((decision) => {
            const isCompleted = decision.status === 'completed' || decision.status === 'decided';
            const summary = decision.evaluation?.summary;
            const rankings = decision.evaluation?.rankings || [];

            return (
              <article key={decision.id} className="dm-card">
                <div
                  style={{
                    display: 'flex',
                    flexWrap: 'wrap',
                    justifyContent: 'space-between',
                    alignItems: 'flex-start',
                    gap: 14,
                  }}
                >
                  <div style={{ flex: '1 1 320px' }}>
                    <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 8, marginBottom: 6 }}>
                      <span className={`dm-badge ${isCompleted ? 'dm-badge-positive' : 'dm-badge-peach'}`}>
                        {isCompleted ? 'Completed' : 'In Progress'}
                      </span>
                      {summary?.ready && (
                        <span className="dm-badge">
                          {summary.isTie
                            ? `It's a Tie (${summary.topScore}/10)`
                            : summary.isVeryClose
                              ? `Very Close Comparison • ${summary.winner.name}`
                              : `Recommended Option: ${summary.winner.name}`}
                        </span>
                      )}
                      <span style={{ fontSize: '0.8rem', color: 'var(--cocoa-muted)' }}>
                        Created {new Date(decision.createdAt).toLocaleDateString()}
                      </span>
                    </div>
                    <h2 style={{ fontFamily: 'var(--font-display)', fontSize: '1.3rem' }}>
                      {decision.title}
                    </h2>
                    {decision.description && (
                      <p style={{ fontSize: '0.88rem', marginTop: 4 }}>{decision.description}</p>
                    )}

                    {rankings.length > 0 && (
                      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, marginTop: 12 }}>
                        {rankings.map((opt) => (
                          <span
                            key={opt.key}
                            className={`dm-badge ${opt.rank === 1 ? 'dm-badge-peach' : ''}`}
                            style={{ fontFamily: 'var(--font-mono)' }}
                          >
                            {opt.isTied ? `Tied #${opt.rank}` : `#${opt.rank}`} {opt.name}: {opt.score}/10
                          </span>
                        ))}
                      </div>
                    )}
                  </div>

                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
                    <button
                      type="button"
                      className="dm-btn dm-btn-ghost dm-btn-sm"
                      onClick={() => handleToggleComplete(decision)}
                    >
                      <CheckCircle2 size={14} />
                      {isCompleted ? 'Reopen' : 'Mark Completed'}
                    </button>
                    <button
                      type="button"
                      className="dm-btn dm-btn-secondary dm-btn-sm"
                      onClick={() => navigate(`/decisions/${decision.id}`)}
                    >
                      <Edit3 size={14} />
                      {summary?.ready ? 'View & Edit' : 'Open'}
                    </button>
                    <button
                      type="button"
                      className="dm-btn dm-btn-danger dm-btn-sm"
                      aria-label={`Delete ${decision.title}`}
                      onClick={() => handleDelete(decision)}
                    >
                      <Trash2 size={14} />
                    </button>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
