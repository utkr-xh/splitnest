const { app, request, useTestDatabase, registerUser, createGroupWith } = require('../helpers/testApp');
const Group = require('../../src/models/Group');

useTestDatabase();

describe('W2 · groups', () => {
  it('creates a group with a join code and lets another user join', async () => {
    const owner = await registerUser('Owner');
    const friend = await registerUser('Friend');

    const created = await request(app)
      .post('/api/groups')
      .set('Authorization', owner.auth)
      .send({ name: 'Flat 204', emoji: '🏠' });
    expect(created.status).toBe(201);
    expect(created.body.data.joinCode).toMatch(/^[A-Z2-9]{6}$/);
    expect(created.body.data.currency).toBe('INR');

    const joined = await request(app)
      .post('/api/groups/join')
      .set('Authorization', friend.auth)
      .send({ joinCode: created.body.data.joinCode.toLowerCase() }); // codes are case-insensitive
    expect(joined.status).toBe(200);
    expect(joined.body.data.members.map((m) => m.name).sort()).toEqual(['Friend', 'Owner']);

    // Database: membership was persisted.
    const stored = await Group.findById(created.body.data._id);
    expect(stored.members.map(String)).toContain(friend.user._id);

    const list = await request(app).get('/api/groups').set('Authorization', friend.auth);
    expect(list.body.data).toHaveLength(1);
    expect(list.body.data[0]).toMatchObject({ name: 'Flat 204', memberCount: 2, myBalancePaise: 0 });
  });

  it('returns 404 for an unknown join code and 409 when already a member', async () => {
    const owner = await registerUser();
    const group = await createGroupWith(owner);

    const unknown = await request(app).post('/api/groups/join').set('Authorization', owner.auth).send({ joinCode: 'ZZZZZZ' });
    expect(unknown.status).toBe(404);

    const again = await request(app).post('/api/groups/join').set('Authorization', owner.auth).send({ joinCode: group.joinCode });
    expect(again.status).toBe(409);
  });

  it('forbids non-members from every group route', async () => {
    const owner = await registerUser();
    const outsider = await registerUser('Outsider');
    const group = await createGroupWith(owner);

    const routes = [
      ['get', `/api/groups/${group._id}`],
      ['patch', `/api/groups/${group._id}`],
      ['get', `/api/groups/${group._id}/expenses`],
      ['post', `/api/groups/${group._id}/expenses`],
      ['get', `/api/groups/${group._id}/balances`],
      ['get', `/api/groups/${group._id}/settlements/suggest`],
      ['post', `/api/groups/${group._id}/settlements`],
      ['get', `/api/groups/${group._id}/activity`],
      ['delete', `/api/groups/${group._id}/leave`],
    ];
    for (const [method, url] of routes) {
      const res = await request(app)[method](url).set('Authorization', outsider.auth).send({ name: 'Hacked' });
      expect({ url, method, status: res.status }).toEqual({ url, method, status: 403 });
    }
    expect((await Group.findById(group._id)).name).toBe('Flat 204');
  });

  it('returns 422 for a malformed group id and 404 for a missing group', async () => {
    const owner = await registerUser();
    const bad = await request(app).get('/api/groups/not-an-id').set('Authorization', owner.auth);
    expect(bad.status).toBe(422);
    expect(bad.body.error.details[0].field).toBe('id');

    const missing = await request(app).get('/api/groups/0123456789abcdef01234567').set('Authorization', owner.auth);
    expect(missing.status).toBe(404);
  });

  it('renames a group', async () => {
    const owner = await registerUser();
    const group = await createGroupWith(owner);
    const res = await request(app).patch(`/api/groups/${group._id}`).set('Authorization', owner.auth).send({ name: 'Flat 205' });
    expect(res.status).toBe(200);
    expect((await Group.findById(group._id)).name).toBe('Flat 205');
  });
});
