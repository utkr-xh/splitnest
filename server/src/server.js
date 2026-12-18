const env = require('./config/env');
const { connectDB, disconnectDB } = require('./config/db');
const createApp = require('./app');

async function start() {
  const { inMemory } = await connectDB({ uri: env.MONGO_URI, useMemory: env.USE_MEMORY_DB });

  if (inMemory) {
    // An in-memory database starts empty, so load the demo data for a ready-to-explore app.
    const { seedDemoData, DEMO_LOGIN } = require('./seed/seedData');
    await seedDemoData();
    console.log('[db] Using in-memory MongoDB (data resets on restart). Set MONGO_URI to persist.');
    console.log(`[db] Demo login: ${DEMO_LOGIN.email} / ${DEMO_LOGIN.password}`);
  } else {
    console.log('[db] Connected to MongoDB');
  }

  const server = createApp().listen(env.PORT, () => {
    console.log(`[api] SplitNest API listening on http://localhost:${env.PORT}/api`);
  });

  const shutdown = async (signal) => {
    console.log(`[api] ${signal} received, shutting down`);
    server.close();
    await disconnectDB();
    process.exit(0);
  };
  process.on('SIGINT', () => shutdown('SIGINT'));
  process.on('SIGTERM', () => shutdown('SIGTERM'));
}

start().catch((err) => {
  console.error('[api] Failed to start:', err);
  process.exit(1);
});
