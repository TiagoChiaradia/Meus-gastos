import { Category, ExpenseItem } from '../types';
import { DEFAULT_CATEGORIES, SEED_EXPENSES } from '../data/defaults';
import { isSupabaseConfigured, supabase } from './supabase';

const STORAGE_KEYS = {
  categories: 'meus_gastos_categories_v1',
  expenses: 'meus_gastos_expenses_v1',
  initialized: 'meus_gastos_initialized_v1',
};

interface ExpenseRow {
  id: string;
  description: string;
  amount: number | string;
  category_id: string | null;
  date: string;
  source: 'manual' | 'ocr';
  receipt_id: string | null;
  created_at: string;
}

function toExpenseItem(row: ExpenseRow): ExpenseItem {
  return {
    id: row.id,
    description: row.description,
    amount: Number(row.amount),
    categoryId: row.category_id || '',
    date: row.date,
    source: row.source,
    receiptId: row.receipt_id || undefined,
    createdAt: row.created_at,
  };
}

function toExpenseRow(item: ExpenseItem): ExpenseRow {
  return {
    id: item.id,
    description: item.description,
    amount: item.amount,
    category_id: item.categoryId || null,
    date: item.date,
    source: item.source,
    receipt_id: item.receiptId || null,
    created_at: item.createdAt,
  };
}

function initLocal(): { categories: Category[]; expenses: ExpenseItem[] } {
  const isInit = localStorage.getItem(STORAGE_KEYS.initialized);
  if (!isInit) {
    localStorage.setItem(STORAGE_KEYS.categories, JSON.stringify(DEFAULT_CATEGORIES));
    localStorage.setItem(STORAGE_KEYS.expenses, JSON.stringify(SEED_EXPENSES));
    localStorage.setItem(STORAGE_KEYS.initialized, 'true');
    return { categories: DEFAULT_CATEGORIES, expenses: SEED_EXPENSES };
  }
  return {
    categories: getLocalCategories(),
    expenses: getLocalExpenses(),
  };
}

function getLocalCategories(): Category[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.categories);
    return raw ? (JSON.parse(raw) as Category[]) : DEFAULT_CATEGORIES;
  } catch {
    return DEFAULT_CATEGORIES;
  }
}

function getLocalExpenses(): ExpenseItem[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.expenses);
    return raw ? (JSON.parse(raw) as ExpenseItem[]) : [];
  } catch {
    return [];
  }
}

/**
 * Database repository:
 * - Uses Supabase (PostgreSQL in the cloud) when VITE_SUPABASE_URL and
 *   VITE_SUPABASE_ANON_KEY are configured in .env.local.
 * - Falls back gracefully to localStorage otherwise.
 */
export const db = {
  isCloud(): boolean {
    return isSupabaseConfigured;
  },

  async init(): Promise<{
    categories: Category[];
    expenses: ExpenseItem[];
    source: 'supabase' | 'local';
  }> {
    if (!supabase) {
      const local = initLocal();
      return { ...local, source: 'local' };
    }

    const [{ data: catRows, error: catErr }, { data: expRows, error: expErr }] =
      await Promise.all([
        supabase.from('categories').select('*').order('name'),
        supabase.from('expenses').select('*').order('date', { ascending: false }),
      ]);

    if (catErr || expErr) {
      console.error('Erro ao conectar no Supabase, usando fallback local:', catErr || expErr);
      const local = initLocal();
      return { ...local, source: 'local' };
    }

    let categories: Category[] = (catRows || []).map((c) => ({
      id: c.id,
      name: c.name,
      color: c.color,
      icon: c.icon,
      keywords: Array.isArray(c.keywords) ? c.keywords : [],
    }));

    // Seed default categories automatically if table is empty
    if (categories.length === 0) {
      await supabase.from('categories').insert(DEFAULT_CATEGORIES);
      categories = DEFAULT_CATEGORIES;
    }

    const expenses = (expRows || []).map((r) => toExpenseItem(r as ExpenseRow));
    return { categories, expenses, source: 'supabase' };
  },

  saveCategories(categories: Category[]): void {
    localStorage.setItem(STORAGE_KEYS.categories, JSON.stringify(categories));
  },

  saveExpenses(expenses: ExpenseItem[]): void {
    localStorage.setItem(STORAGE_KEYS.expenses, JSON.stringify(expenses));
  },

  async upsertCategory(category: Category): Promise<void> {
    if (!supabase) return;
    const { error } = await supabase.from('categories').upsert({
      id: category.id,
      name: category.name,
      color: category.color,
      icon: category.icon,
      keywords: category.keywords,
    });
    if (error) {
      console.error('Erro ao salvar categoria no Supabase:', error);
    }
  },

  async deleteCategory(id: string): Promise<void> {
    if (!supabase) return;
    const { error } = await supabase.from('categories').delete().eq('id', id);
    if (error) {
      console.error('Erro ao excluir categoria no Supabase:', error);
    }
  },

  async insertExpenses(items: ExpenseItem[]): Promise<void> {
    if (!supabase || items.length === 0) return;
    const { error } = await supabase.from('expenses').insert(items.map(toExpenseRow));
    if (error) {
      console.error('Erro ao salvar gasto no Supabase:', error);
      alert(`Erro ao salvar no Supabase: ${error.message}`);
    }
  },

  async deleteExpense(id: string): Promise<void> {
    if (!supabase) return;
    const { error } = await supabase.from('expenses').delete().eq('id', id);
    if (error) {
      console.error('Erro ao excluir gasto no Supabase:', error);
    }
  },

  async resetToDefaults(): Promise<{ categories: Category[]; expenses: ExpenseItem[] }> {
    localStorage.setItem(STORAGE_KEYS.categories, JSON.stringify(DEFAULT_CATEGORIES));
    localStorage.setItem(STORAGE_KEYS.expenses, JSON.stringify(SEED_EXPENSES));
    localStorage.setItem(STORAGE_KEYS.initialized, 'true');

    if (supabase) {
      await supabase.from('categories').upsert(DEFAULT_CATEGORIES);
      return { categories: DEFAULT_CATEGORIES, expenses: SEED_EXPENSES };
    }
    return { categories: DEFAULT_CATEGORIES, expenses: SEED_EXPENSES };
  },

  exportBackup(): string {
    return JSON.stringify(
      {
        version: 1,
        exportedAt: new Date().toISOString(),
        categories: getLocalCategories(),
        expenses: getLocalExpenses(),
      },
      null,
      2
    );
  },
};
