export enum BudgetV2PeriodPreset {
  MONTH = 'MONTH',
  NEXT_MONTH = 'NEXT_MONTH',
  THIS_MONTH = 'THIS_MONTH',
  LAST_MONTH = 'LAST_MONTH',
  ALL_TIME = 'ALL_TIME',
}

export interface BudgetV2Period {
  preset: BudgetV2PeriodPreset;
  /** Inclusive financial civil date, or null for ALL_TIME. */
  startDate: string | null;
  /** Exclusive financial civil date. */
  endDate: string;
  timeZone: string;
}

export interface BudgetV2RealizedComposition {
  manualIncome: string;
  receivableReceipts: string;
  personSettlementInflows: string;
  manualDirectTransactions: string;
  debtDirectSettlements: string;
  invoiceSettlements: string;
  personSettlementDirectOutflows: string;
}

export interface BudgetV2UpcomingComposition {
  invoices: string;
  debts: string;
  receivables: string;
}

export interface BudgetV2Realized {
  inflow: string;
  outflow: string;
  balance: string;
}

export interface BudgetV2Pending {
  inflow: string;
  outflow: string;
  net: string;
  overdue: {
    inflow: string;
    outflow: string;
  };
}

/** Complete public core response; future projections are intentionally absent. */
export interface BudgetV2ResponseContract {
  period: BudgetV2Period;
  realized: BudgetV2Realized;
  pending: BudgetV2Pending;
  resultAfterPending: string;
  resales?: { count: number; revenue: string; cost: string; profit: string };
  composition: {
    realized: BudgetV2RealizedComposition;
    upcoming: BudgetV2UpcomingComposition;
  };
}
