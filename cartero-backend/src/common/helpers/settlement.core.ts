import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  NotFoundException,
} from '@nestjs/common';
import { Prisma, TransactionType } from '@prisma/client';
import type { Bank, Debt, Receivable } from '@prisma/client';
import { deleteInvoiceIfEmpty, findOrCreateInvoice } from './invoice.helper';
import { parseDateOnly } from './date-only.helper';
import { financialCivilDay } from './financial-timezone.helper';
import { requireAccountTimeZone } from './timezone.helper';
import { assertNotActivePersonSettlementMember } from './person-settlement.guard';

/**
 * ══════════════════════════════════════════════════════════════════════════
 * Núcleo de quitação — a mesma regra para item individual e para lote
 * ══════════════════════════════════════════════════════════════════════════
 *
 * `PersonsService.settle` reimplementava ~110 linhas de `DebtsService.update`
 * e `ReceivablesService.update`: criava a Transaction de pagamento, resolvia
 * categoria de sistema, calculava fatura, incrementava `totalAmount` e
 * gravava `paymentTransactionId` — tudo com código próprio.
 *
 * Reimplementação não é só duplicação: as duas cópias JÁ tinham divergido.
 * O lote respeitava `paymentDate` e o individual da dívida usava
 * `new Date()`, então quitar a mesma dívida por dois caminhos gravava datas
 * diferentes. E o lote não chamava nenhuma das guardas da Fase 8A.
 *
 * Este módulo é o menor núcleo que os dois lados precisam compartilhar: o que
 * a Transaction de quitação contém, de onde vem o banco, de onde vem a
 * categoria, e como a fatura é afetada. Quem chama continua responsável por
 * escopo (`ONE`/`NEXT`/`ALL`), guardas de edição e transação de banco.
 */

/** Categoria de sistema resolvida pelo chamador (cada domínio tem a sua). */
export interface SettlementCategory {
  id: string;
}

export interface DebtPaymentInput {
  userId: string;
  debt: Pick<Debt, 'id' | 'title' | 'amount'>;
  /** Data do pagamento — a MESMA gravada em `paidAt` e na Transaction. */
  paidAt: Date;
  /** Banco escolhido pelo usuário; obrigatório para dívida. */
  bank: Pick<Bank, 'id' | 'invoiceDueDate' | 'invoiceDueDaysAfterClose'>;
  paymentType: TransactionType;
  category: SettlementCategory;
  timeZone?: string | null;
}

export interface ReceivablePaymentInput {
  userId: string;
  receivable: Pick<Receivable, 'id' | 'title' | 'amount'>;
  paidAt: Date;
  /**
   * Banco onde a receita entra.
   *
   * Recebimento não exige banco do usuário — quando ele não escolhe, o
   * chamador passa o banco de sistema (`findOrCreateSystemBank`).
   */
  bank: Pick<Bank, 'id' | 'invoiceDueDate' | 'invoiceDueDaysAfterClose'>;
  /**
   * Forma escolhida no diálogo. Só decide se o lançamento entra numa fatura;
   * o `type` da Transaction é sempre `INCOME` (ver abaixo).
   */
  paymentType: TransactionType | null;
  category: SettlementCategory;
  timeZone?: string | null;
}

export interface PersonSettlementTransactionInput {
  userId: string;
  groupId: string;
  personId: string;
  personName: string;
  amount: Prisma.Decimal;
  settledAt: Date;
  type: TransactionType;
  bank: Pick<Bank, 'id' | 'invoiceDueDate' | 'invoiceDueDaysAfterClose'>;
  category: SettlementCategory;
  timeZone?: string | null;
}

/** Creates the single net card charge owned by a person settlement group. */
export async function createPersonSettlementTransaction(
  tx: Prisma.TransactionClient,
  input: PersonSettlementTransactionInput,
): Promise<string> {
  let invoiceId: string | null = null;
  if (input.type === TransactionType.CREDIT_CARD) {
    const invoice = await findOrCreateInvoice(
      tx,
      input.userId,
      input.bank.id,
      input.bank.invoiceDueDate,
      input.bank.invoiceDueDaysAfterClose,
      input.settledAt,
      input.timeZone,
    );
    if (invoice.status === 'PAID') {
      throw new ForbiddenException(
        'Não é possível lançar em uma fatura já paga',
      );
    }
    invoiceId = invoice.id;
  }

  const transaction = await tx.transaction.create({
    data: {
      userId: input.userId,
      bankId: input.bank.id,
      categoryId: input.category.id,
      invoiceId,
      personSettlementGroupId: input.groupId,
      personId: input.personId,
      title: `Acerto com ${input.personName}`,
      type: input.type,
      amount: input.amount,
      date: input.settledAt,
    },
  });

  if (invoiceId) {
    await tx.invoice.update({
      where: { id: invoiceId, userId: input.userId },
      data: { totalAmount: { increment: input.amount } },
    });
  }

  return transaction.id;
}

/**
 * Valida os dados de pagamento de uma dívida.
 *
 * Fica aqui — e não em cada serviço — porque a mensagem e a regra têm de ser
 * as mesmas nos dois caminhos. `INCOME` é recusado porque pagar uma dívida é
 * saída de dinheiro; aceitá-lo inverteria o sinal do lançamento.
 */
export function assertDebtPaymentDetails(
  paymentBankId: string | undefined,
  paymentType: TransactionType | undefined,
): asserts paymentType is TransactionType {
  if (!paymentBankId || !paymentType) {
    throw new BadRequestException(
      'Informe o banco e a forma de pagamento para quitar a dívida',
    );
  }
  if (
    paymentType === TransactionType.INCOME ||
    paymentType === TransactionType.INVOICE_PAYMENT ||
    paymentType === TransactionType.PRODUCT_SALE
  ) {
    throw new BadRequestException(
      'A forma de pagamento de uma dívida não pode ser receita',
    );
  }
}

/**
 * Cria a Transaction que comprova o pagamento de uma dívida e devolve seu id.
 *
 * Não grava `paymentTransactionId` na dívida: quem chama já está atualizando
 * a dívida por outros motivos (`isPaid`, `paidAt`) e faz isso num só update.
 */
export async function createDebtPaymentTransaction(
  tx: Prisma.TransactionClient,
  input: DebtPaymentInput,
): Promise<string> {
  const { userId, debt, paidAt, bank, paymentType, category } = input;

  /*
    Pagamento no crédito entra na fatura do banco escolhido.

    A competência sai da data do pagamento, não do vencimento da dívida: o
    dinheiro saiu quando a fatura correspondente fechar.
  */
  let invoiceId: string | null = null;
  if (paymentType === TransactionType.CREDIT_CARD) {
    const invoice = await findOrCreateInvoice(
      tx,
      userId,
      bank.id,
      bank.invoiceDueDate,
      bank.invoiceDueDaysAfterClose,
      paidAt,
      input.timeZone,
    );
    invoiceId = invoice.id;
  }

  const paymentTransaction = await tx.transaction.create({
    data: {
      userId,
      bankId: bank.id,
      categoryId: category.id,
      invoiceId,
      title: debt.title,
      type: paymentType,
      amount: debt.amount,
      date: paidAt,
    },
  });

  if (invoiceId) {
    await tx.invoice.update({
      where: { id: invoiceId, userId },
      data: { totalAmount: { increment: debt.amount } },
    });
  }

  return paymentTransaction.id;
}

/**
 * Cria a Transaction que comprova o recebimento de uma cobrança.
 *
 * `type` é sempre `INCOME`, independente do `paymentType` escolhido. Escolher
 * "cartão de crédito" aqui é um caso de borda legítimo — significa apenas que
 * o valor cai na fatura daquele cartão — mas registrar a entrada como despesa
 * distorceria os totais de receita e gasto do mês.
 */
export async function createReceivablePaymentTransaction(
  tx: Prisma.TransactionClient,
  input: ReceivablePaymentInput,
): Promise<string> {
  const { userId, receivable, paidAt, bank, paymentType, category } = input;

  let invoiceId: string | null = null;
  if (paymentType === TransactionType.CREDIT_CARD) {
    const invoice = await findOrCreateInvoice(
      tx,
      userId,
      bank.id,
      bank.invoiceDueDate,
      bank.invoiceDueDaysAfterClose,
      paidAt,
      input.timeZone,
    );
    invoiceId = invoice.id;
  }

  const paymentTransaction = await tx.transaction.create({
    data: {
      userId,
      bankId: bank.id,
      categoryId: category.id,
      invoiceId,
      title: receivable.title,
      type: TransactionType.INCOME,
      amount: receivable.amount,
      date: paidAt,
    },
  });

  if (invoiceId) {
    await tx.invoice.update({
      where: { id: invoiceId, userId },
      data: { totalAmount: { increment: receivable.amount } },
    });
  }

  return paymentTransaction.id;
}

/**
 * Remove a Transaction de quitação ao desfazer um pagamento.
 *
 * Devolve a fatura ao estado anterior e apaga a fatura que ficou vazia — uma
 * fatura de R$ 0,00 na lista do banco é ruído, não histórico.
 *
 * O `paymentTransactionId` do registro é zerado ANTES do delete: o FK é
 * `ON DELETE SET NULL`, e apagar primeiro faria o banco zerar o vínculo por
 * conta própria, deixando o delete explícito sem alvo.
 */
export async function removeSettlementTransaction(
  tx: Prisma.TransactionClient,
  userId: string,
  paymentTransactionId: string,
): Promise<void> {
  const paymentTransaction = await tx.transaction.findUnique({
    where: { id: paymentTransactionId, userId },
  });

  if (!paymentTransaction) return;

  if (paymentTransaction.invoiceId) {
    const invoice = await tx.invoice.findUnique({
      where: { id: paymentTransaction.invoiceId, userId },
      select: { status: true },
    });
    if (invoice?.status === 'PAID') {
      throw new ForbiddenException(
        'Não é possível desfazer: a transação pertence a uma fatura já paga',
      );
    }
  }

  await tx.transaction.delete({
    where: { id: paymentTransaction.id, userId },
  });

  if (!paymentTransaction.invoiceId) return;

  const invoice = await tx.invoice.update({
    where: { id: paymentTransaction.invoiceId, userId },
    data: { totalAmount: { decrement: paymentTransaction.amount } },
  });

  await deleteInvoiceIfEmpty(tx, userId, invoice);
}

/**
 * Valida a data informada para um acerto e devolve o `Date` civil.
 *
 * ── Por que existe ──
 *
 * `paidAt` significa "quando o dinheiro se moveu de fato", não "quando cliquei
 * em Pago". O usuário regulariza lançamentos antigos, e a data real pode ser
 * meses atrás — o Budget reconstrói o histórico por `paidAt`, então uma data
 * errada faz a obrigação reaparecer como pendência anterior em todos os meses
 * intermediários.
 *
 * ── As duas regras ──
 *
 * Passado é livre: pagar antes do vencimento é normal, e regularizar algo de
 * dezembro em agosto é o caso que motivou tudo isto.
 *
 * Futuro é recusado: registrar hoje um pagamento de amanhã afirma um fato que
 * não aconteceu, e o Budget passaria a reconstruir meses futuros com uma
 * quitação inexistente.
 *
 * A comparação é por dia CIVIL — o servidor roda em UTC, e às 22h de 24/08
 * em Fortaleza já é 25/08 em UTC. Comparar instantes recusaria uma data
 * legítima na virada do dia.
 *
 * `timeZone` (TZ2): `null` preserva a authority LEGADA (`civilDay`,
 * Fortaleza fixo) — o comportamento exato de toda conta criada antes do
 * TZ1/TZ2. Uma conta com `User.timeZone` configurada usa `financialCivilDay`
 * para decidir "hoje" pela timezone real dela, então "pagamento no futuro"
 * passa a significar futuro NA CONTA, não futuro em Fortaleza.
 */
export function resolveSettlementDate(
  value: string | undefined,
  now: Date = new Date(),
  timeZone: string | null | undefined = undefined,
): Date {
  /*
    Sem data explícita, HOJE — mantém funcionando o consumidor que ainda não
    envia o campo. O frontend novo sempre envia.
  */
  if (!value) return now;

  const informada = value.slice(0, 10);
  const hoje = financialCivilDay(
    now,
    requireAccountTimeZone(timeZone, 'settlement account timezone'),
  );

  if (informada > hoje) {
    throw new BadRequestException({
      message: 'A data do pagamento não pode estar no futuro.',
      code: 'SETTLEMENT_DATE_IN_FUTURE',
    });
  }

  return parseDateOnly(informada);
}

/**
 * Corrige a data REAL de um acerto já concluído.
 *
 * ── Por que é uma operação própria ──
 *
 * Item pago tem edição financeira bloqueada (`PAID_DEBT_EDIT_BLOCKED`), e essa
 * proteção deve continuar. Mas corrigir a data não é edição financeira: valor,
 * vencimento, contraparte e categoria seguem intactos — só a dimensão temporal
 * muda, e é justamente ela que estava errada.
 *
 * A alternativa seria desfazer o pagamento e refazê-lo com a data certa. Isso
 * apaga e recria a Transaction-espelho, com risco de perder o vínculo, e
 * exige do usuário dois passos destrutivos para uma correção trivial.
 *
 * ── O que é atualizado ──
 *
 * `paidAt` e, quando existe, a data da Transaction de pagamento — as duas
 * descrevem o mesmo fato e não podem divergir. A Transaction de ORIGEM de um
 * recebível automático (a compra no cartão) nunca é tocada: ela registra
 * quando a compra aconteceu, não quando o acerto foi feito.
 *
 * Item resolvido SEM Transaction vinculada é caso legítimo — a preferência
 * `createExpenseOnDebtPaid` pode estar desligada. A correção segue possível e
 * nenhuma Transaction é inventada.
 */
export async function correctSettlementDate(
  tx: Prisma.TransactionClient,
  input: {
    kind: 'debt' | 'receivable';
    id: string;
    userId: string;
    paidAt: Date;
  },
): Promise<void> {
  const { kind, id, userId, paidAt } = input;

  /*
    `updateMany` com `userId` no `where` resolve ownership e existência numa
    ida só: sem a linha do dono, `count` é 0 e nada foi tocado. Um `findFirst`
    seguido de `update` abriria janela entre a checagem e a escrita.
  */
  const existing =
    kind === 'debt'
      ? await tx.debt.findFirst({
          where: { id, userId },
          select: { isPaid: true, paymentTransactionId: true },
        })
      : await tx.receivable.findFirst({
          where: { id, userId },
          select: { isPaid: true, paymentTransactionId: true },
        });

  if (!existing) {
    throw new NotFoundException({
      message:
        kind === 'debt' ? 'Dívida não encontrada.' : 'Cobrança não encontrada.',
      code: 'SETTLEMENT_RECORD_NOT_FOUND',
    });
  }

  if (!existing.isPaid) {
    /*
      Item aberto não tem data de acerto para corrigir. Gravar `paidAt` sem
      `isPaid` criaria um estado que nenhuma leitura do projeto espera.
    */
    throw new ConflictException({
      message:
        kind === 'debt'
          ? 'Esta dívida ainda não foi paga.'
          : 'Esta cobrança ainda não foi recebida.',
      code: 'SETTLEMENT_NOT_RESOLVED',
    });
  }

  await assertNotActivePersonSettlementMember(tx, kind, id, userId);

  if (kind === 'debt') {
    await tx.debt.update({ where: { id }, data: { paidAt } });
  } else {
    await tx.receivable.update({ where: { id }, data: { paidAt } });
  }

  // A Transaction-espelho descreve o mesmo fato: as datas andam juntas.
  if (existing.paymentTransactionId) {
    await tx.transaction.update({
      where: { id: existing.paymentTransactionId },
      data: { date: paidAt },
    });
  }
}
