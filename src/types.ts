export interface Category {
  id: string;
  name: string;
  color: string;
  icon: string;
  keywords: string[];
}

export interface ExpenseItem {
  id: string;
  description: string;
  amount: number;
  categoryId: string;
  date: string; // YYYY-MM-DD
  source: 'manual' | 'ocr';
  receiptId?: string;
  createdAt: string;
}

export type TabId = 'dashboard' | 'scan' | 'manual' | 'categories';

export type PeriodFilter = 'day' | 'week' | 'month' | 'custom';
