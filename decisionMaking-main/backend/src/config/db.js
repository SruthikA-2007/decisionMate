const mongoose = require('mongoose');

let memoryServerInstance = null;

/**
 * Connect to MongoDB using MONGODB_URI.
 * In development/test, if DEV_IN_MEMORY_DB=true (or explicitly requested),
 * falls back to an ephemeral in-memory MongoDB server when local mongod is absent.
 */
async function connectDatabase() {
  const uri = process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017/decidemate';
  const useMemoryFallback = process.env.DEV_IN_MEMORY_DB === 'true';

  if (useMemoryFallback) {
    const { MongoMemoryServer } = require('mongodb-memory-server');
    memoryServerInstance = await MongoMemoryServer.create();
    const memUri = memoryServerInstance.getUri();
    await mongoose.connect(memUri);
    return { mode: 'memory', uri: memUri };
  }

  try {
    await mongoose.connect(uri, { serverSelectionTimeoutMS: 5000 });
    return { mode: 'mongodb', uri };
  } catch (err) {
    if (process.env.ALLOW_MEMORY_FALLBACK === 'true') {
      const { MongoMemoryServer } = require('mongodb-memory-server');
      memoryServerInstance = await MongoMemoryServer.create();
      const memUri = memoryServerInstance.getUri();
      await mongoose.connect(memUri);
      return { mode: 'memory-fallback', uri: memUri };
    }
    throw err;
  }
}

async function disconnectDatabase() {
  await mongoose.disconnect();
  if (memoryServerInstance) {
    await memoryServerInstance.stop();
    memoryServerInstance = null;
  }
}

module.exports = { connectDatabase, disconnectDatabase };
