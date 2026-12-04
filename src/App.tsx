import React, { useState, useEffect, useMemo } from 'react';
import {
  FileText, BookOpen, Layers, Scale, CheckCircle2, Sliders, PieChart,
  Plus, Trash2, Download, Upload, AlertCircle, FolderPlus, ArrowLeftRight,
  Settings, Edit3, RotateCcw, TrendingUp, Car
} from 'lucide-react';
import {
  Account, AccountType, JournalEntry, JournalLine, Voucher, TireCategory, StoreSettings
} from './types';
import { INITIAL_ACCOUNTS } from './data/initialAccounts';
import { computeAccountingCycle } from './utils/accountingEngine';

const TIRE_CATEGORIES: TireCategory[] = ['جميع الأنواع', 'ملاكي', 'ربع نقل', 'مكروباص', 'نصف نقل'];

const DEFAULT_SETTINGS: StoreSettings = {
  storeName: 'الدولية للإطارات',
  phone: '',
  address: '',
  currency: 'ج.م',
};

const STEPS = [
  { id: 1, title: 'مستند', icon: FileText },
  { id: 2, title: 'قيد اليومية', icon: BookOpen },
  { id: 3, title: 'ترحيل', icon: Layers },
  { id: 4, title: 'ترصيد', icon: ArrowLeftRight },
  { id: 5, title: 'ميزان مراجعة', icon: Scale },
  { id: 6, title: 'تسويات', icon: Sliders },
  { id: 7, title: 'قوائم مالية', icon: PieChart },
  { id: 8, title: 'الإعدادات', icon: Settings },
];

export default function App() {
  const [activeStep, setActiveStep] = useState<number>(1);

  const [settings, setSettings] = useState<StoreSettings>(() => {
    const saved = localStorage.getItem('acc_settings');
    return saved ? { ...DEFAULT_SETTINGS, ...JSON.parse(saved) } : DEFAULT_SETTINGS;
  });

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

  useEffect(() => localStorage.setItem('acc_settings', JSON.stringify(settings)), [settings]);
  useEffect(() => localStorage.setItem('acc_accounts', JSON.stringify(accounts)), [accounts]);
  useEffect(() => localStorage.setItem('acc_vouchers', JSON.stringify(vouchers)), [vouchers]);
  useEffect(() => localStorage.setItem('acc_entries', JSON.stringify(entries)), [entries]);

  const cycle = useMemo(() => computeAccountingCycle(accounts, entries), [accounts, entries]);

  // حالة المستندات والإطارات
  const [editingVoucherId, setEditingVoucherId] = useState<string | null>(null);
  const [vType, setVType] = useState<Voucher['type']>('INVOICE_SALE');
  const [vDate, setVDate] = useState<string>(new Date().toISOString().split('T')[0]);
  const [vParty, setVParty] = useState('');
  const [vAmount, setVAmount] = useState<number>(0);
  const [vCategory, setVCategory] = useState<TireCategory>('ملاكي');
  const [vSize, setVSize] = useState('');
  const [vQty, setVQty] = useState<number>(1);
  const [vUnitCost, setVUnitCost] = useState<number>(0);
  const [vNotes, setVNotes] = useState('');
  const [categoryFilter, setCategoryFilter] = useState<'ALL' | TireCategory>('ALL');

  // حساب هامش الربح للمبيعات القطاعية
  const estimatedCost = useMemo(() => {
    if (vType !== 'INVOICE_SALE') return 0;
    const qty = Math.max(1, Number(vQty || 1));
    if (Number(vUnitCost) > 0) {
      return Number(vUnitCost) * qty;
    }
    const purchaseSameCat = vouchers.filter(
      (item) => item.type === 'INVOICE_PURCHASE' && item.tireCategory === vCategory && item.amount > 0
    );
    if (purchaseSameCat.length > 0) {
      const totalPurAmt = purchaseSameCat.reduce((acc, item) => acc + item.amount, 0);
      const totalPurQty = purchaseSameCat.reduce((acc, item) => acc + Math.max(1, item.quantity || 1), 0);
      const avgUnit = totalPurAmt / totalPurQty;
      return avgUnit * qty;
    }
    return 0;
  }, [vType, vQty, vUnitCost, vCategory, vouchers]);

  const calculatedProfitMargin = useMemo(() => {
    if (vType !== 'INVOICE_SALE' || vAmount <= 0) return 0;
    return Number(vAmount) - estimatedCost;
  }, [vType, vAmount, estimatedCost]);

  const totalRetailProfit = useMemo(() => {
    return vouchers
      .filter((v) => v.type === 'INVOICE_SALE')
      .reduce((sum, v) => {
        if (typeof v.profitMargin === 'number') return sum + v.profitMargin;
        return sum;
      }, 0);
  }, [vouchers]);

  const resetVoucherForm = () => {
    setEditingVoucherId(null);
    setVType('INVOICE_SALE');
    setVDate(new Date().toISOString().split('T')[0]);
    setVParty('');
    setVAmount(0);
    setVCategory('ملاكي');
    setVSize('');
    setVQty(1);
    setVUnitCost(0);
    setVNotes('');
  };

  const buildEntryLinesForVoucher = (voucherData: Omit<Voucher, 'id' | 'voucherNumber' | 'postedToJournal' | 'linkedEntryId'>): JournalLine[] => {
    const qty = Math.max(1, Number(voucherData.quantity || 1));
    const catInfo = voucherData.tireCategory ? ` [${voucherData.tireCategory}${voucherData.tireSize ? ` - ${voucherData.tireSize}` : ''} ×${qty}]` : '';
    const margin = Number(voucherData.profitMargin || 0);

    if (voucherData.type === 'INVOICE_SALE') {
      if (margin > 0 && margin < voucherData.amount) {
        const costPart = Number((voucherData.amount - margin).toFixed(2));
        const profitPart = Number(margin.toFixed(2));
        return [
          { id: crypto.randomUUID(), accountCode: '1101', debit: voucherData.amount, credit: 0, memo: `تحصيل/بيع قطاعي${catInfo}` },
          { id: crypto.randomUUID(), accountCode: '5101', debit: 0, credit: costPart, memo: `تكلفة إطارات مباعة${catInfo}` },
          { id: crypto.randomUUID(), accountCode: '4101', debit: 0, credit: profitPart, memo: `هامش ربح بيع قطاعي${catInfo}` },
        ];
      }
      return [
        { id: crypto.randomUUID(), accountCode: '1103', debit: voucherData.amount, credit: 0, memo: `فاتورة بيع قطاعي${catInfo}` },
        { id: crypto.randomUUID(), accountCode: '4101', debit: 0, credit: voucherData.amount, memo: `إيرادات مبيعات إطارات${catInfo}` },
      ];
    }

    if (voucherData.type === 'INVOICE_PURCHASE') {
      return [
        { id: crypto.randomUUID(), accountCode: '1104', debit: voucherData.amount, credit: 0, memo: `شراء إطارات من مورد${catInfo}` },
        { id: crypto.randomUUID(), accountCode: '2101', debit: 0, credit: voucherData.amount, memo: `مستحق للمورد ${voucherData.partyName}` },
      ];
    }

    if (voucherData.type === 'RECEIPT') {
      return [
        { id: crypto.randomUUID(), accountCode: '1101', debit: voucherData.amount, credit: 0, memo: `سند قبض من ${voucherData.partyName}` },
        { id: crypto.randomUUID(), accountCode: '1103', debit: 0, credit: voucherData.amount, memo: `تسوية ذمم ${voucherData.partyName}` },
      ];
    }

    return [
      { id: crypto.randomUUID(), accountCode: '2101', debit: voucherData.amount, credit: 0, memo: `سداد للمورد ${voucherData.partyName}` },
      { id: crypto.randomUUID(), accountCode: '1101', debit: 0, credit: voucherData.amount, memo: `صرف من الخزينة${catInfo}` },
    ];
  };

  const handleSaveVoucher = (e: React.FormEvent) => {
    e.preventDefault();
    if (!vParty.trim() || vAmount <= 0) return;

    const qty = Math.max(1, Number(vQty || 1));
    const profitVal = vType === 'INVOICE_SALE' ? Number(calculatedProfitMargin.toFixed(2)) : undefined;

    if (editingVoucherId) {
      const existing = vouchers.find((item) => item.id === editingVoucherId);
      if (!existing) return;

      const updatedPayload: Omit<Voucher, 'id' | 'voucherNumber' | 'postedToJournal' | 'linkedEntryId'> = {
        date: vDate,
        type: vType,
        partyName: vParty.trim(),
        amount: Number(vAmount),
        notes: vNotes.trim(),
        tireCategory: vCategory,
        tireSize: vSize.trim(),
        quantity: qty,
        unitCost: Number(vUnitCost || 0),
        profitMargin: profitVal,
      };

      let updatedEntryId = existing.linkedEntryId;
      const descText = `مستند ${existing.voucherNumber} - ${updatedPayload.partyName} [${vCategory}${vSize ? ` ${vSize}` : ''} ×${qty}]${
        vType === 'INVOICE_SALE' && typeof profitVal === 'number' ? ` | هامش ربح: ${profitVal.toFixed(2)}` : ''
      }${updatedPayload.notes ? ` (${updatedPayload.notes})` : ''}`;

      if (existing.postedToJournal) {
        const newLines = buildEntryLinesForVoucher(updatedPayload);
        if (existing.linkedEntryId && entries.some((en) => en.id === existing.linkedEntryId)) {
          setEntries(
            entries.map((en) =>
              en.id === existing.linkedEntryId
                ? { ...en, date: vDate, description: descText, referenceDoc: existing.voucherNumber, lines: newLines }
                : en
            )
          );
        } else {
          const createdId = crypto.randomUUID();
          updatedEntryId = createdId;
          const nextNum = entries.reduce((max, item) => Math.max(max, item.entryNumber), 0) + 1;
          setEntries([
            {
              id: createdId,
              entryNumber: nextNum,
              date: vDate,
              description: descText,
              referenceDoc: existing.voucherNumber,
              isAdjusting: false,
              lines: newLines,
            },
            ...entries,
          ]);
        }
      }

      setVouchers(
        vouchers.map((item) =>
          item.id === editingVoucherId
            ? { ...item, ...updatedPayload, linkedEntryId: updatedEntryId }
            : item
        )
      );
      resetVoucherForm();
      return;
    }

    const nextDocNumber = `DOC-${1000 + vouchers.length + 1}`;
    const newVoucher: Voucher = {
      id: crypto.randomUUID(),
      voucherNumber: nextDocNumber,
      date: vDate,
      type: vType,
      partyName: vParty.trim(),
      amount: Number(vAmount),
      notes: vNotes.trim(),
      postedToJournal: false,
      tireCategory: vCategory,
      tireSize: vSize.trim(),
      quantity: qty,
      unitCost: Number(vUnitCost || 0),
      profitMargin: profitVal,
    };

    setVouchers([newVoucher, ...vouchers]);
    resetVoucherForm();
  };

  const handleEditVoucher = (v: Voucher) => {
    setEditingVoucherId(v.id);
    setVType(v.type);
    setVDate(v.date);
    setVParty(v.partyName);
    setVAmount(v.amount);
    setVCategory(v.tireCategory || 'ملاكي');
    setVSize(v.tireSize || '');
    setVQty(v.quantity || 1);
    setVUnitCost(v.unitCost || 0);
    setVNotes(v.notes || '');
    setActiveStep(1);
  };

  const handleDeleteVoucher = (v: Voucher) => {
    if (!confirm(`هل أنت متأكد من حذف المستند ${v.voucherNumber}؟ سيتم حذف القيد المرتبط به إن وجد وتحديث الأرصدة.`)) {
      return;
    }
    setVouchers(vouchers.filter((item) => item.id !== v.id));
    if (v.linkedEntryId) {
      setEntries(entries.filter((en) => en.id !== v.linkedEntryId));
    } else if (v.voucherNumber) {
      setEntries(entries.filter((en) => en.referenceDoc !== v.voucherNumber));
    }
    if (editingVoucherId === v.id) {
      resetVoucherForm();
    }
  };

  const convertVoucherToEntry = (v: Voucher) => {
    const qty = Math.max(1, Number(v.quantity || 1));
    const catPart = v.tireCategory ? ` [${v.tireCategory}${v.tireSize ? ` - ${v.tireSize}` : ''} ×${qty}]` : '';
    const marginPart =
      v.type === 'INVOICE_SALE' && typeof v.profitMargin === 'number'
        ? ` | هامش ربح: ${v.profitMargin.toFixed(2)}`
        : '';

    const entryId = v.linkedEntryId || crypto.randomUUID();
    const nextNum = entries.reduce((max, item) => Math.max(max, item.entryNumber), 0) + 1;
    const generatedLines = buildEntryLinesForVoucher(v);

    const newEntry: JournalEntry = {
      id: entryId,
      entryNumber: nextNum,
      date: v.date,
      description: `إثبات مستند ${v.voucherNumber} - ${v.partyName}${catPart}${marginPart}${v.notes ? ` (${v.notes})` : ''}`,
      referenceDoc: v.voucherNumber,
      isAdjusting: false,
      lines: generatedLines,
    };

    if (entries.some((en) => en.id === entryId)) {
      setEntries(entries.map((en) => (en.id === entryId ? { ...newEntry, entryNumber: en.entryNumber } : en)));
    } else {
      setEntries([newEntry, ...entries]);
    }

    setVouchers(
      vouchers.map((item) =>
        item.id === v.id ? { ...item, postedToJournal: true, linkedEntryId: entryId } : item
      )
    );
  };

  // حالة القيود اليومية والتسويات (إضافة + تعديل + حذف)
  const [editingEntryId, setEditingEntryId] = useState<string | null>(null);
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
    setLines([...lines, { id: crypto.randomUUID(), accountCode: accounts[0]?.code || '1101', debit: 0, credit: 0 }]);
  };

  const removeLine = (id: string) => {
    if (lines.length <= 2) return;
    setLines(lines.filter((l) => l.id !== id));
  };

  const resetEntryForm = () => {
    setEditingEntryId(null);
    setEntryDate(new Date().toISOString().split('T')[0]);
    setEntryDesc('');
    setEntryRef('');
    setLines([
      { id: crypto.randomUUID(), accountCode: '1101', debit: 0, credit: 0 },
      { id: crypto.randomUUID(), accountCode: '4101', debit: 0, credit: 0 },
    ]);
  };

  const handleEditEntry = (entry: JournalEntry) => {
    setEditingEntryId(entry.id);
    setEntryDate(entry.date);
    setEntryDesc(entry.description);
    setEntryRef(entry.referenceDoc || '');
    setLines(
      entry.lines.length >= 2
        ? entry.lines.map((l) => ({ ...l, id: l.id || crypto.randomUUID() }))
        : [
            { id: crypto.randomUUID(), accountCode: '1101', debit: 0, credit: 0 },
            { id: crypto.randomUUID(), accountCode: '4101', debit: 0, credit: 0 },
          ]
    );
    setActiveStep(entry.isAdjusting ? 6 : 2);
  };

  const saveJournalEntry = (isAdjusting: boolean) => {
    if (!isBalanced || !entryDesc.trim()) return;
    const validLines = lines.filter((l) => l.debit > 0 || l.credit > 0);

    if (editingEntryId) {
      setEntries(
        entries.map((e) =>
          e.id === editingEntryId
            ? { ...e, date: entryDate, description: entryDesc.trim(), referenceDoc: entryRef.trim(), isAdjusting, lines: validLines }
            : e
        )
      );
      resetEntryForm();
      return;
    }

    const nextNum = entries.reduce((max, item) => Math.max(max, item.entryNumber), 0) + 1;
    const newEntry: JournalEntry = {
      id: crypto.randomUUID(),
      entryNumber: nextNum,
      date: entryDate,
      description: entryDesc.trim(),
      referenceDoc: entryRef.trim(),
      isAdjusting,
      lines: validLines,
    };
    setEntries([newEntry, ...entries]);
    resetEntryForm();
  };

  const deleteEntry = (id: string) => {
    if (confirm('هل أنت متأكد من حذف هذا القيد؟ سيتم إعادة ترصيد الحسابات تلقائياً.')) {
      const targetEntry = entries.find((e) => e.id === id);
      setEntries(entries.filter((e) => e.id !== id));
      if (targetEntry?.referenceDoc) {
        setVouchers(
          vouchers.map((v) =>
            v.voucherNumber === targetEntry.referenceDoc || v.linkedEntryId === id
              ? { ...v, postedToJournal: false, linkedEntryId: undefined }
              : v
          )
        );
      }
      if (editingEntryId === id) {
        resetEntryForm();
      }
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

  const exportBackup = (autoDownload = true) => {
    const payload = JSON.stringify({ settings, accounts, vouchers, entries }, null, 2);
    const blob = new Blob([payload], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `tires-accounting-backup-${new Date().toISOString().split('T')[0]}.json`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    if (!autoDownload) return;
  };

  const importBackup = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (ev) => {
      try {
        const parsed = JSON.parse(ev.target?.result as string);
        if (parsed.settings) setSettings({ ...DEFAULT_SETTINGS, ...parsed.settings });
        if (parsed.accounts) setAccounts(parsed.accounts);
        if (parsed.vouchers) setVouchers(parsed.vouchers);
        if (parsed.entries) setEntries(parsed.entries);
        alert('تم استعادة النسخة الاحتياطية بنجاح!');
      } catch {
        alert('ملف النسخة الاحتياطية غير صالح.');
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  const handleResetAllData = () => {
    const firstConfirm = confirm(
      'تحذير: سيتم مسح جميع المستندات والقيود والأرصدة والبدء من الصفر. هل تريد المتابعة؟'
    );
    if (!firstConfirm) return;

    const takeBackupFirst = confirm('هل تريد تحميل نسخة احتياطية JSON للبيانات الحالية قبل التصفير؟');
    if (takeBackupFirst) {
      exportBackup(true);
    }

    setAccounts(INITIAL_ACCOUNTS);
    setVouchers([]);
    setEntries([]);
    resetVoucherForm();
    resetEntryForm();
    localStorage.setItem('acc_accounts', JSON.stringify(INITIAL_ACCOUNTS));
    localStorage.setItem('acc_vouchers', JSON.stringify([]));
    localStorage.setItem('acc_entries', JSON.stringify([]));
    alert('تم تصفير جميع البيانات بنجاح والعودة إلى نقطة البداية.');
  };

  const formatMoney = (n: number) =>
    `${Number(n || 0).toLocaleString('ar-EG', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} ${settings.currency}`;

  const filteredVouchers = useMemo(() => {
    if (categoryFilter === 'ALL') return vouchers;
    return vouchers.filter((v) => v.tireCategory === categoryFilter);
  }, [vouchers, categoryFilter]);

  return (
    <div className="min-h-screen bg-[#F7F5EE] text-[#1E293B] pb-12" dir="rtl">
      <header className="bg-[#1B4D3E] text-white shadow-md px-4 py-3">
        <div className="max-w-6xl mx-auto flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-xl font-extrabold tracking-wide flex items-center gap-2">
              <Scale className="w-6 h-6 text-[#F4B41A]" />
              {settings.storeName || 'نظام المحاسبة المتكامل'}
            </h1>
            <p className="text-xs text-emerald-100">
              إدارة وحسابات الإطارات (ملاكي • ربع نقل • مكروباص • نصف نقل) • هامش الربح والدورة المحاسبية
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <div className="bg-emerald-900/90 border border-emerald-700 px-3 py-1.5 rounded-xl text-xs flex items-center gap-1.5">
              <TrendingUp className="w-4 h-4 text-[#F4B41A]" />
              <span>إجمالي هامش الربح القطاعي:</span>
              <strong className="text-[#F4B41A]">{formatMoney(totalRetailProfit)}</strong>
            </div>
            <button
              onClick={() => exportBackup(true)}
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
        <div className="grid grid-cols-4 sm:grid-cols-8 gap-1.5 sm:gap-2 bg-white/70 p-2 rounded-2xl shadow-sm border border-stone-200">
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
              <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
                <h2 className="text-lg font-extrabold text-[#1B4D3E] flex items-center gap-2">
                  <Car className="w-5 h-5 text-[#F4B41A]" />
                  1. تسجيل فواتير الإطارات والمستندات (شراء من مورد • بيع قطاعي)
                </h2>
                {editingVoucherId && (
                  <button
                    type="button"
                    onClick={resetVoucherForm}
                    className="text-xs font-bold bg-stone-100 hover:bg-stone-200 text-stone-700 px-3 py-1.5 rounded-lg"
                  >
                    إلغاء وضع التعديل
                  </button>
                )}
              </div>

              <form onSubmit={handleSaveVoucher} className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-3">
                <div>
                  <label className="block text-xs font-bold mb-1">نوع المستند</label>
                  <select
                    value={vType}
                    onChange={(e) => setVType(e.target.value as Voucher['type'])}
                    className="w-full p-2.5 rounded-xl border border-stone-300 bg-[#F7F5EE] text-sm font-semibold"
                  >
                    <option value="INVOICE_SALE">فاتورة بيع قطاعي</option>
                    <option value="INVOICE_PURCHASE">فاتورة شراء من مورد</option>
                    <option value="RECEIPT">سند قبض (تحصيل)</option>
                    <option value="PAYMENT">سند صرف (سداد مورد/مصروف)</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-bold mb-1">فئة الإطار</label>
                  <select
                    value={vCategory}
                    onChange={(e) => setVCategory(e.target.value as TireCategory)}
                    className="w-full p-2.5 rounded-xl border border-stone-300 bg-[#F7F5EE] text-sm font-bold text-[#1B4D3E]"
                  >
                    {TIRE_CATEGORIES.map((cat) => (
                      <option key={cat} value={cat}>
                        {cat}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-bold mb-1">المقاس / النوع</label>
                  <input
                    type="text"
                    placeholder="مثال: 195/65R15 أو 225/70R15C"
                    value={vSize}
                    onChange={(e) => setVSize(e.target.value)}
                    className="w-full p-2.5 rounded-xl border border-stone-300 bg-[#F7F5EE] text-sm"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold mb-1">العدد (فردة)</label>
                  <input
                    type="number"
                    min="1"
                    step="1"
                    value={vQty || ''}
                    onChange={(e) => setVQty(Math.max(1, Number(e.target.value)))}
                    className="w-full p-2.5 rounded-xl border border-stone-300 bg-[#F7F5EE] text-sm font-bold"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold mb-1">الجهة / المورد / العميل</label>
                  <input
                    type="text"
                    required
                    placeholder="اسم المورد أو العميل..."
                    value={vParty}
                    onChange={(e) => setVParty(e.target.value)}
                    className="w-full p-2.5 rounded-xl border border-stone-300 bg-[#F7F5EE] text-sm"
                  />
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
                  <label className="block text-xs font-bold mb-1">
                    {vType === 'INVOICE_SALE' ? 'إجمالي سعر البيع القطاعي' : 'إجمالي قيمة المستند'}
                  </label>
                  <input
                    type="number"
                    required
                    min="0.01"
                    step="0.01"
                    value={vAmount || ''}
                    onChange={(e) => setVAmount(Number(e.target.value))}
                    className="w-full p-2.5 rounded-xl border border-stone-300 bg-[#F7F5EE] text-sm font-bold text-[#1B4D3E]"
                  />
                </div>

                {vType === 'INVOICE_SALE' && (
                  <div>
                    <label className="block text-xs font-bold mb-1">تكلفة الفردة (اختياري)</label>
                    <input
                      type="number"
                      min="0"
                      step="0.01"
                      placeholder="تُقدّر تلقائياً من الشراء"
                      value={vUnitCost || ''}
                      onChange={(e) => setVUnitCost(Number(e.target.value))}
                      className="w-full p-2.5 rounded-xl border border-stone-300 bg-[#F7F5EE] text-sm font-bold"
                    />
                  </div>
                )}

                <div className={vType === 'INVOICE_SALE' ? 'sm:col-span-2 lg:col-span-2' : 'sm:col-span-2 lg:col-span-3'}>
                  <label className="block text-xs font-bold mb-1">بيان / ملاحظات</label>
                  <input
                    type="text"
                    placeholder="نقدي / تحويل / إنستا باي / ملاحظات..."
                    value={vNotes}
                    onChange={(e) => setVNotes(e.target.value)}
                    className="w-full p-2.5 rounded-xl border border-stone-300 bg-[#F7F5EE] text-sm"
                  />
                </div>

                <div className="flex items-end sm:col-span-2 lg:col-span-2">
                  <button
                    type="submit"
                    className="w-full bg-[#1B4D3E] hover:bg-emerald-900 text-white font-bold py-2.5 px-4 rounded-xl transition"
                  >
                    {editingVoucherId ? 'حفظ تعديل المستند' : 'حفظ المستند'}
                  </button>
                </div>

                {vType === 'INVOICE_SALE' && vAmount > 0 && (
                  <div className="sm:col-span-2 lg:col-span-6 bg-emerald-50 border border-emerald-200 rounded-xl p-3 flex flex-wrap items-center justify-between gap-2 text-xs">
                    <span>
                      التكلفة المقدرة ({Math.max(1, vQty)} فردة): <strong>{formatMoney(estimatedCost)}</strong>
                    </span>
                    <span className="text-sm font-extrabold text-[#1B4D3E]">
                      هامش الربح المتوقع للفاتورة: {formatMoney(calculatedProfitMargin)}
                    </span>
                  </div>
                )}
              </form>
            </div>

            <div className="bg-white p-5 rounded-2xl shadow-sm border border-stone-200 overflow-x-auto">
              <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
                <h3 className="font-bold text-[#1B4D3E]">سجل المستندات المحفوظة ({filteredVouchers.length})</h3>
                <div className="flex flex-wrap items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => setCategoryFilter('ALL')}
                    className={`px-2.5 py-1 rounded-lg text-xs font-bold ${
                      categoryFilter === 'ALL' ? 'bg-[#1B4D3E] text-white' : 'bg-[#F7F5EE] text-stone-700'
                    }`}
                  >
                    الكل
                  </button>
                  {TIRE_CATEGORIES.map((cat) => (
                    <button
                      key={cat}
                      type="button"
                      onClick={() => setCategoryFilter(cat)}
                      className={`px-2.5 py-1 rounded-lg text-xs font-bold ${
                        categoryFilter === cat ? 'bg-[#1B4D3E] text-white' : 'bg-[#F7F5EE] text-stone-700'
                      }`}
                    >
                      {cat}
                    </button>
                  ))}
                </div>
              </div>

              <table className="w-full text-sm text-right">
                <thead className="bg-[#F7F5EE] text-[#1B4D3E]">
                  <tr>
                    <th className="p-3 rounded-r-xl">المستند</th>
                    <th className="p-3">التاريخ</th>
                    <th className="p-3">النوع والفئة</th>
                    <th className="p-3">الجهة</th>
                    <th className="p-3">المبلغ</th>
                    <th className="p-3">هامش الربح</th>
                    <th className="p-3 rounded-l-xl">الإجراءات</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-stone-100">
                  {filteredVouchers.length === 0 && (
                    <tr>
                      <td colSpan={7} className="text-center py-6 text-stone-400">
                        لا توجد مستندات مسجلة بعد
                      </td>
                    </tr>
                  )}
                  {filteredVouchers.map((v) => (
                    <tr key={v.id} className="hover:bg-stone-50">
                      <td className="p-3 font-bold">{v.voucherNumber}</td>
                      <td className="p-3">{v.date}</td>
                      <td className="p-3">
                        <div className="font-bold">
                          {v.type === 'INVOICE_SALE' && 'بيع قطاعي'}
                          {v.type === 'INVOICE_PURCHASE' && 'شراء مورد'}
                          {v.type === 'RECEIPT' && 'سند قبض'}
                          {v.type === 'PAYMENT' && 'سند صرف'}
                        </div>
                        <div className="text-xs text-stone-500">
                          {v.tireCategory || '-'} {v.tireSize ? `• ${v.tireSize}` : ''} {v.quantity ? `(${v.quantity})` : ''}
                        </div>
                      </td>
                      <td className="p-3">{v.partyName}</td>
                      <td className="p-3 font-bold text-[#1B4D3E]">{formatMoney(v.amount)}</td>
                      <td className="p-3 font-bold text-emerald-700">
                        {v.type === 'INVOICE_SALE' && typeof v.profitMargin === 'number'
                          ? formatMoney(v.profitMargin)
                          : '-'}
                      </td>
                      <td className="p-3">
                        <div className="flex flex-wrap items-center gap-1.5">
                          {v.postedToJournal ? (
                            <span className="inline-flex items-center gap-1 text-xs font-bold text-emerald-700 bg-emerald-50 px-2.5 py-1 rounded-lg">
                              <CheckCircle2 className="w-3.5 h-3.5" /> مرحّل
                            </span>
                          ) : (
                            <button
                              type="button"
                              onClick={() => convertVoucherToEntry(v)}
                              className="bg-[#F4B41A] hover:bg-amber-500 text-[#1B4D3E] text-xs font-extrabold px-2.5 py-1.5 rounded-lg transition"
                            >
                              ترحيل قيد ←
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => handleEditVoucher(v)}
                            title="تعديل المستند"
                            className="p-1.5 text-blue-700 hover:bg-blue-50 rounded-lg"
                          >
                            <Edit3 className="w-4 h-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDeleteVoucher(v)}
                            title="حذف المستند"
                            className="p-1.5 text-red-600 hover:bg-red-50 rounded-lg"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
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
                <div className="flex items-center gap-2">
                  {editingEntryId && (
                    <button
                      type="button"
                      onClick={resetEntryForm}
                      className="text-xs font-bold bg-stone-100 hover:bg-stone-200 text-stone-700 px-3 py-1.5 rounded-xl"
                    >
                      إلغاء التعديل
                    </button>
                  )}
                  <span className="bg-emerald-50 text-[#1B4D3E] text-xs font-bold px-3 py-1.5 rounded-xl border border-emerald-200">
                    {editingEntryId ? 'وضع تعديل قيد قائم' : `رقم القيد التالي: #${entries.length + 1}`}
                  </span>
                </div>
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
                    placeholder="مثال: إيداع رأس المال في الخزينة / بيع إطارات ملاكي نقدي..."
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
                {editingEntryId
                  ? 'حفظ تعديل القيد وإعادة الترحيل'
                  : activeStep === 2
                  ? 'اعتماد وترحيل القيد للأستاذ العام'
                  : 'اعتماد قيد التسوية'}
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
                      <div className="flex justify-between items-center border-b border-stone-200 pb-2 mb-2 gap-2">
                        <div className="flex flex-wrap items-center gap-2">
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
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => handleEditEntry(entry)}
                            title="تعديل القيد"
                            className="text-blue-700 hover:bg-blue-50 p-1.5 rounded-lg"
                          >
                            <Edit3 className="w-4 h-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => deleteEntry(entry.id)}
                            title="حذف القيد"
                            className="text-red-500 hover:bg-red-50 p-1.5 rounded-lg"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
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
                          : `0.00 ${settings.currency} (مقفل)`}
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
                  placeholder="اسم الحساب (مثال: إنستا باي / بنك)"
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

        {activeStep === 8 && (
          <div className="space-y-6">
            <div className="bg-white p-5 rounded-2xl shadow-sm border border-stone-200">
              <h2 className="text-lg font-extrabold text-[#1B4D3E] mb-4 flex items-center gap-2">
                <Settings className="w-5 h-5 text-[#F4B41A]" />
                8. إعدادات المعرض والنسخ الاحتياطي وتصفير البيانات
              </h2>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                <div>
                  <label className="block text-xs font-bold mb-1">اسم المعرض / النشاط</label>
                  <input
                    type="text"
                    value={settings.storeName}
                    onChange={(e) => setSettings({ ...settings, storeName: e.target.value })}
                    className="w-full p-2.5 rounded-xl border border-stone-300 bg-[#F7F5EE] text-sm font-bold"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold mb-1">رقم الهاتف</label>
                  <input
                    type="text"
                    value={settings.phone}
                    onChange={(e) => setSettings({ ...settings, phone: e.target.value })}
                    placeholder="رقم التواصل..."
                    className="w-full p-2.5 rounded-xl border border-stone-300 bg-[#F7F5EE] text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold mb-1">العنوان / الفرع</label>
                  <input
                    type="text"
                    value={settings.address}
                    onChange={(e) => setSettings({ ...settings, address: e.target.value })}
                    placeholder="العنوان..."
                    className="w-full p-2.5 rounded-xl border border-stone-300 bg-[#F7F5EE] text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold mb-1">رمز العملة</label>
                  <input
                    type="text"
                    value={settings.currency}
                    onChange={(e) => setSettings({ ...settings, currency: e.target.value || 'ج.م' })}
                    className="w-full p-2.5 rounded-xl border border-stone-300 bg-[#F7F5EE] text-sm font-bold"
                  />
                </div>
              </div>
            </div>

            <div className="bg-white p-5 rounded-2xl shadow-sm border border-stone-200 space-y-4">
              <h3 className="font-extrabold text-[#1B4D3E]">النسخ الاحتياطي وتصفير قاعدة البيانات</h3>
              <div className="flex flex-wrap items-center gap-3">
                <button
                  type="button"
                  onClick={() => exportBackup(true)}
                  className="flex items-center gap-2 bg-[#1B4D3E] hover:bg-emerald-900 text-white text-xs font-bold px-4 py-2.5 rounded-xl transition"
                >
                  <Download className="w-4 h-4 text-[#F4B41A]" />
                  تصدير نسخة احتياطية JSON
                </button>
                <label className="flex items-center gap-2 bg-stone-100 hover:bg-stone-200 text-[#1E293B] text-xs font-bold px-4 py-2.5 rounded-xl cursor-pointer transition border border-stone-300">
                  <Upload className="w-4 h-4 text-[#1B4D3E]" />
                  استعادة نسخة JSON
                  <input type="file" accept=".json" onChange={importBackup} className="hidden" />
                </label>
                <button
                  type="button"
                  onClick={handleResetAllData}
                  className="flex items-center gap-2 bg-red-600 hover:bg-red-700 text-white text-xs font-bold px-4 py-2.5 rounded-xl transition mr-auto"
                >
                  <RotateCcw className="w-4 h-4" />
                  تصفير جميع البيانات (البدء من الصفر)
                </button>
              </div>
              <p className="text-xs text-stone-500">
                عند الضغط على «تصفير جميع البيانات» سيُطلب منك التأكيد أولاً ثم يُعرض لك خيار تنزيل نسخة احتياطية JSON قبل المسح.
              </p>
            </div>
          </div>
        )}
      </main>
    </div>
  );
}
