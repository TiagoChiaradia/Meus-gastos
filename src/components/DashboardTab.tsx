import React, { useMemo, useState } from 'react';
import {
  ResponsiveContainer,
  PieChart,
  Pie,
  Cell,
  Tooltip,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
} from 'recharts';
import { Trash2, Calendar, Camera, Keyboard, TrendingUp } from 'lucide-react';
import { Category, ExpenseItem, PeriodFilter } from '../types';
import { formatBRL, formatDateBR, getTodayISO } from '../utils/classifier';
import { CategoryIcon } from './CategoryIcon';

interface DashboardTabProps {
  expenses: ExpenseItem[];
  categories: Category[];
  onDeleteExpense: (id: string) => void;
}

export function DashboardTab({
  expenses,
  categories,
  onDeleteExpense,
}: DashboardTabProps) {
  const [period, setPeriod] = useState<PeriodFilter>('month');
  const [customStart, setCustomStart] = useState(() => {
    const d = new Date();
    d.setDate(d.getDate() - 30);
    return d.toISOString().slice(0, 10);
  });
  const [customEnd, setCustomEnd] = useState(getTodayISO);
  const [chartType, setChartType] = useState<'donut' | 'bar'>('donut');

  const categoryMap = useMemo(() => {
    const map = new Map<string, Category>();
    categories.forEach((c) => map.set(c.id, c));
    return map;
  }, [categories]);

  const filteredExpenses = useMemo(() => {
    const today = getTodayISO();
    const now = new Date();

    return expenses
      .filter((exp) => {
        if (period === 'day') {
          return exp.date === today;
        }
        if (period === 'week') {
          const d = new Date(now);
          d.setDate(d.getDate() - 6);
          const start = d.toISOString().slice(0, 10);
          return exp.date >= start && exp.date <= today;
        }
        if (period === 'month') {
          const ym = today.slice(0, 7);
          return exp.date.startsWith(ym);
        }
        return exp.date >= customStart && exp.date <= customEnd;
      })
      .sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : b.createdAt.localeCompare(a.createdAt)));
  }, [expenses, period, customStart, customEnd]);

  const totalsByCategory = useMemo(() => {
    const totals = new Map<string, number>();
    for (const exp of filteredExpenses) {
      totals.set(exp.categoryId, (totals.get(exp.categoryId) || 0) + exp.amount);
    }

    return Array.from(totals.entries())
      .map(([categoryId, total]) => {
        const cat = categoryMap.get(categoryId);
        return {
          id: categoryId,
          name: cat ? cat.name : 'Sem categoria',
          color: cat ? cat.color : '#8E8E93',
          icon: cat ? cat.icon : 'tag',
          total: Math.round(total * 100) / 100,
        };
      })
      .sort((a, b) => b.total - a.total);
  }, [filteredExpenses, categoryMap]);

  const grandTotal = useMemo(
    () => filteredExpenses.reduce((sum, e) => sum + e.amount, 0),
    [filteredExpenses]
  );

  const periodLabels: { id: PeriodFilter; label: string }[] = [
    { id: 'day', label: 'Hoje' },
    { id: 'week', label: '7 dias' },
    { id: 'month', label: 'Mês' },
    { id: 'custom', label: 'Período' },
  ];

  return (
    <div className="space-y-4 pb-6">
      {/* Segmented Period Picker (iOS style) */}
      <div className="bg-[#E5E5EA]/80 p-1 rounded-xl grid grid-cols-4 gap-1">
        {periodLabels.map((p) => (
          <button
            key={p.id}
            onClick={() => setPeriod(p.id)}
            className={`py-1.5 px-2 rounded-lg text-[13px] font-semibold transition-all ${
              period === p.id
                ? 'bg-white text-[#1C1C1E] shadow-sm'
                : 'text-[#636366] hover:text-[#1C1C1E]'
            }`}
          >
            {p.label}
          </button>
        ))}
      </div>

      {period === 'custom' && (
        <div className="ios-card p-3 flex items-center gap-2">
          <Calendar className="w-4 h-4 text-ios-blue shrink-0" />
          <input
            type="date"
            value={customStart}
            onChange={(e) => setCustomStart(e.target.value)}
            className="flex-1 text-sm bg-ios-bg rounded-lg px-2.5 py-1.5 outline-none focus:ring-2 focus:ring-ios-blue/30"
          />
          <span className="text-xs text-ios-gray font-medium">até</span>
          <input
            type="date"
            value={customEnd}
            onChange={(e) => setCustomEnd(e.target.value)}
            className="flex-1 text-sm bg-ios-bg rounded-lg px-2.5 py-1.5 outline-none focus:ring-2 focus:ring-ios-blue/30"
          />
        </div>
      )}

      {/* Hero Total Card */}
      <div className="bg-gradient-to-br from-[#007AFF] to-[#5856D6] rounded-3xl p-5 text-white shadow-lg shadow-blue-500/20">
        <div className="flex items-center justify-between opacity-90 text-sm font-medium">
          <span>Total no período</span>
          <TrendingUp className="w-4 h-4" />
        </div>
        <div className="text-3xl font-bold tracking-tight mt-1">
          {formatBRL(grandTotal)}
        </div>
        <div className="mt-2 text-xs opacity-85 flex items-center gap-3">
          <span>{filteredExpenses.length} lançamentos</span>
          <span>•</span>
          <span>{totalsByCategory.length} categorias</span>
        </div>
      </div>

      {/* Chart Card */}
      <div className="ios-card p-4">
        <div className="flex items-center justify-between mb-3">
          <h2 className="text-[15px] font-semibold text-[#1C1C1E]">
            Gastos por Categoria
          </h2>
          <div className="bg-ios-bg p-0.5 rounded-lg flex text-xs font-medium">
            <button
              onClick={() => setChartType('donut')}
              className={`px-2.5 py-1 rounded-md transition ${
                chartType === 'donut'
                  ? 'bg-white shadow-sm text-[#1C1C1E]'
                  : 'text-ios-gray'
              }`}
            >
              Pizza
            </button>
            <button
              onClick={() => setChartType('bar')}
              className={`px-2.5 py-1 rounded-md transition ${
                chartType === 'bar'
                  ? 'bg-white shadow-sm text-[#1C1C1E]'
                  : 'text-ios-gray'
              }`}
            >
              Barras
            </button>
          </div>
        </div>

        {totalsByCategory.length === 0 ? (
          <div className="py-10 text-center text-sm text-ios-gray">
            Nenhum gasto encontrado neste período.
          </div>
        ) : (
          <>
            <div className="h-56 w-full">
              <ResponsiveContainer width="100%" height="100%">
                {chartType === 'donut' ? (
                  <PieChart>
                    <Pie
                      data={totalsByCategory}
                      dataKey="total"
                      nameKey="name"
                      cx="50%"
                      cy="50%"
                      innerRadius={56}
                      outerRadius={86}
                      paddingAngle={2}
                      stroke="none"
                    >
                      {totalsByCategory.map((entry) => (
                        <Cell key={entry.id} fill={entry.color} />
                      ))}
                    </Pie>
                    <Tooltip
                      formatter={(value: number) => formatBRL(value)}
                      contentStyle={{
                        borderRadius: 12,
                        border: 'none',
                        boxShadow: '0 4px 14px rgba(0,0,0,0.12)',
                        fontSize: 13,
                      }}
                    />
                  </PieChart>
                ) : (
                  <BarChart
                    data={totalsByCategory}
                    layout="vertical"
                    margin={{ top: 4, right: 16, left: 4, bottom: 4 }}
                  >
                    <CartesianGrid strokeDasharray="3 3" horizontal={false} stroke="#E5E5EA" />
                    <XAxis type="number" hide />
                    <YAxis
                      type="category"
                      dataKey="name"
                      width={110}
                      tick={{ fontSize: 11, fill: '#3A3A3C' }}
                      axisLine={false}
                      tickLine={false}
                    />
                    <Tooltip
                      formatter={(value: number) => formatBRL(value)}
                      contentStyle={{
                        borderRadius: 12,
                        border: 'none',
                        boxShadow: '0 4px 14px rgba(0,0,0,0.12)',
                        fontSize: 13,
                      }}
                    />
                    <Bar dataKey="total" radius={[0, 8, 8, 0]}>
                      {totalsByCategory.map((entry) => (
                        <Cell key={entry.id} fill={entry.color} />
                      ))}
                    </Bar>
                  </BarChart>
                )}
              </ResponsiveContainer>
            </div>

            {/* Category Breakdown List */}
            <div className="mt-3 divide-y divide-ios-separator/70">
              {totalsByCategory.map((item) => {
                const pct = grandTotal > 0 ? (item.total / grandTotal) * 100 : 0;
                return (
                  <div key={item.id} className="py-2.5 flex items-center gap-3">
                    <div
                      className="w-8 h-8 rounded-xl flex items-center justify-center text-white shrink-0"
                      style={{ backgroundColor: item.color }}
                    >
                      <CategoryIcon icon={item.icon} className="w-4 h-4" />
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-sm font-medium text-[#1C1C1E] truncate">
                          {item.name}
                        </span>
                        <span className="text-sm font-semibold text-[#1C1C1E] shrink-0">
                          {formatBRL(item.total)}
                        </span>
                      </div>
                      <div className="mt-1 flex items-center gap-2">
                        <div className="flex-1 h-1.5 bg-ios-bg rounded-full overflow-hidden">
                          <div
                            className="h-full rounded-full transition-all duration-300"
                            style={{
                              width: `${pct}%`,
                              backgroundColor: item.color,
                            }}
                          />
                        </div>
                        <span className="text-[11px] text-ios-gray w-10 text-right">
                          {pct.toFixed(0)}%
                        </span>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </>
        )}
      </div>

      {/* Recent Expenses */}
      <div className="ios-card overflow-hidden">
        <div className="px-4 py-3 border-b border-ios-separator/70 flex items-center justify-between">
          <h2 className="text-[15px] font-semibold text-[#1C1C1E]">
            Lançamentos
          </h2>
          <span className="text-xs text-ios-gray">
            {filteredExpenses.length} itens
          </span>
        </div>
        {filteredExpenses.length === 0 ? (
          <div className="p-6 text-center text-sm text-ios-gray">
            Use a aba <strong>Cupom</strong> ou <strong>Manual</strong> para adicionar gastos.
          </div>
        ) : (
          <div className="divide-y divide-ios-separator/70">
            {filteredExpenses.map((exp) => {
              const cat = categoryMap.get(exp.categoryId);
              return (
                <div
                  key={exp.id}
                  className="px-4 py-3 flex items-center gap-3 hover:bg-ios-bg/40 transition"
                >
                  <div
                    className="w-9 h-9 rounded-xl flex items-center justify-center text-white shrink-0"
                    style={{ backgroundColor: cat?.color || '#8E8E93' }}
                  >
                    <CategoryIcon icon={cat?.icon || 'tag'} className="w-4 h-4" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="text-sm font-medium text-[#1C1C1E] truncate">
                      {exp.description}
                    </div>
                    <div className="text-[11px] text-ios-gray flex items-center gap-1.5 mt-0.5">
                      <span>{cat?.name || 'Sem categoria'}</span>
                      <span>•</span>
                      <span>{formatDateBR(exp.date)}</span>
                      <span>•</span>
                      <span className="inline-flex items-center gap-0.5">
                        {exp.source === 'ocr' ? (
                          <Camera className="w-3 h-3" />
                        ) : (
                          <Keyboard className="w-3 h-3" />
                        )}
                        {exp.source === 'ocr' ? 'OCR' : 'Manual'}
                      </span>
                    </div>
                  </div>
                  <div className="text-right shrink-0 flex items-center gap-2">
                    <span className="text-sm font-semibold text-[#1C1C1E]">
                      {formatBRL(exp.amount)}
                    </span>
                    <button
                      onClick={() => onDeleteExpense(exp.id)}
                      className="p-1.5 rounded-lg text-ios-gray hover:text-ios-red hover:bg-ios-red/10 transition"
                      title="Excluir gasto"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
