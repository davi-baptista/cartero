import { describe, expect, it } from 'vitest';
import { makeTransaction, money } from 'src/common/testing/fixtures';
import { summarizeProject, type ProjectTransaction } from './project-summary';

function movement(fields: Partial<ProjectTransaction>): ProjectTransaction {
  return {
    ...makeTransaction(),
    category: { name: 'Eletrônicos' },
    projectEntry: null,
    resaleIncome: null,
    ...fields,
  };
}

describe('Project summary', () => {
  it('uses the full price of each sale once and keeps its installments separate', () => {
    const project = summarizeProject([
      movement({ id: 'keyboard', amount: money(500) }),
      movement({
        id: 'deferred-sale',
        type: 'PRODUCT_SALE',
        amount: money(250),
        projectEntry: {
          projectId: 'setup',
          appliedToPurchaseGroup: 'keyboard',
        },
        resaleIncome: {
          receivables: [
            { amount: money(125), isPaid: true },
            { amount: money(125), isPaid: false },
          ],
        },
      }),
      movement({ id: 'loose-recovery', type: 'INCOME', amount: money(50) }),
    ]);

    expect(project.totals).toEqual({
      purchases: 500,
      sales: 300,
      received: 175,
      pending: 125,
      netCost: 200,
    });
    expect(project.purchases).toMatchObject([
      { transactionId: 'keyboard', recovered: 250, netCost: 250 },
    ]);
    expect(project.recoveries).toMatchObject([
      { appliedToPurchaseId: 'keyboard', received: 125, pending: 125 },
      { appliedToPurchaseId: null, received: 50, pending: 0 },
    ]);
  });

  it('keeps one purchase and its recovery when the first installment is absent', () => {
    const project = summarizeProject([
      movement({
        id: 'third',
        parentId: 'root',
        installmentIndex: 3,
        installmentCount: 3,
        title: 'Mouse 3/3',
        amount: money(30.02),
      }),
      movement({
        id: 'second',
        parentId: 'root',
        installmentIndex: 2,
        installmentCount: 3,
        title: 'Mouse 2/3',
        amount: money(30.01),
      }),
      movement({
        id: 'sale',
        type: 'INCOME',
        amount: money(25),
        projectEntry: { projectId: 'setup', appliedToPurchaseGroup: 'root' },
      }),
    ]);

    expect(project.purchases).toMatchObject([
      {
        transactionId: 'second',
        title: 'Mouse',
        amount: 60.03,
        recovered: 25,
        netCost: 35.03,
      },
    ]);
    expect(project.recoveries[0].appliedToPurchaseId).toBe('second');
  });
});
