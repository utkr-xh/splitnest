const { suggestSettlements } = require('../../src/utils/settleUp');

/** Apply transfers to balances and return the resulting nets. */
function applyTransfers(balances, transfers) {
  const nets = new Map(balances.map((b) => [b.user, b.netPaise]));
  for (const t of transfers) {
    nets.set(t.from, nets.get(t.from) + t.amountPaise);
    nets.set(t.to, nets.get(t.to) - t.amountPaise);
  }
  return nets;
}

describe('suggestSettlements', () => {
  it('settles the 4-flatmate example in 3 transfers', () => {
    const balances = [
      { user: 'utkarsh', netPaise: 187000 },
      { user: 'rohan', netPaise: 159000 },
      { user: 'aisha', netPaise: -64000 },
      { user: 'kabir', netPaise: -282000 },
    ];
    expect(suggestSettlements(balances)).toEqual([
      { from: 'kabir', to: 'utkarsh', amountPaise: 187000 },
      { from: 'kabir', to: 'rohan', amountPaise: 95000 },
      { from: 'aisha', to: 'rohan', amountPaise: 64000 },
    ]);
  });

  it('returns nothing when everyone is settled', () => {
    expect(suggestSettlements([{ user: 'a', netPaise: 0 }, { user: 'b', netPaise: 0 }])).toEqual([]);
    expect(suggestSettlements([])).toEqual([]);
  });

  it('handles one creditor and many debtors', () => {
    const transfers = suggestSettlements([
      { user: 'payer', netPaise: 900 },
      { user: 'a', netPaise: -300 },
      { user: 'b', netPaise: -300 },
      { user: 'c', netPaise: -300 },
    ]);
    expect(transfers).toHaveLength(3);
    expect(transfers.every((t) => t.to === 'payer' && t.amountPaise === 300)).toBe(true);
  });

  it('does not mutate its input', () => {
    const balances = [
      { user: 'a', netPaise: 100 },
      { user: 'b', netPaise: -100 },
    ];
    const copy = JSON.parse(JSON.stringify(balances));
    suggestSettlements(balances);
    expect(balances).toEqual(copy);
  });

  it('property: random balances always settle to zero in at most n-1 transfers', () => {
    for (let run = 0; run < 300; run += 1) {
      const n = 2 + Math.floor(Math.random() * 9);
      const balances = Array.from({ length: n - 1 }, (_, i) => ({
        user: `u${i}`,
        netPaise: Math.floor(Math.random() * 200001) - 100000,
      }));
      const rest = -balances.reduce((sum, b) => sum + b.netPaise, 0);
      balances.push({ user: `u${n - 1}`, netPaise: rest });

      const transfers = suggestSettlements(balances);
      expect(transfers.length).toBeLessThanOrEqual(n - 1);
      expect(transfers.every((t) => t.amountPaise > 0 && t.from !== t.to)).toBe(true);
      for (const net of applyTransfers(balances, transfers).values()) {
        expect(net).toBe(0);
      }
    }
  });
});
