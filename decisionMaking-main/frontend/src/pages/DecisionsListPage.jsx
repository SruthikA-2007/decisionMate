import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Copy, Plus, Search, Trash2, ArrowUpRight } from 'lucide-react';
import { apiRequest } from '../utils/api';

const STATUS_OPTIONS = [
  { value: 'all', label: 'All' },
  { value: 'evaluating', label: 'Evaluating' },
  { value: 'decided', label: 'Decided' },
  { value: 'draft', label: 'Draft' },
  { value: 'archived', label: 'Archived' },
];

export function DecisionsListPage({ onOpenNewModal, refreshTrigger }) {
  const navigate = useNavigate();
  const [decisions, setDecisions] = useState([]);
  const [statusFilter, setStatusFilter] = useState('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [loading, setLoading] = useState(true);

  async function loadDecisions() {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (statusFilter !== 'all') params.set('status', statusFilter);
      if (searchQuery.trim()) params.set('search', searchQuery.trim());
      const data = await apiRequest(`/decisions?${params.toString()}`);
      setDecisions(data.decisions || []);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadDecisions();
  }, [statusFilter, refreshTrigger]);

  async function handleDuplicate(id) {
    const data = await apiRequest(`/decisions/${id}/duplicate`, { method: 'POST' });
    navigate(`/decisions/${data.decision.id}`);
  }

  async function handleDelete(id, title) {
    if (!window.confirm(`Delete "${title}"? This action cannot be undone.`)) return;
    await apiRequest(`/decisions/${id}`, { method: 'DELETE' });
    setDecisions((prev) => prev.filter((item) => item.id !== id));
  }

  function handleSearchSubmit(e) {
    e.preventDefault();
    loadDecisions();
  }

  return (
    <div>
      <div className="page-header">
        <div>
          <h1 className="page-title">My Decisions</h1>
          <p>Browse, filter, duplicate, and refine your multi-criteria decision models.</p>
        </div>
        <button type="button" className="dm-btn dm-btn-primary" onClick={onOpenNewModal}>
          <Plus size={16} />
          New Decision
        </button>
      </div>

      {/* Filters Bar */}
      <div
        className="dm-card"
        style={{
          marginBottom: 20,
          padding: 16,
          display: 'flex',
          flexWrap: 'wrap',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: 12,
        }}
      >
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
          {STATUS_OPTIONS.map((opt) => (
            <button
              key={opt.value}
              type="button"
              onClick={() => setStatusFilter(opt.value)}
              className={`dm-btn dm-btn-sm ${
                statusFilter === opt.value ? 'dm-btn-secondary' : 'dm-btn-ghost'
              }`}
            >
              {opt.label}
            </button>
          ))}
        </div>

        <form onSubmit={handleSearchSubmit} style={{ display: 'flex', gap: 8, minWidth: 260 }}>
          <div style={{ position: 'relative', flex: 1 }}>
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
              placeholder="Search decisions..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              style={{ paddingLeft: 34 }}
            />
          </div>
          <button type="submit" className="dm-btn dm-btn-ghost dm-btn-sm">
            Filter
          </button>
        </form>
      </div>

      {loading ? (
        <div className="dm-card">
          <p>Loading your decisions...</p>
        </div>
      ) : decisions.length === 0 ? (
        <div className="dm-card" style={{ textAlign: 'center', padding: 42 }}>
          <h3 style={{ marginBottom: 6 }}>No matching decisions found</h3>
          <p style={{ marginBottom: 16 }}>
            Create a new decision from scratch or pick one of our curated templates.
          </p>
          <button type="button" className="dm-btn dm-btn-primary" onClick={onOpenNewModal}>
            Create Decision
          </button>
        </div>
      ) : (
        <div className="grid-2">
          {decisions.map((decision) => {
            const summary = decision.evaluation?.summary;
            const winner = summary?.winner;
            return (
              <div
                key={decision.id}
                className="dm-card"
                style={{ display: 'flex', flexDirection: 'column', justifyContent: 'space-between', gap: 16 }}
              >
                <div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 10 }}>
                    <div>
                      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, marginBottom: 8 }}>
                        <span className="dm-badge">{decision.category}</span>
                        <span
                          className={`dm-badge ${
                            decision.status === 'decided' ? 'dm-badge-positive' : 'dm-badge-terracotta'
                          }`}
                          style={{ textTransform: 'capitalize' }}
                        >
                          {decision.status}
                        </span>
                        <span className="dm-badge" style={{ textTransform: 'uppercase' }}>
                          {decision.algorithm}
                        </span>
                      </div>
                      <h3 style={{ fontSize: '1.15rem' }}>{decision.title}</h3>
                    </div>
                  </div>

                  {decision.description && (
                    <p style={{ fontSize: '0.86rem', marginTop: 8 }}>{decision.description}</p>
                  )}

                  {winner && (
                    <div
                      style={{
                        marginTop: 14,
                        padding: '10px 12px',
                        borderRadius: 'var(--radius-sm)',
                        backgroundColor: 'var(--bg-peach-soft)',
                        border: '1px solid var(--border-subtle)',
                        display: 'flex',
                        justifyContent: 'space-between',
                        alignItems: 'center',
                      }}
                    >
                      <div>
                        <div style={{ fontSize: '0.73rem', fontWeight: 700, color: 'var(--muted-brown)' }}>
                          CURRENT TOP RANKED
                        </div>
                        <strong style={{ fontSize: '0.94rem' }}>{winner.name}</strong>
                      </div>
                      <div style={{ textAlign: 'right' }}>
                        <strong style={{ fontSize: '1.05rem', fontFamily: 'var(--font-mono)' }}>
                          {winner.score}
                        </strong>
                        <div style={{ fontSize: '0.72rem', color: 'var(--cocoa-muted)' }}>
                          {summary.marginBand}
                        </div>
                      </div>
                    </div>
                  )}
                </div>

                <div
                  style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    paddingTop: 12,
                    borderTop: '1px solid var(--border-subtle)',
                  }}
                >
                  <div style={{ display: 'flex', gap: 6 }}>
                    <button
                      type="button"
                      className="dm-btn dm-btn-ghost dm-btn-sm"
                      title="Duplicate decision"
                      onClick={() => handleDuplicate(decision.id)}
                    >
                      <Copy size={14} />
                    </button>
                    <button
                      type="button"
                      className="dm-btn dm-btn-danger dm-btn-sm"
                      title="Delete decision"
                      onClick={() => handleDelete(decision.id, decision.title)}
                    >
                      <Trash2 size={14} />
                    </button>
                  </div>

                  <button
                    type="button"
                    className="dm-btn dm-btn-primary dm-btn-sm"
                    onClick={() => navigate(`/decisions/${decision.id}`)}
                  >
                    Open Workspace
                    <ArrowUpRight size={15} />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
