import { Account, JournalEntry, AccountLedgerSummary } from '../types';

export function computeAccountingCycle(accounts: Account[], entries: JournalEntry[]) {
  const summaries: Record<string, AccountLedgerSummary> = {};

  accounts.forEach((acc) => {
    summaries[acc.code] = {
      account: acc,
      totalDebit: 0,
      totalCredit: 0,
      debitBalance: 0,
      creditBalance: 0,
      movements: [],
    };
  });

  const sortedEntries = [...entries].sort((a, b) => a.date.localeCompare(b.date) || a.entryNumber - b.entryNumber);

  sortedEntries.forEach((entry) => {
    entry.lines.forEach((line) => {
      const target = summaries[line.accountCode];
      if (!target) return;

      target.totalDebit += Number(line.debit || 0);
      target.totalCredit += Number(line.credit || 0);

      const net = target.totalDebit - target.totalCredit;
      const runningBalance = target.account.normalBalance === 'DEBIT' ? net : -net;

      target.movements.push({
        date: entry.date,
        entryNumber: entry.entryNumber,
        description: line.memo || entry.description,
        debit: Number(line.debit || 0),
        credit: Number(line.credit || 0),
        runningBalance,
      });
    });
  });

  Object.values(summaries).forEach((s) => {
    const diff = s.totalDebit - s.totalCredit;
    if (diff > 0) {
      s.debitBalance = diff;
      s.creditBalance = 0;
    } else if (diff < 0) {
      s.debitBalance = 0;
      s.creditBalance = Math.abs(diff);
    }
  });

  const allSummaries = Object.values(summaries);

  const trialBalance = allSummaries.filter((s) => s.totalDebit > 0 || s.totalCredit > 0);
  const tbTotalDebitSum = trialBalance.reduce((acc, s) => acc + s.totalDebit, 0);
  const tbTotalCreditSum = trialBalance.reduce((acc, s) => acc + s.totalCredit, 0);
  const tbDebitBalanceSum = trialBalance.reduce((acc, s) => acc + s.debitBalance, 0);
  const tbCreditBalanceSum = trialBalance.reduce((acc, s) => acc + s.creditBalance, 0);

  const revenues = allSummaries.filter((s) => s.account.type === 'REVENUE');
  const expenses = allSummaries.filter((s) => s.account.type === 'EXPENSE');

  const totalRevenue = revenues.reduce((sum, r) => sum + (r.totalCredit - r.totalDebit), 0);
  const totalExpense = expenses.reduce((sum, e) => sum + (e.totalDebit - e.totalCredit), 0);
  const netIncome = totalRevenue - totalExpense;

  const assets = allSummaries.filter((s) => s.account.type === 'ASSET');
  const liabilities = allSummaries.filter((s) => s.account.type === 'LIABILITY');
  const equities = allSummaries.filter((s) => s.account.type === 'EQUITY');

  const totalAssets = assets.reduce((sum, a) => sum + (a.totalDebit - a.totalCredit), 0);
  const totalLiabilities = liabilities.reduce((sum, l) => sum + (l.totalCredit - l.totalDebit), 0);
  const totalBaseEquity = equities.reduce((sum, eq) => sum + (eq.totalCredit - eq.totalDebit), 0);
  const totalEquityWithNetIncome = totalBaseEquity + netIncome;

  return {
    summaries,
    allSummaries,
    trialBalance,
    tbTotalDebitSum,
    tbTotalCreditSum,
    tbDebitBalanceSum,
    tbCreditBalanceSum,
    incomeStatement: {
      revenues,
      expenses,
      totalRevenue,
      totalExpense,
      netIncome,
    },
    balanceSheet: {
      assets,
      liabilities,
      equities,
      totalAssets,
      totalLiabilities,
      totalBaseEquity,
      netIncome,
      totalLiabilitiesAndEquity: totalLiabilities + totalEquityWithNetIncome,
    },
  };
}
