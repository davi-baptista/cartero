import { Module } from '@nestjs/common';
import { PrismaModule } from './prisma/prisma.module';
import { AuthModule } from './auth/auth.module';
import { ConfigModule } from '@nestjs/config';
import { envSchema } from './env/env';
import { EnvModule } from './env/env.module';
import { UsersModule } from './users/users.module';
import { BanksModule } from './banks/banks.module';
import { CategoriesModule } from './categories/categories.module';
import { TransactionsModule } from './transactions/transactions.module';
import { ScheduleModule } from '@nestjs/schedule';
import { AppScheduler } from './app.scheduler';
import { InvoicesModule } from './invoices/invoices.module';
import { DebtsModule } from './debts/debts.module';
import { ReceivablesModule } from './receivables/receivables.module';
import { PersonsModule } from './persons/persons.module';
import { BudgetModule } from './budget/budget.module';
import { SalaryModule } from './salary/salary.module';
import { HealthModule } from './health/health.module';
import { NotificationsModule } from './notifications/notifications.module';
import { SubscriptionsModule } from './subscriptions/subscriptions.module';
import { CommitmentsModule } from './commitments/commitments.module';
import { RecurringIncomeModule } from './recurring-income/recurring-income.module';
import { RecurringExpenseModule } from './recurring-expense/recurring-expense.module';
import { ObligationsModule } from './obligations/obligations.module';
import { ProjectsModule } from './projects/projects.module';

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      validate: (env) => envSchema.parse(env),
    }),
    PrismaModule,
    EnvModule,
    AuthModule,
    UsersModule,
    BanksModule,
    CategoriesModule,
    TransactionsModule,
    InvoicesModule,
    DebtsModule,
    ReceivablesModule,
    PersonsModule,
    BudgetModule,
    SalaryModule,
    HealthModule,
    NotificationsModule,
    SubscriptionsModule,
    CommitmentsModule,
    RecurringIncomeModule,
    RecurringExpenseModule,
    ObligationsModule,
    ProjectsModule,
    ScheduleModule.forRoot(),
  ],
  providers: [AppScheduler],
})
export class AppModule {}
