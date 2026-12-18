const bcrypt = require('bcryptjs');
const User = require('../models/User');
const Group = require('../models/Group');
const Expense = require('../models/Expense');
const Settlement = require('../models/Settlement');
const { computeSplits } = require('../utils/splitCalculator');
const { BCRYPT_ROUNDS } = require('../services/auth.service');

const DEMO_LOGIN = { email: 'demo@splitnest.app', password: 'demo1234' };

const daysAgo = (n) => new Date(Date.now() - n * 24 * 60 * 60 * 1000);
const rupees = (value) => Math.round(value * 100);

/** Wipe the database and load a realistic demo: two groups, several split types, one settlement. */
async function seedDemoData() {
  await Promise.all([User.deleteMany({}), Group.deleteMany({}), Expense.deleteMany({}), Settlement.deleteMany({})]);

  const passwordHash = await bcrypt.hash(DEMO_LOGIN.password, BCRYPT_ROUNDS);
  const [utkarsh, rohan, aisha, kabir] = await User.create([
    { name: 'Utkarsh', email: DEMO_LOGIN.email, passwordHash },
    { name: 'Rohan', email: 'rohan@splitnest.app', passwordHash },
    { name: 'Aisha', email: 'aisha@splitnest.app', passwordHash },
    { name: 'Kabir', email: 'kabir@splitnest.app', passwordHash },
  ]);

  const flat = await Group.create({
    name: 'Flat 204',
    emoji: '🏠',
    joinCode: 'FLAT24',
    members: [utkarsh._id, rohan._id, aisha._id, kabir._id],
    createdBy: utkarsh._id,
  });
  const trip = await Group.create({
    name: "Goa Trip '26",
    emoji: '✈️',
    joinCode: 'GOA26X',
    members: [utkarsh._id, rohan._id, kabir._id],
    createdBy: rohan._id,
  });

  const everyone = [utkarsh, rohan, aisha, kabir].map((u) => ({ user: String(u._id) }));
  const tripPeople = [utkarsh, rohan, kabir].map((u) => ({ user: String(u._id) }));

  const expense = (group, createdBy, { description, amount, paidBy, category, splitType, splits, date }) => {
    const amountPaise = rupees(amount);
    return {
      group: group._id,
      description,
      amountPaise,
      paidBy: paidBy._id,
      category,
      splitType,
      splits: computeSplits(splitType, amountPaise, splits),
      date,
      createdBy: createdBy._id,
    };
  };

  await Expense.create([
    expense(flat, utkarsh, { description: 'BigBasket groceries', amount: 3240, paidBy: utkarsh, category: 'groceries', splitType: 'equal', splits: everyone, date: daysAgo(2) }),
    expense(flat, rohan, {
      description: 'Electricity bill — Dec',
      amount: 4100,
      paidBy: rohan,
      category: 'utilities',
      splitType: 'shares',
      splits: [
        { user: String(utkarsh._id), shares: 2 },
        { user: String(rohan._id), shares: 1 },
        { user: String(aisha._id), shares: 1 },
        { user: String(kabir._id), shares: 1 },
      ],
      date: daysAgo(4),
    }),
    expense(flat, aisha, { description: 'Wi-Fi (Dec)', amount: 999, paidBy: aisha, category: 'utilities', splitType: 'equal', splits: everyone, date: daysAgo(8) }),
    expense(flat, utkarsh, {
      description: 'Maid salary',
      amount: 6000,
      paidBy: utkarsh,
      category: 'rent',
      splitType: 'exact',
      splits: [
        { user: String(utkarsh._id), amountPaise: rupees(1500) },
        { user: String(rohan._id), amountPaise: rupees(1500) },
        { user: String(aisha._id), amountPaise: rupees(1000) },
        { user: String(kabir._id), amountPaise: rupees(2000) },
      ],
      date: daysAgo(13),
    }),
    expense(flat, kabir, { description: 'Friday pizza night', amount: 1460, paidBy: kabir, category: 'food', splitType: 'equal', splits: everyone, date: daysAgo(6) }),
    expense(trip, rohan, { description: 'Villa booking', amount: 18000, paidBy: rohan, category: 'travel', splitType: 'equal', splits: tripPeople, date: daysAgo(20) }),
    expense(trip, utkarsh, { description: 'Scooter rentals', amount: 2400, paidBy: utkarsh, category: 'travel', splitType: 'equal', splits: tripPeople, date: daysAgo(19) }),
    expense(trip, kabir, { description: 'Beach shack dinner', amount: 3150, paidBy: kabir, category: 'food', splitType: 'equal', splits: tripPeople, date: daysAgo(18) }),
  ]);

  await Settlement.create({
    group: flat._id,
    from: aisha._id,
    to: rohan._id,
    amountPaise: rupees(500),
    date: daysAgo(3),
    createdBy: aisha._id,
  });

  return { users: { utkarsh, rohan, aisha, kabir }, groups: { flat, trip } };
}

module.exports = { seedDemoData, DEMO_LOGIN };
