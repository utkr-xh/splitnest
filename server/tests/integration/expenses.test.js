const { app, request, useTestDatabase, registerUser, createGroupWith, balancesOf } = require('../helpers/testApp');
const Expense = require('../../src/models/Expense');

useTestDatabase();

async function setup() {
  const a = await registerUser('Aisha');
  const b = await registerUser('Bilal');
  const c = await registerUser('Chitra');
  const group = await createGroupWith(a, [b, c]);
  return { a, b, c, group, url: `/api/groups/${group._id}/expenses` };
}

const sumOf = (map) => [...map.values()].reduce((s, v) => s + v, 0);

describe('W3 · expenses', () => {
  it('adds an equal expense, stores exact splits, and updates balances', async () => {
    const { a, b, c, url, group } = await setup();

    const res = await request(app)
      .post(url)
      .set('Authorization', a.auth)
      .send({
        description: 'Groceries',
        amountPaise: 10000,
        paidBy: a.user._id,
        category: 'groceries',
        splitType: 'equal',
        splits: [{ user: a.user._id }, { user: b.user._id }, { user: c.user._id }],
      });

    expect(res.status).toBe(201);
    expect(res.body.data.paidBy.name).toBe('Aisha');
    expect(res.body.data.splits.map((s) => s.amountPaise)).toEqual([3334, 3333, 3333]);

    // Database: one document with the computed splits.
    const stored = await Expense.findById(res.body.data._id);
    expect(stored.splits.reduce((s, x) => s + x.amountPaise, 0)).toBe(10000);
    expect(String(stored.createdBy)).toBe(a.user._id);

    const balances = await balancesOf(group._id, a);
    expect(balances.get(a.user._id)).toBe(10000 - 3334);
    expect(balances.get(b.user._id)).toBe(-3333);
    expect(balances.get(c.user._id)).toBe(-3333);
    expect(sumOf(balances)).toBe(0);
  });

  it('computes a shares split on the server, ignoring client amounts', async () => {
    const { a, b, url } = await setup();
    const res = await request(app)
      .post(url)
      .set('Authorization', a.auth)
      .send({
        description: 'Electricity',
        amountPaise: 300000,
        paidBy: b.user._id,
        splitType: 'shares',
        splits: [
          { user: a.user._id, shares: 2, amountPaise: 1 },
          { user: b.user._id, shares: 1, amountPaise: 1 },
        ],
      });
    expect(res.status).toBe(201);
    expect(res.body.data.splits.map((s) => s.amountPaise)).toEqual([200000, 100000]);
  });

  it('rejects an exact split that does not add up, and writes nothing', async () => {
    const { a, b, url } = await setup();
    const res = await request(app)
      .post(url)
      .set('Authorization', a.auth)
      .send({
        description: 'Wifi',
        amountPaise: 99900,
        paidBy: a.user._id,
        splitType: 'exact',
        splits: [
          { user: a.user._id, amountPaise: 50000 },
          { user: b.user._id, amountPaise: 40000 },
        ],
      });
    expect(res.status).toBe(422);
    expect(res.body.error.code).toBe('VALIDATION_ERROR');
    expect(res.body.error.details[0].message).toContain('₹999.00');
    expect(await Expense.countDocuments()).toBe(0);
  });

  it.each([
    ['a zero amount', { amountPaise: 0 }, 'amountPaise'],
    ['a fractional amount', { amountPaise: 10.5 }, 'amountPaise'],
    ['an empty description', { description: '   ' }, 'description'],
    ['an unknown category', { category: 'crypto' }, 'category'],
    ['no participants', { splits: [] }, 'splits'],
  ])('rejects %s', async (_label, override, field) => {
    const { a, url } = await setup();
    const res = await request(app)
      .post(url)
      .set('Authorization', a.auth)
      .send({ description: 'Thing', amountPaise: 1000, paidBy: a.user._id, splitType: 'equal', splits: [{ user: a.user._id }], ...override });
    expect(res.status).toBe(422);
    expect(res.body.error.details.map((d) => d.field)).toContain(field);
  });

  it('rejects duplicate people and people outside the group', async () => {
    const { a, url } = await setup();
    const outsider = await registerUser('Outsider');

    const duplicate = await request(app)
      .post(url)
      .set('Authorization', a.auth)
      .send({ description: 'X', amountPaise: 1000, paidBy: a.user._id, splitType: 'equal', splits: [{ user: a.user._id }, { user: a.user._id }] });
    expect(duplicate.status).toBe(422);

    const notMember = await request(app)
      .post(url)
      .set('Authorization', a.auth)
      .send({ description: 'X', amountPaise: 1000, paidBy: a.user._id, splitType: 'equal', splits: [{ user: outsider.user._id }] });
    expect(notMember.status).toBe(422);

    const payerNotMember = await request(app)
      .post(url)
      .set('Authorization', a.auth)
      .send({ description: 'X', amountPaise: 1000, paidBy: outsider.user._id, splitType: 'equal', splits: [{ user: a.user._id }] });
    expect(payerNotMember.status).toBe(422);
    expect(await Expense.countDocuments()).toBe(0);
  });

  it('edits an expense (re-splitting) and deletes it, recomputing balances', async () => {
    const { a, b, c, url, group } = await setup();
    const created = await request(app)
      .post(url)
      .set('Authorization', a.auth)
      .send({ description: 'Dinner', amountPaise: 3000, paidBy: a.user._id, splitType: 'equal', splits: [{ user: a.user._id }, { user: b.user._id }, { user: c.user._id }] });
    const id = created.body.data._id;

    // Only the amount changes -> same 3 people, new equal split.
    const edited = await request(app).patch(`/api/expenses/${id}`).set('Authorization', a.auth).send({ amountPaise: 6000 });
    expect(edited.status).toBe(200);
    expect(edited.body.data.splits.map((s) => s.amountPaise)).toEqual([2000, 2000, 2000]);
    expect((await balancesOf(group._id, a)).get(b.user._id)).toBe(-2000);

    const removed = await request(app).delete(`/api/expenses/${id}`).set('Authorization', a.auth);
    expect(removed.status).toBe(204);
    expect(await Expense.countDocuments()).toBe(0);
    expect([...(await balancesOf(group._id, a)).values()].every((v) => v === 0)).toBe(true);
  });

  it('rejects an edit that breaks the split (switch to exact without amounts)', async () => {
    const { a, b, url } = await setup();
    const created = await request(app)
      .post(url)
      .set('Authorization', a.auth)
      .send({ description: 'Taxi', amountPaise: 1000, paidBy: a.user._id, splitType: 'equal', splits: [{ user: a.user._id }, { user: b.user._id }] });
    const res = await request(app)
      .patch(`/api/expenses/${created.body.data._id}`)
      .set('Authorization', a.auth)
      .send({ splitType: 'exact', splits: [{ user: a.user._id, amountPaise: 100 }, { user: b.user._id, amountPaise: 100 }] });
    expect(res.status).toBe(422);
    expect((await Expense.findById(created.body.data._id)).splitType).toBe('equal');
  });

  it('only lets the creator or payer edit/delete; other members get 403, outsiders 403', async () => {
    const { a, b, c, url } = await setup();
    const outsider = await registerUser('Outsider');
    const created = await request(app)
      .post(url)
      .set('Authorization', a.auth)
      .send({ description: 'Movie', amountPaise: 900, paidBy: b.user._id, splitType: 'equal', splits: [{ user: a.user._id }, { user: b.user._id }, { user: c.user._id }] });
    const id = created.body.data._id;

    expect((await request(app).patch(`/api/expenses/${id}`).set('Authorization', c.auth).send({ description: 'Hacked' })).status).toBe(403);
    expect((await request(app).delete(`/api/expenses/${id}`).set('Authorization', c.auth)).status).toBe(403);
    expect((await request(app).get(`/api/expenses/${id}`).set('Authorization', outsider.auth)).status).toBe(403);
    expect((await request(app).get(`/api/expenses/${id}`).set('Authorization', c.auth)).status).toBe(200);

    // The payer (b), who did not create it, may edit.
    expect((await request(app).patch(`/api/expenses/${id}`).set('Authorization', b.auth).send({ description: 'Movie night' })).status).toBe(200);
    expect((await Expense.findById(id)).description).toBe('Movie night');
  });

  it('lists expenses newest first and filters by category', async () => {
    const { a, url } = await setup();
    const base = { amountPaise: 1000, paidBy: a.user._id, splitType: 'equal', splits: [{ user: a.user._id }] };
    await request(app).post(url).set('Authorization', a.auth).send({ ...base, description: 'Old', category: 'food', date: '2026-01-01' });
    await request(app).post(url).set('Authorization', a.auth).send({ ...base, description: 'New', category: 'travel', date: '2026-02-01' });

    const all = await request(app).get(url).set('Authorization', a.auth);
    expect(all.body.data.map((e) => e.description)).toEqual(['New', 'Old']);

    const food = await request(app).get(`${url}?category=food`).set('Authorization', a.auth);
    expect(food.body.data.map((e) => e.description)).toEqual(['Old']);

    const badFilter = await request(app).get(`${url}?category=nope`).set('Authorization', a.auth);
    expect(badFilter.status).toBe(422);
  });

  it('returns 404 for a missing expense', async () => {
    const { a } = await setup();
    const res = await request(app).get('/api/expenses/0123456789abcdef01234567').set('Authorization', a.auth);
    expect(res.status).toBe(404);
  });
});
