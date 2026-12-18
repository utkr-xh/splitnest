const { app, request, useTestDatabase, registerUser, createGroupWith, balancesOf } = require('../helpers/testApp');
const Settlement = require('../../src/models/Settlement');
const Group = require('../../src/models/Group');

useTestDatabase();

/** The 4-flatmate scenario from the README: nets +1870 / +1590 / -640 / -2820 (rupees). */
async function flatScenario() {
  const u = await registerUser('Utkarsh');
  const r = await registerUser('Rohan');
  const a = await registerUser('Aisha');
  const k = await registerUser('Kabir');
  const group = await createGroupWith(u, [r, a, k]);
  const url = `/api/groups/${group._id}/expenses`;

  const exact = (paidBy, total, parts) =>
    request(app)
      .post(url)
      .set('Authorization', paidBy.auth)
      .send({
        description: 'Shared cost',
        amountPaise: total,
        paidBy: paidBy.user._id,
        splitType: 'exact',
        splits: parts.map(([member, amountPaise]) => ({ user: member.user._id, amountPaise })),
      });

  // Kabir owes 1870 to Utkarsh's expense, and 1590 + Aisha's 640 are owed to Rohan… expressed as two exact expenses.
  await exact(u, 187000, [[k, 187000]]);
  await exact(r, 159000, [[k, 95000], [a, 64000]]);
  return { u, r, a, k, group };
}

describe('W4 + W5 · balances and settle up', () => {
  it('computes balances that sum to zero', async () => {
    const { u, r, a, k, group } = await flatScenario();
    const balances = await balancesOf(group._id, u);
    expect(balances.get(u.user._id)).toBe(187000);
    expect(balances.get(r.user._id)).toBe(159000);
    expect(balances.get(a.user._id)).toBe(-64000);
    expect(balances.get(k.user._id)).toBe(-282000);
    expect([...balances.values()].reduce((s, v) => s + v, 0)).toBe(0);
  });

  it('suggests 3 transfers, and recording them all settles everyone to zero', async () => {
    const { u, group } = await flatScenario();

    const suggest = await request(app).get(`/api/groups/${group._id}/settlements/suggest`).set('Authorization', u.auth);
    expect(suggest.status).toBe(200);
    expect(suggest.body.data.map((t) => [t.from.name, t.to.name, t.amountPaise])).toEqual([
      ['Kabir', 'Utkarsh', 187000],
      ['Kabir', 'Rohan', 95000],
      ['Aisha', 'Rohan', 64000],
    ]);

    for (const t of suggest.body.data) {
      const res = await request(app)
        .post(`/api/groups/${group._id}/settlements`)
        .set('Authorization', u.auth)
        .send({ from: t.from._id, to: t.to._id, amountPaise: t.amountPaise });
      expect(res.status).toBe(201);
    }

    expect(await Settlement.countDocuments({ group: group._id })).toBe(3);
    const balances = await balancesOf(group._id, u);
    expect([...balances.values()].every((v) => v === 0)).toBe(true);

    const after = await request(app).get(`/api/groups/${group._id}/settlements/suggest`).set('Authorization', u.auth);
    expect(after.body.data).toEqual([]);
  });

  it('rejects overpaying, paying yourself, and paying someone who is not owed', async () => {
    const { u, r, a, k, group } = await flatScenario();
    const url = `/api/groups/${group._id}/settlements`;

    const overpay = await request(app).post(url).set('Authorization', u.auth).send({ from: a.user._id, to: r.user._id, amountPaise: 64001 });
    expect(overpay.status).toBe(422);
    expect(overpay.body.error.details[0].field).toBe('amountPaise');

    const self = await request(app).post(url).set('Authorization', u.auth).send({ from: k.user._id, to: k.user._id, amountPaise: 100 });
    expect(self.status).toBe(422);

    const wrongDirection = await request(app).post(url).set('Authorization', u.auth).send({ from: u.user._id, to: r.user._id, amountPaise: 100 });
    expect(wrongDirection.status).toBe(422);

    const toDebtor = await request(app).post(url).set('Authorization', u.auth).send({ from: k.user._id, to: a.user._id, amountPaise: 100 });
    expect(toDebtor.status).toBe(422);

    expect(await Settlement.countDocuments()).toBe(0);
  });

  it('shows expenses and settlements together in the activity feed', async () => {
    const { u, a, r, group } = await flatScenario();
    await request(app)
      .post(`/api/groups/${group._id}/settlements`)
      .set('Authorization', a.auth)
      .send({ from: a.user._id, to: r.user._id, amountPaise: 64000 });

    const res = await request(app).get(`/api/groups/${group._id}/activity`).set('Authorization', u.auth);
    expect(res.status).toBe(200);
    expect(res.body.data).toHaveLength(3);
    expect(res.body.data[0].type).toBe('settlement');
    expect(res.body.data.filter((item) => item.type === 'expense')).toHaveLength(2);
  });

  it('blocks leaving with a non-zero balance and allows it once settled', async () => {
    const { a, r, group } = await flatScenario();
    const leaveUrl = `/api/groups/${group._id}/leave`;

    const blocked = await request(app).delete(leaveUrl).set('Authorization', a.auth);
    expect(blocked.status).toBe(409);
    expect(blocked.body.error.message).toContain('₹640.00');

    await request(app)
      .post(`/api/groups/${group._id}/settlements`)
      .set('Authorization', a.auth)
      .send({ from: a.user._id, to: r.user._id, amountPaise: 64000 });

    const left = await request(app).delete(leaveUrl).set('Authorization', a.auth);
    expect(left.status).toBe(204);
    const stored = await Group.findById(group._id);
    expect(stored.members.map(String)).not.toContain(a.user._id);
  });

  it('deletes the group when its last member leaves', async () => {
    const solo = await registerUser('Solo');
    const group = await createGroupWith(solo);
    const res = await request(app).delete(`/api/groups/${group._id}/leave`).set('Authorization', solo.auth);
    expect(res.status).toBe(204);
    expect(await Group.findById(group._id)).toBeNull();
  });
});
