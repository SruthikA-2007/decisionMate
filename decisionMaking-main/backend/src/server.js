require('dotenv').config();
const { createApp } = require('./app');
const { connectDatabase } = require('./config/db');

const PORT = Number(process.env.PORT) || 5000;

async function start() {
  try {
    const dbInfo = await connectDatabase();
    const app = createApp();
    app.listen(PORT, () => {
      console.log(`DecideMate API listening on http://localhost:${PORT} (DB mode: ${dbInfo.mode})`);
    });
  } catch (err) {
    console.error('Failed to start DecideMate server:', err.message);
    process.exit(1);
  }
}

start();
