export type AccountType = 'ASSET' | 'LIABILITY' | 'EQUITY' | 'REVENUE' | 'EXPENSE';

export type TireCategory = 'جميع الأنواع' | 'ملاكي' | 'ربع نقل' | 'مكروباص' | 'نصف نقل';

export interface StoreSettings {
  storeName: string;
  phone: string;
  address: string;
  currency: string;
}

export interface Account {
  code: string;
  name: string;
  type: AccountType;
  normalBalance: 'DEBIT' | 'CREDIT';
}

export interface Voucher {
  id: string;
  voucherNumber: string;
  date: string;
  type: 'RECEIPT' | 'PAYMENT' | 'INVOICE_SALE' | 'INVOICE_PURCHASE';
  partyName: string;
  amount: number;
  notes: string;
  postedToJournal: boolean;
  linkedEntryId?: string;
  tireCategory?: TireCategory;
  tireSize?: string;
  quantity?: number;
  unitCost?: number;
  profitMargin?: number;
}

export interface JournalLine {
  id: string;
  accountCode: string;
  debit: number;
  credit: number;
  memo?: string;
}

export interface JournalEntry {
  id: string;
  entryNumber: number;
  date: string;
  description: string;
  referenceDoc?: string;
  isAdjusting: boolean;
  lines: JournalLine[];
}

export interface AccountLedgerSummary {
  account: Account;
  totalDebit: number;
  totalCredit: number;
  debitBalance: number;
  creditBalance: number;
  movements: {
    date: string;
    entryNumber: number;
    description: string;
    debit: number;
    credit: number;
    runningBalance: number;
  }[];
}
