import React, { useRef, useState } from 'react';
import { createWorker } from 'tesseract.js';
import {
  Camera,
  Upload,
  Sparkles,
  CheckCircle2,
  AlertCircle,
  Loader2,
  X,
  Plus,
} from 'lucide-react';
import { Category, ExpenseItem } from '../types';
import {
  ParsedReceiptLine,
  formatBRL,
  getTodayISO,
  parseReceiptText,
} from '../utils/classifier';

interface ScanTabProps {
  categories: Category[];
  onAddExpenses: (items: ExpenseItem[]) => void;
  onLearnKeyword: (categoryId: string, keyword: string) => void;
  onCreateCategoryAndAssign: (name: string, keyword: string) => Category;
}

/**
 * Enhances receipt image contrast, scales it up if small, and converts to
 * crisp grayscale before running Tesseract OCR. Dramatically improves accuracy
 * on thermal paper receipts photographed with phones or webcams.
 */
async function preprocessReceiptImage(dataUrl: string): Promise<string> {
  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => {
      const targetMinWidth = 1200;
      const scale =
        img.width < targetMinWidth ? Math.min(2.5, targetMinWidth / img.width) : 1;
      const width = Math.round(img.width * scale);
      const height = Math.round(img.height * scale);

      const canvas = document.createElement('canvas');
      canvas.width = width;
      canvas.height = height;
      const ctx = canvas.getContext('2d');
      if (!ctx) {
        resolve(dataUrl);
        return;
      }

      ctx.drawImage(img, 0, 0, width, height);
      const imageData = ctx.getImageData(0, 0, width, height);
      const data = imageData.data;

      // Grayscale + contrast boost
      let minLum = 255;
      let maxLum = 0;
      const lums = new Uint8Array(data.length / 4);

      for (let i = 0, p = 0; i < data.length; i += 4, p++) {
        const lum = Math.round(
          0.299 * data[i] + 0.587 * data[i + 1] + 0.114 * data[i + 2]
        );
        lums[p] = lum;
        if (lum < minLum) minLum = lum;
        if (lum > maxLum) maxLum = lum;
      }

      const range = Math.max(1, maxLum - minLum);
      for (let i = 0, p = 0; i < data.length; i += 4, p++) {
        let norm = ((lums[p] - minLum) / range) * 255;
        // Mild S-curve / contrast push to darken receipt ink and lighten paper
        norm = norm < 150 ? Math.max(0, norm * 0.72) : Math.min(255, norm * 1.15);
        data[i] = norm;
        data[i + 1] = norm;
        data[i + 2] = norm;
      }

      ctx.putImageData(imageData, 0, 0);
      resolve(canvas.toDataURL('image/png'));
    };
    img.onerror = () => resolve(dataUrl);
    img.src = dataUrl;
  });
}

const SAMPLE_RECEIPT_TEXT = `SUPERMERCADO BOM PRECO
CNPJ 12.345.678/0001-99
001 DETERGENTE YPE 500ML 3,99
002 SABONETE DOVE 90G 5,49
003 CARNE PATINHO KG 44,90
004 CERVEJA HEINEKEN PACK 39,90
005 CHOCOLATE LACTA 80G 7,50
006 ARROZ TIPO 1 5KG 29,90
007 REFRIGERANTE COCA COLA 2L 9,99
008 FEIJAO CARIOCA 1KG 8,49
009 FARINHA DE TRIGO 1KG 5,99
010 CALCA JEANS BASICA 89,90
TOTAL 246,05`;

export function ScanTab({
  categories,
  onAddExpenses,
  onLearnKeyword,
  onCreateCategoryAndAssign,
}: ScanTabProps) {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [stream, setStream] = useState<MediaStream | null>(null);
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [processing, setProcessing] = useState(false);
  const [progress, setProgress] = useState(0);
  const [rawText, setRawText] = useState('');
  const [parsedItems, setParsedItems] = useState<ParsedReceiptLine[]>([]);
  const [receiptDate, setReceiptDate] = useState(getTodayISO);
  const [savedMessage, setSavedMessage] = useState<string | null>(null);

  // Quick new category modal state
  const [newCatForItemId, setNewCatForItemId] = useState<string | null>(null);
  const [newCatName, setNewCatName] = useState('');

  const stopCamera = () => {
    if (stream) {
      stream.getTracks().forEach((t) => t.stop());
      setStream(null);
    }
  };

  const startCamera = async () => {
    setCameraError(null);
    setSavedMessage(null);
    try {
      const media = await navigator.mediaDevices.getUserMedia({
        video: {
          facingMode: { ideal: 'environment' },
          width: { ideal: 1280 },
          height: { ideal: 720 },
        },
        audio: false,
      });
      setStream(media);
      setPreviewUrl(null);
      setTimeout(() => {
        if (videoRef.current) {
          videoRef.current.srcObject = media;
        }
      }, 50);
    } catch {
      setCameraError(
        'Não foi possível abrir a câmera. Verifique as permissões do navegador ou use "Enviar Foto" abaixo.'
      );
    }
  };

  const runOcr = async (imageSource: string) => {
    setProcessing(true);
    setProgress(5);
    setSavedMessage(null);
    try {
      const enhancedImage = await preprocessReceiptImage(imageSource);
      const worker = await createWorker('por', 1, {
        logger: (m) => {
          if (m.status === 'recognizing text') {
            setProgress(Math.round(m.progress * 100));
          }
        },
      });
      const { data } = await worker.recognize(enhancedImage);
      await worker.terminate();

      setRawText(data.text);
      const items = parseReceiptText(data.text, categories);
      setParsedItems(items);
    } catch {
      setCameraError(
        'Erro ao processar OCR. Tente uma foto mais nítida ou clique em "Testar com Cupom Exemplo".'
      );
    } finally {
      setProcessing(false);
      setProgress(0);
    }
  };

  const capturePhoto = () => {
    const video = videoRef.current;
    const canvas = canvasRef.current;
    if (!video || !canvas) return;

    canvas.width = video.videoWidth || 1280;
    canvas.height = video.videoHeight || 720;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
    const dataUrl = canvas.toDataURL('image/png');
    setPreviewUrl(dataUrl);
    stopCamera();
    runOcr(dataUrl);
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    stopCamera();
    setCameraError(null);
    const reader = new FileReader();
    reader.onload = () => {
      const dataUrl = String(reader.result);
      setPreviewUrl(dataUrl);
      runOcr(dataUrl);
    };
    reader.readAsDataURL(file);
  };

  const handleSimulateReceipt = () => {
    stopCamera();
    setCameraError(null);
    setSavedMessage(null);
    setPreviewUrl(null);
    setRawText(SAMPLE_RECEIPT_TEXT);
    const items = parseReceiptText(SAMPLE_RECEIPT_TEXT, categories);
    setParsedItems(items);
  };

  const toggleItem = (id: string) => {
    setParsedItems((prev) =>
      prev.map((it) => (it.id === id ? { ...it, selected: !it.selected } : it))
    );
  };

  const updateItemCategory = (id: string, categoryId: string) => {
    if (categoryId === '__new__') {
      setNewCatForItemId(id);
      setNewCatName('');
      return;
    }
    const target = parsedItems.find((i) => i.id === id);
    if (target && categoryId) {
      onLearnKeyword(categoryId, target.description);
    }
    setParsedItems((prev) =>
      prev.map((it) => (it.id === id ? { ...it, categoryId } : it))
    );
  };

  const handleCreateQuickCategory = () => {
    const trimmed = newCatName.trim();
    if (!trimmed || !newCatForItemId) return;
    const item = parsedItems.find((i) => i.id === newCatForItemId);
    const created = onCreateCategoryAndAssign(
      trimmed,
      item ? item.description : ''
    );
    setParsedItems((prev) =>
      prev.map((it) =>
        it.id === newCatForItemId ? { ...it, categoryId: created.id } : it
      )
    );
    setNewCatForItemId(null);
    setNewCatName('');
  };

  const handleSaveSelected = () => {
    const selected = parsedItems.filter((it) => it.selected && it.categoryId);
    if (selected.length === 0) return;

    const receiptId = `rcp-${Date.now()}`;
    const newExpenses: ExpenseItem[] = selected.map((it) => ({
      id: `exp-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      description: it.description,
      amount: it.amount,
      categoryId: it.categoryId!,
      date: receiptDate,
      source: 'ocr',
      receiptId,
      createdAt: new Date().toISOString(),
    }));

    onAddExpenses(newExpenses);
    setSavedMessage(`${newExpenses.length} itens salvos com sucesso!`);
    setParsedItems([]);
    setRawText('');
    setPreviewUrl(null);
  };

  const selectedCount = parsedItems.filter((i) => i.selected && i.categoryId).length;
  const unclassifiedCount = parsedItems.filter((i) => i.selected && !i.categoryId).length;
  const selectedTotal = parsedItems
    .filter((i) => i.selected)
    .reduce((sum, i) => sum + i.amount, 0);

  return (
    <div className="space-y-4 pb-6">
      {/* Camera / Upload Card */}
      <div className="ios-card p-4 space-y-3">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-[16px] font-semibold text-[#1C1C1E]">
              Leitor de Cupom Fiscal
            </h2>
            <p className="text-xs text-ios-gray mt-0.5">
              Tire uma foto ou envie a imagem do cupom para classificar automaticamente
            </p>
          </div>
        </div>

        {/* Live camera viewport */}
        {stream && (
          <div className="relative rounded-2xl overflow-hidden bg-black aspect-[4/3]">
            <video
              ref={videoRef}
              autoPlay
              playsInline
              muted
              className="w-full h-full object-cover"
            />
            <div className="absolute bottom-3 inset-x-0 flex justify-center gap-3">
              <button
                onClick={capturePhoto}
                className="bg-white text-[#1C1C1E] font-semibold text-sm px-5 py-2.5 rounded-full shadow-lg flex items-center gap-2 active:scale-95 transition"
              >
                <Camera className="w-4 h-4 text-ios-blue" />
                Capturar
              </button>
              <button
                onClick={stopCamera}
                className="bg-black/60 text-white p-2.5 rounded-full shadow-lg active:scale-95 transition"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
          </div>
        )}

        <canvas ref={canvasRef} className="hidden" />

        {previewUrl && !stream && (
          <div className="relative rounded-2xl overflow-hidden bg-ios-bg max-h-56 flex items-center justify-center">
            <img
              src={previewUrl}
              alt="Prévia do cupom"
              className="max-h-56 object-contain"
            />
          </div>
        )}

        {processing && (
          <div className="bg-ios-blue/10 rounded-xl p-3 flex items-center gap-3">
            <Loader2 className="w-5 h-5 text-ios-blue animate-spin shrink-0" />
            <div className="flex-1">
              <div className="text-sm font-medium text-ios-blue">
                Lendo cupom com OCR ({progress}%)...
              </div>
              <div className="w-full h-1.5 bg-white rounded-full mt-1.5 overflow-hidden">
                <div
                  className="h-full bg-ios-blue transition-all duration-200"
                  style={{ width: `${progress}%` }}
                />
              </div>
            </div>
          </div>
        )}

        {cameraError && (
          <div className="bg-ios-red/10 text-ios-red text-xs rounded-xl p-3 flex items-start gap-2">
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
            <span>{cameraError}</span>
          </div>
        )}

        {savedMessage && (
          <div className="bg-ios-green/15 text-[#1b7a34] text-sm font-medium rounded-xl p-3 flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 shrink-0" />
            <span>{savedMessage}</span>
          </div>
        )}

        <div className="grid grid-cols-2 gap-2.5">
          <button
            onClick={startCamera}
            disabled={processing}
            className="bg-ios-blue text-white font-semibold text-sm py-3 rounded-xl flex items-center justify-center gap-2 active:scale-[0.98] transition disabled:opacity-50"
          >
            <Camera className="w-4 h-4" />
            Abrir Câmera
          </button>
          <button
            onClick={() => fileInputRef.current?.click()}
            disabled={processing}
            className="bg-ios-bg text-[#1C1C1E] font-semibold text-sm py-3 rounded-xl flex items-center justify-center gap-2 active:scale-[0.98] transition disabled:opacity-50"
          >
            <Upload className="w-4 h-4" />
            Enviar Foto
          </button>
          <input
            ref={fileInputRef}
            type="file"
            accept="image/*"
            capture="environment"
            className="hidden"
            onChange={handleFileChange}
          />
        </div>

        <button
          onClick={handleSimulateReceipt}
          disabled={processing}
          className="w-full py-2.5 px-3 rounded-xl border border-dashed border-ios-blue/40 bg-ios-blue/5 text-ios-blue text-xs font-semibold flex items-center justify-center gap-1.5 hover:bg-ios-blue/10 transition"
        >
          <Sparkles className="w-3.5 h-3.5" />
          Testar com Cupom de Supermercado (Exemplo)
        </button>
      </div>

      {/* Parsed Items Review */}
      {parsedItems.length > 0 && (
        <div className="ios-card overflow-hidden">
          <div className="p-4 border-b border-ios-separator/70 flex items-center justify-between gap-2">
            <div>
              <h3 className="text-[15px] font-semibold text-[#1C1C1E]">
                Itens Identificados ({parsedItems.length})
              </h3>
              <p className="text-xs text-ios-gray mt-0.5">
                Revise as categorias antes de salvar no banco
              </p>
            </div>
            <input
              type="date"
              value={receiptDate}
              onChange={(e) => setReceiptDate(e.target.value)}
              className="text-xs bg-ios-bg rounded-lg px-2 py-1.5 outline-none"
            />
          </div>

          <div className="divide-y divide-ios-separator/70">
            {parsedItems.map((item) => {
              const missingCat = !item.categoryId;
              return (
                <div
                  key={item.id}
                  className={`p-3 flex items-start gap-2.5 ${
                    !item.selected ? 'opacity-45' : ''
                  }`}
                >
                  <input
                    type="checkbox"
                    checked={item.selected}
                    onChange={() => toggleItem(item.id)}
                    className="mt-1 w-4 h-4 accent-ios-blue rounded"
                  />
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-sm font-medium text-[#1C1C1E] truncate">
                        {item.description}
                      </span>
                      <span className="text-sm font-semibold text-[#1C1C1E] shrink-0">
                        {formatBRL(item.amount)}
                      </span>
                    </div>
                    <select
                      value={item.categoryId || ''}
                      onChange={(e) => updateItemCategory(item.id, e.target.value)}
                      className={`mt-1.5 w-full text-xs rounded-lg px-2.5 py-1.5 border outline-none ${
                        missingCat
                          ? 'bg-ios-orange/10 border-ios-orange text-[#9a5b00] font-medium'
                          : 'bg-ios-bg border-transparent text-[#3A3A3C]'
                      }`}
                    >
                      <option value="">⚠️ Selecione uma categoria...</option>
                      {categories.map((cat) => (
                        <option key={cat.id} value={cat.id}>
                          {cat.name}
                        </option>
                      ))}
                      <option value="__new__">+ Criar nova categoria...</option>
                    </select>
                  </div>
                </div>
              );
            })}
          </div>

          <div className="p-4 bg-ios-bg/50 border-t border-ios-separator/70 space-y-2.5">
            {unclassifiedCount > 0 && (
              <p className="text-xs text-[#9a5b00] font-medium">
                {unclassifiedCount} item(ns) selecionado(s) sem categoria. Selecione uma categoria para incluí-los.
              </p>
            )}
            <div className="flex items-center justify-between text-sm font-semibold">
              <span>Total selecionado</span>
              <span>{formatBRL(selectedTotal)}</span>
            </div>
            <button
              onClick={handleSaveSelected}
              disabled={selectedCount === 0}
              className="w-full bg-ios-green text-white font-semibold text-sm py-3 rounded-xl active:scale-[0.98] transition disabled:opacity-40"
            >
              Salvar {selectedCount} item(ns) no Banco
            </button>
          </div>
        </div>
      )}

      {/* Raw OCR Text Debug (collapsible) */}
      {rawText && (
        <details className="ios-card p-3">
          <summary className="text-xs font-medium text-ios-gray cursor-pointer">
            Ver texto lido pelo OCR
          </summary>
          <pre className="mt-2 text-[11px] text-[#3A3A3C] whitespace-pre-wrap font-mono bg-ios-bg p-2.5 rounded-lg">
            {rawText}
          </pre>
        </details>
      )}

      {/* Quick Create Category Modal */}
      {newCatForItemId && (
        <div className="fixed inset-0 z-50 bg-black/40 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl w-full max-w-sm p-5 space-y-3 shadow-xl">
            <h3 className="text-base font-semibold text-[#1C1C1E]">
              Nova Categoria
            </h3>
            <p className="text-xs text-ios-gray">
              A categoria será criada e associada automaticamente a este item.
            </p>
            <input
              type="text"
              value={newCatName}
              onChange={(e) => setNewCatName(e.target.value)}
              placeholder="Ex: Pet Shop, Farmácia, Lazer..."
              autoFocus
              className="w-full bg-ios-bg rounded-xl px-3 py-2.5 text-sm outline-none focus:ring-2 focus:ring-ios-blue/40"
            />
            <div className="flex gap-2 pt-1">
              <button
                onClick={() => setNewCatForItemId(null)}
                className="flex-1 py-2.5 rounded-xl bg-ios-bg text-sm font-medium text-[#3A3A3C]"
              >
                Cancelar
              </button>
              <button
                onClick={handleCreateQuickCategory}
                className="flex-1 py-2.5 rounded-xl bg-ios-blue text-white text-sm font-semibold flex items-center justify-center gap-1"
              >
                <Plus className="w-4 h-4" />
                Criar
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
