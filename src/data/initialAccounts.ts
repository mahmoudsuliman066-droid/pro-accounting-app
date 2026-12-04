import { Account } from '../types';

export const INITIAL_ACCOUNTS: Account[] = [
  { code: '1101', name: 'الخزينة / الصندوق', type: 'ASSET', normalBalance: 'DEBIT' },
  { code: '1102', name: 'البنك الأهلي / الحساب الجاري', type: 'ASSET', normalBalance: 'DEBIT' },
  { code: '1103', name: 'العملاء / الذمم المدينة', type: 'ASSET', normalBalance: 'DEBIT' },
  { code: '1104', name: 'المخزون السلعي', type: 'ASSET', normalBalance: 'DEBIT' },
  { code: '1105', name: 'مصروفات مدفوعة مقدماً', type: 'ASSET', normalBalance: 'DEBIT' },
  { code: '1201', name: 'الأثاث والتجهيزات', type: 'ASSET', normalBalance: 'DEBIT' },
  { code: '1202', name: 'الأجهزة والمعدات', type: 'ASSET', normalBalance: 'DEBIT' },

  { code: '2101', name: 'الموردون / الذمم الدائنة', type: 'LIABILITY', normalBalance: 'CREDIT' },
  { code: '2102', name: 'أوراق الدفع', type: 'LIABILITY', normalBalance: 'CREDIT' },
  { code: '2103', name: 'مصروفات مستحقة الدفع', type: 'LIABILITY', normalBalance: 'CREDIT' },
  { code: '2104', name: 'مجمع إهلاك الأصول الثابتة', type: 'LIABILITY', normalBalance: 'CREDIT' },

  { code: '3101', name: 'رأس المال', type: 'EQUITY', normalBalance: 'CREDIT' },
  { code: '3102', name: 'الأرباح المحتجزة', type: 'EQUITY', normalBalance: 'CREDIT' },
  { code: '3103', name: 'المسحوبات الشخصية', type: 'EQUITY', normalBalance: 'DEBIT' },

  { code: '4101', name: 'إيرادات المبيعات', type: 'REVENUE', normalBalance: 'CREDIT' },
  { code: '4102', name: 'إيرادات خدمات وأخرى', type: 'REVENUE', normalBalance: 'CREDIT' },

  { code: '5101', name: 'تكلفة البضاعة المباعة / المشتريات', type: 'EXPENSE', normalBalance: 'DEBIT' },
  { code: '5102', name: 'الرواتب والأجور', type: 'EXPENSE', normalBalance: 'DEBIT' },
  { code: '5103', name: 'الإيجارات', type: 'EXPENSE', normalBalance: 'DEBIT' },
  { code: '5104', name: 'كهرباء ومياه واتصالات', type: 'EXPENSE', normalBalance: 'DEBIT' },
  { code: '5105', name: 'مصروف الإهلاك', type: 'EXPENSE', normalBalance: 'DEBIT' },
  { code: '5106', name: 'مصروفات عمومية وإدارية', type: 'EXPENSE', normalBalance: 'DEBIT' },
];
