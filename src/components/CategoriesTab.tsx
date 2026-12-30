import React, { useState } from 'react';
import {
  Plus,
  Trash2,
  X,
  Download,
  RotateCcw,
  ChevronDown,
  ChevronUp,
} from 'lucide-react';
import { Category } from '../types';
import { CategoryIcon, ICON_OPTIONS } from './CategoryIcon';

const COLOR_OPTIONS = [
  '#34C759',
  '#007AFF',
  '#AF52DE',
  '#FF9500',
  '#FF3B30',
  '#FF2D55',
  '#5856D6',
  '#5AC8FA',
  '#30B0C7',
  '#8E8E93',
];

interface CategoriesTabProps {
  categories: Category[];
  onAddCategory: (name: string, color: string, icon: string) => void;
  onDeleteCategory: (id: string) => void;
  onAddKeyword: (categoryId: string, keyword: string) => void;
  onRemoveKeyword: (categoryId: string, keyword: string) => void;
  onExportBackup: () => void;
  onResetDefaults: () => void;
}

export function CategoriesTab({
  categories,
  onAddCategory,
  onDeleteCategory,
  onAddKeyword,
  onRemoveKeyword,
  onExportBackup,
  onResetDefaults,
}: CategoriesTabProps) {
  const [newName, setNewName] = useState('');
  const [newColor, setNewColor] = useState(COLOR_OPTIONS[1]);
  const [newIcon, setNewIcon] = useState('tag');
  const [expandedId, setExpandedId] = useState<string | null>(
    categories[0]?.id || null
  );
  const [keywordInputs, setKeywordInputs] = useState<Record<string, string>>({});

  const handleCreate = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = newName.trim();
    if (!trimmed) return;
    onAddCategory(trimmed, newColor, newIcon);
    setNewName('');
  };

  const handleAddKw = (catId: string) => {
    const val = (keywordInputs[catId] || '').trim();
    if (!val) return;
    onAddKeyword(catId, val);
    setKeywordInputs((prev) => ({ ...prev, [catId]: '' }));
  };

  return (
    <div className="space-y-4 pb-6">
      {/* Create New Category */}
      <form onSubmit={handleCreate} className="ios-card p-4 space-y-3">
        <h2 className="text-[16px] font-semibold text-[#1C1C1E]">
          Nova Categoria
        </h2>
        <input
          type="text"
          value={newName}
          onChange={(e) => setNewName(e.target.value)}
          placeholder="Ex: Transporte, Serviços, Pet Shop..."
          className="w-full bg-ios-bg rounded-xl px-3.5 py-2.5 text-sm outline-none focus:ring-2 focus:ring-ios-blue/40"
        />

        <div className="flex items-center gap-1.5 flex-wrap">
          {COLOR_OPTIONS.map((color) => (
            <button
              key={color}
              type="button"
              onClick={() => setNewColor(color)}
              className={`w-7 h-7 rounded-full transition ${
                newColor === color ? 'ring-2 ring-offset-2 ring-[#1C1C1E] scale-110' : ''
              }`}
              style={{ backgroundColor: color }}
            />
          ))}
        </div>

        <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar py-1">
          {ICON_OPTIONS.map(({ id, label }) => (
            <button
              key={id}
              type="button"
              onClick={() => setNewIcon(id)}
              title={label}
              className={`p-2 rounded-xl shrink-0 transition ${
                newIcon === id
                  ? 'bg-ios-blue text-white'
                  : 'bg-ios-bg text-[#3A3A3C]'
              }`}
            >
              <CategoryIcon icon={id} className="w-4 h-4" />
            </button>
          ))}
        </div>

        <button
          type="submit"
          disabled={!newName.trim()}
          className="w-full bg-ios-blue text-white font-semibold text-sm py-2.5 rounded-xl flex items-center justify-center gap-1.5 disabled:opacity-40"
        >
          <Plus className="w-4 h-4" />
          Criar Categoria
        </button>
      </form>

      {/* Existing Categories & Keywords */}
      <div className="ios-card overflow-hidden">
        <div className="px-4 py-3 border-b border-ios-separator/70">
          <h2 className="text-[15px] font-semibold text-[#1C1C1E]">
            Categorias e Palavras-chave ({categories.length})
          </h2>
          <p className="text-xs text-ios-gray mt-0.5">
            Toque em uma categoria para adicionar ou remover itens
          </p>
        </div>

        <div className="divide-y divide-ios-separator/70">
          {categories.map((cat) => {
            const isOpen = expandedId === cat.id;
            return (
              <div key={cat.id} className="bg-white">
                <button
                  type="button"
                  onClick={() => setExpandedId(isOpen ? null : cat.id)}
                  className="w-full px-4 py-3 flex items-center gap-3 text-left hover:bg-ios-bg/40 transition"
                >
                  <div
                    className="w-8 h-8 rounded-xl flex items-center justify-center text-white shrink-0"
                    style={{ backgroundColor: cat.color }}
                  >
                    <CategoryIcon icon={cat.icon} className="w-4 h-4" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="text-sm font-semibold text-[#1C1C1E] truncate">
                      {cat.name}
                    </div>
                    <div className="text-[11px] text-ios-gray">
                      {cat.keywords.length} itens configurados
                    </div>
                  </div>
                  {isOpen ? (
                    <ChevronUp className="w-4 h-4 text-ios-gray" />
                  ) : (
                    <ChevronDown className="w-4 h-4 text-ios-gray" />
                  )}
                </button>

                {isOpen && (
                  <div className="px-4 pb-4 space-y-3 bg-ios-bg/30 border-t border-ios-separator/50 pt-3">
                    <div className="flex gap-2">
                      <input
                        type="text"
                        value={keywordInputs[cat.id] || ''}
                        onChange={(e) =>
                          setKeywordInputs((prev) => ({
                            ...prev,
                            [cat.id]: e.target.value,
                          }))
                        }
                        onKeyDown={(e) => {
                          if (e.key === 'Enter') {
                            e.preventDefault();
                            handleAddKw(cat.id);
                          }
                        }}
                        placeholder="Adicionar item (ex: gasolina, vinho...)"
                        className="flex-1 bg-white rounded-xl px-3 py-2 text-xs border border-black/10 outline-none focus:ring-2 focus:ring-ios-blue/40"
                      />
                      <button
                        type="button"
                        onClick={() => handleAddKw(cat.id)}
                        className="px-3 py-2 bg-ios-blue text-white rounded-xl text-xs font-semibold flex items-center gap-1"
                      >
                        <Plus className="w-3.5 h-3.5" />
                        Add
                      </button>
                    </div>

                    <div className="flex flex-wrap gap-1.5">
                      {cat.keywords.length === 0 ? (
                        <span className="text-xs text-ios-gray">
                          Nenhuma palavra-chave cadastrada ainda.
                        </span>
                      ) : (
                        cat.keywords.map((kw) => (
                          <span
                            key={kw}
                            className="inline-flex items-center gap-1 bg-white border border-black/10 text-[#1C1C1E] text-xs px-2.5 py-1 rounded-full"
                          >
                            {kw}
                            <button
                              type="button"
                              onClick={() => onRemoveKeyword(cat.id, kw)}
                              className="text-ios-gray hover:text-ios-red"
                            >
                              <X className="w-3 h-3" />
                            </button>
                          </span>
                        ))
                      )}
                    </div>

                    <div className="pt-1 flex justify-end">
                      <button
                        type="button"
                        onClick={() => onDeleteCategory(cat.id)}
                        className="text-xs text-ios-red font-medium inline-flex items-center gap-1 hover:underline"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                        Excluir categoria
                      </button>
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>

      {/* Local DB Actions */}
      <div className="ios-card p-4 space-y-2.5">
        <h3 className="text-sm font-semibold text-[#1C1C1E]">
          Banco de Dados Local
        </h3>
        <p className="text-xs text-ios-gray">
          Seus dados estão salvos localmente no navegador. Pronto para migrar para nuvem (Supabase/Firebase) quando publicar.
        </p>
        <div className="grid grid-cols-2 gap-2 pt-1">
          <button
            type="button"
            onClick={onExportBackup}
            className="py-2.5 px-3 rounded-xl bg-ios-bg text-xs font-semibold text-[#1C1C1E] flex items-center justify-center gap-1.5"
          >
            <Download className="w-3.5 h-3.5" />
            Exportar JSON
          </button>
          <button
            type="button"
            onClick={onResetDefaults}
            className="py-2.5 px-3 rounded-xl bg-ios-red/10 text-xs font-semibold text-ios-red flex items-center justify-center gap-1.5"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            Restaurar Padrão
          </button>
        </div>
      </div>
    </div>
  );
}
