import { Category } from '../types';

export function normalizeText(text: string): string {
  return text
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

/**
 * Finds the best matching category for a given item description.
 * Returns null when no keyword matches, so the UI can ask the user
 * to associate or create a category.
 */
export function classifyExpense(
  description: string,
  categories: Category[]
): Category | null {
  const normDesc = normalizeText(description);
  if (!normDesc) return null;

  let bestMatch: { category: Category; score: number } | null = null;

  for (const cat of categories) {
    for (const kw of cat.keywords) {
      const normKw = normalizeText(kw);
      if (!normKw) continue;

      if (normDesc === normKw) {
        return cat; // exact match
      }

      if (normDesc.includes(normKw)) {
        const score = normKw.length + (normDesc.startsWith(normKw) ? 5 : 0);
        if (!bestMatch || score > bestMatch.score) {
          bestMatch = { category: cat, score };
        }
      }
    }
  }

  return bestMatch ? bestMatch.category : null;
}

/**
 * Parses a natural quick-entry string like:
 * - "gasolina 100 reais"
 * - "vinho 50"
 * - "corte cabelo 20,50"
 * - "R$ 35,90 detergente"
 */
export function parseManualInput(raw: string): {
  description: string;
  amount: number | null;
} {
  const cleaned = raw.trim();
  if (!cleaned) return { description: '', amount: null };

  // Match Brazilian currency numbers (e.g. 100, 100,50, 100.50, 1.250,00)
  const priceRegex = /(?:r\$\s*)?(\d{1,3}(?:\.\d{3})*(?:,\d{1,2})|\d+(?:[.,]\d{1,2})?)\s*(?:reais|real)?/gi;
  const matches = [...cleaned.matchAll(priceRegex)];

  if (matches.length === 0) {
    return { description: cleaned, amount: null };
  }

  // Pick the last numeric match as the amount (most natural in PT-BR: "gasolina 100 reais")
  const match = matches[matches.length - 1];
  const rawNum = match[1];
  let amount: number;
  if (rawNum.includes(',') && rawNum.includes('.')) {
    amount = parseFloat(rawNum.replace(/\./g, '').replace(',', '.'));
  } else if (rawNum.includes(',')) {
    amount = parseFloat(rawNum.replace(',', '.'));
  } else {
    amount = parseFloat(rawNum);
  }

  const description = cleaned
    .replace(match[0], ' ')
    .replace(/\b(reais|real|r\$)\b/gi, ' ')
    .replace(/\s+/g, ' ')
    .trim();

  return {
    description: description || cleaned,
    amount: isNaN(amount) ? null : Math.round(amount * 100) / 100,
  };
}

export interface ParsedReceiptLine {
  id: string;
  description: string;
  amount: number;
  categoryId: string | null;
  selected: boolean;
}

const IGNORED_KEYWORDS = [
  'subtotal',
  'sub-total',
  'total',
  'desconto',
  'troco',
  'dinheiro',
  'cartao',
  'credito',
  'debito',
  'pix',
  'cnpj',
  'cpf',
  'cupom',
  'nfce',
  'nota fiscal',
  'icms',
  'tributo',
  'valor pago',
  'operador',
  'caixa',
  'data',
  'hora',
];

/**
 * Extracts item descriptions and prices from OCR receipt text.
 */
export function parseReceiptText(
  text: string,
  categories: Category[]
): ParsedReceiptLine[] {
  const lines = text.split(/\r?\n/);
  const results: ParsedReceiptLine[] = [];

  for (const rawLine of lines) {
    const line = rawLine.trim();
    if (line.length < 4) continue;

    const norm = normalizeText(line);
    if (IGNORED_KEYWORDS.some((ig) => norm.includes(ig))) continue;

    // Look for a price at the end of the line (e.g., 12,90 or 12.90)
    const priceMatch = line.match(/(\d{1,4}[.,]\d{2})\s*[a-zA-Z]?$/);
    if (!priceMatch) continue;

    const amount = parseFloat(priceMatch[1].replace(',', '.'));
    if (isNaN(amount) || amount <= 0 || amount > 50000) continue;

    let desc = line
      .slice(0, priceMatch.index)
      .replace(/^\d+\s+/, '') // remove leading item index
      .replace(/\b(un|kg|lt|ml|g|pct|cx|fd)\b/gi, '')
      .replace(/[xX*]\s*\d+[.,]?\d*/g, '')
      .replace(/[-_:|]+/g, ' ')
      .replace(/\s+/g, ' ')
      .trim();

    if (desc.length < 2) continue;

    // Capitalize first letter
    desc = desc.charAt(0).toUpperCase() + desc.slice(1).toLowerCase();

    const matchedCat = classifyExpense(desc, categories);
    results.push({
      id: `ocr-${Date.now()}-${results.length}-${Math.random().toString(36).slice(2, 6)}`,
      description: desc,
      amount,
      categoryId: matchedCat ? matchedCat.id : null,
      selected: true,
    });
  }

  return results;
}

export function formatBRL(value: number): string {
  return value.toLocaleString('pt-BR', {
    style: 'currency',
    currency: 'BRL',
  });
}

export function formatDateBR(isoDate: string): string {
  const [y, m, d] = isoDate.split('-');
  if (!y || !m || !d) return isoDate;
  return `${d}/${m}/${y}`;
}

export function getTodayISO(): string {
  const d = new Date();
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}
