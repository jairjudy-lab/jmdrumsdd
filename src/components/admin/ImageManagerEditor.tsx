import React, { useEffect, useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Check,
  Eraser,
  GripVertical,
  ImagePlus,
  RotateCcw,
  Sliders,
  Star,
  Trash2,
  X,
  ZoomIn,
} from 'lucide-react';
import {
  getMediaAsset,
  saveMediaAsset,
  updateMediaAssetProcessed,
} from '../../services/catalogService';
import type { MediaAsset } from '../../types/catalog';

export interface ManagedImageItem {
  mediaId: string;
  filename: string;
  originalDataUrl: string;
  processedDataUrl: string;
}

interface ImageManagerEditorProps {
  imageIds: string[];
  onChange: (newImageIds: string[], newThumbnailUrl: string) => void;
}

async function compressFileToDataUrl(
  file: File,
  maxDim = 1400,
  maxChars = 650000
): Promise<{ dataUrl: string; mimeType: string; width: number; height: number }> {
  const bitmap = await createImageBitmap(file);
  const ratio = Math.min(1, maxDim / Math.max(bitmap.width, bitmap.height));
  const width = Math.max(1, Math.round(bitmap.width * ratio));
  const height = Math.max(1, Math.round(bitmap.height * ratio));

  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas indisponível');
  ctx.drawImage(bitmap, 0, 0, width, height);
  bitmap.close();

  let quality = 0.86;
  let mimeType = 'image/webp';
  let dataUrl = canvas.toDataURL(mimeType, quality);
  if (!dataUrl.startsWith('data:image/webp')) {
    mimeType = 'image/jpeg';
    dataUrl = canvas.toDataURL(mimeType, quality);
  }

  while (dataUrl.length > maxChars && quality > 0.4) {
    quality -= 0.1;
    dataUrl = canvas.toDataURL(mimeType, quality);
  }

  return { dataUrl, mimeType, width, height };
}

export async function createSmallThumbnail(dataUrl: string, maxDim = 560): Promise<string> {
  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => {
      const ratio = Math.min(1, maxDim / Math.max(img.width, img.height));
      const w = Math.max(1, Math.round(img.width * ratio));
      const h = Math.max(1, Math.round(img.height * ratio));
      const c = document.createElement('canvas');
      c.width = w;
      c.height = h;
      const ctx = c.getContext('2d');
      if (!ctx) {
        resolve(dataUrl.slice(0, 190000));
        return;
      }
      ctx.drawImage(img, 0, 0, w, h);
      let out = c.toDataURL('image/webp', 0.8);
      if (!out.startsWith('data:image/webp')) {
        out = c.toDataURL('image/jpeg', 0.8);
      }
      resolve(out.length <= 190000 ? out : c.toDataURL('image/jpeg', 0.55));
    };
    img.onerror = () => resolve('');
    img.src = dataUrl;
  });
}

export const ImageManagerEditor: React.FC<ImageManagerEditorProps> = ({
  imageIds,
  onChange,
}) => {
  const [items, setItems] = useState<ManagedImageItem[]>([]);
  const [loading, setLoading] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [uploadError, setUploadError] = useState('');
  const [dragIndex, setDragIndex] = useState<number | null>(null);
  const [zoomSrc, setZoomSrc] = useState<string | null>(null);

  // Non-destructive Canvas Editor State
  const [editingItem, setEditingItem] = useState<ManagedImageItem | null>(null);
  const [brightness, setBrightness] = useState(100);
  const [contrast, setContrast] = useState(100);
  const [saturate, setSaturate] = useState(100);
  const [aspectPreset, setAspectPreset] = useState<'original' | '4:3' | '1:1' | '16:9'>('original');
  const [cropZoom, setCropZoom] = useState(1);
  const [offsetX, setOffsetX] = useState(0);
  const [offsetY, setOffsetY] = useState(0);
  const [removeBgEnabled, setRemoveBgEnabled] = useState(false);
  const [bgTolerance, setBgTolerance] = useState(28);
  const [savingEdit, setSavingEdit] = useState(false);
  const previewCanvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    let active = true;
    async function load() {
      if (!imageIds || imageIds.length === 0) {
        setItems([]);
        return;
      }
      setLoading(true);
      const loaded: ManagedImageItem[] = [];
      for (const id of imageIds) {
        try {
          const asset: MediaAsset | null = await getMediaAsset(id);
          if (asset) {
            loaded.push({
              mediaId: asset.id,
              filename: asset.filename,
              originalDataUrl: asset.originalDataUrl,
              processedDataUrl: asset.processedDataUrl,
            });
          }
        } catch {
          // ignore missing asset
        }
      }
      if (active) {
        setItems(loaded);
        setLoading(false);
      }
    }
    void load();
    return () => {
      active = false;
    };
  }, [imageIds.join(',')]);

  const syncOrder = async (nextItems: ManagedImageItem[]) => {
    setItems(nextItems);
    const ids = nextItems.map((i) => i.mediaId);
    const thumb = nextItems[0] ? await createSmallThumbnail(nextItems[0].processedDataUrl) : '';
    onChange(ids, thumb);
  };

  const handleFilesSelected = async (files: FileList | null) => {
    if (!files || files.length === 0) return;
    setUploadError('');
    setUploading(true);
    try {
      const added: ManagedImageItem[] = [];
      for (const file of Array.from(files)) {
        if (!file.type.startsWith('image/')) continue;
        const compressed = await compressFileToDataUrl(file);
        const mediaId = await saveMediaAsset({
          filename: file.name,
          mimeType: compressed.mimeType,
          originalDataUrl: compressed.dataUrl,
          processedDataUrl: compressed.dataUrl,
          width: compressed.width,
          height: compressed.height,
          isLogo: false,
        });
        added.push({
          mediaId,
          filename: file.name,
          originalDataUrl: compressed.dataUrl,
          processedDataUrl: compressed.dataUrl,
        });
      }
      await syncOrder([...items, ...added]);
    } catch (err) {
      setUploadError(err instanceof Error ? err.message : 'Erro ao enviar imagens.');
    } finally {
      setUploading(false);
    }
  };

  const openEditor = (item: ManagedImageItem) => {
    setEditingItem(item);
    setBrightness(100);
    setContrast(100);
    setSaturate(100);
    setAspectPreset('original');
    setCropZoom(1);
    setOffsetX(0);
    setOffsetY(0);
    setRemoveBgEnabled(false);
    setBgTolerance(28);
  };

  // Render preview canvas whenever editor sliders change
  useEffect(() => {
    if (!editingItem || !previewCanvasRef.current) return;
    const canvas = previewCanvasRef.current;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const img = new Image();
    img.onload = () => {
      let targetW = img.width;
      let targetH = img.height;
      if (aspectPreset === '4:3') {
        targetW = Math.min(1200, img.width);
        targetH = Math.round((targetW * 3) / 4);
      } else if (aspectPreset === '1:1') {
        const s = Math.min(1000, Math.min(img.width, img.height));
        targetW = s;
        targetH = s;
      } else if (aspectPreset === '16:9') {
        targetW = Math.min(1280, img.width);
        targetH = Math.round((targetW * 9) / 16);
      } else {
        const scale = Math.min(1, 1200 / Math.max(img.width, img.height));
        targetW = Math.round(img.width * scale);
        targetH = Math.round(img.height * scale);
      }

      canvas.width = targetW;
      canvas.height = targetH;

      ctx.fillStyle = '#0F1115';
      ctx.fillRect(0, 0, targetW, targetH);

      ctx.save();
      ctx.filter = `brightness(${brightness}%) contrast(${contrast}%) saturate(${saturate}%)`;

      const coverScale = Math.max(targetW / img.width, targetH / img.height) * cropZoom;
      const drawW = img.width * coverScale;
      const drawH = img.height * coverScale;
      const dx = (targetW - drawW) / 2 + (offsetX / 100) * targetW * 0.4;
      const dy = (targetH - drawH) / 2 + (offsetY / 100) * targetH * 0.4;
      ctx.drawImage(img, dx, dy, drawW, drawH);
      ctx.restore();

      // Optional non-generative edge-sampled studio backdrop removal
      if (removeBgEnabled) {
        const imageData = ctx.getImageData(0, 0, targetW, targetH);
        const d = imageData.data;
        // Sample average color of the 4 corners as studio background reference
        const corners = [
          0,
          (targetW - 1) * 4,
          (targetH - 1) * targetW * 4,
          ((targetH - 1) * targetW + (targetW - 1)) * 4,
        ];
        let rSum = 0;
        let gSum = 0;
        let bSum = 0;
        for (const cIdx of corners) {
          rSum += d[cIdx];
          gSum += d[cIdx + 1];
          bSum += d[cIdx + 2];
        }
        const bgR = rSum / 4;
        const bgG = gSum / 4;
        const bgB = bSum / 4;

        // Edge-flood fill from perimeter so internal instrument colors are never touched
        const visited = new Uint8Array(targetW * targetH);
        const queue: number[] = [];
        const tolSq = bgTolerance * bgTolerance * 3;

        const isBgColor = (pxIndex: number) => {
          const i = pxIndex * 4;
          const dr = d[i] - bgR;
          const dg = d[i + 1] - bgG;
          const db = d[i + 2] - bgB;
          return dr * dr + dg * dg + db * db <= tolSq;
        };

        for (let x = 0; x < targetW; x++) {
          queue.push(x);
          queue.push((targetH - 1) * targetW + x);
        }
        for (let y = 1; y < targetH - 1; y++) {
          queue.push(y * targetW);
          queue.push(y * targetW + (targetW - 1));
        }

        while (queue.length > 0) {
          const idx = queue.pop()!;
          if (visited[idx]) continue;
          visited[idx] = 1;
          if (!isBgColor(idx)) continue;

          // Replace background pixel with clean dark studio slate
          const p = idx * 4;
          d[p] = 15;
          d[p + 1] = 17;
          d[p + 2] = 21;

          const x = idx % targetW;
          const y = Math.floor(idx / targetW);
          if (x > 0 && !visited[idx - 1]) queue.push(idx - 1);
          if (x < targetW - 1 && !visited[idx + 1]) queue.push(idx + 1);
          if (y > 0 && !visited[idx - targetW]) queue.push(idx - targetW);
          if (y < targetH - 1 && !visited[idx + targetW]) queue.push(idx + targetW);
        }
        ctx.putImageData(imageData, 0, 0);
      }
    };
    img.src = editingItem.originalDataUrl;
  }, [
    editingItem,
    brightness,
    contrast,
    saturate,
    aspectPreset,
    cropZoom,
    offsetX,
    offsetY,
    removeBgEnabled,
    bgTolerance,
  ]);

  const handleSaveCanvasEdit = async () => {
    if (!editingItem || !previewCanvasRef.current) return;
    setSavingEdit(true);
    try {
      let quality = 0.86;
      let out = previewCanvasRef.current.toDataURL('image/webp', quality);
      if (!out.startsWith('data:image/webp')) {
        out = previewCanvasRef.current.toDataURL('image/jpeg', quality);
      }
      while (out.length > 680000 && quality > 0.4) {
        quality -= 0.1;
        out = previewCanvasRef.current.toDataURL('image/jpeg', quality);
      }
      await updateMediaAssetProcessed(
        editingItem.mediaId,
        out,
        previewCanvasRef.current.width,
        previewCanvasRef.current.height
      );
      const next = items.map((it) =>
        it.mediaId === editingItem.mediaId ? { ...it, processedDataUrl: out } : it
      );
      await syncOrder(next);
      setEditingItem(null);
    } catch (err) {
      setUploadError(err instanceof Error ? err.message : 'Erro ao salvar edição da foto.');
    } finally {
      setSavingEdit(false);
    }
  };

  const handleRestoreOriginal = async (item: ManagedImageItem) => {
    setSavingEdit(true);
    try {
      await updateMediaAssetProcessed(item.mediaId, item.originalDataUrl);
      const next = items.map((it) =>
        it.mediaId === item.mediaId ? { ...it, processedDataUrl: item.originalDataUrl } : it
      );
      await syncOrder(next);
      setEditingItem(null);
    } finally {
      setSavingEdit(false);
    }
  };

  const moveItem = async (from: number, to: number) => {
    if (to < 0 || to >= items.length || from === to) return;
    const copy = [...items];
    const [moved] = copy.splice(from, 1);
    copy.splice(to, 0, moved);
    await syncOrder(copy);
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h4 className="text-sm font-semibold text-[#F2F3F5]">Fotografias do Instrumento</h4>
          <p className="text-xs text-[#8D95A5]">
            Arquivos originais são preservados. Arraste ou use as setas para ordenar. A 1ª foto é a principal.
          </p>
        </div>

        <label className="inline-flex items-center gap-2 px-4 py-2 bg-[#1C1F24] border border-white/15 rounded-lg text-xs font-semibold text-[#F2F3F5] hover:border-[#C9A45C] transition-colors cursor-pointer">
          <ImagePlus className="w-4 h-4 text-[#C9A45C]" />
          {uploading ? 'Otimizando e enviando...' : 'Adicionar fotografias'}
          <input
            type="file"
            accept="image/*"
            multiple
            disabled={uploading}
            onChange={(e) => void handleFilesSelected(e.target.files)}
            className="hidden"
          />
        </label>
      </div>

      {uploadError && (
        <div className="p-3 bg-rose-950/40 border border-rose-500/40 rounded-lg text-xs text-rose-200">
          {uploadError}
        </div>
      )}

      {loading ? (
        <div className="text-xs text-[#8D95A5] py-4">Carregando galeria...</div>
      ) : items.length === 0 ? (
        <div className="border border-dashed border-white/15 rounded-xl p-8 text-center text-xs text-[#8D95A5]">
          Nenhuma fotografia enviada ainda. Envie fotos reais do instrumento para exibir no catálogo e utilizar na análise com IA.
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {items.map((item, idx) => (
            <div
              key={item.mediaId}
              draggable
              onDragStart={() => setDragIndex(idx)}
              onDragOver={(e) => e.preventDefault()}
              onDrop={() => {
                if (dragIndex !== null) {
                  void moveItem(dragIndex, idx);
                  setDragIndex(null);
                }
              }}
              className={`bg-[#0B0C0E] border rounded-xl overflow-hidden flex flex-col ${
                idx === 0 ? 'border-[#C9A45C]' : 'border-white/10'
              }`}
            >
              <div className="aspect-[4/3] bg-[#14161A] relative">
                <img
                  src={item.processedDataUrl}
                  alt={item.filename}
                  className="w-full h-full object-cover"
                />
                <div className="absolute top-2 left-2 flex items-center gap-1 bg-black/75 px-2 py-1 rounded text-[11px] font-medium text-[#F2F3F5]">
                  <GripVertical className="w-3 h-3 text-[#8D95A5]" />
                  {idx === 0 ? 'Principal' : `Foto ${idx + 1}`}
                </div>
                <button
                  type="button"
                  onClick={() => setZoomSrc(item.processedDataUrl)}
                  title="Ampliar"
                  className="absolute top-2 right-2 p-1.5 bg-black/75 rounded text-[#F2F3F5] hover:text-[#C9A45C] cursor-pointer"
                >
                  <ZoomIn className="w-3.5 h-3.5" />
                </button>
              </div>

              <div className="p-2.5 flex items-center justify-between gap-1 border-t border-white/10">
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    disabled={idx === 0}
                    onClick={() => void moveItem(idx, 0)}
                    title="Definir como principal"
                    className="p-1.5 text-xs text-[#C9A45C] hover:bg-white/5 rounded disabled:opacity-30 cursor-pointer"
                  >
                    <Star className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    disabled={idx === 0}
                    onClick={() => void moveItem(idx, idx - 1)}
                    title="Mover para esquerda"
                    className="p-1.5 text-xs text-[#A3AAB8] hover:text-[#F2F3F5] disabled:opacity-30 cursor-pointer"
                  >
                    <ArrowLeft className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    disabled={idx === items.length - 1}
                    onClick={() => void moveItem(idx, idx + 1)}
                    title="Mover para direita"
                    className="p-1.5 text-xs text-[#A3AAB8] hover:text-[#F2F3F5] disabled:opacity-30 cursor-pointer"
                  >
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                </div>

                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => openEditor(item)}
                    className="inline-flex items-center gap-1 px-2 py-1 text-xs font-medium bg-[#1C1F24] border border-white/10 rounded text-[#F2F3F5] hover:border-[#C9A45C] cursor-pointer"
                  >
                    <Sliders className="w-3 h-3 text-[#C9A45C]" />
                    Ajustar
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      void syncOrder(items.filter((x) => x.mediaId !== item.mediaId))
                    }
                    title="Remover foto"
                    className="p-1.5 text-[#8D95A5] hover:text-rose-400 cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Non-Destructive Canvas Editor Modal */}
      {editingItem && (
        <div className="fixed inset-0 z-50 bg-black/85 flex items-center justify-center p-4">
          <div className="bg-[#14161A] border border-white/10 rounded-xl w-full max-w-4xl max-h-[92vh] flex flex-col overflow-hidden">
            <div className="flex items-center justify-between px-6 py-4 border-b border-white/10">
              <div>
                <h3 className="font-display text-base font-semibold text-[#F2F3F5]">
                  Ajuste Fotográfico Não Destrutivo
                </h3>
                <p className="text-xs text-[#8D95A5]">
                  Ajuste luz, contraste, enquadramento ou remova o fundo liso mantendo 100% das características reais do instrumento.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setEditingItem(null)}
                className="p-2 text-[#A3AAB8] hover:text-[#F2F3F5] cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-6 grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
              <div className="lg:col-span-7 bg-[#0B0C0E] border border-white/10 rounded-xl p-3 flex items-center justify-center min-h-[280px]">
                <canvas
                  ref={previewCanvasRef}
                  className="max-w-full max-h-[420px] object-contain rounded"
                />
              </div>

              <div className="lg:col-span-5 space-y-4 text-xs">
                <div>
                  <div className="flex justify-between mb-1 text-[#C4C9D4]">
                    <span>Brilho</span>
                    <span className="font-mono-tabular">{brightness}%</span>
                  </div>
                  <input
                    type="range"
                    min={60}
                    max={140}
                    value={brightness}
                    onChange={(e) => setBrightness(Number(e.target.value))}
                    className="w-full accent-[#C9A45C]"
                  />
                </div>

                <div>
                  <div className="flex justify-between mb-1 text-[#C4C9D4]">
                    <span>Contraste</span>
                    <span className="font-mono-tabular">{contrast}%</span>
                  </div>
                  <input
                    type="range"
                    min={60}
                    max={150}
                    value={contrast}
                    onChange={(e) => setContrast(Number(e.target.value))}
                    className="w-full accent-[#C9A45C]"
                  />
                </div>

                <div>
                  <div className="flex justify-between mb-1 text-[#C4C9D4]">
                    <span>Correção de cor / Saturação</span>
                    <span className="font-mono-tabular">{saturate}%</span>
                  </div>
                  <input
                    type="range"
                    min={60}
                    max={140}
                    value={saturate}
                    onChange={(e) => setSaturate(Number(e.target.value))}
                    className="w-full accent-[#C9A45C]"
                  />
                </div>

                <div className="pt-2 border-t border-white/10 space-y-2">
                  <label className="block text-[#C4C9D4]">Enquadramento / Recorte</label>
                  <div className="grid grid-cols-4 gap-1.5">
                    {(['original', '4:3', '1:1', '16:9'] as const).map((p) => (
                      <button
                        key={p}
                        type="button"
                        onClick={() => setAspectPreset(p)}
                        className={`py-1.5 rounded border text-xs font-medium cursor-pointer ${
                          aspectPreset === p
                            ? 'bg-[#C9A45C]/15 border-[#C9A45C] text-[#C9A45C]'
                            : 'border-white/10 text-[#A3AAB8]'
                        }`}
                      >
                        {p === 'original' ? 'Original' : p}
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <div className="flex justify-between mb-1 text-[#C4C9D4]">
                    <span>Zoom de recorte</span>
                    <span className="font-mono-tabular">{cropZoom.toFixed(2)}x</span>
                  </div>
                  <input
                    type="range"
                    min={1}
                    max={2.2}
                    step={0.05}
                    value={cropZoom}
                    onChange={(e) => setCropZoom(Number(e.target.value))}
                    className="w-full accent-[#C9A45C]"
                  />
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <div className="flex justify-between mb-1 text-[#C4C9D4]">
                      <span>Deslocar X</span>
                      <span className="font-mono-tabular">{offsetX}%</span>
                    </div>
                    <input
                      type="range"
                      min={-50}
                      max={50}
                      value={offsetX}
                      onChange={(e) => setOffsetX(Number(e.target.value))}
                      className="w-full accent-[#C9A45C]"
                    />
                  </div>
                  <div>
                    <div className="flex justify-between mb-1 text-[#C4C9D4]">
                      <span>Deslocar Y</span>
                      <span className="font-mono-tabular">{offsetY}%</span>
                    </div>
                    <input
                      type="range"
                      min={-50}
                      max={50}
                      value={offsetY}
                      onChange={(e) => setOffsetY(Number(e.target.value))}
                      className="w-full accent-[#C9A45C]"
                    />
                  </div>
                </div>

                <div className="pt-2 border-t border-white/10 space-y-2">
                  <label className="flex items-center gap-2 text-[#F2F3F5] cursor-pointer">
                    <input
                      type="checkbox"
                      checked={removeBgEnabled}
                      onChange={(e) => setRemoveBgEnabled(e.target.checked)}
                      className="accent-[#C9A45C]"
                    />
                    <Eraser className="w-3.5 h-3.5 text-[#C9A45C]" />
                    Remoção opcional de fundo liso (estúdio escuro)
                  </label>
                  {removeBgEnabled && (
                    <div>
                      <div className="flex justify-between mb-1 text-[#8D95A5]">
                        <span>Tolerância das bordas</span>
                        <span className="font-mono-tabular">{bgTolerance}</span>
                      </div>
                      <input
                        type="range"
                        min={10}
                        max={75}
                        value={bgTolerance}
                        onChange={(e) => setBgTolerance(Number(e.target.value))}
                        className="w-full accent-[#C9A45C]"
                      />
                    </div>
                  )}
                </div>

                <div className="pt-3 flex flex-col gap-2">
                  <button
                    type="button"
                    disabled={savingEdit}
                    onClick={() => void handleSaveCanvasEdit()}
                    className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 bg-[#C9A45C] text-[#0B0C0E] font-semibold rounded-lg hover:bg-[#D8B672] disabled:opacity-50 cursor-pointer"
                  >
                    <Check className="w-4 h-4" />
                    {savingEdit ? 'Salvando...' : 'Aplicar e Salvar Foto'}
                  </button>
                  <button
                    type="button"
                    disabled={savingEdit}
                    onClick={() => void handleRestoreOriginal(editingItem)}
                    className="w-full inline-flex items-center justify-center gap-2 px-4 py-2 bg-[#1C1F24] border border-white/10 text-[#C4C9D4] hover:text-[#F2F3F5] rounded-lg cursor-pointer"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    Restaurar arquivo original
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Zoom Lightbox */}
      {zoomSrc && (
        <div
          className="fixed inset-0 z-50 bg-black/90 flex items-center justify-center p-4"
          onClick={() => setZoomSrc(null)}
        >
          <img
            src={zoomSrc}
            alt="Ampliação"
            className="max-w-full max-h-[90vh] object-contain rounded-lg"
          />
        </div>
      )}
    </div>
  );
};
