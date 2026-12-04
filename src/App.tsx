import React, { useState, useEffect, useMemo } from 'react';
import {
  FileText, BookOpen, Layers, Scale, CheckCircle2, Sliders, PieChart,
  Plus, Trash2, Download, Upload, AlertCircle, FolderPlus, ArrowLeftRight
} from 'lucide-react';
import { Account, AccountType, JournalEntry, JournalLine, Voucher } from './types';
import { INITIAL_ACCOUNTS } from './data/initialAccounts';
import { computeAccountingCycle } from './utils/accountingEngine';

const STEPS = [
  { id: 1, title: 'مستند', icon: FileText },
  { id: 2, title: 'قيد اليومية', icon: BookOpen },
  { id: 3, title: 'ترحيل', icon: Layers },
  { id: 4, title: 'ترصيد', icon: ArrowLeftRight },
  { id: 5, title: 'ميزان مراجعة', icon: Scale },
  { id: 6, title: 'تسويات', icon: Sliders },
  { id: 7, title: 'قوائم مالية', icon: PieChart },
];

export default function App() {
  const [activeStep, setActiveStep] = useState<number>(2);

  const [accounts, setAccounts] = useState<Account[]>(() => {
    const saved = localStorage.getItem('acc_accounts');
    return saved ? JSON.parse(saved) : INITIAL_ACCOUNTS;
  });

  const [vouchers, setVouchers] = useState<Voucher[]>(() => {
    const saved = localStorage.getItem('acc_vouchers');
    return saved ? JSON.parse(saved) : [];
  });

  const [entries, setEntries] = useState<JournalEntry[]>(() => {
    const saved = localStorage.getItem('acc_entries');
    return saved ? JSON.parse(saved) : [];
  });

  useEffect(() => localStorage.setItem('acc_accounts', JSON.stringify(accounts)), [accounts]);
  useEffect(() => localStorage.setItem('acc_vouchers', JSON.stringify(vouchers)), [vouchers]);
  useEffect(() => localStorage.setItem('acc_entries', JSON.stringify(entries)), [entries]);

  const cycle = useMemo(() => computeAccountingCycle(accounts, entries), [accounts, entries]);

  const [vType, setVType] = useState<Voucher['type']>('INVOICE_SALE');
  const [vDate, setVDate] = useState<string>(new Date().toISOString().split('T')[0]);
  const [vParty, setVParty] = useState('');
  const [vAmount, setVAmount] = useState<number>(0);
  const [vNotes, setVNotes] = useState('');

  const handleAddVoucher = (e: React.FormEvent) => {
    e.preventDefault();
    if (!vParty || vAmount <= 0) return;
    const newVoucher: Voucher = {
      id: crypto.randomUUID(),
      voucherNumber: `DOC-${1000 + vouchers.length + 1}`,
      date: vDate,
      type: vType,
      partyName: vParty,
      amount: Number(vAmount),
      notes: vNotes,
      postedToJournal: false,
    };
    setVouchers([newVoucher, ...vouchers]);
    setVParty('');
    setVAmount(0);
    setVNotes('');
  };

  const convertVoucherToEntry = (v: Voucher) => {
    setEntryDate(v.date);
    setEntryDesc(`إثبات مستند ${v.voucherNumber} - ${v.partyName} ${v.notes ? `(${v.notes})` : ''}`);
    setEntryRef(v.voucherNumber);

    let debitAcc = '1101';
    let creditAcc = '4101';
    if (v.type === 'INVOICE_SALE') { debitAcc = '1103'; creditAcc = '4101'; }
    if (v.type === 'INVOICE_PURCHASE') { debitAcc = '5101'; creditAcc = '2101'; }
    if (v.type === 'RECEIPT') { debitAcc = '1101'; creditAcc = '1103'; }
    if (v.type === 'PAYMENT') { debitAcc = '2101'; creditAcc = '1101'; }

    setLines([
      { id: crypto.randomUUID(), accountCode: debitAcc, debit: v.amount, credit: 0 },
      { id: crypto.randomUUID(), accountCode: creditAcc, debit: 0, credit: v.amount },
    ]);
    setVouchers(vouchers.map((item) => (item.id === v.id ? { ...item, postedToJournal: true } : item)));
    setActiveStep(2);
  };

  const [entryDate, setEntryDate] = useState<string>(new Date().toISOString().split('T')[0]);
  const [entryDesc, setEntryDesc] = useState<string>('');
  const [entryRef, setEntryRef] = useState<string>('');
  const [lines, setLines] = useState<JournalLine[]>([
    { id: '1', accountCode: '1101', debit: 0, credit: 0 },
    { id: '2', accountCode: '3101', debit: 0, credit: 0 },
  ]);

  const totalDebit = lines.reduce((sum, l) => sum + Number(l.debit || 0), 0);
  const totalCredit = lines.reduce((sum, l) => sum + Number(l.credit || 0), 0);
  const isBalanced = totalDebit > 0 && Math.abs(totalDebit - totalCredit) < 0.001;

  const updateLine = (id: string, field: keyof JournalLine, value: string | number) => {
    setLines(
      lines.map((l) => {
        if (l.id !== id) return l;
        if (field === 'debit') return { ...l, debit: Number(value), credit: Number(value) > 0 ? 0 : l.credit };
        if (field === 'credit') return { ...l, credit: Number(value), debit: Number(value) > 0 ? 0 : l.debit };
        return { ...l, [field]: value };
      })
    );
  };

  const addLine = () => {
    setLines([...lines, { id: crypto.randomUUID(), accountCode: accounts[0].code, debit: 0, credit: 0 }]);
  };

  const removeLine = (id: string) => {
    if (lines.length <= 2) return;
    setLines(lines.filter((l) => l.id !== id));
  };

  const saveJournalEntry = (isAdjusting: boolean) => {
    if (!isBalanced || !entryDesc.trim()) return;
    const validLines = lines.filter((l) => l.debit > 0 || l.credit > 0);
    const newEntry: JournalEntry = {
      id: crypto.randomUUID(),
      entryNumber: entries.length + 1,
      date: entryDate,
      description: entryDesc,
      referenceDoc: entryRef,
      isAdjusting,
      lines: validLines,
    };
    setEntries([newEntry, ...entries]);
    setEntryDesc('');
    setEntryRef('');
    setLines([
      { id: crypto.randomUUID(), accountCode: '1101', debit: 0, credit: 0 },
      { id: crypto.randomUUID(), accountCode: '4101', debit: 0, credit: 0 },
    ]);
  };

  const deleteEntry = (id: string) => {
    if (confirm('هل أنت متأكد من حذف هذا القيد؟ سيتم إعادة ترصيد الحسابات تلقائياً.')) {
      setEntries(entries.filter((e) => e.id !== id));
    }
  };

  const [selectedAccountCode, setSelectedAccountCode] = useState<string>('1101');
  const [newAccCode, setNewAccCode] = useState('');
  const [newAccName, setNewAccName] = useState('');
  const [newAccType, setNewAccType] = useState<AccountType>('ASSET');

  const handleAddAccount = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newAccCode || !newAccName || accounts.some((a) => a.code === newAccCode)) return;
    const normalBalance = newAccType === 'ASSET' || newAccType === 'EXPENSE' ? 'DEBIT' : 'CREDIT';
    setAccounts([...accounts, { code: newAccCode, name: newAccName, type: newAccType, normalBalance }]);
    setNewAccCode('');
    setNewAccName('');
  };

  const exportBackup = () => {
    const data = JSON.stringify({ accounts, vouchers, entries }, null, 2);
    const blob = new Blob([data], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `accounting-backup-${new Date().toISOString().split('T')[0]}.json`;
    a.click();
  };

  const importBackup = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (ev) => {
      try {
        const parsed = JSON.parse(ev.target?.result as string);
        if (parsed.accounts) setAccounts(parsed.accounts);
        if (parsed.vouchers) setVouchers(parsed.vouchers);
        if (parsed.entries) setEntries(parsed.entries);
        alert('تم استعادة النسخة الاحتياطية بنجاح!');
      } catch {
        alert('ملف النسخة الاحتياطية غير صالح.');
      }
    };
    reader.readAsText(file);
  };

  const formatMoney = (n: number) =>
    n.toLocaleString('ar-EG', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

  return (
    <div className="min-h-screen bg-[#F7F5EE] text-[#1E293B] pb-12">
      <header className="bg-[#1B4D3E] text-white shadow-md px-4 py-3">
        <div className="max-w-6xl mx-auto flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-xl font-extrabold tracking-wide flex items-center gap-2">
              <Scale className="w-6 h-6 text-[#F4B41A]" />
              نظام المحاسبة المتكامل
            </h1>
            <p className="text-xs text-emerald-100">الدورة المحاسبية الكاملة بنظام القيد المزدوج</p>
          </div>
          <div className="flex items-center gap-2">
            <button
              onClick={exportBackup}
              className="flex items-center gap-1 bg-emerald-800 hover:bg-emerald-700 text-xs px-3 py-2 rounded-lg border border-emerald-600 transition"
            >
              <Download className="w-4 h-4 text-[#F4B41A]" />
              نسخة احتياطية
            </button>
            <label className="flex items-center gap-1 bg-emerald-800 hover:bg-emerald-700 text-xs px-3 py-2 rounded-lg border border-emerald-600 cursor-pointer transition">
              <Upload className="w-4 h-4 text-[#F4B41A]" />
              استعادة
              <input type="file" accept=".json" onChange={importBackup} className="hidden" />
            </label>
          </div>
        </div>
      </header>

      <nav className="max-w-6xl mx-auto px-3 mt-4">
        <div className="grid grid-cols-7 gap-1.5 sm:gap-2 bg-white/70 p-2 rounded-2xl shadow-sm border border-stone-200">
          {STEPS.map((step) => {
            const Icon = step.icon;
            const isActive = activeStep === step.id;
            return (
              <button
                key={step.id}
                onClick={() => setActiveStep(step.id)}
                className={`flex flex-col items-center justify-center py-2.5 px-1 rounded-xl transition-all ${
                  isActive
                    ? 'bg-[#1B4D3E] text-white shadow-md scale-[1.02]'
                    : 'bg-white text-[#1B4D3E] hover:bg-emerald-50 border border-stone-200'
                }`}
              >
                <span className={`text-xs font-extrabold mb-0.5 ${isActive ? 'text-[#F4B41A]' : 'text-[#1B4D3E]'}`}>
                  {step.id}
                </span>
                <Icon className="w-4 h-4 mb-1 hidden sm:block" />
                <span className="text-[11px] sm:text-xs font-bold text-center leading-tight">{step.title}</span>
              </button>
            );
          })}
        </div>
      </nav>

      <main className="max-w-6xl mx-auto px-3 mt-6">
        {activeStep === 1 && (
          <div className="space-y-6">
            <div className="bg-white p-5 rounded-2xl shadow-sm border border-stone-200">
              <h2 className="text-lg font-extrabold text-[#1B4D3E] mb-4">1. تسجيل المستندات والفواتير</h2>
              <form onSubmit={handleAddVoucher} className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
                <div>
                  <label className="block text-xs font-bold mb-1">نوع المستند</label>
                  <select
                    value={vType}
                    onChange={(e) => setVType(e.target.value as Voucher['type'])}
                    className="w-full p-2.5 rounded-xl border border-stone-300 bg-[#F7F5EE] text-sm font-semibold"
                  >
                    <option value="INVOICE_SALE">فاتورة مبيعات</option>
                    <option value="INVOICE_PURCHASE">فاتورة مشتريات</option>
                    <option value="RECEIPT">سند قبض (تحصيل)</option>
                    <option value="PAYMENT">سند صرف (سداد)</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-bold mb-1">التاريخ</label>
                  <input
                    type="date"
                    value={vDate}
                    onChange={(e) => setVDate(e.target.value)}
                    className="w-full p-2.5 rounded-xl border border-stone-300 bg-[#F7F5EE] text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold mb-1">الجهة / العميل / المورد</label>
                  <input
                    type="text"
                    required
                    placeholder="اسم الطرف..."
                    value={vParty}
                    onChange={(e) => setVParty(e.target.value)}
                    className="w-full p-2.5 rounded-xl border border-stone-300 bg-[#F7F5EE] text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold mb-1">المبلغ</label>
                  <input
                    type="number"
                    required
                    min="0.01"
                    step="0.01"
                    value={vAmount || ''}
                    onChange={(e) => setVAmount(Number(e.target.value))}
                    className="w-full p-2.5 rounded-xl border border-stone-300 bg-[#F7F5EE] text-sm font-bold"
                  />
                </div>
                <div className="flex items-end">
                  <button
                    type="submit"
                    className="w-full bg-[#1B4D3E] hover:bg-emerald-900 text-white font-bold py-2.5 px-4 rounded-xl transition"
                  >
                    حفظ المستند
                  </button>
                </div>
                <div className="sm:col-span-2 lg:col-span-5">
                  <input
                    type="text"
                    placeholder="بيان / ملاحظات المستند (اختياري)..."
                    value={vNotes}
                    onChange={(e) => setVNotes(e.target.value)}
                    className="w-full p-2.5 rounded-xl border border-stone-300 bg-[#F7F5EE] text-sm"
                  />
                </div>
              </form>
            </div>

            <div className="bg-white p-5 rounded-2xl shadow-sm border border-stone-200 overflow-x-auto">
              <h3 className="font-bold text-[#1B4D3E] mb-3">سجل المستندات المحفوظة</h3>
              <table className="w-full text-sm text-right">
                <thead className="bg-[#F7F5EE] text-[#1B4D3E]">
                  <tr>
                    <th className="p-3 rounded-r-xl">رقم المستند</th>
                    <th className="p-3">التاريخ</th>
                    <th className="p-3">النوع</th>
                    <th className="p-3">الجهة</th>
                    <th className="p-3">المبلغ</th>
                    <th className="p-3 rounded-l-xl">الإجراء</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-stone-100">
                  {vouchers.length === 0 && (
                    <tr>
                      <td colSpan={6} className="text-center py-6 text-stone-400">
                        لا توجد مستندات مسجلة بعد
                      </td>
                    </tr>
                  )}
                  {vouchers.map((v) => (
                    <tr key={v.id} className="hover:bg-stone-50">
                      <td className="p-3 font-bold">{v.voucherNumber}</td>
                      <td className="p-3">{v.date}</td>
                      <td className="p-3">
                        {v.type === 'INVOICE_SALE' && 'فاتورة مبيعات'}
                        {v.type === 'INVOICE_PURCHASE' && 'فاتورة مشتريات'}
                        {v.type === 'RECEIPT' && 'سند قبض'}
                        {v.type === 'PAYMENT' && 'سند صرف'}
                      </td>
                      <td className="p-3">{v.partyName}</td>
                      <td className="p-3 font-bold text-[#1B4D3E]">{formatMoney(v.amount)}</td>
                      <td className="p-3">
                        {v.postedToJournal ? (
                          <span className="inline-flex items-center gap-1 text-xs font-bold text-emerald-700 bg-emerald-50 px-2.5 py-1 rounded-lg">
                            <CheckCircle2 className="w-3.5 h-3.5" /> تم إنشاء قيد
                          </span>
                        ) : (
                          <button
                            onClick={() => convertVoucherToEntry(v)}
                            className="bg-[#F4B41A] hover:bg-amber-500 text-[#1B4D3E] text-xs font-extrabold px-3 py-1.5 rounded-lg transition"
                          >
                            تحويل لقيد يومية ←
                          </button>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {(activeStep === 2 || activeStep === 6) && (
          <div className="space-y-6">
            <div className="bg-white p-5 rounded-2xl shadow-sm border border-stone-200">
              <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
                <div>
                  <h2 className="text-xl font-extrabold text-[#1B4D3E]">
                    {activeStep === 2 ? '2. القيد المزدوج (قيود اليومية)' : '6. قيود التسوية الجردية'}
                  </h2>
                  <p className="text-xs text-stone-500">
                    {activeStep === 2
                      ? 'أي عملية بتأثر على حسابين على الأقل (مدين ودائن)'
                      : 'لتسوية الإهلاكات والمصروفات المستحقة والمقدمة والمخزون قبل إقفال القوائم'}
                  </p>
                </div>
                <span className="bg-emerald-50 text-[#1B4D3E] text-xs font-bold px-3 py-1.5 rounded-xl border border-emerald-200">
                  رقم القيد التالي: #{entries.length + 1}
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 mb-4">
                <div>
                  <label className="block text-xs font-bold mb-1">تاريخ القيد</label>
                  <input
                    type="date"
                    value={entryDate}
                    onChange={(e) => setEntryDate(e.target.value)}
                    className="w-full p-2.5 rounded-xl border border-stone-300 bg-[#F7F5EE] text-sm"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="block text-xs font-bold mb-1">شرح القيد (البيان)</label>
                  <input
                    type="text"
                    placeholder="مثال: إيداع رأس المال في الخزينة / سداد إيجار الشهر..."
                    value={entryDesc}
                    onChange={(e) => setEntryDesc(e.target.value)}
                    className="w-full p-2.5 rounded-xl border border-stone-300 bg-[#F7F5EE] text-sm"
                  />
                </div>
              </div>

              <div className="space-y-2.5">
                <div className="grid grid-cols-12 gap-2 text-xs font-extrabold text-[#1B4D3E] px-2">
                  <div className="col-span-5">الحساب</div>
                  <div className="col-span-3 text-center">مدين (منه)</div>
                  <div className="col-span-3 text-center">دائن (له)</div>
                  <div className="col-span-1"></div>
                </div>

                {lines.map((line) => (
                  <div key={line.id} className="grid grid-cols-12 gap-2 items-center bg-[#F7F5EE] p-2 rounded-xl border border-stone-200">
                    <div className="col-span-5">
                      <select
                        value={line.accountCode}
                        onChange={(e) => updateLine(line.id, 'accountCode', e.target.value)}
                        className="w-full p-2 rounded-lg border border-stone-300 bg-white text-xs sm:text-sm font-bold"
                      >
                        {accounts.map((acc) => (
                          <option key={acc.code} value={acc.code}>
                            {acc.code} - {acc.name}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div className="col-span-3">
                      <input
                        type="number"
                        min="0"
                        step="0.01"
                        placeholder="0.00"
                        value={line.debit || ''}
                        onChange={(e) => updateLine(line.id, 'debit', e.target.value)}
                        className="w-full p-2 rounded-lg border border-stone-300 bg-white text-center font-bold text-emerald-800 text-sm"
                      />
                    </div>
                    <div className="col-span-3">
                      <input
                        type="number"
                        min="0"
                        step="0.01"
                        placeholder="0.00"
                        value={line.credit || ''}
                        onChange={(e) => updateLine(line.id, 'credit', e.target.value)}
                        className="w-full p-2 rounded-lg border border-stone-300 bg-white text-center font-bold text-amber-800 text-sm"
                      />
                    </div>
                    <div className="col-span-1 flex justify-center">
                      <button
                        type="button"
                        onClick={() => removeLine(line.id)}
                        className="text-red-500 hover:bg-red-50 p-1.5 rounded-lg"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>

              <button
                type="button"
                onClick={addLine}
                className="mt-3 inline-flex items-center gap-1 text-xs font-bold text-[#1B4D3E] hover:underline"
              >
                <Plus className="w-4 h-4" /> إضافة طرف آخر للقيد (قيد مركب)
              </button>

              <div className="mt-5 grid grid-cols-2 gap-3">
                <div className="bg-white border-2 border-stone-200 rounded-xl p-3 text-center">
                  <span className="text-xs text-stone-500 block">إجمالي المدين</span>
                  <span className="text-lg font-extrabold text-[#1B4D3E]">{formatMoney(totalDebit)}</span>
                </div>
                <div className="bg-white border-2 border-stone-200 rounded-xl p-3 text-center">
                  <span className="text-xs text-stone-500 block">إجمالي الدائن</span>
                  <span className="text-lg font-extrabold text-[#1B4D3E]">{formatMoney(totalCredit)}</span>
                </div>
              </div>

              <div
                className={`mt-3 p-3 rounded-xl font-extrabold text-center text-sm flex items-center justify-center gap-2 ${
                  isBalanced
                    ? 'bg-emerald-100 text-emerald-900 border border-emerald-300'
                    : 'bg-[#F4B41A] text-[#1B4D3E]'
                }`}
              >
                {isBalanced ? (
                  <>
                    <CheckCircle2 className="w-5 h-5 text-emerald-700" />
                    القيد متوازن وجاهز للترحيل الفوري
                  </>
                ) : (
                  <>
                    <AlertCircle className="w-5 h-5" />
                    لازم الاتنين يتساووا (الفرق الحالي: {formatMoney(Math.abs(totalDebit - totalCredit))})
                  </>
                )}
              </div>

              <button
                type="button"
                disabled={!isBalanced || !entryDesc.trim()}
                onClick={() => saveJournalEntry(activeStep === 6)}
                className="mt-4 w-full bg-[#1B4D3E] disabled:bg-stone-300 text-white font-extrabold py-3 rounded-xl shadow transition"
              >
                {activeStep === 2 ? 'اعتماد وترحيل القيد للأستاذ العام' : 'اعتماد قيد التسوية'}
              </button>
            </div>

            <div className="bg-white p-5 rounded-2xl shadow-sm border border-stone-200">
              <h3 className="font-extrabold text-[#1B4D3E] mb-3">
                {activeStep === 2 ? 'دفتر اليومية العام' : 'سجل قيود التسوية'}
              </h3>
              <div className="space-y-3">
                {entries
                  .filter((e) => (activeStep === 6 ? e.isAdjusting : true))
                  .map((entry) => (
                    <div key={entry.id} className="border border-stone-200 rounded-xl p-3.5 bg-[#F7F5EE]/50">
                      <div className="flex justify-between items-center border-b border-stone-200 pb-2 mb-2">
                        <div className="flex items-center gap-2">
                          <span className="bg-[#1B4D3E] text-white text-xs font-bold px-2.5 py-0.5 rounded-md">
                            قيد #{entry.entryNumber}
                          </span>
                          {entry.isAdjusting && (
                            <span className="bg-[#F4B41A] text-[#1B4D3E] text-[11px] font-bold px-2 py-0.5 rounded-md">
                              تسوية
                            </span>
                          )}
                          <span className="text-xs font-bold text-stone-600">{entry.date}</span>
                          <span className="text-sm font-bold text-[#1E293B]">{entry.description}</span>
                        </div>
                        <button onClick={() => deleteEntry(entry.id)} className="text-red-500 hover:text-red-700">
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                      <div className="space-y-1 text-xs">
                        {entry.lines.map((l) => {
                          const acc = accounts.find((a) => a.code === l.accountCode);
                          return (
                            <div key={l.id} className="grid grid-cols-12 py-1">
                              <div className={`col-span-6 font-bold ${l.credit > 0 ? 'pr-6 text-stone-600' : 'text-[#1B4D3E]'}`}>
                                {l.debit > 0 ? `من حـ/ ${acc?.name}` : `إلى حـ/ ${acc?.name}`}
                              </div>
                              <div className="col-span-3 text-center font-bold text-emerald-800">
                                {l.debit > 0 ? formatMoney(l.debit) : '-'}
                              </div>
                              <div className="col-span-3 text-center font-bold text-amber-800">
                                {l.credit > 0 ? formatMoney(l.credit) : '-'}
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  ))}
              </div>
            </div>
          </div>
        )}

        {activeStep === 3 && (
          <div className="bg-white p-5 rounded-2xl shadow-sm border border-stone-200 space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-lg font-extrabold text-[#1B4D3E]">3. الترحيل إلى دفتر الأستاذ العام (General Ledger)</h2>
                <p className="text-xs text-stone-500">اختر الحساب لعرض كشف حركته التفصيلي المرحّل من قيود اليومية</p>
              </div>
              <select
                value={selectedAccountCode}
                onChange={(e) => setSelectedAccountCode(e.target.value)}
                className="p-2.5 rounded-xl border-2 border-[#1B4D3E] bg-[#F7F5EE] font-extrabold text-sm text-[#1B4D3E]"
              >
                {accounts.map((a) => (
                  <option key={a.code} value={a.code}>
                    {a.code} - {a.name}
                  </option>
                ))}
              </select>
            </div>

            {(() => {
              const summary = cycle.summaries[selectedAccountCode];
              if (!summary) return null;
              return (
                <div>
                  <div className="grid grid-cols-3 gap-3 mb-4">
                    <div className="bg-[#F7F5EE] p-3 rounded-xl text-center border border-stone-200">
                      <span className="text-xs text-stone-500 block">إجمالي الحركة المدينة</span>
                      <span className="font-extrabold text-emerald-800">{formatMoney(summary.totalDebit)}</span>
                    </div>
                    <div className="bg-[#F7F5EE] p-3 rounded-xl text-center border border-stone-200">
                      <span className="text-xs text-stone-500 block">إجمالي الحركة الدائنة</span>
                      <span className="font-extrabold text-amber-800">{formatMoney(summary.totalCredit)}</span>
                    </div>
                    <div className="bg-[#1B4D3E] text-white p-3 rounded-xl text-center">
                      <span className="text-xs text-emerald-200 block">الرصيد الحالي المرحّل</span>
                      <span className="font-extrabold text-[#F4B41A]">
                        {summary.debitBalance > 0
                          ? `${formatMoney(summary.debitBalance)} مدين`
                          : summary.creditBalance > 0
                          ? `${formatMoney(summary.creditBalance)} دائن`
                          : '0.00 (مقفل)'}
                      </span>
                    </div>
                  </div>

                  <div className="overflow-x-auto">
                    <table className="w-full text-sm text-right">
                      <thead className="bg-[#F7F5EE] text-[#1B4D3E]">
                        <tr>
                          <th className="p-3">التاريخ</th>
                          <th className="p-3">رقم القيد</th>
                          <th className="p-3">البيان</th>
                          <th className="p-3">مدين</th>
                          <th className="p-3">دائن</th>
                          <th className="p-3">الرصيد التراكمي</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-stone-100">
                        {summary.movements.length === 0 && (
                          <tr>
                            <td colSpan={6} className="text-center py-6 text-stone-400">
                              لا توجد حركات مرحلة على هذا الحساب
                            </td>
                          </tr>
                        )}
                        {summary.movements.map((m, idx) => (
                          <tr key={idx}>
                            <td className="p-3">{m.date}</td>
                            <td className="p-3 font-bold">#{m.entryNumber}</td>
                            <td className="p-3">{m.description}</td>
                            <td className="p-3 text-emerald-800 font-bold">{m.debit ? formatMoney(m.debit) : '-'}</td>
                            <td className="p-3 text-amber-800 font-bold">{m.credit ? formatMoney(m.credit) : '-'}</td>
                            <td className="p-3 font-extrabold">{formatMoney(m.runningBalance)}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              );
            })()}
          </div>
        )}

        {activeStep === 4 && (
          <div className="space-y-6">
            <div className="bg-white p-5 rounded-2xl shadow-sm border border-stone-200">
              <h2 className="text-lg font-extrabold text-[#1B4D3E] mb-3 flex items-center gap-2">
                <FolderPlus className="w-5 h-5" /> إضافة حساب جديد لشجرة الحسابات
              </h2>
              <form onSubmit={handleAddAccount} className="grid grid-cols-1 sm:grid-cols-4 gap-3">
                <input
                  type="text"
                  required
                  placeholder="كود الحساب (مثال: 1106)"
                  value={newAccCode}
                  onChange={(e) => setNewAccCode(e.target.value)}
                  className="p-2.5 rounded-xl border border-stone-300 bg-[#F7F5EE] text-sm"
                />
                <input
                  type="text"
                  required
                  placeholder="اسم الحساب (مثال: بنك مصر)"
                  value={newAccName}
                  onChange={(e) => setNewAccName(e.target.value)}
                  className="p-2.5 rounded-xl border border-stone-300 bg-[#F7F5EE] text-sm"
                />
                <select
                  value={newAccType}
                  onChange={(e) => setNewAccType(e.target.value as AccountType)}
                  className="p-2.5 rounded-xl border border-stone-300 bg-[#F7F5EE] text-sm font-bold"
                >
                  <option value="ASSET">أصول (طبيعته مدين)</option>
                  <option value="LIABILITY">خصوم / التزامات (طبيعته دائن)</option>
                  <option value="EQUITY">حقوق ملكية (طبيعته دائن)</option>
                  <option value="REVENUE">إيرادات (طبيعته دائن)</option>
                  <option value="EXPENSE">مصروفات (طبيعته مدين)</option>
                </select>
                <button type="submit" className="bg-[#1B4D3E] text-white font-bold rounded-xl py-2.5">
                  إضافة الحساب
                </button>
              </form>
            </div>

            <div className="bg-white p-5 rounded-2xl shadow-sm border border-stone-200 overflow-x-auto">
              <h3 className="font-extrabold text-[#1B4D3E] mb-3">4. كشف ترصيد الحسابات اللحظي</h3>
              <table className="w-full text-sm text-right">
                <thead className="bg-[#F7F5EE] text-[#1B4D3E]">
                  <tr>
                    <th className="p-3">الكود</th>
                    <th className="p-3">اسم الحساب</th>
                    <th className="p-3">إجمالي المدين</th>
                    <th className="p-3">إجمالي الدائن</th>
                    <th className="p-3">الرصيد النهائي</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-stone-100">
                  {cycle.allSummaries.map((s) => (
                    <tr
                      key={s.account.code}
                      onClick={() => {
                        setSelectedAccountCode(s.account.code);
                        setActiveStep(3);
                      }}
                      className="hover:bg-emerald-50/50 cursor-pointer"
                    >
                      <td className="p-3 font-bold">{s.account.code}</td>
                      <td className="p-3 font-bold text-[#1B4D3E]">{s.account.name}</td>
                      <td className="p-3">{formatMoney(s.totalDebit)}</td>
                      <td className="p-3">{formatMoney(s.totalCredit)}</td>
                      <td className="p-3 font-extrabold">
                        {s.debitBalance > 0 && <span className="text-emerald-800">{formatMoney(s.debitBalance)} (مدين)</span>}
                        {s.creditBalance > 0 && <span className="text-amber-800">{formatMoney(s.creditBalance)} (دائن)</span>}
                        {s.debitBalance === 0 && s.creditBalance === 0 && <span className="text-stone-400">0.00</span>}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {activeStep === 5 && (
          <div className="bg-white p-5 rounded-2xl shadow-sm border border-stone-200 overflow-x-auto">
            <div className="flex justify-between items-center mb-4">
              <div>
                <h2 className="text-lg font-extrabold text-[#1B4D3E]">5. ميزان المراجعة (Trial Balance)</h2>
                <p className="text-xs text-stone-500">بالمجاميع والأرصدة للتحقق من توازن النظام المحاسبي بالكامل</p>
              </div>
              {Math.abs(cycle.tbDebitBalanceSum - cycle.tbCreditBalanceSum) < 0.01 && (
                <span className="bg-emerald-100 text-emerald-900 text-xs font-extrabold px-3 py-1.5 rounded-xl flex items-center gap-1">
                  <CheckCircle2 className="w-4 h-4" /> الميزان متطابق 100%
                </span>
              )}
            </div>

            <table className="w-full text-sm text-right border border-stone-200">
              <thead className="bg-[#1B4D3E] text-white">
                <tr>
                  <th className="p-3" rowSpan={2}>الكود</th>
                  <th className="p-3" rowSpan={2}>اسم الحساب</th>
                  <th className="p-2 text-center border-r border-emerald-700" colSpan={2}>بالمجاميع</th>
                  <th className="p-2 text-center border-r border-emerald-700" colSpan={2}>بالأرصدة</th>
                </tr>
                <tr className="bg-emerald-900 text-xs">
                  <th className="p-2 text-center border-r border-emerald-700">مدين</th>
                  <th className="p-2 text-center">دائن</th>
                  <th className="p-2 text-center border-r border-emerald-700">مدين</th>
                  <th className="p-2 text-center">دائن</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-stone-200">
                {cycle.trialBalance.map((row) => (
                  <tr key={row.account.code}>
                    <td className="p-3 font-bold">{row.account.code}</td>
                    <td className="p-3 font-bold">{row.account.name}</td>
                    <td className="p-3 text-center border-r">{formatMoney(row.totalDebit)}</td>
                    <td className="p-3 text-center">{formatMoney(row.totalCredit)}</td>
                    <td className="p-3 text-center border-r font-bold text-emerald-800">
                      {row.debitBalance ? formatMoney(row.debitBalance) : '-'}
                    </td>
                    <td className="p-3 text-center font-bold text-amber-800">
                      {row.creditBalance ? formatMoney(row.creditBalance) : '-'}
                    </td>
                  </tr>
                ))}
              </tbody>
              <tfoot className="bg-[#F4B41A]/30 font-extrabold text-[#1B4D3E]">
                <tr>
                  <td colSpan={2} className="p-3">الإجمالي العام</td>
                  <td className="p-3 text-center border-r">{formatMoney(cycle.tbTotalDebitSum)}</td>
                  <td className="p-3 text-center">{formatMoney(cycle.tbTotalCreditSum)}</td>
                  <td className="p-3 text-center border-r">{formatMoney(cycle.tbDebitBalanceSum)}</td>
                  <td className="p-3 text-center">{formatMoney(cycle.tbCreditBalanceSum)}</td>
                </tr>
              </tfoot>
            </table>
          </div>
        )}

        {activeStep === 7 && (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <div className="bg-white p-5 rounded-2xl shadow-sm border border-stone-200">
              <h2 className="text-lg font-extrabold text-[#1B4D3E] border-b pb-3 mb-4">
                أولاً: قائمة الدخل (الأرباح والخسائر)
              </h2>

              <h3 className="font-bold text-emerald-800 text-sm mb-2">الإيرادات</h3>
              <div className="space-y-1.5 mb-4">
                {cycle.incomeStatement.revenues.map((r) => {
                  const val = r.totalCredit - r.totalDebit;
                  if (val === 0) return null;
                  return (
                    <div key={r.account.code} className="flex justify-between text-sm bg-[#F7F5EE] px-3 py-2 rounded-lg">
                      <span>{r.account.name}</span>
                      <span className="font-bold">{formatMoney(val)}</span>
                    </div>
                  );
                })}
                <div className="flex justify-between text-sm font-extrabold text-emerald-900 pt-1">
                  <span>إجمالي الإيرادات</span>
                  <span>{formatMoney(cycle.incomeStatement.totalRevenue)}</span>
                </div>
              </div>

              <h3 className="font-bold text-amber-800 text-sm mb-2">المصروفات والتكاليف</h3>
              <div className="space-y-1.5 mb-4">
                {cycle.incomeStatement.expenses.map((e) => {
                  const val = e.totalDebit - e.totalCredit;
                  if (val === 0) return null;
                  return (
                    <div key={e.account.code} className="flex justify-between text-sm bg-[#F7F5EE] px-3 py-2 rounded-lg">
                      <span>{e.account.name}</span>
                      <span className="font-bold">{formatMoney(val)}</span>
                    </div>
                  );
                })}
                <div className="flex justify-between text-sm font-extrabold text-amber-900 pt-1">
                  <span>إجمالي المصروفات</span>
                  <span>{formatMoney(cycle.incomeStatement.totalExpense)}</span>
                </div>
              </div>

              <div
                className={`p-4 rounded-xl flex justify-between items-center font-extrabold text-base ${
                  cycle.incomeStatement.netIncome >= 0
                    ? 'bg-[#1B4D3E] text-white'
                    : 'bg-red-700 text-white'
                }`}
              >
                <span>{cycle.incomeStatement.netIncome >= 0 ? 'صافي الربح' : 'صافي الخسارة'}</span>
                <span className="text-[#F4B41A] text-lg">{formatMoney(cycle.incomeStatement.netIncome)}</span>
              </div>
            </div>

            <div className="bg-white p-5 rounded-2xl shadow-sm border border-stone-200">
              <h2 className="text-lg font-extrabold text-[#1B4D3E] border-b pb-3 mb-4">
                ثانياً: قائمة المركز المالي (الميزانية العمومية)
              </h2>

              <h3 className="font-bold text-emerald-800 text-sm mb-2">الأصول (Assets)</h3>
              <div className="space-y-1.5 mb-4">
                {cycle.balanceSheet.assets.map((a) => {
                  const val = a.totalDebit - a.totalCredit;
                  if (val === 0) return null;
                  return (
                    <div key={a.account.code} className="flex justify-between text-sm bg-[#F7F5EE] px-3 py-2 rounded-lg">
                      <span>{a.account.name}</span>
                      <span className="font-bold">{formatMoney(val)}</span>
                    </div>
                  );
                })}
                <div className="flex justify-between text-sm font-extrabold bg-emerald-50 p-2.5 rounded-lg text-[#1B4D3E]">
                  <span>إجمالي الأصول</span>
                  <span>{formatMoney(cycle.balanceSheet.totalAssets)}</span>
                </div>
              </div>

              <h3 className="font-bold text-amber-800 text-sm mb-2">الخصوم وحقوق الملكية</h3>
              <div className="space-y-1.5 mb-4">
                {cycle.balanceSheet.liabilities.map((l) => {
                  const val = l.totalCredit - l.totalDebit;
                  if (val === 0) return null;
                  return (
                    <div key={l.account.code} className="flex justify-between text-sm bg-[#F7F5EE] px-3 py-2 rounded-lg">
                      <span>{l.account.name}</span>
                      <span className="font-bold">{formatMoney(val)}</span>
                    </div>
                  );
                })}
                {cycle.balanceSheet.equities.map((eq) => {
                  const val = eq.totalCredit - eq.totalDebit;
                  if (val === 0) return null;
                  return (
                    <div key={eq.account.code} className="flex justify-between text-sm bg-[#F7F5EE] px-3 py-2 rounded-lg">
                      <span>{eq.account.name}</span>
                      <span className="font-bold">{formatMoney(val)}</span>
                    </div>
                  );
                })}
                <div className="flex justify-between text-sm bg-[#F4B41A]/20 px-3 py-2 rounded-lg font-bold">
                  <span>صافي ربح / (خسارة) الفترة</span>
                  <span>{formatMoney(cycle.balanceSheet.netIncome)}</span>
                </div>
                <div className="flex justify-between text-sm font-extrabold bg-emerald-50 p-2.5 rounded-lg text-[#1B4D3E]">
                  <span>إجمالي الخصوم وحقوق الملكية</span>
                  <span>{formatMoney(cycle.balanceSheet.totalLiabilitiesAndEquity)}</span>
                </div>
              </div>
            </div>
          </div>
        )}
      </main>
    </div>
  );
}
