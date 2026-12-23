import { Prisma } from '@prisma/client';
import { belongsToInstallmentSeries } from 'src/common/helpers/installment.helper';

export const projectTransactionSelect = {
  id: true,
  parentId: true,
  installmentIndex: true,
  installmentCount: true,
  title: true,
  date: true,
  type: true,
  amount: true,
  isRefund: true,
  category: { select: { name: true } },
  projectEntry: { select: { projectId: true, appliedToPurchaseGroup: true } },
  resaleIncome: {
    select: { receivables: { select: { amount: true, isPaid: true } } },
  },
} satisfies Prisma.TransactionSelect;

export type ProjectTransaction = Prisma.TransactionGetPayload<{
  select: typeof projectTransactionSelect;
}>;

export function projectMovementKey(transaction: ProjectTransaction) {
  return belongsToInstallmentSeries(transaction)
    ? (transaction.parentId ?? transaction.id)
    : transaction.id;
}

export function isProjectRecovery(transaction: ProjectTransaction) {
  return transaction.type === 'INCOME' || transaction.type === 'PRODUCT_SALE';
}

export function groupProjectTransactions(transactions: ProjectTransaction[]) {
  const groups = new Map<string, ProjectTransaction[]>();
  for (const transaction of transactions) {
    const key = projectMovementKey(transaction);
    const group = groups.get(key);
    if (group) group.push(transaction);
    else groups.set(key, [transaction]);
  }
  for (const group of groups.values()) {
    group.sort((a, b) => (a.installmentIndex ?? 0) - (b.installmentIndex ?? 0));
  }
  return groups;
}

const zero = new Prisma.Decimal(0);

export function describeProjectMovement(group: ProjectTransaction[]) {
  const first = group[0];
  const installment = belongsToInstallmentSeries(first);
  const amount = group.reduce(
    (total, transaction) =>
      transaction.isRefund
        ? total.minus(transaction.amount)
        : total.plus(transaction.amount),
    zero,
  );
  return {
    transactionId: first.id,
    title: installment ? first.title.replace(/ \d+\/\d+$/, '') : first.title,
    date: first.date,
    category: first.category.name,
    installmentCount: installment ? group.length : null,
    amount,
    recovery: isProjectRecovery(first),
    refund: first.isRefund,
  };
}

export function summarizeProject(transactions: ProjectTransaction[]) {
  const purchases = new Map<
    string,
    ReturnType<typeof describeProjectMovement>
  >();
  const recoveries = Array.from(groupProjectTransactions(transactions)).flatMap(
    ([key, group]) => {
      const movement = describeProjectMovement(group);
      if (!movement.recovery) {
        purchases.set(key, movement);
        return [];
      }

      const [sale] = group;
      const received =
        sale.type === 'PRODUCT_SALE'
          ? (sale.resaleIncome?.receivables ?? []).reduce(
              (total, installment) =>
                installment.isPaid ? total.plus(installment.amount) : total,
              zero,
            )
          : movement.amount;
      return [
        {
          ...movement,
          received,
          pending: movement.amount.minus(received),
          purchaseKey: sale.projectEntry?.appliedToPurchaseGroup,
        },
      ];
    },
  );

  const recoveredByPurchase = new Map<string, Prisma.Decimal>();
  let totalSales = zero;
  let received = zero;
  let pending = zero;
  let totalPurchases = zero;
  for (const recovery of recoveries) {
    totalSales = totalSales.plus(recovery.amount);
    received = received.plus(recovery.received);
    pending = pending.plus(recovery.pending);
    if (recovery.purchaseKey) {
      const previous = recoveredByPurchase.get(recovery.purchaseKey) ?? zero;
      recoveredByPurchase.set(
        recovery.purchaseKey,
        previous.plus(recovery.amount),
      );
    }
  }

  const purchaseDetails = Array.from(purchases, ([key, movement]) => {
    totalPurchases = totalPurchases.plus(movement.amount);
    const recovered = recoveredByPurchase.get(key) ?? zero;
    return {
      ...movement,
      amount: movement.amount.toNumber(),
      recovered: recovered.toNumber(),
      netCost: movement.amount.minus(recovered).toNumber(),
    };
  });

  return {
    totals: {
      purchases: totalPurchases.toNumber(),
      sales: totalSales.toNumber(),
      received: received.toNumber(),
      pending: pending.toNumber(),
      netCost: totalPurchases.minus(totalSales).toNumber(),
    },
    purchases: purchaseDetails,
    recoveries: recoveries.map(({ purchaseKey, ...movement }) => ({
      ...movement,
      amount: movement.amount.toNumber(),
      received: movement.received.toNumber(),
      pending: movement.pending.toNumber(),
      appliedToPurchaseId: purchaseKey
        ? (purchases.get(purchaseKey)?.transactionId ?? null)
        : null,
    })),
  };
}
