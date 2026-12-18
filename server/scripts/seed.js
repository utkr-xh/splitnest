/* Seed a real MongoDB (from MONGO_URI) with demo data. Usage: npm run seed */
const env = require('../src/config/env');
const { connectDB, disconnectDB } = require('../src/config/db');
const { seedDemoData, DEMO_LOGIN } = require('../src/seed/seedData');

(async () => {
  if (!env.MONGO_URI) {
    console.error('MONGO_URI is not set. Copy .env.example to .env first.');
    process.exit(1);
  }
  await connectDB({ uri: env.MONGO_URI, useMemory: false });
  await seedDemoData();
  console.log(`Seeded demo data. Log in with ${DEMO_LOGIN.email} / ${DEMO_LOGIN.password}`);
  await disconnectDB();
})().catch(async (err) => {
  console.error('Seeding failed:', err);
  await disconnectDB();
  process.exit(1);
});
