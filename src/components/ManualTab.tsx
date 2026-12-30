import React, { useMemo, useState } from 'react';
import {
  CheckCircle2,
  Plus,
  Sparkles,
  AlertTriangle,
  Wand2,
} from 'lucide-react';
import { Category, ExpenseItem } from '../types';
import {
  classifyExpense,
  formatBRL,
  getTodayISO,
  parseManualInput,
} from '../utils/classifier';
import { CategoryIcon } from './CategoryIcon';

interface ManualTabProps {
  categories: Category[];
  onAddExpense: (item: ExpenseItem) => void;
  onLearnKeyword: (categoryId: string, keyword: string) => void;
  onCreateCategoryAndAssign: (name: string, keyword: string) => Category;
}

const EXAMPLES = [
  'gasolina 100 reais',
  'vinho 50 reais',
  'corte cabelo 20 reais',
  'troca oleo 180',
];

export function ManualTab({
  categories,
  onAddExpense,
  onLearnKeyword,
  onCreateCategoryAndAssign,
}: ManualTabProps) {
  const [quickInput, setQuickInput] = useState('');
  const [date, setDate] = useState(getTodayISO);
  const [selectedCategoryId, setSelectedCategoryId] = useState<string>('');
  const [newCategoryName, setNewCategoryName] = useState('');
  const [showNewCategoryForm, setShowNewCategoryForm] = useState(false);
  const [savedFeedback, setSavedFeedback] = useState<string | null>(null);

  const parsed = useMemo(() => parseManualInput(quickInput), [quickInput]);

  const autoCategory = useMemo(() => {
    if (!parsed.description) return null;
    return classifyExpense(parsed.description, categories);
  }, [parsed.description, categories]);

  const effectiveCategory = useMemo(() => {
    if (selectedCategoryId) {
      return categories.find((c) => c.id === selectedCategoryId) || null;
    }
    return autoCategory;
  }, [selectedCategoryId, autoCategory, categories]);

  const needsCategoryRegistration =
    parsed.description.length > 0 && parsed.amount !== null && !effectiveCategory;

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    if (!parsed.description || parsed.amount === null || parsed.amount <= 0) {
      return;
    }

    let finalCategory = effectiveCategory;

    if (!finalCategory && newCategoryName.trim()) {
      finalCategory = onCreateCategoryAndAssign(
        newCategoryName.trim(),
        parsed.description
      );
    }

    if (!finalCategory) {
      setShowNewCategoryForm(true);
      return;
    }

    // If user manually picked a category different from auto-match, learn keyword
    if (selectedCategoryId && (!autoCategory || autoCategory.id !== selectedCategoryId)) {
      onLearnKeyword(finalCategory.id, parsed.description);
    }

    onAddExpense({
      id: `exp-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      description:
        parsed.description.charAt(0).toUpperCase() + parsed.description.slice(1),
      amount: parsed.amount,
      categoryId: finalCategory.id,
      date,
      source: 'manual',
      createdAt: new Date().toISOString(),
    });

    setSavedFeedback(
      `Salvo: ${parsed.description} (${formatBRL(parsed.amount)}) em ${finalCategory.name}`
    );
    setQuickInput('');
    setSelectedCategoryId('');
    setNewCategoryName('');
    setShowNewCategoryForm(false);

    setTimeout(() => setSavedFeedback(null), 3500);
  };

  return (
    <div className="space-y-4 pb-6">
      <form onSubmit={handleSave} className="ios-card p-4 space-y-4">
        <div>
          <h2 className="text-[16px] font-semibold text-[#1C1C1E]">
            Entrada Rápida Manual
          </h2>
          <p className="text-xs text-ios-gray mt-0.5">
            Digite o gasto e o valor. Ex: <strong>gasolina 100 reais</strong>
          </p>
        </div>

        <div className="space-y-2">
          <div className="relative">
            <Wand2 className="w-4 h-4 text-ios-blue absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={quickInput}
              onChange={(e) => {
                setQuickInput(e.target.value);
                setSelectedCategoryId('');
                setShowNewCategoryForm(false);
              }}
              placeholder="Ex: gasolina 100 reais"
              className="w-full bg-ios-bg rounded-xl pl-10 pr-4 py-3.5 text-[15px] outline-none focus:ring-2 focus:ring-ios-blue/40 transition"
            />
          </div>

          {/* Quick Example Chips */}
          <div className="flex gap-1.5 overflow-x-auto no-scrollbar py-0.5">
            {EXAMPLES.map((ex) => (
              <button
                key={ex}
                type="button"
                onClick={() => {
                  setQuickInput(ex);
                  setSelectedCategoryId('');
                  setShowNewCategoryForm(false);
                }}
                className="shrink-0 text-[11px] font-medium px-2.5 py-1 rounded-full bg-ios-bg text-[#3A3A3C] hover:bg-ios-blue/10 hover:text-ios-blue transition"
              >
                {ex}
              </button>
            ))}
          </div>
        </div>

        {/* Live Parsed Preview */}
        {parsed.description && (
          <div className="bg-ios-bg/70 rounded-xl p-3 space-y-2.5">
            <div className="flex items-center justify-between text-sm">
              <span className="text-ios-gray">Descrição</span>
              <span className="font-semibold text-[#1C1C1E] capitalize">
                {parsed.description}
              </span>
            </div>
            <div className="flex items-center justify-between text-sm">
              <span className="text-ios-gray">Valor identificado</span>
              <span className="font-bold text-ios-blue">
                {parsed.amount !== null ? formatBRL(parsed.amount) : '—'}
              </span>
            </div>
            <div className="flex items-center justify-between text-sm">
              <span className="text-ios-gray">Categoria</span>
              {effectiveCategory ? (
                <span
                  className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold text-white"
                  style={{ backgroundColor: effectiveCategory.color }}
                >
                  <CategoryIcon icon={effectiveCategory.icon} className="w-3.5 h-3.5" />
                  {effectiveCategory.name}
                </span>
              ) : (
                <span className="inline-flex items-center gap-1 text-xs font-semibold text-[#9a5b00]">
                  <AlertTriangle className="w-3.5 h-3.5" />
                  Não encontrada
                </span>
              )}
            </div>
          </div>
        )}

        {/* If no category matched, offer to associate OR create new */}
        {(needsCategoryRegistration || showNewCategoryForm) && (
          <div className="bg-ios-orange/10 border border-ios-orange/30 rounded-xl p-3.5 space-y-3">
            <div className="flex items-start gap-2 text-xs text-[#8a5200]">
              <Sparkles className="w-4 h-4 shrink-0 mt-0.5 text-ios-orange" />
              <span>
                Não encontramos uma categoria para <strong>"{parsed.description}"</strong>.
                Escolha uma existente (o app aprenderá automaticamente) ou crie uma nova:
              </span>
            </div>

            <select
              value={selectedCategoryId}
              onChange={(e) => {
                setSelectedCategoryId(e.target.value);
                if (e.target.value) setNewCategoryName('');
              }}
              className="w-full bg-white rounded-xl px-3 py-2.5 text-sm border border-black/10 outline-none"
            >
              <option value="">Escolher categoria existente...</option>
              {categories.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>

            <div className="relative flex items-center">
              <div className="flex-1 border-t border-ios-orange/25" />
              <span className="px-2 text-[11px] text-[#8a5200] font-medium">
                ou criar nova
              </span>
              <div className="flex-1 border-t border-ios-orange/25" />
            </div>

            <input
              type="text"
              value={newCategoryName}
              onChange={(e) => {
                setNewCategoryName(e.target.value);
                if (e.target.value) setSelectedCategoryId('');
              }}
              placeholder="Nome da nova categoria (ex: Pet Shop)"
              className="w-full bg-white rounded-xl px-3 py-2.5 text-sm border border-black/10 outline-none focus:ring-2 focus:ring-ios-blue/40"
            />
          </div>
        )}

        {/* Optional override date & category */}
        <div className="grid grid-cols-2 gap-2.5">
          <div>
            <label className="block text-[11px] font-medium text-ios-gray mb-1">
              Data
            </label>
            <input
              type="date"
              value={date}
              onChange={(e) => setDate(e.target.value)}
              className="w-full bg-ios-bg rounded-xl px-3 py-2 text-sm outline-none"
            />
          </div>
          <div>
            <label className="block text-[11px] font-medium text-ios-gray mb-1">
              Alterar categoria
            </label>
            <select
              value={selectedCategoryId || autoCategory?.id || ''}
              onChange={(e) => setSelectedCategoryId(e.target.value)}
              className="w-full bg-ios-bg rounded-xl px-3 py-2 text-sm outline-none"
            >
              <option value="">Automático</option>
              {categories.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          </div>
        </div>

        <button
          type="submit"
          disabled={!parsed.description || parsed.amount === null || parsed.amount <= 0}
          className="w-full bg-ios-blue text-white font-semibold text-sm py-3.5 rounded-xl flex items-center justify-center gap-2 active:scale-[0.98] transition disabled:opacity-40"
        >
          <Plus className="w-4 h-4" />
          Salvar Gasto
        </button>

        {savedFeedback && (
          <div className="bg-ios-green/15 text-[#1b7a34] text-sm font-medium rounded-xl p-3 flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 shrink-0" />
            <span>{savedFeedback}</span>
          </div>
        )}
      </form>
    </div>
  );
}
