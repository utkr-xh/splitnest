const mongoose = require('mongoose');

let memoryServer = null;

/**
 * Connect to MongoDB. When `useMemory` is true an ephemeral in-memory server is
 * started (mongodb-memory-server, a dev dependency) so the app runs with zero setup.
 * @returns {Promise<{ uri: string, inMemory: boolean }>}
 */
async function connectDB({ uri, useMemory }) {
  let connectionUri = uri;

  if (useMemory) {
    // Required lazily so production installs without devDependencies still work.
    const { MongoMemoryServer } = require('mongodb-memory-server');
    memoryServer = await MongoMemoryServer.create();
    connectionUri = memoryServer.getUri('splitnest');
  }

  await mongoose.connect(connectionUri);
  return { uri: connectionUri, inMemory: Boolean(useMemory) };
}

async function disconnectDB() {
  await mongoose.disconnect();
  if (memoryServer) {
    await memoryServer.stop();
    memoryServer = null;
  }
}

module.exports = { connectDB, disconnectDB };
