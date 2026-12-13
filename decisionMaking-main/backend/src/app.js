const express = require('express');
const cors = require('cors');
const authRoutes = require('./routes/auth');
const decisionRoutes = require('./routes/decisions');

function createApp() {
  const app = express();

  const allowedOrigin = process.env.CLIENT_ORIGIN || 'http://localhost:5173';
  app.use(
    cors({
      origin: allowedOrigin,
      credentials: true,
    })
  );
  app.use(express.json({ limit: '1mb' }));

  app.get('/api/health', (req, res) => {
    res.json({
      status: 'ok',
      service: 'DecideMate API',
      methodology: 'Deterministic MCDA (WSM, TOPSIS, WPM, Pareto)',
      aiIntegrated: false,
    });
  });

  app.use('/api/auth', authRoutes);
  app.use('/api/decisions', decisionRoutes);

  app.use((req, res) => {
    res.status(404).json({ error: 'Endpoint not found.' });
  });

  app.use((err, req, res, next) => {
    console.error(err);
    res.status(500).json({ error: 'Internal server error.' });
  });

  return app;
}

module.exports = { createApp };
