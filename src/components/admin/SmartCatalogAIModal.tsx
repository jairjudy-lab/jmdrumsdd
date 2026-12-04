import React, { useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  ExternalLink,
  Loader2,
  Sparkles,
  Upload,
  X,
} from 'lucide-react';
import { auth } from '../../lib/firebase';
import { getMediaAsset } from '../../services/catalogService';
import type { SmartCatalogAIResponse, SmartCatalogAIResult } from '../../types/catalog';

interface SmartCatalogAIModalProps {
  open: boolean;
  onClose: () => void;
  initialBrand: string;
  initialModel: string;
  initialCategory: string;
  existingImageIds: string[];
  onApproveAndApply: (
    result: SmartCatalogAIResult,
    sources: Array<{ title: string; uri: string }>
  ) => void;
}

async function fileToBase64Part(file: File): Promise<{ mimeType: string; data: string; preview: string }> {
  const bitmap = await createImageBitmap(file);
  const ratio = Math.min(1, 1024 / Math.max(bitmap.width, bitmap.height));
  const c = document.createElement('canvas');
  c.width = Math.max(1, Math.round(bitmap.width * ratio));
  c.height = Math.max(1, Math.round(bitmap.height * ratio));
  const ctx = c.getContext('2d');
  if (!ctx) throw new Error('Erro ao processar imagem');
  ctx.drawImage(bitmap, 0, 0, c.width, c.height);
  bitmap.close();
  const dataUrl = c.toDataURL('image/jpeg', 0.84);
  return {
    mimeType: 'image/jpeg',
    data: dataUrl.split(',')[1] || '',
    preview: dataUrl,
  };
}

export const SmartCatalogAIModal: React.FC<SmartCatalogAIModalProps> = ({
  open,
  onClose,
  initialBrand,
  initialModel,
  initialCategory,
  existingImageIds,
  onApproveAndApply,
}) => {
  const [brand, setBrand] = useState(initialBrand);
  const [model, setModel] = useState(initialModel);
  const [categoryHint, setCategoryHint] = useState(initialCategory);
  const [notes, setNotes] = useState('');
  const [localImages, setLocalImages] = useState<Array<{ mimeType: string; data: string; preview: string }>>([]);
  const [useExistingPhotos, setUseExistingPhotos] = useState(true);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [aiResponse, setAiResponse] = useState<SmartCatalogAIResponse | null>(null);

  if (!open) return null;

  const handleAnalyze = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    setAiResponse(null);

    try {
      const user = auth.currentUser;
      if (!user) throw new Error('Faça login administrativo primeiro.');
      const token = await user.getIdToken();

      const imagesToSend: Array<{ mimeType: string; data: string }> = localImages.map((i) => ({
        mimeType: i.mimeType,
        data: i.data,
      }));

      if (useExistingPhotos && existingImageIds.length > 0 && imagesToSend.length < 4) {
        for (const id of existingImageIds.slice(0, 4 - imagesToSend.length)) {
          const asset = await getMediaAsset(id);
          if (asset?.originalDataUrl) {
            const [header, base64] = asset.originalDataUrl.split(',');
            const mimeMatch = header.match(/data:([^;]+);/);
            const mimeType = mimeMatch?.[1] || 'image/jpeg';
            if (base64) {
              imagesToSend.push({ mimeType, data: base64 });
            }
          }
        }
      }

      const res = await fetch('/api/ai/smart-catalog', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          brand,
          model,
          categoryHint,
          notes,
          images: imagesToSend,
        }),
      });

      const data = (await res.json()) as SmartCatalogAIResponse;
      if (!res.ok || !data.ok || !data.result) {
        throw new Error(data.error || 'Falha ao consultar a inteligência artificial.');
      }

      setAiResponse(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erro inesperado.');
    } finally {
      setLoading(false);
    }
  };

  const handleUploadLocal = async (files: FileList | null) => {
    if (!files) return;
    const next: Array<{ mimeType: string; data: string; preview: string }> = [];
    for (const f of Array.from(files).slice(0, 4 - localImages.length)) {
      if (f.type.startsWith('image/')) {
        next.push(await fileToBase64Part(f));
      }
    }
    setLocalImages((prev) => [...prev, ...next].slice(0, 4));
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/85 flex items-center justify-center p-4">
      <div className="bg-[#14161A] border border-white/10 rounded-xl w-full max-w-4xl max-h-[92vh] flex flex-col overflow-hidden">
        <div className="flex items-center justify-between px-6 py-4 border-b border-white/10">
          <div className="flex items-center gap-2.5">
            <Sparkles className="w-5 h-5 text-[#C9A45C]" />
            <div>
              <h3 className="font-display text-base font-semibold text-[#F2F3F5]">
                Cadastro Inteligente com IA
              </h3>
              <p className="text-xs text-[#8D95A5]">
                Pesquisa técnica oficial com revisão obrigatória do administrador antes de aplicar.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 text-[#A3AAB8] hover:text-[#F2F3F5] cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-6 space-y-6">
          <form onSubmit={handleAnalyze} className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div>
                <label className="block text-xs text-[#A3AAB8] mb-1">Marca / Fabricante</label>
                <input
                  type="text"
                  value={brand}
                  onChange={(e) => setBrand(e.target.value)}
                  placeholder="Ex: Pearl, Tama, Zildjian..."
                  className="w-full px-3 py-2 bg-[#0B0C0E] border border-white/15 rounded-lg text-sm text-[#F2F3F5]"
                />
              </div>
              <div>
                <label className="block text-xs text-[#A3AAB8] mb-1">Modelo / Série</label>
                <input
                  type="text"
                  value={model}
                  onChange={(e) => setModel(e.target.value)}
                  placeholder="Ex: Masters Maple Complete..."
                  className="w-full px-3 py-2 bg-[#0B0C0E] border border-white/15 rounded-lg text-sm text-[#F2F3F5]"
                />
              </div>
              <div>
                <label className="block text-xs text-[#A3AAB8] mb-1">Categoria (opcional)</label>
                <input
                  type="text"
                  value={categoryHint}
                  onChange={(e) => setCategoryHint(e.target.value)}
                  placeholder="Automática ou informe..."
                  className="w-full px-3 py-2 bg-[#0B0C0E] border border-white/15 rounded-lg text-sm text-[#F2F3F5]"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs text-[#A3AAB8] mb-1">
                Observações visuais ou medidas conferidas
              </label>
              <textarea
                rows={2}
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Ex: Bumbo 22x18, tons 10 e 12, surdo 16, ferragem cromada, marcas leves no aro..."
                className="w-full px-3 py-2 bg-[#0B0C0E] border border-white/15 rounded-lg text-sm text-[#F2F3F5]"
              />
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-3">
                <label className="inline-flex items-center gap-2 px-3.5 py-2 bg-[#1C1F24] border border-white/15 rounded-lg text-xs font-medium text-[#F2F3F5] hover:border-[#C9A45C] cursor-pointer">
                  <Upload className="w-3.5 h-3.5 text-[#C9A45C]" />
                  Anexar fotos para análise ({localImages.length}/4)
                  <input
                    type="file"
                    accept="image/*"
                    multiple
                    onChange={(e) => void handleUploadLocal(e.target.files)}
                    className="hidden"
                  />
                </label>

                {existingImageIds.length > 0 && (
                  <label className="inline-flex items-center gap-2 text-xs text-[#C4C9D4] cursor-pointer">
                    <input
                      type="checkbox"
                      checked={useExistingPhotos}
                      onChange={(e) => setUseExistingPhotos(e.target.checked)}
                      className="accent-[#C9A45C]"
                    />
                    Incluir fotos já enviadas no produto ({existingImageIds.length})
                  </label>
                )}
              </div>

              <button
                type="submit"
                disabled={loading}
                className="inline-flex items-center gap-2 px-5 py-2.5 bg-[#C9A45C] hover:bg-[#D8B672] text-[#0B0C0E] text-xs font-semibold rounded-lg disabled:opacity-50 cursor-pointer"
              >
                {loading ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    Pesquisando fontes oficiais...
                  </>
                ) : (
                  <>
                    <Sparkles className="w-4 h-4" />
                    Analisar e Pesquisar Ficha Técnica
                  </>
                )}
              </button>
            </div>

            {localImages.length > 0 && (
              <div className="flex gap-2">
                {localImages.map((img, i) => (
                  <div key={i} className="relative w-16 h-16 rounded border border-white/15 overflow-hidden">
                    <img src={img.preview} alt="" className="w-full h-full object-cover" />
                    <button
                      type="button"
                      onClick={() => setLocalImages((prev) => prev.filter((_, idx) => idx !== i))}
                      className="absolute top-0.5 right-0.5 bg-black/75 rounded-full p-0.5 text-white cursor-pointer"
                    >
                      <X className="w-3 h-3" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </form>

          {error && (
            <div className="p-4 bg-rose-950/40 border border-rose-500/40 rounded-lg flex items-start gap-2.5 text-xs text-rose-200">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}

          {aiResponse?.result && (
            <div className="space-y-5 pt-4 border-t border-white/10">
              <div className="p-4 bg-[#0B0C0E] border border-[#C9A45C]/40 rounded-xl space-y-2">
                <div className="text-xs font-semibold text-[#C9A45C]">
                  Revisão Obrigatória antes da Publicação
                </div>
                <p className="text-xs text-[#C4C9D4]">{aiResponse.result.verificationNotice}</p>
                {aiResponse.result.technicalSpecs.unconfirmedFields?.length > 0 && (
                  <div className="text-xs text-amber-300">
                    Itens marcados como &ldquo;A confirmar&rdquo;:{' '}
                    {aiResponse.result.technicalSpecs.unconfirmedFields.join(', ')}
                  </div>
                )}
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
                <div className="bg-[#0B0C0E] border border-white/10 rounded-xl p-4 space-y-2">
                  <div className="font-semibold text-[#F2F3F5]">Identificação Preliminar</div>
                  <div className="space-y-1 text-[#C4C9D4]">
                    <div>Marca: {aiResponse.result.preliminaryIdentification.brand}</div>
                    <div>Modelo: {aiResponse.result.preliminaryIdentification.model}</div>
                    <div>Série: {aiResponse.result.preliminaryIdentification.series}</div>
                    <div>Ano: {aiResponse.result.preliminaryIdentification.year}</div>
                    <div>Origem: {aiResponse.result.preliminaryIdentification.originCountry}</div>
                    <div>Material: {aiResponse.result.preliminaryIdentification.material}</div>
                    <div>Acabamento: {aiResponse.result.preliminaryIdentification.finish}</div>
                    <div>Categoria sugerida: {aiResponse.result.suggestedCategory}</div>
                  </div>
                </div>

                <div className="bg-[#0B0C0E] border border-white/10 rounded-xl p-4 space-y-2">
                  <div className="font-semibold text-[#F2F3F5]">Fontes Consultadas</div>
                  {aiResponse.sources && aiResponse.sources.length > 0 ? (
                    <ul className="space-y-1.5 max-h-44 overflow-y-auto">
                      {aiResponse.sources.map((src, i) => (
                        <li key={i}>
                          <a
                            href={src.uri}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 text-[#C9A45C] hover:underline break-all"
                          >
                            <ExternalLink className="w-3 h-3 shrink-0" />
                            {src.title}
                          </a>
                        </li>
                      ))}
                    </ul>
                  ) : (
                    <p className="text-[#8D95A5]">
                      Análise baseada nas fotografias enviadas e base técnica verificável. Campos não comprovados foram marcados como &ldquo;A confirmar&rdquo;.
                    </p>
                  )}
                </div>
              </div>

              <div className="bg-[#0B0C0E] border border-white/10 rounded-xl p-4 space-y-3 text-xs">
                <div className="font-semibold text-[#F2F3F5]">Prévia das Descrições Geradas</div>
                <div className="space-y-1">
                  <div className="text-[#C9A45C]">Descrição Comercial</div>
                  <p className="text-[#C4C9D4] whitespace-pre-line">
                    {aiResponse.result.commercialDescription}
                  </p>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2 border-t border-white/10">
                  <div>
                    <div className="text-[#C9A45C] mb-1">Legenda Instagram</div>
                    <p className="text-[#A3AAB8] whitespace-pre-line line-clamp-5">
                      {aiResponse.result.instagramCaption}
                    </p>
                  </div>
                  <div>
                    <div className="text-[#C9A45C] mb-1">Títulos Otimizados</div>
                    <ul className="text-[#A3AAB8] space-y-0.5">
                      {aiResponse.result.optimizedTitles.map((t, idx) => (
                        <li key={idx}>• {t}</li>
                      ))}
                    </ul>
                  </div>
                </div>
              </div>

              <div className="flex justify-end gap-3">
                <button
                  type="button"
                  onClick={onClose}
                  className="px-4 py-2.5 bg-[#1C1F24] border border-white/10 rounded-lg text-xs font-medium text-[#C4C9D4] cursor-pointer"
                >
                  Descartar
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onApproveAndApply(aiResponse.result!, aiResponse.sources || []);
                    onClose();
                  }}
                  className="inline-flex items-center gap-2 px-5 py-2.5 bg-[#C9A45C] hover:bg-[#D8B672] text-[#0B0C0E] text-xs font-semibold rounded-lg cursor-pointer"
                >
                  <CheckCircle2 className="w-4 h-4" />
                  Aprovar e Preencher Formulário
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
