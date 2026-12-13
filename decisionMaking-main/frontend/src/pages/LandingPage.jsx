import React from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, Calculator, History, Sliders, Table2 } from 'lucide-react';
import { BrandMark } from '../components/BrandMark';

const FEATURES = [
  {
    icon: Table2,
    title: 'Weighted Comparison Matrix',
    description:
      'Rate every option on a 1–10 scale across your chosen criteria. Weights automatically normalize to 100% and compute Weighted Score = Sum of (Weight × Rating).',
  },
  {
    icon: Sliders,
    title: 'Interactive What-If Simulator',
    description:
      'Drag criterion priority sliders in real time to observe immediate score recalculations, rank shifts, and original vs. updated comparisons before committing.',
  },
  {
    icon: Calculator,
    title: 'Rule-Based Mathematical Insights',
    description:
      'Identify the highest-scoring option, strongest and weakest criteria per option, exact point gaps, and clear charts—computed strictly with transparent math.',
  },
  {
    icon: History,
    title: 'Structured Decision History',
    description:
      'Save every evaluation, revisit previously calculated scores, refine criteria anytime, and mark choices as completed once you decide.',
  },
];

export function LandingPage() {
  return (
    <div className="landing-shell">
      <header className="landing-nav">
        <div style={{ display: 'flex', alignItems: 'center', gap: 11 }}>
          <BrandMark size={38} />
          <div>
            <div style={{ fontFamily: 'var(--font-display)', fontSize: '1.38rem', fontWeight: 700, lineHeight: 1.1 }}>
              DecideMate
            </div>
            <div style={{ fontSize: '0.76rem', color: 'var(--muted-brown)', fontWeight: 500 }}>
              Think clearly. Choose confidently.
            </div>
          </div>
        </div>

        <nav style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          <Link to="/login" className="dm-btn dm-btn-ghost dm-btn-sm" style={{ textDecoration: 'none' }}>
            Login
          </Link>
          <Link to="/register" className="dm-btn dm-btn-primary dm-btn-sm" style={{ textDecoration: 'none' }}>
            Get Started
          </Link>
        </nav>
      </header>

      <main>
        <section className="landing-hero">
          <div style={{ maxWidth: 740 }}>
            <span className="dm-badge dm-badge-peach" style={{ marginBottom: 18 }}>
              Personal Decision-Making Platform
            </span>
            <h1
              style={{
                fontFamily: 'var(--font-display)',
                fontSize: 'clamp(2.25rem, 4.5vw, 3.4rem)',
                lineHeight: 1.14,
                marginBottom: 18,
                color: 'var(--cocoa)',
              }}
            >
              Think clearly.
              <br />
              Choose confidently.
            </h1>
            <p style={{ fontSize: '1.12rem', lineHeight: 1.65, color: 'var(--cocoa-muted)', maxWidth: 620, marginBottom: 30 }}>
              DecideMate helps you compare multiple options, weight what truly matters, explore trade-offs with an
              interactive What-If Simulator, and reach well-reasoned decisions using transparent mathematical
              calculations—never opaque guesswork.
            </p>

            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 12 }}>
              <Link to="/register" className="dm-btn dm-btn-primary" style={{ textDecoration: 'none', padding: '12px 24px' }}>
                Get Started
                <ArrowRight size={17} />
              </Link>
              <Link to="/login" className="dm-btn dm-btn-ghost" style={{ textDecoration: 'none', padding: '12px 24px' }}>
                Login to Workspace
              </Link>
            </div>
          </div>
        </section>

        <section className="landing-features">
          <div style={{ marginBottom: 22 }}>
            <h2 style={{ fontFamily: 'var(--font-display)', fontSize: '1.65rem', marginBottom: 6 }}>
              Designed for calm, structured clarity
            </h2>
            <p style={{ fontSize: '0.96rem' }}>
              Four focused tools that turn difficult choices into clear, auditable comparisons.
            </p>
          </div>

          <div className="grid-2">
            {FEATURES.map((feature) => {
              const Icon = feature.icon;
              return (
                <article key={feature.title} className="dm-card" style={{ padding: 26 }}>
                  <div
                    style={{
                      width: 40,
                      height: 40,
                      borderRadius: '10px',
                      backgroundColor: 'var(--bg-peach-soft)',
                      border: '1px solid var(--border-subtle)',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      marginBottom: 14,
                    }}
                  >
                    <Icon size={20} color="#A95F46" />
                  </div>
                  <h3 style={{ fontFamily: 'var(--font-display)', fontSize: '1.2rem', marginBottom: 8 }}>
                    {feature.title}
                  </h3>
                  <p style={{ fontSize: '0.92rem', lineHeight: 1.6 }}>{feature.description}</p>
                </article>
              );
            })}
          </div>
        </section>
      </main>

      <footer className="landing-footer">
        <div
          style={{
            maxWidth: 1160,
            margin: '0 auto',
            display: 'flex',
            flexWrap: 'wrap',
            justifyContent: 'space-between',
            alignItems: 'center',
            gap: 12,
            fontSize: '0.85rem',
            color: 'var(--cocoa-muted)',
          }}
        >
          <div>
            <strong style={{ color: 'var(--cocoa)', fontFamily: 'var(--font-display)' }}>DecideMate</strong> — Think
            clearly. Choose confidently.
          </div>
          <div>Deterministic Weighted Scoring • Built with MERN</div>
        </div>
      </footer>
    </div>
  );
}
