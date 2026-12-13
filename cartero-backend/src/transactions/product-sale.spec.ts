import { ConflictException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import type { EntityValidationService } from 'src/common/entity-validation.service';
import type { PrismaService } from 'src/prisma/prisma.service';
import { describe, expect, it, vi } from 'vitest';
import { TransactionsService } from './transactions.service';

const accountTimeZone = 'America/Sao_Paulo';
const userId = 'user-a';

function harness() {
  const purchase = {
    id: 'purchase',
    userId,
    title: 'Câmera 1/3',
    type: 'CREDIT_CARD',
    amount: new Prisma.Decimal('33.34'),
    date: new Date('2026-01-12T12:00:00Z'),
    parentId: null,
    installmentIndex: 1,
    installmentCount: 3,
  };
  const installments = [
    purchase,
    ...[2, 3].map((index) => ({
      ...purchase,
      id: `part-${index}`,
      parentId: purchase.id,
      installmentIndex: index,
      amount: new Prisma.Decimal('33.33'),
    })),
  ];
  let link:
    | {
        sale: unknown;
        purchase: typeof purchase;
        cost: Prisma.Decimal;
        person: unknown;
        receivables: unknown[];
      }
    | undefined;
  const tx = {
    transaction: {
      findUnique: vi.fn(async () => installments[1]),
      findMany: vi.fn(async () => installments),
      create: vi.fn(
        async ({ data }: { data: Prisma.TransactionUncheckedCreateInput }) => {
          const sale = {
            id: 'sale',
            ...data,
            amount: new Prisma.Decimal(data.amount as number),
          };
          link = {
            sale,
            purchase,
            cost: new Prisma.Decimal(
              (
                data.resaleIncome
                  ?.create as Prisma.ProductSaleUncheckedCreateWithoutSaleInput
              ).cost as Prisma.Decimal,
            ),
            person: null,
            receivables: [],
          };
          return sale;
        },
      ),
    },
    productSale: { findFirst: vi.fn(async () => link) },
    debt: { findFirst: vi.fn(async () => null) },
    bank: { findFirst: vi.fn(async () => ({ id: 'system' })) },
    receivable: {
      createMany: vi.fn(
        async ({ data }: { data: Prisma.ReceivableCreateManyInput[] }) => {
          if (link) link.receivables = data;
        },
      ),
    },
  };
  const prisma = {
    ...tx,
    $transaction: vi.fn(async (callback: (client: typeof tx) => unknown) =>
      callback(tx),
    ),
  };
  const validation = {
    validatePerson: vi.fn(async () => ({ id: 'buyer', name: 'Compradora' })),
    findOrCreateSystemCategory: vi.fn(async () => ({ id: 'resale-category' })),
  };
  const service = new TransactionsService(
    prisma as unknown as PrismaService,
    validation as unknown as EntityValidationService,
  );
  return { service, tx, validation };
}

describe('Revendas vinculadas a compras', () => {
  it('registra uma receita à vista na data da venda pelo custo de toda a série', async () => {
    const { service, tx } = harness();
    const result = await service.registerProductSale(
      'part-2',
      userId,
      {
        amount: 150,
        date: '2026-03-01',
      },
      accountTimeZone,
    );

    expect(tx.transaction.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        type: 'INCOME',
        title: 'Venda de Câmera',
        date: new Date('2026-03-01T12:00:00Z'),
        resaleIncome: {
          create: expect.objectContaining({ purchaseId: 'purchase' }),
        },
      }),
    });
    expect(result?.profit?.toFixed(2)).toBe('50.00');
    expect(tx.receivable.createMany).not.toHaveBeenCalled();
  });

  it('rateia o preço até o último centavo e cria cobranças para a pessoa', async () => {
    const { service, tx, validation } = harness();
    await service.registerProductSale(
      'part-2',
      userId,
      {
        amount: 150.01,
        date: '2026-01-19',
        personId: 'buyer',
        installments: 3,
        firstDueDate: '2026-01-31',
      },
      accountTimeZone,
    );

    expect(validation.validatePerson).toHaveBeenCalledWith('buyer', userId);
    expect(tx.transaction.create.mock.calls[0][0].data.type).toBe(
      'PRODUCT_SALE',
    );
    const charges = tx.receivable.createMany.mock.calls[0][0].data;
    expect(charges.map(({ amount }) => amount)).toEqual([50.01, 50, 50]);
    expect(
      charges.map(({ dueDate }) =>
        new Date(dueDate).toISOString().slice(0, 10),
      ),
    ).toEqual(['2026-01-31', '2026-02-28', '2026-03-31']);
    expect(
      charges.every(
        ({ personId, productSaleId, parentId }) =>
          personId === 'buyer' &&
          productSaleId === 'sale' &&
          parentId === charges[0].id,
      ),
    ).toBe(true);
  });

  it('uma nova tentativa para outra parcela da compra preserva a única venda existente', async () => {
    const { service, tx } = harness();
    const payload = { amount: 100, date: '2026-02-01' };
    await service.registerProductSale(
      'part-2',
      userId,
      payload,
      accountTimeZone,
    );
    await expect(
      service.registerProductSale('part-3', userId, payload, accountTimeZone),
    ).rejects.toBeInstanceOf(ConflictException);
    expect(tx.transaction.create).toHaveBeenCalledOnce();
  });
});
