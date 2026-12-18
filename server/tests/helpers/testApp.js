process.env.NODE_ENV = 'test';

const mongoose = require('mongoose');
const request = require('supertest');
const { MongoMemoryServer } = require('mongodb-memory-server');
const createApp = require('../../src/app');

const app = createApp();
let mongo;

/** Call from each integration test file: starts a fresh in-memory MongoDB. */
function useTestDatabase() {
  beforeAll(async () => {
    mongo = await MongoMemoryServer.create();
    await mongoose.connect(mongo.getUri('splitnest-test'));
    await mongoose.connection.syncIndexes(); // unique indexes must exist for 409 tests
  });

  afterEach(async () => {
    const collections = await mongoose.connection.db.collections();
    await Promise.all(collections.map((collection) => collection.deleteMany({})));
  });

  afterAll(async () => {
    await mongoose.disconnect();
    await mongo.stop();
  });
}

let counter = 0;

/** Register a user and return { user, token, auth } where auth is the header value. */
async function registerUser(name = 'Test User') {
  counter += 1;
  const res = await request(app)
    .post('/api/auth/register')
    .send({ name, email: `user${counter}-${Date.now()}@test.dev`, password: 'password123' });
  if (res.status !== 201) throw new Error(`register failed: ${JSON.stringify(res.body)}`);
  const { user, token } = res.body.data;
  return { user, token, auth: `Bearer ${token}` };
}

/** Create a group owned by `owner`, and have every other user join it. */
async function createGroupWith(owner, others = [], name = 'Flat 204') {
  const res = await request(app).post('/api/groups').set('Authorization', owner.auth).send({ name });
  if (res.status !== 201) throw new Error(`create group failed: ${JSON.stringify(res.body)}`);
  const group = res.body.data;
  for (const member of others) {
    const join = await request(app)
      .post('/api/groups/join')
      .set('Authorization', member.auth)
      .send({ joinCode: group.joinCode });
    if (join.status !== 200) throw new Error(`join failed: ${JSON.stringify(join.body)}`);
  }
  return group;
}

/** Map of userId -> netPaise for a group. */
async function balancesOf(groupId, member) {
  const res = await request(app).get(`/api/groups/${groupId}/balances`).set('Authorization', member.auth);
  return new Map(res.body.data.map((b) => [b.user._id, b.netPaise]));
}

module.exports = { app, request, useTestDatabase, registerUser, createGroupWith, balancesOf };
