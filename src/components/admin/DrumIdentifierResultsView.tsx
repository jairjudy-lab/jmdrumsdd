import React, { useRef, useState } from 'react';
import { jsPDF } from 'jspdf';
import {
  AlertTriangle,
  BookmarkCheck,
  Check,
  CheckCircle2,
  ClipboardCopy,
  Columns,
  ExternalLink,
  FileText,
  Layers,
  Loader2,
  Plus,
  Search,
  Send,
  ShieldAlert,
  Sparkles,
  Trash2,
  Upload,
} from 'lucide-react';
import { PRODUCT_CONDITIONS, SHOWROOM_ROOMS, formatBRL } from '../../constants/initialData';
import type {
  Category,
  ConditionClassification,
  ConfidenceLevel,
  ConsultedSource,
  DrumIdentificationResult,
  DrumUnitIdentification,
  IdentificationHypothesis,
  IdentifiedField,
  OriginalityClassification,
  ProductCondition,
  StoreSettings,
} from '../../types/catalog';

export interface UploadedEvidencePhoto {
  mediaId: string;
  filename: string;
  dataUrl: string;
  originalDataUrl: string;
  angleTag: string;
  note: string;
  isPrimary: boolean;
}

export interface RegistrationDraftState {
  sku: string;
  categoryId: string;
  condition: ProductCondition;
  salePrice: number;
  acquisitionValue: number;
  stockQty: number;
  showroomRoom: string;
  isVintage: boolean;
  isProInstrument: boolean;
}

interface DrumIdentifierResultsViewProps {
  result: DrumIdentificationResult;
  onChangeResult: (next: DrumIdentificationResult) => void;
  consultedSources: ConsultedSource[];
  searchEnabled: boolean;
  photos: UploadedEvidencePhoto[];
  settings: StoreSettings;
  categories: Category[];
  registration: RegistrationDraftState;
  onChangeRegistration: (next: RegistrationDraftState) => void;
  followUpAnswer: string;
  onChangeFollowUpAnswer: (val: string) => void;
  onDeepenResearch: () => void;
  onRunFollowUpWithEvidence: () => void;
  onFocusUploadForEvidence: () => void;
  onSaveDraft: () => Promise<void>;
  onApproveRegistration: () => Promise<void>;
  onPublishCatalog: () => Promise<void>;
  busyAction: string | null;
}

const CONFIDENCE_STYLE: Record<ConfidenceLevel, string> = {
  CONFIRMADO: 'text-emerald-300 border-emerald-500/40 bg-emerald-950/40',
  'ALTA CONFIANÇA': 'text-[#E5C780] border-[#C9A45C]/45 bg-[#C9A45C]/10',
  PROVÁVEL: 'text-amber-300 border-amber-500/40 bg-amber-950/35',
  'A CONFIRMAR': 'text-orange-300 border-orange-500/40 bg-orange-950/35',
  'NÃO IDENTIFICADO': 'text-rose-300 border-rose-500/40 bg-rose-950/40',
};

const ORIGINALITY_OPTIONS: OriginalityClassification[] = [
  'Aparentemente original',
  'Predominantemente original',
  'Parcialmente original',
  'Restaurada',
  'Modificada',
  'Não foi possível determinar',
];

const CONDITION_OPTIONS: ConditionClassification[] = [
  'Excelente',
  'Muito bom',
  'Bom',
  'Regular',
  'Necessita manutenção',
  'Necessita restauração',
];

const IDENTIFICATION_LABELS: Array<{
  key: Exclude<keyof DrumIdentificationResult['identification'], 'historicalContext' | 'differentiatingFeatures'>;
  label: string;
}> = [
  { key: 'manufacturer', label: 'Fabricante' },
  { key: 'brand', label: 'Marca' },
  { key: 'model', label: 'Modelo' },
  { key: 'series', label: 'Série' },
  { key: 'manufacturerCode', label: 'Código de fabricante' },
  { key: 'originCountry', label: 'País de origem' },
  { key: 'probableYear', label: 'Ano provável' },
  { key: 'decade', label: 'Década' },
  { key: 'productionPeriod', label: 'Período aproximado de produção' },
  { key: 'commercialCategory', label: 'Categoria comercial' },
  { key: 'instrumentLevel', label: 'Nível (iniciante / intermediário / profissional / vintage)' },
  { key: 'originalColor', label: 'Cor original' },
  { key: 'commercialFinishName', label: 'Nome comercial do acabamento' },
  { key: 'serialNumber', label: 'Número de série' },
];

const SHELL_LABELS: Array<{
  key: keyof DrumIdentificationResult['shellConstruction'];
  label: string;
}> = [
  { key: 'woodOrMaterial', label: 'Madeira / Material principal' },
  { key: 'woodCombination', label: 'Combinação de madeiras / ligas' },
  { key: 'pliesCount', label: 'Quantidade de camadas (plies)' },
  { key: 'shellThickness', label: 'Espessura aproximada do casco' },
  { key: 'reinforcementRings', label: 'Anéis de reforço (re-rings)' },
  { key: 'bearingEdgeType', label: 'Tipo de borda (bearing edge)' },
  { key: 'constructionProcess', label: 'Processo construtivo' },
  { key: 'interiorFinish', label: 'Acabamento interno' },
  { key: 'exteriorFinish', label: 'Acabamento externo / revestimento' },
];

export const DrumIdentifierResultsView: React.FC<DrumIdentifierResultsViewProps> = ({
  result,
  onChangeResult,
  consultedSources,
  searchEnabled,
  photos,
  settings,
  categories,
  registration,
  onChangeRegistration,
  followUpAnswer,
  onChangeFollowUpAnswer,
  onDeepenResearch,
  onRunFollowUpWithEvidence,
  onFocusUploadForEvidence,
  onSaveDraft,
  onApproveRegistration,
  onPublishCatalog,
  busyAction,
}) => {
  const [channelTab, setChannelTab] = useState<'catalog' | 'ig' | 'ml' | 'olx' | 'fb'>('catalog');
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [publishConfirmOpen, setPublishConfirmOpen] = useState(false);
  const [pdfGenerating, setPdfGenerating] = useState(false);
  const referencesRef = useRef<HTMLDivElement | null>(null);

  const primaryPhoto = photos.find((p) => p.isPrimary) || photos[0] || null;

  const updateIdField = (
    key: Exclude<keyof DrumIdentificationResult['identification'], 'historicalContext' | 'differentiatingFeatures'>,
    patch: Partial<IdentifiedField>
  ) => {
    onChangeResult({
      ...result,
      identification: {
        ...result.identification,
        [key]: {
          ...result.identification[key],
          ...patch,
        },
      },
    });
  };

  const updateShellField = (
    key: keyof DrumIdentificationResult['shellConstruction'],
    patch: Partial<IdentifiedField>
  ) => {
    onChangeResult({
      ...result,
      shellConstruction: {
        ...result.shellConstruction,
        [key]: {
          ...result.shellConstruction[key],
          ...patch,
        },
      },
    });
  };

  const adoptHypothesis = (hyp: IdentificationHypothesis) => {
    onChangeResult({
      ...result,
      identification: {
        ...result.identification,
        brand: {
          value: hyp.brand,
          confidence: hyp.confidence,
          sourceType: 'Informado pelo administrador',
          evidence: `Hipótese adotada pelo administrador (${hyp.supportingEvidence})`,
        },
        model: {
          value: hyp.model,
          confidence: hyp.confidence,
          sourceType: 'Informado pelo administrador',
          evidence: `Hipótese adotada pelo administrador (${hyp.keyDifferences})`,
        },
        series: {
          value: hyp.series,
          confidence: hyp.confidence,
          sourceType: 'Informado pelo administrador',
          evidence: 'Série alinhada à hipótese selecionada.',
        },
        productionPeriod: {
          value: hyp.period,
          confidence: hyp.confidence,
          sourceType: 'Informado pelo administrador',
          evidence: 'Período alinhado à hipótese selecionada.',
        },
      },
    });
  };

  const updateDrumConfig = (index: number, patch: Partial<DrumUnitIdentification>) => {
    const next = result.drumConfigurations.map((item, i) => (i === index ? { ...item, ...patch } : item));
    onChangeResult({ ...result, drumConfigurations: next });
  };

  const addDrumConfigRow = () => {
    onChangeResult({
      ...result,
      drumConfigurations: [
        ...result.drumConfigurations,
        {
          pieceType: 'Tambor adicional',
          diameter: 'A confirmar',
          depth: 'A confirmar',
          tuningLugs: 'A confirmar',
          hoopType: 'A confirmar',
          lugType: 'A confirmar',
          material: result.shellConstruction.woodOrMaterial.value || 'A confirmar',
          mountingSystem: 'A confirmar',
          headType: 'A confirmar',
          specialNotes: '',
          confidence: 'A CONFIRMAR',
          requiresMeasurementConfirmation: true,
        },
      ],
    });
  };

  const removeDrumConfigRow = (index: number) => {
    onChangeResult({
      ...result,
      drumConfigurations: result.drumConfigurations.filter((_, i) => i !== index),
    });
  };

  const copyText = async (key: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedKey(key);
      setTimeout(() => setCopiedKey(null), 2200);
    } catch {
      // ignore clipboard errors
    }
  };

  const scrollToReferences = () => {
    referencesRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  const handleGenerateTechnicalPdf = async () => {
    setPdfGenerating(true);
    try {
      const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
      const pageW = doc.internal.pageSize.getWidth();
      const pageH = doc.internal.pageSize.getHeight();

      doc.setFillColor(11, 12, 14);
      doc.rect(0, 0, pageW, 30, 'F');
      doc.setFillColor(201, 164, 92);
      doc.rect(0, 30, pageW, 0.8, 'F');

      doc.setTextColor(242, 243, 245);
      doc.setFontSize(14);
      doc.text(settings.storeName || 'JM Drums ABC', 14, 13);
      doc.setFontSize(9);
      doc.setTextColor(201, 164, 92);
      doc.text('FICHA TÉCNICA DE IDENTIFICAÇÃO E PERÍCIA VISUAL', 14, 20);
      doc.setTextColor(163, 170, 184);
      doc.setFontSize(8);
      doc.text(settings.slogan || '', 14, 26);

      let y = 40;
      const titleLine = `${result.identification.brand.value} ${result.identification.model.value} ${result.identification.series.value}`.trim();
      doc.setTextColor(20, 22, 26);
      doc.setFontSize(13);
      doc.text(titleLine || 'Instrumento Identificado', 14, y);
      y += 6;

      doc.setFontSize(9);
      doc.setTextColor(80, 86, 98);
      doc.text(
        `SKU: ${registration.sku || '—'} · Origem: ${result.identification.originCountry.value} · Período: ${result.identification.productionPeriod.value}`,
        14,
        y
      );
      y += 8;

      if (primaryPhoto?.dataUrl) {
        try {
          const img = new Image();
          img.src = primaryPhoto.dataUrl;
          await new Promise<void>((res) => {
            img.onload = () => res();
            img.onerror = () => res();
          });
          if (img.width > 0) {
            const boxW = 70;
            const boxH = Math.min(54, (img.height / img.width) * boxW);
            doc.addImage(img, 'JPEG', 14, y, boxW, boxH);
            const rightX = 90;
            doc.setTextColor(30, 34, 42);
            doc.setFontSize(9);
            const rightLines = doc.splitTextToSize(
              `Acabamento: ${result.identification.commercialFinishName.value} (${result.identification.originalColor.value})\n` +
                `Casco: ${result.shellConstruction.woodOrMaterial.value} (${result.shellConstruction.pliesCount.value})\n` +
                `Originalidade: ${result.originalityAssessment.classification}\n` +
                `Conservação: ${result.conditionAssessment.classification}\n` +
                `Série/Badge: ${result.identification.serialNumber.value}`,
              pageW - rightX - 14
            );
            doc.text(rightLines, rightX, y + 4);
            y += Math.max(boxH + 6, rightLines.length * 4.5 + 8);
          }
        } catch {
          // continue without embedded image
        }
      }

      const addSection = (heading: string, body: string) => {
        if (y > pageH - 28) {
          doc.addPage();
          y = 18;
        }
        doc.setFontSize(10);
        doc.setTextColor(150, 110, 35);
        doc.text(heading, 14, y);
        y += 5;
        doc.setFontSize(9);
        doc.setTextColor(40, 44, 52);
        const lines = doc.splitTextToSize(body, pageW - 28);
        doc.text(lines, 14, y);
        y += lines.length * 4.3 + 5;
      };

      const drumRows = result.drumConfigurations
        .map(
          (d) =>
            `• ${d.pieceType}: ${d.diameter} x ${d.depth} | Afinações: ${d.tuningLugs} | Aros: ${d.hoopType} | ${d.requiresMeasurementConfirmation ? '[Confirmar medidas com trena]' : '[Medidas confirmadas]'}`
        )
        .join('\n');
      addSection('CONFIGURAÇÃO DOS TAMBORES', drumRows || 'Nenhuma peça detalhada.');
      addSection('DESCRIÇÃO TÉCNICA E HISTÓRICA', result.commercialContent.fullTechnicalDescription || result.identification.historicalContext);
      addSection(
        'ORIGINALIDADE E RESSALVA DE INSPEÇÃO',
        `${result.originalityAssessment.visualJustification}\n\nRessalva: ${result.originalityAssessment.authenticityDisclaimer}`
      );

      if (consultedSources.length > 0) {
        addSection(
          'FONTES DOCUMENTAIS CONSULTADAS',
          consultedSources.slice(0, 8).map((s) => `• ${s.title} (${s.uri})`).join('\n')
        );
      }

      const slug = `${result.identification.brand.value}-${result.identification.model.value}`
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-|-$/g, '');
      doc.save(`ficha-tecnica-${slug || 'bateria-jm-drums'}.pdf`);
    } finally {
      setPdfGenerating(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Sticky Review & Registration Action Bar */}
      <div className="bg-[#14161A] border border-[#C9A45C]/30 rounded-xl p-4 flex flex-wrap items-center justify-between gap-3">
        <div>
          <div className="text-[11px] uppercase tracking-wider text-[#C9A45C] font-semibold">
            Revisão Técnica e Aprovação Administrativa
          </div>
          <div className="text-sm font-semibold text-[#F2F3F5]">
            {result.identification.brand.value || 'Marca a confirmar'} · {result.identification.model.value || 'Modelo a confirmar'}
            {result.identification.series.value && result.identification.series.value !== 'NÃO IDENTIFICADO'
              ? ` (${result.identification.series.value})`
              : ''}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            disabled={!!busyAction}
            onClick={onDeepenResearch}
            className="inline-flex items-center gap-1.5 px-3 py-2 bg-[#1C1F24] border border-white/15 hover:border-[#C9A45C] rounded-lg text-xs font-semibold text-[#F2F3F5] cursor-pointer disabled:opacity-50"
          >
            <Search className="w-3.5 h-3.5 text-[#C9A45C]" />
            Aprofundar pesquisa
          </button>

          <button
            type="button"
            onClick={onFocusUploadForEvidence}
            className="inline-flex items-center gap-1.5 px-3 py-2 bg-[#1C1F24] border border-white/15 hover:border-[#C9A45C] rounded-lg text-xs font-semibold text-[#F2F3F5] cursor-pointer"
          >
            <Upload className="w-3.5 h-3.5 text-[#C9A45C]" />
            Adicionar evidências
          </button>

          <button
            type="button"
            onClick={scrollToReferences}
            className="inline-flex items-center gap-1.5 px-3 py-2 bg-[#1C1F24] border border-white/15 hover:border-[#C9A45C] rounded-lg text-xs font-semibold text-[#F2F3F5] cursor-pointer"
          >
            <Columns className="w-3.5 h-3.5 text-[#C9A45C]" />
            Comparar referências
          </button>

          <button
            type="button"
            disabled={pdfGenerating}
            onClick={() => void handleGenerateTechnicalPdf()}
            className="inline-flex items-center gap-1.5 px-3 py-2 bg-[#1C1F24] border border-white/15 hover:border-[#C9A45C] rounded-lg text-xs font-semibold text-[#F2F3F5] cursor-pointer disabled:opacity-50"
          >
            <FileText className="w-3.5 h-3.5 text-[#C9A45C]" />
            {pdfGenerating ? 'Gerando...' : 'Gerar ficha técnica'}
          </button>

          <button
            type="button"
            disabled={!!busyAction}
            onClick={() => void onSaveDraft()}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-[#1C1F24] border border-white/20 hover:border-[#C9A45C] rounded-lg text-xs font-semibold text-[#F2F3F5] cursor-pointer disabled:opacity-50"
          >
            {busyAction === 'draft' ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <BookmarkCheck className="w-3.5 h-3.5 text-[#C9A45C]" />}
            Salvar como rascunho
          </button>

          <button
            type="button"
            disabled={!!busyAction}
            onClick={() => void onApproveRegistration()}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-emerald-600/20 border border-emerald-500/50 hover:bg-emerald-600/30 rounded-lg text-xs font-semibold text-emerald-200 cursor-pointer disabled:opacity-50"
          >
            {busyAction === 'approve' ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <CheckCircle2 className="w-3.5 h-3.5" />}
            Aprovar cadastro
          </button>

          <button
            type="button"
            disabled={!!busyAction}
            onClick={() => setPublishConfirmOpen(true)}
            className="inline-flex items-center gap-1.5 px-4 py-2 bg-[#C9A45C] hover:bg-[#D8B672] text-[#0B0C0E] rounded-lg text-xs font-bold cursor-pointer disabled:opacity-50"
          >
            <Send className="w-3.5 h-3.5" />
            Publicar no catálogo
          </button>
        </div>
      </div>

      {/* Explicit Publish Authorization Banner */}
      {publishConfirmOpen && (
        <div className="bg-[#181510] border border-[#C9A45C] rounded-xl p-5 space-y-3">
          <div className="flex items-start gap-3">
            <ShieldAlert className="w-5 h-5 text-[#C9A45C] shrink-0 mt-0.5" />
            <div className="space-y-1 text-xs">
              <div className="font-semibold text-[#F2F3F5] text-sm">
                Confirmar publicação no catálogo público da JM Drums ABC?
              </div>
              <p className="text-[#C4C9D4]">
                Os dados revisados por você serão gravados no catálogo público como produto visível aos clientes. Valores internos de aquisição permanecerão protegidos e invisíveis ao público.
              </p>
              <div className="text-[#8D95A5]">
                Produto: <strong className="text-[#F2F3F5]">{result.identification.brand.value} {result.identification.model.value}</strong> · Preço de venda:{' '}
                <strong className="text-[#C9A45C] font-mono-tabular">{formatBRL(registration.salePrice)}</strong> · Categoria:{' '}
                <strong className="text-[#F2F3F5]">{categories.find((c) => c.id === registration.categoryId)?.name || '—'}</strong>
              </div>
            </div>
          </div>
          <div className="flex items-center justify-end gap-2">
            <button
              type="button"
              onClick={() => setPublishConfirmOpen(false)}
              className="px-3.5 py-2 bg-[#14161A] border border-white/15 rounded-lg text-xs text-[#C4C9D4] hover:text-[#F2F3F5] cursor-pointer"
            >
              Cancelar e continuar revisando
            </button>
            <button
              type="button"
              disabled={!!busyAction}
              onClick={async () => {
                await onPublishCatalog();
                setPublishConfirmOpen(false);
              }}
              className="inline-flex items-center gap-1.5 px-4 py-2 bg-[#C9A45C] hover:bg-[#D8B672] text-[#0B0C0E] rounded-lg text-xs font-bold cursor-pointer disabled:opacity-50"
            >
              {busyAction === 'publish' ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Check className="w-3.5 h-3.5" />}
              Autorizar e publicar agora
            </button>
          </div>
        </div>
      )}

      {/* Search Grounding Status Notice */}
      {!searchEnabled && (
        <div className="bg-amber-950/25 border border-amber-500/35 rounded-xl p-4 flex items-start gap-3 text-xs text-amber-200">
          <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
          <div>
            <strong>Pesquisa externa limitada nesta execução:</strong> nenhuma página externa foi retornada automaticamente pelo buscador web. Os campos baseiam-se prioritariamente na leitura visual das fotografias e no conhecimento histórico. Você pode clicar em <strong>Aprofundar pesquisa</strong> ou enviar novas fotos com ângulo de plaqueta/série.
          </div>
        </div>
      )}

      {/* Follow-up Investigation Request Banner */}
      {result.followUpInvestigation.needsMoreInfo && (
        <div className="bg-[#14161A] border border-[#C9A45C]/45 rounded-xl p-5 space-y-4">
          <div className="flex items-start gap-3">
            <Sparkles className="w-5 h-5 text-[#C9A45C] shrink-0 mt-0.5" />
            <div className="space-y-1">
              <h4 className="text-sm font-semibold text-[#F2F3F5]">
                Dados ou Fotografias Complementares Recomendadas
              </h4>
              <p className="text-xs text-[#C4C9D4]">{result.followUpInvestigation.summaryReason}</p>
            </div>
          </div>

          <ul className="grid grid-cols-1 md:grid-cols-2 gap-2 text-xs text-[#F2F3F5]">
            {result.followUpInvestigation.requestedPhotosAndData.map((req, idx) => (
              <li key={idx} className="bg-[#0B0C0E] border border-white/10 rounded-lg px-3 py-2 flex items-start gap-2">
                <span className="font-mono-tabular text-[#C9A45C] font-semibold">{idx + 1}.</span>
                <span>{req}</span>
              </li>
            ))}
          </ul>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-3 items-end">
            <div className="lg:col-span-8">
              <label className="block text-[11px] text-[#8D95A5] mb-1">
                Responder perguntas / informar medidas físicas / colar número de série antes de reanalisar:
              </label>
              <textarea
                rows={2}
                value={followUpAnswer}
                onChange={(e) => onChangeFollowUpAnswer(e.target.value)}
                placeholder="Ex: Bumbo 22x18, tons 10x8 e 12x9, surdo 16x16. Número de série na plaqueta: 418920..."
                className="w-full px-3 py-2 bg-[#0B0C0E] border border-white/15 rounded-lg text-xs text-[#F2F3F5]"
              />
            </div>
            <div className="lg:col-span-4 flex flex-wrap gap-2">
              <button
                type="button"
                onClick={onFocusUploadForEvidence}
                className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2.5 bg-[#1C1F24] border border-white/15 hover:border-[#C9A45C] rounded-lg text-xs font-semibold text-[#F2F3F5] cursor-pointer"
              >
                <Upload className="w-3.5 h-3.5 text-[#C9A45C]" />
                Enviar mais fotos
              </button>
              <button
                type="button"
                disabled={!!busyAction}
                onClick={onRunFollowUpWithEvidence}
                className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2.5 bg-[#C9A45C] hover:bg-[#D8B672] text-[#0B0C0E] rounded-lg text-xs font-bold cursor-pointer disabled:opacity-50"
              >
                {busyAction === 'analyze' ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Sparkles className="w-3.5 h-3.5" />}
                Reanalisar
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Multiple Hypotheses Comparison */}
      {result.hypotheses.length > 0 && (
        <section className="bg-[#14161A] border border-white/10 rounded-xl p-5 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h4 className="font-display text-base font-semibold text-[#F2F3F5]">
                Hipóteses de Identificação ({result.hypotheses.length})
              </h4>
              <p className="text-xs text-[#8D95A5]">
                Quando houver semelhança entre séries ou anos próximos, compare as diferenças e adote a hipótese validada.
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
            {result.hypotheses.slice(0, 3).map((hyp, i) => (
              <div
                key={`${hyp.brand}-${hyp.model}-${i}`}
                className="bg-[#0B0C0E] border border-white/10 rounded-xl p-4 flex flex-col justify-between gap-3"
              >
                <div className="space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono-tabular text-[11px] font-bold text-[#C9A45C]">
                      HIPÓTESE #{hyp.rank || i + 1}
                    </span>
                    <span className={`px-2 py-0.5 rounded border text-[10px] font-semibold ${CONFIDENCE_STYLE[hyp.confidence]}`}>
                      {hyp.confidence}
                    </span>
                  </div>
                  <div className="text-sm font-semibold text-[#F2F3F5]">
                    {hyp.brand} {hyp.model}
                  </div>
                  <div className="text-xs text-[#A3AAB8]">
                    {hyp.series} · {hyp.period}
                  </div>
                  <div className="text-[11px] text-[#C4C9D4] pt-1 border-t border-white/10">
                    <span className="text-[#8D95A5]">Evidências:</span> {hyp.supportingEvidence}
                  </div>
                  <div className="text-[11px] text-[#A3AAB8]">
                    <span className="text-[#8D95A5]">Diferenças-chave:</span> {hyp.keyDifferences}
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => adoptHypothesis(hyp)}
                  className="w-full py-2 px-3 bg-[#1C1F24] hover:bg-[#C9A45C] text-[#F2F3F5] hover:text-[#0B0C0E] border border-white/15 rounded-lg text-xs font-semibold transition-colors cursor-pointer"
                >
                  Adotar esta hipótese no cadastro
                </button>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Primary Identification Editable Grid */}
      <section className="bg-[#14161A] border border-white/10 rounded-xl p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h4 className="font-display text-base font-semibold text-[#F2F3F5]">
              Identificação do Instrumento &amp; Origem da Informação
            </h4>
            <p className="text-xs text-[#8D95A5]">
              Edite qualquer campo manualmente ou clique no ícone de confirmação após validar fisicamente no showroom.
            </p>
          </div>
          <span className="text-xs font-mono-tabular text-[#C9A45C] border border-[#C9A45C]/30 bg-[#C9A45C]/10 px-2.5 py-1 rounded">
            Tipo: {result.instrumentKind}
          </span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3">
          {IDENTIFICATION_LABELS.map(({ key, label }) => {
            const field = result.identification[key];
            return (
              <div key={key} className="bg-[#0B0C0E] border border-white/10 rounded-lg p-3 space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[11px] font-medium text-[#A3AAB8]">{label}</span>
                  <span className={`px-1.5 py-0.5 rounded border text-[10px] font-semibold ${CONFIDENCE_STYLE[field.confidence]}`}>
                    {field.confidence}
                  </span>
                </div>
                <div className="flex items-center gap-1.5">
                  <input
                    type="text"
                    value={field.value}
                    onChange={(e) =>
                      updateIdField(key, {
                        value: e.target.value,
                        confidence: 'CONFIRMADO',
                        sourceType: 'Informado pelo administrador',
                      })
                    }
                    className="flex-1 min-w-0 px-2.5 py-1.5 bg-[#14161A] border border-white/15 rounded text-xs text-[#F2F3F5] focus:border-[#C9A45C] focus:outline-none"
                  />
                  {field.confidence !== 'CONFIRMADO' && (
                    <button
                      type="button"
                      title="Marcar como confirmado pelo administrador"
                      onClick={() =>
                        updateIdField(key, {
                          confidence: 'CONFIRMADO',
                          sourceType: 'Informado pelo administrador',
                        })
                      }
                      className="p-1.5 bg-[#1C1F24] border border-white/15 hover:border-emerald-400 text-[#8D95A5] hover:text-emerald-300 rounded cursor-pointer"
                    >
                      <Check className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
                <div className="text-[10px] text-[#8D95A5] flex items-center justify-between gap-2">
                  <span>{field.sourceType}</span>
                </div>
                {field.evidence && (
                  <p className="text-[11px] text-[#A3AAB8] leading-snug">{field.evidence}</p>
                )}
              </div>
            );
          })}
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 pt-2">
          <div>
            <label className="block text-xs font-medium text-[#C4C9D4] mb-1">
              Contexto histórico da série / geração
            </label>
            <textarea
              rows={3}
              value={result.identification.historicalContext}
              onChange={(e) =>
                onChangeResult({
                  ...result,
                  identification: { ...result.identification, historicalContext: e.target.value },
                })
              }
              className="w-full px-3 py-2 bg-[#0B0C0E] border border-white/15 rounded-lg text-xs text-[#F2F3F5]"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-[#C4C9D4] mb-1">
              Características diferenciadoras observadas
            </label>
            <textarea
              rows={3}
              value={result.identification.differentiatingFeatures}
              onChange={(e) =>
                onChangeResult({
                  ...result,
                  identification: { ...result.identification, differentiatingFeatures: e.target.value },
                })
              }
              className="w-full px-3 py-2 bg-[#0B0C0E] border border-white/15 rounded-lg text-xs text-[#F2F3F5]"
            />
          </div>
        </div>
      </section>

      {/* Visual Evidences & Bass Drum Head Precaution */}
      <section className="bg-[#14161A] border border-white/10 rounded-xl p-5 space-y-4">
        <h4 className="font-display text-base font-semibold text-[#F2F3F5]">
          Evidências Visuais Investigadas
        </h4>

        <div className="bg-[#181510] border border-[#C9A45C]/40 rounded-lg p-3.5 text-xs text-[#F2F3F5] flex items-start gap-2.5">
          <AlertTriangle className="w-4 h-4 text-[#C9A45C] shrink-0 mt-0.5" />
          <div>
            <strong className="text-[#C9A45C]">Verificação da pele frontal do bumbo: </strong>
            {result.visualEvidences.bassDrumHeadWarning}
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3 text-xs">
          {[
            ['Plaquetas e logomarcas (Badges)', result.visualEvidences.badgesAndLogos],
            ['Numeração de série e etiquetas', result.visualEvidences.serialObservation],
            ['Canoas e contagem de afinações', result.visualEvidences.lugsAndTuning],
            ['Aros, garras e presilhas', result.visualEvidences.hoopsAndClaws],
            ['Tom holders e suspensão', result.visualEvidences.mountsAndSuspension],
            ['Pés do bumbo e surdo', result.visualEvidences.spursAndLegs],
            ['Revestimento / laqueado', result.visualEvidences.finishAndWrap],
            ['Interior dos cascos e bordas', result.visualEvidences.shellInteriorAndEdges],
            ['Suspiros e anéis de reforço', result.visualEvidences.airVentsAndReRings],
          ].map(([title, body]) => (
            <div key={title} className="bg-[#0B0C0E] border border-white/10 rounded-lg p-3 space-y-1">
              <div className="font-semibold text-[#C9A45C] text-[11px]">{title}</div>
              <p className="text-[#C4C9D4] leading-relaxed">{body || 'Não observável nas fotos enviadas.'}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Shell Construction & Individual Drum Configurations */}
      <section className="bg-[#14161A] border border-white/10 rounded-xl p-5 space-y-5">
        <div>
          <h4 className="font-display text-base font-semibold text-[#F2F3F5]">
            Construção dos Cascos &amp; Configuração dos Tambores
          </h4>
          <p className="text-xs text-[#8D95A5]">
            Medidas em polegadas (&quot;) inferidas por foto exigem confirmação física com trena antes da publicação final.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3">
          {SHELL_LABELS.map(({ key, label }) => {
            const field = result.shellConstruction[key];
            return (
              <div key={key} className="bg-[#0B0C0E] border border-white/10 rounded-lg p-3 space-y-1.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[11px] text-[#A3AAB8]">{label}</span>
                  <span className={`px-1.5 py-0.5 rounded border text-[10px] font-semibold ${CONFIDENCE_STYLE[field.confidence]}`}>
                    {field.confidence}
                  </span>
                </div>
                <input
                  type="text"
                  value={field.value}
                  onChange={(e) =>
                    updateShellField(key, {
                      value: e.target.value,
                      confidence: 'CONFIRMADO',
                      sourceType: 'Informado pelo administrador',
                    })
                  }
                  className="w-full px-2.5 py-1.5 bg-[#14161A] border border-white/15 rounded text-xs text-[#F2F3F5]"
                />
                <div className="text-[10px] text-[#8D95A5]">{field.sourceType}</div>
              </div>
            );
          })}
        </div>

        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <h5 className="text-xs font-semibold uppercase tracking-wider text-[#C9A45C]">
              Configuração por Peça (Medidas em polegadas &quot;)
            </h5>
            <button
              type="button"
              onClick={addDrumConfigRow}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 bg-[#1C1F24] border border-white/15 hover:border-[#C9A45C] rounded text-xs text-[#F2F3F5] cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5 text-[#C9A45C]" />
              Adicionar peça
            </button>
          </div>

          <div className="space-y-2.5">
            {result.drumConfigurations.map((drum, idx) => (
              <div
                key={`${drum.pieceType}-${idx}`}
                className="bg-[#0B0C0E] border border-white/10 rounded-lg p-3 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-2.5 items-end text-xs"
              >
                <div>
                  <label className="block text-[10px] text-[#8D95A5] mb-1">Peça</label>
                  <input
                    type="text"
                    value={drum.pieceType}
                    onChange={(e) => updateDrumConfig(idx, { pieceType: e.target.value })}
                    className="w-full px-2 py-1.5 bg-[#14161A] border border-white/15 rounded text-[#F2F3F5]"
                  />
                </div>
                <div>
                  <label className="block text-[10px] text-[#8D95A5] mb-1">Diâmetro (&quot;)</label>
                  <input
                    type="text"
                    value={drum.diameter}
                    onChange={(e) => updateDrumConfig(idx, { diameter: e.target.value, confidence: 'CONFIRMADO' })}
                    className="w-full px-2 py-1.5 bg-[#14161A] border border-white/15 rounded text-[#F2F3F5] font-mono-tabular"
                  />
                </div>
                <div>
                  <label className="block text-[10px] text-[#8D95A5] mb-1">Profundidade (&quot;)</label>
                  <input
                    type="text"
                    value={drum.depth}
                    onChange={(e) => updateDrumConfig(idx, { depth: e.target.value, confidence: 'CONFIRMADO' })}
                    className="w-full px-2 py-1.5 bg-[#14161A] border border-white/15 rounded text-[#F2F3F5] font-mono-tabular"
                  />
                </div>
                <div>
                  <label className="block text-[10px] text-[#8D95A5] mb-1">Afinações / Aros</label>
                  <input
                    type="text"
                    value={`${drum.tuningLugs}${drum.hoopType ? ` · ${drum.hoopType}` : ''}`}
                    onChange={(e) => updateDrumConfig(idx, { tuningLugs: e.target.value, hoopType: '' })}
                    className="w-full px-2 py-1.5 bg-[#14161A] border border-white/15 rounded text-[#F2F3F5]"
                  />
                </div>
                <div>
                  <label className="block text-[10px] text-[#8D95A5] mb-1">Medida física confirmada</label>
                  <label className="flex items-center gap-2 py-1.5 px-2 bg-[#14161A] border border-white/15 rounded cursor-pointer">
                    <input
                      type="checkbox"
                      checked={!drum.requiresMeasurementConfirmation}
                      onChange={(e) =>
                        updateDrumConfig(idx, {
                          requiresMeasurementConfirmation: !e.target.checked,
                          confidence: e.target.checked ? 'CONFIRMADO' : 'A CONFIRMAR',
                        })
                      }
                      className="accent-[#C9A45C]"
                    />
                    <span className={drum.requiresMeasurementConfirmation ? 'text-orange-300' : 'text-emerald-300'}>
                      {drum.requiresMeasurementConfirmation ? 'Confirmar c/ trena' : 'Confirmado'}
                    </span>
                  </label>
                </div>
                <div className="flex items-center justify-between gap-2">
                  <div className="text-[10px] text-[#8D95A5] truncate" title={drum.specialNotes || drum.mountingSystem}>
                    {drum.mountingSystem}
                  </div>
                  <button
                    type="button"
                    onClick={() => removeDrumConfigRow(idx)}
                    title="Remover peça"
                    className="p-1.5 text-[#8D95A5] hover:text-rose-400 cursor-pointer shrink-0"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Hardware, Originality & Condition Split */}
      <div className="grid grid-cols-1 xl:grid-cols-2 gap-6">
        {/* Hardware Present vs Factory */}
        <section className="bg-[#14161A] border border-white/10 rounded-xl p-5 space-y-4 text-xs">
          <h4 className="font-display text-base font-semibold text-[#F2F3F5]">
            Ferragens &amp; Componentes (Fotos vs. Fábrica)
          </h4>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="bg-[#0B0C0E] border border-white/10 rounded-lg p-3 space-y-1.5">
              <div className="font-semibold text-[#C9A45C] text-[11px]">Presente nas fotografias</div>
              <ul className="space-y-1 text-[#C4C9D4] list-disc list-inside">
                {result.hardwareAndComponents.observedInPhotos.map((item, i) => (
                  <li key={i}>{item}</li>
                ))}
              </ul>
            </div>
            <div className="bg-[#0B0C0E] border border-white/10 rounded-lg p-3 space-y-1.5">
              <div className="font-semibold text-[#8D95A5] text-[11px]">Configuração original de fábrica</div>
              <ul className="space-y-1 text-[#A3AAB8] list-disc list-inside">
                {result.hardwareAndComponents.originalFactoryConfiguration.map((item, i) => (
                  <li key={i}>{item}</li>
                ))}
              </ul>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-[11px] text-[#C4C9D4]">
            <div><span className="text-[#8D95A5]">Suspensão:</span> {result.hardwareAndComponents.suspensionSystem}</div>
            <div><span className="text-[#8D95A5]">Tom holders:</span> {result.hardwareAndComponents.tomHolders}</div>
            <div><span className="text-[#8D95A5]">Pés do bumbo:</span> {result.hardwareAndComponents.bassDrumSpurs}</div>
            <div><span className="text-[#8D95A5]">Pés do surdo:</span> {result.hardwareAndComponents.floorTomLegs}</div>
            <div><span className="text-[#8D95A5]">Garras e parafusos:</span> {result.hardwareAndComponents.clawsAndRods}</div>
            <div><span className="text-[#8D95A5]">Aros:</span> {result.hardwareAndComponents.hoopsMaterial}</div>
          </div>
        </section>

        {/* Originality & Conservation */}
        <section className="bg-[#14161A] border border-white/10 rounded-xl p-5 space-y-4 text-xs">
          <h4 className="font-display text-base font-semibold text-[#F2F3F5]">
            Análise de Originalidade &amp; Conservação
          </h4>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-[11px] text-[#8D95A5] mb-1">Classificação de originalidade</label>
              <select
                value={result.originalityAssessment.classification}
                onChange={(e) =>
                  onChangeResult({
                    ...result,
                    originalityAssessment: {
                      ...result.originalityAssessment,
                      classification: e.target.value as OriginalityClassification,
                    },
                  })
                }
                className="w-full px-3 py-2 bg-[#0B0C0E] border border-white/15 rounded-lg text-xs text-[#F2F3F5]"
              >
                {ORIGINALITY_OPTIONS.map((opt) => (
                  <option key={opt} value={opt}>
                    {opt}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-[11px] text-[#8D95A5] mb-1">Estado de conservação visual</label>
              <select
                value={result.conditionAssessment.classification}
                onChange={(e) =>
                  onChangeResult({
                    ...result,
                    conditionAssessment: {
                      ...result.conditionAssessment,
                      classification: e.target.value as ConditionClassification,
                    },
                  })
                }
                className="w-full px-3 py-2 bg-[#0B0C0E] border border-white/15 rounded-lg text-xs text-[#F2F3F5]"
              >
                {CONDITION_OPTIONS.map((opt) => (
                  <option key={opt} value={opt}>
                    {opt}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="bg-[#0B0C0E] border border-white/10 rounded-lg p-3 space-y-1.5 text-[11px]">
            <div className="text-[#C4C9D4]">{result.originalityAssessment.visualJustification}</div>
            {result.originalityAssessment.replacedOrNonOriginalComponents.length > 0 && (
              <div className="text-amber-300">
                <strong>Possíveis substituições:</strong>{' '}
                {result.originalityAssessment.replacedOrNonOriginalComponents.join('; ')}
              </div>
            )}
            <div className="text-[#8D95A5]">
              <strong>Checklist físico presencial:</strong>{' '}
              {result.conditionAssessment.physicalInspectionRequired.join(' · ')}
            </div>
          </div>

          <div className="bg-rose-950/25 border border-rose-500/35 rounded-lg p-3 text-[11px] text-rose-200 flex items-start gap-2">
            <ShieldAlert className="w-4 h-4 shrink-0 mt-0.5" />
            <span>{result.originalityAssessment.authenticityDisclaimer}</span>
          </div>
        </section>
      </div>

      {/* Referências Encontradas & Visual Side-by-Side Comparison (Strictly separated from real photos) */}
      <section ref={referencesRef} className="bg-[#14161A] border border-white/10 rounded-xl p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h4 className="font-display text-base font-semibold text-[#F2F3F5]">
              Referências encontradas &amp; Comparação documental
            </h4>
            <p className="text-xs text-[#8D95A5]">
              As referências abaixo são fontes externas consultadas para comparação visual e documental. Nunca substituem nem se misturam às fotografias reais do produto.
            </p>
          </div>
          <span className="text-[11px] font-mono-tabular text-[#8D95A5]">
            {consultedSources.length} fonte(s) web consultada(s)
          </span>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
          {/* Left: Real Showroom Primary Photo */}
          <div className="lg:col-span-4 bg-[#0B0C0E] border border-[#C9A45C]/40 rounded-xl p-3 space-y-2">
            <div className="text-[11px] font-semibold uppercase tracking-wider text-[#C9A45C]">
              Foto real do instrumento (JM Drums ABC)
            </div>
            {primaryPhoto ? (
              <div className="aspect-[4/3] rounded-lg overflow-hidden bg-[#14161A]">
                <img src={primaryPhoto.dataUrl} alt={primaryPhoto.filename} className="w-full h-full object-contain" />
              </div>
            ) : (
              <div className="aspect-[4/3] rounded-lg bg-[#14161A] flex items-center justify-center text-xs text-[#8D95A5]">
                Sem imagem principal
              </div>
            )}
            <div className="text-[11px] text-[#A3AAB8]">
              {primaryPhoto?.angleTag || 'Foto enviada'} · {photos.length} foto(s) na investigação
            </div>
          </div>

          {/* Right: External Catalogs / Forums / Sources */}
          <div className="lg:col-span-8 space-y-3">
            {result.visualReferences.searchNotes && (
              <div className="text-xs text-[#C4C9D4] bg-[#0B0C0E] border border-white/10 rounded-lg p-3">
                {result.visualReferences.searchNotes}
              </div>
            )}

            {result.visualReferences.items.length > 0 && (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {result.visualReferences.items.map((refItem, idx) => (
                  <div key={`${refItem.sourceUrl}-${idx}`} className="bg-[#0B0C0E] border border-white/10 rounded-lg p-3 space-y-1.5 text-xs">
                    <div className="flex items-start justify-between gap-2">
                      <span className="font-semibold text-[#F2F3F5]">{refItem.title}</span>
                      <span className="text-[10px] font-mono-tabular text-[#C9A45C] shrink-0">
                        {refItem.yearOrPeriod}
                      </span>
                    </div>
                    <div className="text-[11px] text-[#8D95A5]">{refItem.referenceType}</div>
                    <p className="text-[11px] text-[#C4C9D4]">{refItem.comparisonNotes}</p>
                    <a
                      href={refItem.sourceUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 text-[11px] text-[#C9A45C] hover:underline pt-1"
                    >
                      Abrir referência externa
                      <ExternalLink className="w-3 h-3" />
                    </a>
                  </div>
                ))}
              </div>
            )}

            {consultedSources.length > 0 ? (
              <div className="bg-[#0B0C0E] border border-white/10 rounded-lg p-3 space-y-2">
                <div className="text-[11px] font-semibold text-[#8D95A5]">
                  Fontes consultadas via Google Search Grounding
                </div>
                <div className="flex flex-wrap gap-2">
                  {consultedSources.map((src) => (
                    <a
                      key={src.uri}
                      href={src.uri}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 px-2.5 py-1 bg-[#14161A] border border-white/10 hover:border-[#C9A45C] rounded text-[11px] text-[#C4C9D4] hover:text-[#F2F3F5]"
                    >
                      <ExternalLink className="w-3 h-3 text-[#C9A45C]" />
                      <span className="truncate max-w-[260px]">{src.title}</span>
                    </a>
                  ))}
                </div>
              </div>
            ) : (
              <div className="text-xs text-[#8D95A5] bg-[#0B0C0E] border border-white/10 rounded-lg p-3">
                Nenhuma URL externa retornada pela busca nesta consulta.
              </div>
            )}
          </div>
        </div>
      </section>

      {/* Commercial Copy & Marketplace Ads + Catalog Registration Data */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
        <section className="xl:col-span-7 bg-[#14161A] border border-white/10 rounded-xl p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h4 className="font-display text-base font-semibold text-[#F2F3F5]">
              Textos Comerciais &amp; Anúncios Gerados (Editáveis)
            </h4>
            <div className="flex flex-wrap gap-1.5 text-xs">
              {[
                { id: 'catalog', label: 'Catálogo' },
                { id: 'ig', label: 'Instagram' },
                { id: 'ml', label: 'Mercado Livre' },
                { id: 'olx', label: 'OLX' },
                { id: 'fb', label: 'Facebook' },
              ].map((t) => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setChannelTab(t.id as typeof channelTab)}
                  className={`px-2.5 py-1 rounded-md text-xs font-medium cursor-pointer ${
                    channelTab === t.id
                      ? 'bg-[#C9A45C] text-[#0B0C0E] font-semibold'
                      : 'bg-[#0B0C0E] text-[#A3AAB8] border border-white/10'
                  }`}
                >
                  {t.label}
                </button>
              ))}
            </div>
          </div>

          {channelTab === 'catalog' && (
            <div className="space-y-3 text-xs">
              <div>
                <label className="block text-[11px] text-[#8D95A5] mb-1">Título comercial</label>
                <input
                  type="text"
                  value={result.commercialContent.commercialTitle}
                  onChange={(e) =>
                    onChangeResult({
                      ...result,
                      commercialContent: { ...result.commercialContent, commercialTitle: e.target.value },
                    })
                  }
                  className="w-full px-3 py-2 bg-[#0B0C0E] border border-white/15 rounded-lg text-[#F2F3F5]"
                />
              </div>
              <div>
                <label className="block text-[11px] text-[#8D95A5] mb-1">Descrição curta</label>
                <textarea
                  rows={2}
                  value={result.commercialContent.shortDescription}
                  onChange={(e) =>
                    onChangeResult({
                      ...result,
                      commercialContent: { ...result.commercialContent, shortDescription: e.target.value },
                    })
                  }
                  className="w-full px-3 py-2 bg-[#0B0C0E] border border-white/15 rounded-lg text-[#F2F3F5]"
                />
              </div>
              <div>
                <label className="block text-[11px] text-[#8D95A5] mb-1">Descrição técnica completa</label>
                <textarea
                  rows={4}
                  value={result.commercialContent.fullTechnicalDescription}
                  onChange={(e) =>
                    onChangeResult({
                      ...result,
                      commercialContent: { ...result.commercialContent, fullTechnicalDescription: e.target.value },
                    })
                  }
                  className="w-full px-3 py-2 bg-[#0B0C0E] border border-white/15 rounded-lg text-[#F2F3F5]"
                />
              </div>
            </div>
          )}

          {channelTab !== 'catalog' && (() => {
            const fieldMap = {
              ig: { key: 'instagramCaption' as const, label: 'Legenda Instagram (@jmdrumsabc)' },
              ml: { key: 'mercadoLivreAd' as const, label: 'Anúncio Mercado Livre' },
              olx: { key: 'olxAd' as const, label: 'Anúncio OLX' },
              fb: { key: 'facebookMarketplaceAd' as const, label: 'Anúncio Facebook Marketplace' },
            };
            const target = fieldMap[channelTab];
            const val = result.commercialContent[target.key];
            return (
              <div className="space-y-2 text-xs">
                <div className="flex items-center justify-between">
                  <label className="text-[11px] text-[#8D95A5]">{target.label}</label>
                  <button
                    type="button"
                    onClick={() => void copyText(target.key, val)}
                    className="inline-flex items-center gap-1 text-[11px] text-[#C9A45C] hover:underline cursor-pointer"
                  >
                    <ClipboardCopy className="w-3 h-3" />
                    {copiedKey === target.key ? 'Copiado!' : 'Copiar texto'}
                  </button>
                </div>
                <textarea
                  rows={8}
                  value={val}
                  onChange={(e) =>
                    onChangeResult({
                      ...result,
                      commercialContent: { ...result.commercialContent, [target.key]: e.target.value },
                    })
                  }
                  className="w-full px-3 py-2 bg-[#0B0C0E] border border-white/15 rounded-lg text-[#F2F3F5]"
                />
              </div>
            );
          })()}
        </section>

        {/* Registration & Pricing Control */}
        <section className="xl:col-span-5 bg-[#14161A] border border-white/10 rounded-xl p-5 space-y-4 text-xs">
          <div className="flex items-center gap-2">
            <Layers className="w-4 h-4 text-[#C9A45C]" />
            <h4 className="font-display text-base font-semibold text-[#F2F3F5]">
              Dados para Cadastro no Catálogo
            </h4>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-[11px] text-[#8D95A5] mb-1">SKU</label>
              <input
                type="text"
                value={registration.sku}
                onChange={(e) => onChangeRegistration({ ...registration, sku: e.target.value })}
                className="w-full px-3 py-2 bg-[#0B0C0E] border border-white/15 rounded-lg font-mono-tabular text-[#F2F3F5]"
              />
            </div>

            <div>
              <label className="block text-[11px] text-[#8D95A5] mb-1">Categoria</label>
              <select
                value={registration.categoryId}
                onChange={(e) => onChangeRegistration({ ...registration, categoryId: e.target.value })}
                className="w-full px-3 py-2 bg-[#0B0C0E] border border-white/15 rounded-lg text-[#F2F3F5]"
              >
                {categories.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-[11px] text-[#8D95A5] mb-1">Condição comercial</label>
              <select
                value={registration.condition}
                onChange={(e) =>
                  onChangeRegistration({ ...registration, condition: e.target.value as ProductCondition })
                }
                className="w-full px-3 py-2 bg-[#0B0C0E] border border-white/15 rounded-lg text-[#F2F3F5]"
              >
                {PRODUCT_CONDITIONS.map((cond) => (
                  <option key={cond} value={cond}>
                    {cond}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-[11px] text-[#8D95A5] mb-1">Estoque inicial</label>
              <input
                type="number"
                min={0}
                value={registration.stockQty}
                onChange={(e) =>
                  onChangeRegistration({ ...registration, stockQty: Math.max(0, Number(e.target.value) || 0) })
                }
                className="w-full px-3 py-2 bg-[#0B0C0E] border border-white/15 rounded-lg font-mono-tabular text-[#F2F3F5]"
              />
            </div>

            <div>
              <label className="block text-[11px] text-[#8D95A5] mb-1">Preço de venda público (R$)</label>
              <input
                type="number"
                min={0}
                step={10}
                value={registration.salePrice}
                onChange={(e) =>
                  onChangeRegistration({ ...registration, salePrice: Math.max(0, Number(e.target.value) || 0) })
                }
                className="w-full px-3 py-2 bg-[#0B0C0E] border border-[#C9A45C]/40 rounded-lg font-mono-tabular text-[#C9A45C] font-semibold"
              />
            </div>

            <div>
              <label className="block text-[11px] text-[#8D95A5] mb-1">Custo aquisição interno (R$)</label>
              <input
                type="number"
                min={0}
                step={10}
                value={registration.acquisitionValue}
                onChange={(e) =>
                  onChangeRegistration({
                    ...registration,
                    acquisitionValue: Math.max(0, Number(e.target.value) || 0),
                  })
                }
                className="w-full px-3 py-2 bg-[#0B0C0E] border border-white/15 rounded-lg font-mono-tabular text-[#F2F3F5]"
              />
            </div>
          </div>

          <div>
            <label className="block text-[11px] text-[#8D95A5] mb-1">Sala no Showroom</label>
            <select
              value={registration.showroomRoom}
              onChange={(e) => onChangeRegistration({ ...registration, showroomRoom: e.target.value })}
              className="w-full px-3 py-2 bg-[#0B0C0E] border border-white/15 rounded-lg text-[#F2F3F5]"
            >
              {(settings.showroomRooms?.length ? settings.showroomRooms : SHOWROOM_ROOMS).map((room) => (
                <option key={room} value={room}>
                  {room}
                </option>
              ))}
            </select>
          </div>

          <div className="flex flex-wrap gap-4 pt-1">
            <label className="flex items-center gap-2 text-[#C4C9D4] cursor-pointer">
              <input
                type="checkbox"
                checked={registration.isVintage}
                onChange={(e) => onChangeRegistration({ ...registration, isVintage: e.target.checked })}
                className="accent-[#C9A45C]"
              />
              Vintage &amp; Raridades
            </label>
            <label className="flex items-center gap-2 text-[#C4C9D4] cursor-pointer">
              <input
                type="checkbox"
                checked={registration.isProInstrument}
                onChange={(e) => onChangeRegistration({ ...registration, isProInstrument: e.target.checked })}
                className="accent-[#C9A45C]"
              />
              Linha Profissional
            </label>
          </div>

          <div className="bg-[#0B0C0E] border border-white/10 rounded-lg p-3 text-[11px] text-[#8D95A5]">
            Nenhuma criação ou publicação ocorre automaticamente: utilize <strong>Salvar como rascunho</strong>,{' '}
            <strong>Aprovar cadastro</strong> ou <strong>Publicar no catálogo</strong> somente após conferir medidas, preço e fotos reais.
          </div>
        </section>
      </div>
    </div>
  );
};
