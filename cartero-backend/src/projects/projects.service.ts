import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { acquireTransactionAdvisoryLock } from 'src/common/helpers/advisory-lock.helper';
import { belongsToInstallmentSeries } from 'src/common/helpers/installment.helper';
import { PrismaService } from 'src/prisma/prisma.service';
import {
  describeProjectMovement,
  groupProjectTransactions,
  isProjectRecovery,
  projectMovementKey,
  projectTransactionSelect,
  summarizeProject,
} from './project-summary';

const projectSelect = { id: true, name: true } satisfies Prisma.ProjectSelect;

const eligibleMovement = {
  paymentDebt: { is: null },
  paymentReceivable: { is: null },
  personSettlementGroupId: null,
  OR: [
    { type: { in: ['CREDIT_CARD', 'DEBIT_CARD', 'PIX', 'BOLETO'] } },
    { type: { in: ['INCOME', 'PRODUCT_SALE'] }, installmentIndex: null },
  ],
} satisfies Prisma.TransactionWhereInput;

@Injectable()
export class ProjectsService {
  constructor(private readonly prisma: PrismaService) {}

  list(userId: string) {
    return this.prisma.project.findMany({
      where: { userId },
      select: projectSelect,
      orderBy: { createdAt: 'desc' },
    });
  }

  async create(userId: string, name: string) {
    try {
      return await this.prisma.project.create({
        data: { userId, name },
        select: projectSelect,
      });
    } catch (error) {
      this.throwNameConflict(error);
    }
  }

  async rename(userId: string, id: string, name: string) {
    try {
      return await this.prisma.project.update({
        where: { id, userId },
        data: { name },
        select: projectSelect,
      });
    } catch (error) {
      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === 'P2025'
      ) {
        throw new NotFoundException('Projeto não encontrado.');
      }
      this.throwNameConflict(error);
    }
  }

  private throwNameConflict(error: unknown): never {
    if (
      error instanceof Prisma.PrismaClientKnownRequestError &&
      error.code === 'P2002'
    ) {
      throw new ConflictException('Já existe um projeto com esse nome.');
    }
    throw error;
  }

  private async findProject(
    tx: Prisma.TransactionClient,
    userId: string,
    id: string,
  ) {
    const project = await tx.project.findUnique({
      where: { id, userId },
      select: projectSelect,
    });
    if (!project) throw new NotFoundException('Projeto não encontrado.');
    return project;
  }

  async get(userId: string, id: string) {
    const project = await this.findProject(this.prisma, userId, id);
    const transactions = await this.prisma.transaction.findMany({
      where: {
        ...eligibleMovement,
        userId,
        projectEntry: { projectId: project.id },
      },
      select: projectTransactionSelect,
      orderBy: [{ date: 'desc' }, { createdAt: 'desc' }, { id: 'desc' }],
    });
    return { ...project, ...summarizeProject(transactions) };
  }

  async candidates(
    userId: string,
    id: string,
    search?: string,
    kind?: 'recovery',
  ) {
    await this.findProject(this.prisma, userId, id);
    const where = { ...eligibleMovement, userId, projectEntry: { is: null } };
    const recent = await this.prisma.transaction.findMany({
      where: {
        ...where,
        type:
          kind === 'recovery' ? { in: ['INCOME', 'PRODUCT_SALE'] } : undefined,
        title: search ? { contains: search, mode: 'insensitive' } : undefined,
      },
      select: projectTransactionSelect,
      orderBy: [{ date: 'desc' }, { installmentIndex: 'asc' }, { id: 'asc' }],
      take: 100,
    });
    const groups = groupProjectTransactions(recent);
    const candidates = Array.from(groups).slice(0, 25);
    const seriesKeys = candidates
      .filter(([, group]) => belongsToInstallmentSeries(group[0]))
      .map(([key]) => key);
    const installments = seriesKeys.length
      ? groupProjectTransactions(
          await this.prisma.transaction.findMany({
            where: {
              ...where,
              AND: [
                {
                  OR: [
                    { id: { in: seriesKeys } },
                    { parentId: { in: seriesKeys } },
                  ],
                },
              ],
            },
            select: projectTransactionSelect,
          }),
        )
      : new Map<string, typeof recent>();
    return candidates.map(([key, group]) => {
      const movement = describeProjectMovement(installments.get(key) ?? group);
      return { ...movement, amount: movement.amount.toNumber() };
    });
  }

  private async getMovement(
    tx: Prisma.TransactionClient,
    userId: string,
    id: string,
  ) {
    const transaction = await tx.transaction.findFirst({
      where: { ...eligibleMovement, id, userId },
      select: projectTransactionSelect,
    });
    if (!transaction) return null;
    const key = projectMovementKey(transaction);
    const installments = belongsToInstallmentSeries(transaction)
      ? await tx.transaction.findMany({
          where: {
            ...eligibleMovement,
            userId,
            AND: [{ OR: [{ id: key }, { parentId: key }] }],
          },
          select: projectTransactionSelect,
        })
      : [transaction];
    return { transaction, key, installments };
  }

  async getAssignment(userId: string, id: string) {
    const movement = await this.getMovement(this.prisma, userId, id);
    const projectId = movement?.transaction.projectEntry?.projectId ?? null;
    return { available: movement !== null, projectId };
  }

  async assign(
    userId: string,
    id: string,
    assignment: { projectId: string | null; purchaseId?: string | null },
  ) {
    const { projectId, purchaseId } = assignment;
    return this.prisma.$transaction(async (tx) => {
      await acquireTransactionAdvisoryLock(tx, `project-movements:${userId}`);
      if (projectId) await this.findProject(tx, userId, projectId);
      const movement = await this.getMovement(tx, userId, id);
      if (!movement)
        throw new NotFoundException('Lançamento indisponível para projetos.');

      const { transaction, installments, key } = movement;
      const recovery = isProjectRecovery(transaction);
      const previousProjectId = transaction.projectEntry?.projectId;
      let purchaseKey =
        previousProjectId === projectId
          ? transaction.projectEntry?.appliedToPurchaseGroup
          : null;
      if (purchaseId !== undefined) purchaseKey = null;
      if (purchaseId) {
        const purchase = await this.getMovement(tx, userId, purchaseId);
        if (
          !projectId ||
          !recovery ||
          (previousProjectId && previousProjectId !== projectId) ||
          !purchase ||
          isProjectRecovery(purchase.transaction) ||
          purchase.transaction.isRefund ||
          purchase.transaction.projectEntry?.projectId !== projectId
        ) {
          throw new BadRequestException(
            'Escolha uma compra do mesmo projeto para abater a venda.',
          );
        }
        purchaseKey = purchase.key;
      }

      if (!recovery) {
        const oldProjectIds = installments.flatMap(({ projectEntry }) =>
          projectEntry && projectEntry.projectId !== projectId
            ? [projectEntry.projectId]
            : [],
        );
        if (oldProjectIds.length) {
          await tx.projectEntry.updateMany({
            where: {
              projectId: { in: oldProjectIds },
              appliedToPurchaseGroup: key,
            },
            data: { appliedToPurchaseGroup: null },
          });
        }
      }

      const ids = installments.map((entry) => entry.id);
      await tx.projectEntry.deleteMany({
        where: { transactionId: { in: ids } },
      });
      if (projectId) {
        await tx.projectEntry.createMany({
          data: ids.map((transactionId) => ({
            transactionId,
            projectId,
            appliedToPurchaseGroup: purchaseKey,
          })),
        });
      }
      return { available: true, projectId };
    });
  }
}
