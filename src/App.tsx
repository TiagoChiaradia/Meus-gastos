import React, { useEffect, useState } from 'react';
import { BarChart3, Camera, PlusCircle, SlidersHorizontal } from 'lucide-react';
import { Category, ExpenseItem, TabId } from './types';
import { db } from './services/db';
import { normalizeText } from './utils/classifier';
import { DashboardTab } from './components/DashboardTab';
import { ScanTab } from './components/ScanTab';
import { ManualTab } from './components/ManualTab';
import { CategoriesTab } from './components/CategoriesTab';

const NEW_CAT_COLORS = [
  '#30B0C7',
  '#5856D6',
  '#FF2D55',
  '#34C759',
  '#FF9500',
  '#AF52DE',
  '#007AFF',
];

const TAB_TITLES: Record<TabId, string> = {
  dashboard: 'Resumo',
  scan: 'Ler Cupom',
  manual: 'Novo Gasto',
  categories: 'Categorias',
};

export function App() {
  const [activeTab, setActiveTab] = useState<TabId>('dashboard');
  const [categories, setCategories] = useState<Category[]>([]);
  const [expenses, setExpenses] = useState<ExpenseItem[]>([]);
  const [dbSource, setDbSource] = useState<'supabase' | 'local'>('local');
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    let active = true;
    db.init().then((initial) => {
      if (!active) return;
      setCategories(initial.categories);
      setExpenses(initial.expenses);
      setDbSource(initial.source);
      setLoaded(true);
    });
    return () => {
      active = false;
    };
  }, []);

  const persistCategories = (next: Category[]) => {
    setCategories(next);
    db.saveCategories(next);
  };

  const persistExpenses = (next: ExpenseItem[]) => {
    setExpenses(next);
    db.saveExpenses(next);
  };

  const handleAddExpense = (item: ExpenseItem) => {
    persistExpenses([item, ...expenses]);
    void db.insertExpenses([item]);
  };

  const handleAddExpenses = (items: ExpenseItem[]) => {
    persistExpenses([...items, ...expenses]);
    void db.insertExpenses(items);
  };

  const handleDeleteExpense = (id: string) => {
    persistExpenses(expenses.filter((e) => e.id !== id));
    void db.deleteExpense(id);
  };

  const handleAddCategory = (name: string, color: string, icon: string) => {
    const newCat: Category = {
      id: `cat-${Date.now()}`,
      name,
      color,
      icon,
      keywords: [],
    };
    persistCategories([...categories, newCat]);
    void db.upsertCategory(newCat);
  };

  const handleDeleteCategory = (id: string) => {
    if (!window.confirm('Deseja excluir esta categoria?')) return;
    persistCategories(categories.filter((c) => c.id !== id));
    void db.deleteCategory(id);
  };

  const handleAddKeyword = (categoryId: string, keyword: string) => {
    const clean = keyword.trim().toLowerCase();
    if (!clean) return;
    const normNew = normalizeText(clean);
    let updatedCat: Category | null = null;

    const next = categories.map((cat) => {
      if (cat.id !== categoryId) return cat;
      const exists = cat.keywords.some((k) => normalizeText(k) === normNew);
      if (exists) return cat;
      updatedCat = { ...cat, keywords: [...cat.keywords, clean] };
      return updatedCat;
    });

    persistCategories(next);
    if (updatedCat) void db.upsertCategory(updatedCat);
  };

  const handleRemoveKeyword = (categoryId: string, keyword: string) => {
    let updatedCat: Category | null = null;
    const next = categories.map((cat) => {
      if (cat.id !== categoryId) return cat;
      updatedCat = { ...cat, keywords: cat.keywords.filter((k) => k !== keyword) };
      return updatedCat;
    });
    persistCategories(next);
    if (updatedCat) void db.upsertCategory(updatedCat);
  };

  const handleCreateCategoryAndAssign = (
    name: string,
    keyword: string
  ): Category => {
    const color = NEW_CAT_COLORS[categories.length % NEW_CAT_COLORS.length];
    const cleanKw = keyword.trim().toLowerCase();
    const newCat: Category = {
      id: `cat-${Date.now()}`,
      name,
      color,
      icon: 'tag',
      keywords: cleanKw ? [cleanKw] : [],
    };
    persistCategories([...categories, newCat]);
    void db.upsertCategory(newCat);
    return newCat;
  };

  const handleExportBackup = () => {
    const json = db.exportBackup();
    const blob = new Blob([json], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `meus-gastos-backup-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleResetDefaults = () => {
    if (!window.confirm('Restaurar categorias e dados de exemplo iniciais?')) {
      return;
    }
    void db.resetToDefaults().then((reset) => {
      setCategories(reset.categories);
      setExpenses(reset.expenses);
    });
  };

  if (!loaded) {
    return (
      <div className="min-h-screen bg-ios-bg flex items-center justify-center text-sm text-ios-gray">
        Carregando dados...
      </div>
    );
  }

  const navItems: { id: TabId; label: string; Icon: React.FC<{ className?: string }> }[] = [
    { id: 'dashboard', label: 'Gráficos', Icon: BarChart3 },
    { id: 'scan', label: 'Cupom', Icon: Camera },
    { id: 'manual', label: 'Manual', Icon: PlusCircle },
    { id: 'categories', label: 'Configurar', Icon: SlidersHorizontal },
  ];

  return (
    <div className="min-h-screen bg-[#E5E5EA] sm:py-6 flex justify-center">
      {/* iPhone-like shell on desktop, fullscreen on mobile/iOS */}
      <div className="w-full sm:max-w-[430px] min-h-screen sm:min-h-[844px] sm:max-h-[90vh] bg-ios-bg flex flex-col relative sm:rounded-[40px] sm:shadow-[0_20px_60px_rgba(0,0,0,0.22)] sm:border-[8px] sm:border-[#1C1C1E] overflow-hidden">
        {/* Top iOS Navigation Bar */}
        <header className="sticky top-0 z-20 ios-blur bg-ios-bg/85 border-b border-black/[0.06] safe-top px-4 pt-3 pb-2.5 flex items-center justify-between">
          <div>
            <p className="text-[11px] font-medium text-ios-gray uppercase tracking-wider">
              Meus Gastos
            </p>
            <h1 className="text-[22px] font-bold tracking-tight text-[#1C1C1E] leading-tight">
              {TAB_TITLES[activeTab]}
            </h1>
          </div>
          <div
            className={`text-[11px] font-semibold px-2.5 py-1 rounded-full ${
              dbSource === 'supabase'
                ? 'bg-[#3ECF8E]/20 text-[#146c43]'
                : 'bg-ios-orange/15 text-[#9a5b00]'
            }`}
          >
            {dbSource === 'supabase' ? 'Supabase' : 'Local DB'}
          </div>
        </header>

        {/* Scrollable Content Area */}
        <main className="flex-1 overflow-y-auto px-4 pt-4 pb-24">
          {activeTab === 'dashboard' && (
            <DashboardTab
              expenses={expenses}
              categories={categories}
              onDeleteExpense={handleDeleteExpense}
            />
          )}
          {activeTab === 'scan' && (
            <ScanTab
              categories={categories}
              onAddExpenses={handleAddExpenses}
              onLearnKeyword={handleAddKeyword}
              onCreateCategoryAndAssign={handleCreateCategoryAndAssign}
            />
          )}
          {activeTab === 'manual' && (
            <ManualTab
              categories={categories}
              onAddExpense={handleAddExpense}
              onLearnKeyword={handleAddKeyword}
              onCreateCategoryAndAssign={handleCreateCategoryAndAssign}
            />
          )}
          {activeTab === 'categories' && (
            <CategoriesTab
              categories={categories}
              onAddCategory={handleAddCategory}
              onDeleteCategory={handleDeleteCategory}
              onAddKeyword={handleAddKeyword}
              onRemoveKeyword={handleRemoveKeyword}
              onExportBackup={handleExportBackup}
              onResetDefaults={handleResetDefaults}
            />
          )}
        </main>

        {/* Bottom iOS Tab Bar */}
        <nav className="absolute sm:sticky bottom-0 inset-x-0 z-30 ios-blur bg-white/85 border-t border-black/[0.08] safe-bottom">
          <div className="grid grid-cols-4 px-2 pt-2 pb-1.5">
            {navItems.map(({ id, label, Icon }) => {
              const active = activeTab === id;
              return (
                <button
                  key={id}
                  onClick={() => setActiveTab(id)}
                  className={`flex flex-col items-center justify-center gap-0.5 py-1 rounded-xl transition ${
                    active ? 'text-ios-blue' : 'text-ios-gray hover:text-[#3A3A3C]'
                  }`}
                >
                  <Icon className="w-[22px] h-[22px]" />
                  <span className="text-[10px] font-semibold">{label}</span>
                </button>
              );
            })}
          </div>
        </nav>
      </div>
    </div>
  );
}

export default App;
