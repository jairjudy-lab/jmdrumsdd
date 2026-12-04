import React, { useEffect, useState } from 'react';
import { Plus, Save, Sparkles, Trash2, X } from 'lucide-react';
import {
  PRODUCT_CONDITIONS,
  PRODUCT_STATUSES,
  SHOWROOM_ROOMS,
  createEmptyDynamicSpecs,
  formatBRL,
  generateProductSKU,
} from '../../constants/initialData';
import { saveProductWithInternal } from '../../services/catalogService';
import type {
  Category,
  CustomSpecField,
  DrumShellItem,
  DynamicSpecs,
  Manufacturer,
  ProductCondition,
  ProductInternal,
  ProductStatus,
  PublicProduct,
  SmartCatalogAIResult,
  SpecTemplateType,
  StoreSettings,
} from '../../types/catalog';
import { ImageManagerEditor } from './ImageManagerEditor';
import { SmartCatalogAIModal } from './SmartCatalogAIModal';

interface ProductFormModalProps {
  open: boolean;
  onClose: () => void;
  editingProduct: PublicProduct | null;
  editingInternal: ProductInternal | null;
  categories: Category[];
  manufacturers: Manufacturer[];
  settings: StoreSettings;
}

export const ProductFormModal: React.FC<ProductFormModalProps> = ({
  open,
  onClose,
  editingProduct,
  editingInternal,
  categories,
  manufacturers,
  settings,
}) => {
  const isNew = !editingProduct;
  const activeCategories = categories.filter((c) => c.active);
  const defaultCat = activeCategories[0] || categories[0];

  // General fields
  const [sku, setSku] = useState('');
  const [categoryId, setCategoryId] = useState('');
  const [subcategory, setSubcategory] = useState('');
  const [manufacturerId, setManufacturerId] = useState('');
  const [brand, setBrand] = useState('');
  const [model, setModel] = useState('');
  const [series, setSeries] = useState('');
  const [year, setYear] = useState('');
  const [originCountry, setOriginCountry] = useState('');
  const [color, setColor] = useState('');
  const [finish, setFinish] = useState('');
  const [material, setMaterial] = useState('');
  const [condition, setCondition] = useState<ProductCondition>('Seminova');
  const [conservationState, setConservationState] = useState('');
  const [commercialDescription, setCommercialDescription] = useState('');
  const [technicalDescription, setTechnicalDescription] = useState('');
  const [highlightsText, setHighlightsText] = useState('');
  const [includedItems, setIncludedItems] = useState('');
  const [excludedItems, setExcludedItems] = useState('');
  const [publicNotes, setPublicNotes] = useState('');

  // Commercial & Internal fields
  const [supplier, setSupplier] = useState('');
  const [acquisitionDate, setAcquisitionDate] = useState('');
  const [acquisitionValue, setAcquisitionValue] = useState<number>(0);
  const [transportCost, setTransportCost] = useState<number>(0);
  const [maintenanceCost, setMaintenanceCost] = useState<number>(0);
  const [additionalCosts, setAdditionalCosts] = useState<number>(0);
  const [desiredMargin, setDesiredMargin] = useState<number>(30);
  const [salePrice, setSalePrice] = useState<number>(0);
  const [promoPrice, setPromoPrice] = useState<number>(0);
  const [promoStart, setPromoStart] = useState('');
  const [promoEnd, setPromoEnd] = useState('');
  const [stockQty, setStockQty] = useState<number>(1);
  const [status, setStatus] = useState<ProductStatus>('Disponível');
  const [showroomRoom, setShowroomRoom] = useState(SHOWROOM_ROOMS[0]);
  const [showroomSector, setShowroomSector] = useState('');
  const [showroomPosition, setShowroomPosition] = useState('');
  const [internalNotes, setInternalNotes] = useState('');

  // Flags & Images & Specs
  const [featured, setFeatured] = useState(false);
  const [isNewArrival, setIsNewArrival] = useState(true);
  const [isVintage, setIsVintage] = useState(false);
  const [isProInstrument, setIsProInstrument] = useState(false);
  const [isPublished, setIsPublished] = useState(true);
  const [imageIds, setImageIds] = useState<string[]>([]);
  const [thumbnailUrl, setThumbnailUrl] = useState('');
  const [dynamicSpecs, setDynamicSpecs] = useState<DynamicSpecs>(() =>
    createEmptyDynamicSpecs(defaultCat?.specTemplate || 'acoustic_drums')
  );

  // AI multi-channel copy
  const [instagramCaption, setInstagramCaption] = useState('');
  const [mercadoLivreDescription, setMercadoLivreDescription] = useState('');
  const [olxDescription, setOlxDescription] = useState('');
  const [facebookMarketplaceDescription, setFacebookMarketplaceDescription] = useState('');
  const [seoKeywordsText, setSeoKeywordsText] = useState('');
  const [aiSources, setAiSources] = useState<Array<{ title: string; uri: string }>>([]);

  const [activeTab, setActiveTab] = useState<'geral' | 'ficha' | 'comercial' | 'fotos' | 'canais'>('geral');
  const [aiModalOpen, setAiModalOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!open) return;
    setError('');
    setActiveTab('geral');

    if (editingProduct) {
      setSku(editingProduct.sku);
      setCategoryId(editingProduct.categoryId);
      setSubcategory(editingProduct.subcategory || '');
      setManufacturerId(editingProduct.manufacturerId || '');
      setBrand(editingProduct.brand);
      setModel(editingProduct.model);
      setSeries(editingProduct.series || '');
      setYear(editingProduct.year || '');
      setOriginCountry(editingProduct.originCountry || '');
      setColor(editingProduct.color || '');
      setFinish(editingProduct.finish || '');
      setMaterial(editingProduct.material || '');
      setCondition(editingProduct.condition);
      setConservationState(editingProduct.conservationState || '');
      setCommercialDescription(editingProduct.commercialDescription || '');
      setTechnicalDescription(editingProduct.technicalDescription || '');
      setHighlightsText((editingProduct.highlights || []).join('\n'));
      setIncludedItems(editingProduct.includedItems || '');
      setExcludedItems(editingProduct.excludedItems || '');
      setPublicNotes(editingProduct.publicNotes || '');
      setSalePrice(editingProduct.salePrice || 0);
      setPromoPrice(editingProduct.promoPrice || 0);
      setPromoStart(editingProduct.promoStart || '');
      setPromoEnd(editingProduct.promoEnd || '');
      setStockQty(editingProduct.stockQty ?? 1);
      setStatus(editingProduct.status);
      setFeatured(editingProduct.featured);
      setIsNewArrival(editingProduct.isNewArrival);
      setIsVintage(editingProduct.isVintage);
      setIsProInstrument(editingProduct.isProInstrument);
      setIsPublished(editingProduct.isPublished);
      setImageIds(editingProduct.imageIds || []);
      setThumbnailUrl(editingProduct.thumbnailUrl || '');
      setDynamicSpecs(editingProduct.dynamicSpecs || createEmptyDynamicSpecs('generic'));

      setInstagramCaption(editingProduct.aiGeneratedContent?.instagramCaption || '');
      setMercadoLivreDescription(editingProduct.aiGeneratedContent?.mercadoLivreDescription || '');
      setOlxDescription(editingProduct.aiGeneratedContent?.olxDescription || '');
      setFacebookMarketplaceDescription(editingProduct.aiGeneratedContent?.facebookMarketplaceDescription || '');
      setSeoKeywordsText((editingProduct.aiGeneratedContent?.seoKeywords || []).join(', '));
      setAiSources(editingProduct.aiGeneratedContent?.sources || []);

      setSupplier(editingInternal?.supplier || '');
      setAcquisitionDate(editingInternal?.acquisitionDate || '');
      setAcquisitionValue(editingInternal?.acquisitionValue || 0);
      setTransportCost(editingInternal?.transportCost || 0);
      setMaintenanceCost(editingInternal?.maintenanceCost || 0);
      setAdditionalCosts(editingInternal?.additionalCosts || 0);
      setDesiredMargin(editingInternal?.marginPercent || 30);
      setShowroomRoom(editingInternal?.showroomRoom || editingProduct.showroomRoom || SHOWROOM_ROOMS[0]);
      setShowroomSector(editingInternal?.showroomSector || '');
      setShowroomPosition(editingInternal?.showroomPosition || '');
      setInternalNotes(editingInternal?.internalNotes || '');
    } else {
      const cat = defaultCat;
      setCategoryId(cat?.id || '');
      setSku(generateProductSKU(settings.skuPrefix, cat?.slug || 'ins'));
      setSubcategory('');
      setManufacturerId('');
      setBrand('');
      setModel('');
      setSeries('');
      setYear('');
      setOriginCountry('');
      setColor('');
      setFinish('');
      setMaterial('');
      setCondition('Seminova');
      setConservationState('');
      setCommercialDescription('');
      setTechnicalDescription('');
      setHighlightsText('');
      setIncludedItems('');
      setExcludedItems('');
      setPublicNotes('');
      setSupplier('');
      setAcquisitionDate('');
      setAcquisitionValue(0);
      setTransportCost(0);
      setMaintenanceCost(0);
      setAdditionalCosts(0);
      setDesiredMargin(30);
      setSalePrice(0);
      setPromoPrice(0);
      setPromoStart('');
      setPromoEnd('');
      setStockQty(1);
      setStatus('Disponível');
      setShowroomRoom(settings.showroomRooms?.[0] || SHOWROOM_ROOMS[0]);
      setShowroomSector('');
      setShowroomPosition('');
      setInternalNotes('');
      setFeatured(false);
      setIsNewArrival(true);
      setIsVintage(false);
      setIsProInstrument(false);
      setIsPublished(true);
      setImageIds([]);
      setThumbnailUrl('');
      setDynamicSpecs(createEmptyDynamicSpecs(cat?.specTemplate || 'acoustic_drums'));
      setInstagramCaption('');
      setMercadoLivreDescription('');
      setOlxDescription('');
      setFacebookMarketplaceDescription('');
      setSeoKeywordsText('');
      setAiSources([]);
    }
  }, [open, editingProduct?.id]);

  if (!open) return null;

  const selectedCategory = categories.find((c) => c.id === categoryId) || defaultCat;
  const totalCost = acquisitionValue + transportCost + maintenanceCost + additionalCosts;
  const suggestedPrice = totalCost > 0 ? Math.round(totalCost * (1 + desiredMargin / 100)) : 0;
  const realMarginPercent =
    totalCost > 0 && salePrice > 0 ? Number((((salePrice - totalCost) / totalCost) * 100).toFixed(1)) : desiredMargin;

  const handleCategoryChange = (newCatId: string) => {
    setCategoryId(newCatId);
    setSubcategory('');
    const cat = categories.find((c) => c.id === newCatId);
    if (cat) {
      setDynamicSpecs((prev) => ({
        ...createEmptyDynamicSpecs(cat.specTemplate),
        ...prev,
        template: cat.specTemplate,
      }));
      if (isNew) {
        setSku(generateProductSKU(settings.skuPrefix, cat.slug));
      }
    }
  };

  const handleApproveAI = (result: SmartCatalogAIResult, sources: Array<{ title: string; uri: string }>) => {
    const id = result.preliminaryIdentification;
    if (id.brand && id.brand !== 'A confirmar') setBrand(id.brand);
    if (id.model && id.model !== 'A confirmar') setModel(id.model);
    if (id.series && id.series !== 'A confirmar') setSeries(id.series);
    if (id.year && id.year !== 'A confirmar') setYear(id.year);
    if (id.originCountry && id.originCountry !== 'A confirmar') setOriginCountry(id.originCountry);
    if (id.color && id.color !== 'A confirmar') setColor(id.color);
    if (id.finish && id.finish !== 'A confirmar') setFinish(id.finish);
    if (id.material && id.material !== 'A confirmar') setMaterial(id.material);
    if (id.conservationNotes) setConservationState(id.conservationNotes);

    // Match suggested category
    const matchedCat = categories.find(
      (c) => c.name.toLowerCase() === result.suggestedCategory.toLowerCase()
    );
    if (matchedCat) {
      handleCategoryChange(matchedCat.id);
    }
    if (result.suggestedSubcategory && result.suggestedSubcategory !== 'A confirmar') {
      setSubcategory(result.suggestedSubcategory);
    }

    setCommercialDescription(result.commercialDescription || '');
    setTechnicalDescription(result.technicalDescription || '');
    setHighlightsText((result.highlights || []).join('\n'));
    setInstagramCaption(result.instagramCaption || '');
    setMercadoLivreDescription(result.mercadoLivreDescription || '');
    setOlxDescription(result.olxDescription || '');
    setFacebookMarketplaceDescription(result.facebookMarketplaceDescription || '');
    setSeoKeywordsText((result.seoKeywords || []).join(', '));
    setAiSources(sources);

    // Populate dynamic spec hints
    const ts = result.technicalSpecs;
    setDynamicSpecs((prev) => {
      const next = { ...prev };
      if (next.template === 'acoustic_drums' && next.acoustic) {
        next.acoustic = {
          ...next.acoustic,
          woodType: ts.woodOrAlloy || next.acoustic.woodType,
          pliesCount: ts.plies || next.acoustic.pliesCount,
          shellThickness: ts.thickness || next.acoustic.shellThickness,
          hoopType: ts.hoops || next.acoustic.hoopType,
          finishType: id.finish || next.acoustic.finishType,
        };
      } else if (next.template === 'snare' && next.snare) {
        next.snare = {
          ...next.snare,
          diameter: ts.snareDiameter || next.snare.diameter,
          depth: ts.snareDepth || next.snare.depth,
          shellMaterial: ts.woodOrAlloy || next.snare.shellMaterial,
          thickness: ts.thickness || next.snare.thickness,
          hoopType: ts.hoops || next.snare.hoopType,
        };
      } else if (next.template === 'cymbal' && next.cymbal) {
        next.cymbal = {
          ...next.cymbal,
          cymbalType: ts.cymbalType || next.cymbal.cymbalType,
          diameter: ts.cymbalDiameter || next.cymbal.diameter,
          weight: ts.cymbalWeight || next.cymbal.weight,
          alloy: ts.woodOrAlloy || next.cymbal.alloy,
          finish: id.finish || next.cymbal.finish,
        };
      } else if (next.template === 'electronic_drums' && next.edrum) {
        next.edrum = {
          ...next.edrum,
          moduleModel: ts.edrumModule || next.edrum.moduleModel,
        };
      }
      return next;
    });
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    if (!categoryId || !selectedCategory) {
      setError('Selecione uma categoria válida.');
      return;
    }
    if (!sku.trim() || !brand.trim() || !model.trim()) {
      setError('SKU, Marca e Modelo são campos obrigatórios.');
      return;
    }

    setSaving(true);
    try {
      const selectedMan = manufacturers.find((m) => m.id === manufacturerId);
      const highlights = highlightsText
        .split('\n')
        .map((s) => s.trim())
        .filter(Boolean);

      await saveProductWithInternal({
        isNew,
        previousProduct: editingProduct,
        previousInternal: editingInternal,
        product: {
          id: editingProduct?.id || '',
          sku: sku.trim(),
          categoryId: selectedCategory.id,
          categoryName: selectedCategory.name,
          subcategory: subcategory.trim(),
          manufacturerId: selectedMan?.id || '',
          manufacturerName: selectedMan?.name || brand.trim(),
          brand: brand.trim(),
          model: model.trim(),
          series: series.trim(),
          year: year.trim(),
          originCountry: originCountry.trim(),
          color: color.trim(),
          finish: finish.trim(),
          material: material.trim(),
          condition,
          conservationState: conservationState.trim(),
          commercialDescription: commercialDescription.trim(),
          technicalDescription: technicalDescription.trim(),
          highlights,
          includedItems: includedItems.trim(),
          excludedItems: excludedItems.trim(),
          publicNotes: publicNotes.trim(),
          salePrice: Number(salePrice) || 0,
          promoPrice: Number(promoPrice) || 0,
          promoStart: promoStart.trim(),
          promoEnd: promoEnd.trim(),
          stockQty: Math.max(0, Number(stockQty) || 0),
          status,
          showroomRoom,
          dynamicSpecs,
          imageIds,
          thumbnailUrl,
          featured,
          isNewArrival,
          isVintage,
          isProInstrument,
          isPublished,
          aiGeneratedContent: {
            instagramCaption: instagramCaption.trim(),
            mercadoLivreDescription: mercadoLivreDescription.trim(),
            olxDescription: olxDescription.trim(),
            facebookMarketplaceDescription: facebookMarketplaceDescription.trim(),
            seoKeywords: seoKeywordsText
              .split(',')
              .map((k) => k.trim())
              .filter(Boolean),
            sources: aiSources,
          },
        },
        internal: {
          supplier: supplier.trim(),
          acquisitionDate: acquisitionDate.trim(),
          acquisitionValue: Number(acquisitionValue) || 0,
          transportCost: Number(transportCost) || 0,
          maintenanceCost: Number(maintenanceCost) || 0,
          additionalCosts: Number(additionalCosts) || 0,
          totalCost,
          marginPercent: realMarginPercent,
          suggestedPrice,
          showroomRoom,
          showroomSector: showroomSector.trim(),
          showroomPosition: showroomPosition.trim(),
          internalNotes: internalNotes.trim(),
        },
      });
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erro ao salvar instrumento.');
    } finally {
      setSaving(false);
    }
  };

  const addDrumShell = () => {
    setDynamicSpecs((prev) => ({
      ...prev,
      acoustic: {
        ...(prev.acoustic || createEmptyDynamicSpecs('acoustic_drums').acoustic!),
        drums: [
          ...(prev.acoustic?.drums || []),
          { id: String(Date.now()), pieceType: 'Tom', diameterInches: '12', depthInches: '9' },
        ],
      },
    }));
  };

  const updateDrumShell = (id: string, patch: Partial<DrumShellItem>) => {
    setDynamicSpecs((prev) => ({
      ...prev,
      acoustic: {
        ...(prev.acoustic || createEmptyDynamicSpecs('acoustic_drums').acoustic!),
        drums: (prev.acoustic?.drums || []).map((d) => (d.id === id ? { ...d, ...patch } : d)),
      },
    }));
  };

  const removeDrumShell = (id: string) => {
    setDynamicSpecs((prev) => ({
      ...prev,
      acoustic: {
        ...(prev.acoustic || createEmptyDynamicSpecs('acoustic_drums').acoustic!),
        drums: (prev.acoustic?.drums || []).filter((d) => d.id !== id),
      },
    }));
  };

  const addCustomField = () => {
    setDynamicSpecs((prev) => ({
      ...prev,
      customFields: [
        ...(prev.customFields || []),
        { id: String(Date.now()), label: '', value: '' },
      ],
    }));
  };

  const updateCustomField = (id: string, patch: Partial<CustomSpecField>) => {
    setDynamicSpecs((prev) => ({
      ...prev,
      customFields: (prev.customFields || []).map((f) => (f.id === id ? { ...f, ...patch } : f)),
    }));
  };

  const removeCustomField = (id: string) => {
    setDynamicSpecs((prev) => ({
      ...prev,
      customFields: (prev.customFields || []).filter((f) => f.id !== id),
    }));
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/85 flex items-center justify-center p-3 sm:p-6">
      <div className="bg-[#14161A] border border-white/10 rounded-xl w-full max-w-6xl max-h-[94vh] flex flex-col overflow-hidden">
        {/* Header */}
        <div className="flex flex-wrap items-center justify-between gap-4 px-6 py-4 border-b border-white/10">
          <div>
            <h2 className="font-display text-lg font-bold text-[#F2F3F5]">
              {isNew ? 'Cadastrar Novo Instrumento' : `Editar: ${editingProduct?.brand} ${editingProduct?.model}`}
            </h2>
            <p className="text-xs text-[#8D95A5]">
              Campos técnicos adaptam-se à categoria. Dados de custo e fornecedor ficam restritos ao admin.
            </p>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setAiModalOpen(true)}
              className="inline-flex items-center gap-2 px-4 py-2 bg-[#C9A45C]/15 border border-[#C9A45C] text-[#C9A45C] text-xs font-semibold rounded-lg hover:bg-[#C9A45C] hover:text-[#0B0C0E] transition-colors cursor-pointer"
            >
              <Sparkles className="w-4 h-4" />
              Cadastro Inteligente com IA
            </button>
            <button
              type="button"
              onClick={onClose}
              className="p-2 text-[#A3AAB8] hover:text-[#F2F3F5] cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Navigation Tabs */}
        <div className="flex items-center gap-2 px-6 py-2.5 border-b border-white/10 bg-[#0F1115] overflow-x-auto">
          {[
            { id: 'geral', label: '1. Informações Gerais' },
            { id: 'ficha', label: '2. Ficha Técnica Dinâmica' },
            { id: 'comercial', label: '3. Comercial, Custos & Estoque' },
            { id: 'fotos', label: `4. Fotografias (${imageIds.length})` },
            { id: 'canais', label: '5. Anúncios & Redes' },
          ].map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id as typeof activeTab)}
              className={`px-3.5 py-2 rounded-lg text-xs font-semibold whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                activeTab === tab.id
                  ? 'bg-[#C9A45C] text-[#0B0C0E]'
                  : 'text-[#A3AAB8] hover:text-[#F2F3F5] hover:bg-white/5'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <form onSubmit={handleSubmit} className="flex-1 overflow-y-auto p-6 space-y-6">
          {error && (
            <div className="p-3.5 bg-rose-950/40 border border-rose-500/40 rounded-lg text-xs text-rose-200">
              {error}
            </div>
          )}

          {activeTab === 'geral' && (
            <div className="space-y-5">
              <div className="grid grid-cols-1 sm:grid-cols-4 gap-4">
                <div>
                  <label className="block text-xs text-[#A3AAB8] mb-1">Código SKU *</label>
                  <div className="flex gap-1.5">
                    <input
                      type="text"
                      required
                      value={sku}
                      onChange={(e) => setSku(e.target.value)}
                      className="w-full px-3 py-2 bg-[#0B0C0E] border border-white/15 rounded-lg text-sm font-mono-tabular text-[#F2F3F5]"
                    />
                    <button
                      type="button"
                      onClick={() => setSku(generateProductSKU(settings.skuPrefix, selectedCategory?.slug || 'ins'))}
                      className="px-2.5 py-2 bg-[#1C1F24] border border-white/15 rounded-lg text-xs text-[#C9A45C] hover:border-[#C9A45C] cursor-pointer"
                    >
                      Gerar
                    </button>
                  </div>
                </div>

                <div>
                  <label className="block text-xs text-[#A3AAB8] mb-1">Categoria *</label>
                  <select
                    value={categoryId}
                    onChange={(e) => handleCategoryChange(e.target.value)}
                    className="w-full px-3 py-2 bg-[#0B0C0E] border border-white/15 rounded-lg text-sm text-[#F2F3F5]"
                  >
                    {categories.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs text-[#A3AAB8] mb-1">Subcategoria</label>
                  <select
                    value={subcategory}
                    onChange={(e) => setSubcategory(e.target.value)}
                    className="w-full px-3 py-2 bg-[#0B0C0E] border border-white/15 rounded-lg text-sm text-[#F2F3F5]"
                  >
                    <option value="">Selecione...</option>
                    {selectedCategory?.subcategories.map((s) => (
                      <option key={s} value={s}>
                        {s}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs text-[#A3AAB8] mb-1">Fabricante Cadastrado</label>
                  <select
                    value={manufacturerId}
                    onChange={(e) => {
                      setManufacturerId(e.target.value);
                      const man = manufacturers.find((m) => m.id === e.target.value);
                      if (man && !brand) setBrand(man.name);
                    }}
                    className="w-full px-3 py-2 bg-[#0B0C0E] border border-white/15 rounded-lg text-sm text-[#F2F3F5]"
                  >
                    <option value="">Informar manualmente abaixo</option>
                    {manufacturers.map((m) => (
                      <option key={m.id} value={m.id}>
                        {m.name}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-4 gap-4">
                <div>
                  <label className="block text-xs text-[#A3AAB8] mb-1">Marca *</label>
                  <input
                    type="text"
                    required
                    value={brand}
                    onChange={(e) => setBrand(e.target.value)}
                    placeholder="Ex: Tama, Pearl, DW..."
                    className="w-full px-3 py-2 bg-[#0B0C0E] border border-white/15 rounded-lg text-sm text-[#F2F3F5]"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="block text-xs text-[#A3AAB8] mb-1">Modelo *</label>
                  <input
                    type="text"
                    required
                    value={model}
                    onChange={(e) => setModel(e.target.value)}
                    placeholder="Ex: Starclassic Maple 22/10/12/16"
                    className="w-full px-3 py-2 bg-[#0B0C0E] border border-white/15 rounded-lg text-sm text-[#F2F3F5]"
                  />
                </div>
                <div>
                  <label className="block text-xs text-[#A3AAB8] mb-1">Série</label>
                  <input
                    type="text"
                    value={series}
                    onChange={(e) => setSeries(e.target.value)}
                    className="w-full px-3 py-2 bg-[#0B0C0E] border border-white/15 rounded-lg text-sm text-[#F2F3F5]"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-5 gap-4">
                <div>
                  <label className="block text-xs text-[#A3AAB8] mb-1">Ano de fabricação</label>
                  <input
                    type="text"
                    value={year}
                    onChange={(e) => setYear(e.target.value)}
                    placeholder="Ex: 1998"
                    className="w-full px-3 py-2 bg-[#0B0C0E] border border-white/15 rounded-lg text-sm font-mono-tabular text-[#F2F3F5]"
                  />
                </div>
                <div>
                  <label className="block text-xs text-[#A3AAB8] mb-1">País de origem</label>
                  <input
                    type="text"
                    value={originCountry}
                    onChange={(e) => setOriginCountry(e.target.value)}
                    placeholder="Ex: Japão, EUA"
                    className="w-full px-3 py-2 bg-[#0B0C0E] border border-white/15 rounded-lg text-sm text-[#F2F3F5]"
                  />
                </div>
                <div>
                  <label className="block text-xs text-[#A3AAB8] mb-1">Cor</label>
                  <input
                    type="text"
                    value={color}
                    onChange={(e) => setColor(e.target.value)}
                    className="w-full px-3 py-2 bg-[#0B0C0E] border border-white/15 rounded-lg text-sm text-[#F2F3F5]"
                  />
                </div>
                <div>
                  <label className="block text-xs text-[#A3AAB8] mb-1">Acabamento</label>
                  <input
                    type="text"
                    value={finish}
                    onChange={(e) => setFinish(e.target.value)}
                    placeholder="Laqueado, Sparkle..."
                    className="w-full px-3 py-2 bg-[#0B0C0E] border border-white/15 rounded-lg text-sm text-[#F2F3F5]"
                  />
                </div>
                <div>
                  <label className="block text-xs text-[#A3AAB8] mb-1">Material</label>
                  <input
                    type="text"
                    value={material}
                    onChange={(e) => setMaterial(e.target.value)}
                    placeholder="Maple, Birch, Bronze B20..."
                    className="w-full px-3 py-2 bg-[#0B0C0E] border border-white/15 rounded-lg text-sm text-[#F2F3F5]"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs text-[#A3AAB8] mb-1">Condição do produto</label>
                  <select
                    value={condition}
                    onChange={(e) => setCondition(e.target.value as ProductCondition)}
                    className="w-full px-3 py-2 bg-[#0B0C0E] border border-white/15 rounded-lg text-sm text-[#F2F3F5]"
                  >
                    {PRODUCT_CONDITIONS.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs text-[#A3AAB8] mb-1">Estado de conservação</label>
                  <input
                    type="text"
                    value={conservationState}
                    onChange={(e) => setConservationState(e.target.value)}
                    placeholder="Ex: Impecável, marcas leves de uso no aro..."
                    className="w-full px-3 py-2 bg-[#0B0C0E] border border-white/15 rounded-lg text-sm text-[#F2F3F5]"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs text-[#A3AAB8] mb-1">Descrição comercial</label>
                  <textarea
                    rows={4}
                    value={commercialDescription}
                    onChange={(e) => setCommercialDescription(e.target.value)}
                    className="w-full px-3 py-2 bg-[#0B0C0E] border border-white/15 rounded-lg text-sm text-[#F2F3F5]"
                  />
                </div>
                <div>
                  <label className="block text-xs text-[#A3AAB8] mb-1">Descrição técnica</label>
                  <textarea
                    rows={4}
                    value={technicalDescription}
                    onChange={(e) => setTechnicalDescription(e.target.value)}
                    className="w-full px-3 py-2 bg-[#0B0C0E] border border-white/15 rounded-lg text-sm text-[#F2F3F5]"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div>
                  <label className="block text-xs text-[#A3AAB8] mb-1">Diferenciais (1 por linha)</label>
                  <textarea
                    rows={3}
                    value={highlightsText}
                    onChange={(e) => setHighlightsText(e.target.value)}
                    className="w-full px-3 py-2 bg-[#0B0C0E] border border-white/15 rounded-lg text-sm text-[#F2F3F5]"
                  />
                </div>
                <div>
                  <label className="block text-xs text-[#A3AAB8] mb-1">Componentes inclusos</label>
                  <textarea
                    rows={3}
                    value={includedItems}
                    onChange={(e) => setIncludedItems(e.target.value)}
                    className="w-full px-3 py-2 bg-[#0B0C0E] border border-white/15 rounded-lg text-sm text-[#F2F3F5]"
                  />
                </div>
                <div>
                  <label className="block text-xs text-[#A3AAB8] mb-1">Componentes não inclusos</label>
                  <textarea
                    rows={3}
                    value={excludedItems}
                    onChange={(e) => setExcludedItems(e.target.value)}
                    className="w-full px-3 py-2 bg-[#0B0C0E] border border-white/15 rounded-lg text-sm text-[#F2F3F5]"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs text-[#A3AAB8] mb-1">Observações públicas</label>
                <input
                  type="text"
                  value={publicNotes}
                  onChange={(e) => setPublicNotes(e.target.value)}
                  className="w-full px-3 py-2 bg-[#0B0C0E] border border-white/15 rounded-lg text-sm text-[#F2F3F5]"
                />
              </div>

              <div className="flex flex-wrap gap-5 pt-2 border-t border-white/10 text-xs text-[#C4C9D4]">
                <label className="inline-flex items-center gap-2 cursor-pointer">
                  <input type="checkbox" checked={isPublished} onChange={(e) => setIsPublished(e.target.checked)} className="accent-[#C9A45C]" />
                  Publicar no catálogo público
                </label>
                <label className="inline-flex items-center gap-2 cursor-pointer">
                  <input type="checkbox" checked={featured} onChange={(e) => setFeatured(e.target.checked)} className="accent-[#C9A45C]" />
                  Produto em destaque
                </label>
                <label className="inline-flex items-center gap-2 cursor-pointer">
                  <input type="checkbox" checked={isNewArrival} onChange={(e) => setIsNewArrival(e.target.checked)} className="accent-[#C9A45C]" />
                  Novidade / Recém-chegado
                </label>
                <label className="inline-flex items-center gap-2 cursor-pointer">
                  <input type="checkbox" checked={isVintage} onChange={(e) => setIsVintage(e.target.checked)} className="accent-[#C9A45C]" />
                  Vintage &amp; Raridade
                </label>
                <label className="inline-flex items-center gap-2 cursor-pointer">
                  <input type="checkbox" checked={isProInstrument} onChange={(e) => setIsProInstrument(e.target.checked)} className="accent-[#C9A45C]" />
                  Instrumento Profissional
                </label>
              </div>
            </div>
          )}

          {activeTab === 'ficha' && (
            <div className="space-y-6">
              <div className="flex items-center justify-between border-b border-white/10 pb-3">
                <div className="text-sm font-semibold text-[#F2F3F5]">
                  Modelo da Ficha: {selectedCategory?.name}
                </div>
                <select
                  value={dynamicSpecs.template}
                  onChange={(e) =>
                    setDynamicSpecs((prev) => ({
                      ...createEmptyDynamicSpecs(e.target.value as SpecTemplateType),
                      ...prev,
                      template: e.target.value as SpecTemplateType,
                    }))
                  }
                  className="px-3 py-1.5 bg-[#0B0C0E] border border-white/15 rounded-lg text-xs text-[#F2F3F5]"
                >
                  <option value="acoustic_drums">Baterias Acústicas / Vintage</option>
                  <option value="snare">Caixas</option>
                  <option value="cymbal">Pratos</option>
                  <option value="electronic_drums">Baterias Eletrônicas</option>
                  <option value="hardware">Ferragens</option>
                  <option value="generic">Genérico / Campos Personalizáveis</option>
                </select>
              </div>

              {dynamicSpecs.template === 'acoustic_drums' && dynamicSpecs.acoustic && (
                <div className="space-y-5">
                  {/* Dynamic drum shells builder */}
                  <div className="bg-[#0B0C0E] border border-white/10 rounded-xl p-4 space-y-3">
                    <div className="flex items-center justify-between">
                      <div>
                        <h4 className="text-sm font-semibold text-[#C9A45C]">
                          Tambores do Kit (Medidas em Polegadas)
                        </h4>
                        <p className="text-xs text-[#8D95A5]">
                          Adicione individualmente quantos tambores forem necessários.
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={addDrumShell}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-[#1C1F24] border border-white/15 rounded-lg text-xs font-semibold text-[#F2F3F5] hover:border-[#C9A45C] cursor-pointer"
                      >
                        <Plus className="w-3.5 h-3.5 text-[#C9A45C]" />
                        Adicionar tambor
                      </button>
                    </div>

                    {dynamicSpecs.acoustic.drums.length === 0 ? (
                      <div className="text-xs text-[#8D95A5] py-2">
                        Nenhum tambor adicionado ainda. Clique em &ldquo;Adicionar tambor&rdquo;.
                      </div>
                    ) : (
                      <div className="space-y-2">
                        {dynamicSpecs.acoustic.drums.map((drum) => (
                          <div key={drum.id} className="grid grid-cols-12 gap-2 items-center">
                            <input
                              type="text"
                              value={drum.pieceType}
                              onChange={(e) => updateDrumShell(drum.id, { pieceType: e.target.value })}
                              placeholder="Ex: Bumbo, Tom 1, Surdo"
                              className="col-span-5 px-2.5 py-1.5 bg-[#14161A] border border-white/15 rounded text-xs text-[#F2F3F5]"
                            />
                            <input
                              type="text"
                              value={drum.diameterInches}
                              onChange={(e) => updateDrumShell(drum.id, { diameterInches: e.target.value })}
                              placeholder='Diâm. (")'
                              className="col-span-3 px-2.5 py-1.5 bg-[#14161A] border border-white/15 rounded text-xs font-mono-tabular text-[#F2F3F5]"
                            />
                            <input
                              type="text"
                              value={drum.depthInches}
                              onChange={(e) => updateDrumShell(drum.id, { depthInches: e.target.value })}
                              placeholder='Prof. (")'
                              className="col-span-3 px-2.5 py-1.5 bg-[#14161A] border border-white/15 rounded text-xs font-mono-tabular text-[#F2F3F5]"
                            />
                            <button
                              type="button"
                              onClick={() => removeDrumShell(drum.id)}
                              className="col-span-1 p-1.5 text-[#8D95A5] hover:text-rose-400 cursor-pointer"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 text-xs">
                    {[
                      { k: 'drumCount', label: 'Quantidade de tambores' },
                      { k: 'woodType', label: 'Tipo de madeira' },
                      { k: 'pliesCount', label: 'Número de camadas' },
                      { k: 'shellThickness', label: 'Espessura dos cascos' },
                      { k: 'reinforcementRings', label: 'Anéis de reforço' },
                      { k: 'finishType', label: 'Tipo de acabamento' },
                      { k: 'lugType', label: 'Tipo de canoas' },
                      { k: 'hoopType', label: 'Tipo de aros' },
                      { k: 'tuningLugsPerSide', label: 'Quantidade de afinações' },
                      { k: 'suspensionSystem', label: 'Sistema de suspensão' },
                      { k: 'installedHeads', label: 'Peles instaladas' },
                      { k: 'includedHardware', label: 'Ferragens inclusas' },
                      { k: 'includedCymbals', label: 'Pratos inclusos' },
                    ].map((field) => (
                      <div key={field.k}>
                        <label className="block text-[#A3AAB8] mb-1">{field.label}</label>
                        <input
                          type="text"
                          value={(dynamicSpecs.acoustic as unknown as Record<string, string>)[field.k] || ''}
                          onChange={(e) =>
                            setDynamicSpecs((prev) => ({
                              ...prev,
                              acoustic: {
                                ...prev.acoustic!,
                                [field.k]: e.target.value,
                              },
                            }))
                          }
                          className="w-full px-3 py-2 bg-[#0B0C0E] border border-white/15 rounded-lg text-sm text-[#F2F3F5]"
                        />
                      </div>
                    ))}
                    <div>
                      <label className="block text-[#A3AAB8] mb-1">Configuração</label>
                      <select
                        value={dynamicSpecs.acoustic.kitConfiguration}
                        onChange={(e) =>
                          setDynamicSpecs((prev) => ({
                            ...prev,
                            acoustic: {
                              ...prev.acoustic!,
                              kitConfiguration: e.target.value as 'Shellpack' | 'Kit completo' | 'A confirmar' | '',
                            },
                          }))
                        }
                        className="w-full px-3 py-2 bg-[#0B0C0E] border border-white/15 rounded-lg text-sm text-[#F2F3F5]"
                      >
                        <option value="">Selecione...</option>
                        <option value="Shellpack">Shellpack</option>
                        <option value="Kit completo">Kit completo</option>
                        <option value="A confirmar">A confirmar</option>
                      </select>
                    </div>
                  </div>
                </div>
              )}

              {dynamicSpecs.template === 'snare' && dynamicSpecs.snare && (
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 text-xs">
                  {[
                    { k: 'diameter', label: 'Diâmetro (polegadas)' },
                    { k: 'depth', label: 'Profundidade (polegadas)' },
                    { k: 'shellMaterial', label: 'Material do casco' },
                    { k: 'thickness', label: 'Espessura' },
                    { k: 'tuningLugs', label: 'Quantidade de afinações' },
                    { k: 'hoopType', label: 'Tipo de aro' },
                    { k: 'throwOff', label: 'Automático' },
                    { k: 'snareWires', label: 'Esteira' },
                    { k: 'heads', label: 'Peles' },
                    { k: 'finish', label: 'Acabamento' },
                  ].map((field) => (
                    <div key={field.k}>
                      <label className="block text-[#A3AAB8] mb-1">{field.label}</label>
                      <input
                        type="text"
                        value={(dynamicSpecs.snare as unknown as Record<string, string>)[field.k] || ''}
                        onChange={(e) =>
                          setDynamicSpecs((prev) => ({
                            ...prev,
                            snare: { ...prev.snare!, [field.k]: e.target.value },
                          }))
                        }
                        className="w-full px-3 py-2 bg-[#0B0C0E] border border-white/15 rounded-lg text-sm text-[#F2F3F5]"
                      />
                    </div>
                  ))}
                </div>
              )}

              {dynamicSpecs.template === 'cymbal' && dynamicSpecs.cymbal && (
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 text-xs">
                  {[
                    { k: 'cymbalType', label: 'Tipo de prato (Ride, Crash, Hi-Hat...)' },
                    { k: 'diameter', label: 'Diâmetro (polegadas)' },
                    { k: 'alloy', label: 'Liga metálica' },
                    { k: 'weight', label: 'Peso (g)' },
                    { k: 'thickness', label: 'Espessura' },
                    { k: 'series', label: 'Série' },
                    { k: 'finish', label: 'Acabamento' },
                    { k: 'soundCharacteristics', label: 'Características sonoras' },
                    { k: 'conservationState', label: 'Estado de conservação' },
                  ].map((field) => (
                    <div key={field.k}>
                      <label className="block text-[#A3AAB8] mb-1">{field.label}</label>
                      <input
                        type="text"
                        value={(dynamicSpecs.cymbal as unknown as Record<string, string>)[field.k] || ''}
                        onChange={(e) =>
                          setDynamicSpecs((prev) => ({
                            ...prev,
                            cymbal: { ...prev.cymbal!, [field.k]: e.target.value },
                          }))
                        }
                        className="w-full px-3 py-2 bg-[#0B0C0E] border border-white/15 rounded-lg text-sm text-[#F2F3F5]"
                      />
                    </div>
                  ))}
                </div>
              )}

              {dynamicSpecs.template === 'electronic_drums' && dynamicSpecs.edrum && (
                <div className="space-y-4">
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 text-xs">
                    {[
                      { k: 'moduleModel', label: 'Modelo do módulo' },
                      { k: 'kitsCount', label: 'Quantidade de kits' },
                      { k: 'soundsCount', label: 'Quantidade de sons' },
                      { k: 'padsConfig', label: 'Configuração dos pads' },
                      { k: 'headType', label: 'Tipo de pele (Mesh / Borracha)' },
                      { k: 'sensitivityZones', label: 'Zonas de sensibilidade' },
                      { k: 'connections', label: 'Conexões' },
                      { k: 'includedAccessories', label: 'Acessórios inclusos' },
                    ].map((field) => (
                      <div key={field.k}>
                        <label className="block text-[#A3AAB8] mb-1">{field.label}</label>
                        <input
                          type="text"
                          value={(dynamicSpecs.edrum as unknown as Record<string, string>)[field.k] || ''}
                          onChange={(e) =>
                            setDynamicSpecs((prev) => ({
                              ...prev,
                              edrum: { ...prev.edrum!, [field.k]: e.target.value },
                            }))
                          }
                          className="w-full px-3 py-2 bg-[#0B0C0E] border border-white/15 rounded-lg text-sm text-[#F2F3F5]"
                        />
                      </div>
                    ))}
                  </div>
                  <div className="flex flex-wrap gap-6 text-xs text-[#C4C9D4]">
                    <label className="inline-flex items-center gap-2 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={dynamicSpecs.edrum.hasUsb}
                        onChange={(e) =>
                          setDynamicSpecs((prev) => ({
                            ...prev,
                            edrum: { ...prev.edrum!, hasUsb: e.target.checked },
                          }))
                        }
                        className="accent-[#C9A45C]"
                      />
                      Conexão USB
                    </label>
                    <label className="inline-flex items-center gap-2 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={dynamicSpecs.edrum.hasMidi}
                        onChange={(e) =>
                          setDynamicSpecs((prev) => ({
                            ...prev,
                            edrum: { ...prev.edrum!, hasMidi: e.target.checked },
                          }))
                        }
                        className="accent-[#C9A45C]"
                      />
                      MIDI
                    </label>
                    <label className="inline-flex items-center gap-2 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={dynamicSpecs.edrum.hasBluetooth}
                        onChange={(e) =>
                          setDynamicSpecs((prev) => ({
                            ...prev,
                            edrum: { ...prev.edrum!, hasBluetooth: e.target.checked },
                          }))
                        }
                        className="accent-[#C9A45C]"
                      />
                      Bluetooth
                    </label>
                  </div>
                </div>
              )}

              {dynamicSpecs.template === 'hardware' && dynamicSpecs.hardware && (
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 text-xs">
                  {[
                    { k: 'material', label: 'Material' },
                    { k: 'weight', label: 'Peso' },
                    { k: 'minHeight', label: 'Altura mínima' },
                    { k: 'maxHeight', label: 'Altura máxima' },
                    { k: 'compatibleDiameters', label: 'Diâmetros compatíveis' },
                    { k: 'stagesCount', label: 'Quantidade de estágios' },
                    { k: 'feetType', label: 'Tipo de pés' },
                    { k: 'adjustmentSystem', label: 'Sistema de regulagem' },
                  ].map((field) => (
                    <div key={field.k}>
                      <label className="block text-[#A3AAB8] mb-1">{field.label}</label>
                      <input
                        type="text"
                        value={(dynamicSpecs.hardware as unknown as Record<string, string>)[field.k] || ''}
                        onChange={(e) =>
                          setDynamicSpecs((prev) => ({
                            ...prev,
                            hardware: { ...prev.hardware!, [field.k]: e.target.value },
                          }))
                        }
                        className="w-full px-3 py-2 bg-[#0B0C0E] border border-white/15 rounded-lg text-sm text-[#F2F3F5]"
                      />
                    </div>
                  ))}
                </div>
              )}

              {/* Custom Spec Fields for ALL Categories */}
              <div className="bg-[#0B0C0E] border border-white/10 rounded-xl p-4 space-y-3">
                <div className="flex items-center justify-between">
                  <div>
                    <h4 className="text-sm font-semibold text-[#F2F3F5]">
                      Campos Técnicos Personalizados
                    </h4>
                    <p className="text-xs text-[#8D95A5]">
                      Adicione atributos específicos para qualquer categoria (ex: calibre, comprimento, revestimento, rosca).
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={addCustomField}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-[#1C1F24] border border-white/15 rounded-lg text-xs font-semibold text-[#F2F3F5] hover:border-[#C9A45C] cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5 text-[#C9A45C]" />
                    Adicionar campo
                  </button>
                </div>

                {dynamicSpecs.customFields.map((f) => (
                  <div key={f.id} className="grid grid-cols-12 gap-2 items-center">
                    <input
                      type="text"
                      value={f.label}
                      onChange={(e) => updateCustomField(f.id, { label: e.target.value })}
                      placeholder="Nome do campo"
                      className="col-span-5 px-2.5 py-1.5 bg-[#14161A] border border-white/15 rounded text-xs text-[#F2F3F5]"
                    />
                    <input
                      type="text"
                      value={f.value}
                      onChange={(e) => updateCustomField(f.id, { value: e.target.value })}
                      placeholder="Especificação"
                      className="col-span-6 px-2.5 py-1.5 bg-[#14161A] border border-white/15 rounded text-xs text-[#F2F3F5]"
                    />
                    <button
                      type="button"
                      onClick={() => removeCustomField(f.id)}
                      className="col-span-1 p-1.5 text-[#8D95A5] hover:text-rose-400 cursor-pointer"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}

          {activeTab === 'comercial' && (
            <div className="space-y-6">
              {/* Protected Internal Costs */}
              <div className="bg-[#0B0C0E] border border-[#C9A45C]/30 rounded-xl p-5 space-y-4">
                <div>
                  <h4 className="text-sm font-semibold text-[#C9A45C]">
                    Informações Comerciais Internas (Protegidas — Nunca exibidas ao público)
                  </h4>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                  <div>
                    <label className="block text-xs text-[#A3AAB8] mb-1">Fornecedor / Procedência</label>
                    <input
                      type="text"
                      value={supplier}
                      onChange={(e) => setSupplier(e.target.value)}
                      className="w-full px-3 py-2 bg-[#14161A] border border-white/15 rounded-lg text-sm text-[#F2F3F5]"
                    />
                  </div>
                  <div>
                    <label className="block text-xs text-[#A3AAB8] mb-1">Data de aquisição (DD/MM/AAAA)</label>
                    <input
                      type="text"
                      value={acquisitionDate}
                      onChange={(e) => setAcquisitionDate(e.target.value)}
                      placeholder="DD/MM/AAAA"
                      className="w-full px-3 py-2 bg-[#14161A] border border-white/15 rounded-lg text-sm font-mono-tabular text-[#F2F3F5]"
                    />
                  </div>
                  <div>
                    <label className="block text-xs text-[#A3AAB8] mb-1">Valor de aquisição (R$)</label>
                    <input
                      type="number"
                      min={0}
                      step="0.01"
                      value={acquisitionValue}
                      onChange={(e) => setAcquisitionValue(Number(e.target.value))}
                      className="w-full px-3 py-2 bg-[#14161A] border border-white/15 rounded-lg text-sm font-mono-tabular text-[#F2F3F5]"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
                  <div>
                    <label className="block text-xs text-[#A3AAB8] mb-1">Transporte (R$)</label>
                    <input
                      type="number"
                      min={0}
                      step="0.01"
                      value={transportCost}
                      onChange={(e) => setTransportCost(Number(e.target.value))}
                      className="w-full px-3 py-2 bg-[#14161A] border border-white/15 rounded-lg text-sm font-mono-tabular text-[#F2F3F5]"
                    />
                  </div>
                  <div>
                    <label className="block text-xs text-[#A3AAB8] mb-1">Manutenção / Luthieria (R$)</label>
                    <input
                      type="number"
                      min={0}
                      step="0.01"
                      value={maintenanceCost}
                      onChange={(e) => setMaintenanceCost(Number(e.target.value))}
                      className="w-full px-3 py-2 bg-[#14161A] border border-white/15 rounded-lg text-sm font-mono-tabular text-[#F2F3F5]"
                    />
                  </div>
                  <div>
                    <label className="block text-xs text-[#A3AAB8] mb-1">Custos adicionais (R$)</label>
                    <input
                      type="number"
                      min={0}
                      step="0.01"
                      value={additionalCosts}
                      onChange={(e) => setAdditionalCosts(Number(e.target.value))}
                      className="w-full px-3 py-2 bg-[#14161A] border border-white/15 rounded-lg text-sm font-mono-tabular text-[#F2F3F5]"
                    />
                  </div>
                  <div>
                    <label className="block text-xs text-[#A3AAB8] mb-1">Margem alvo (%)</label>
                    <input
                      type="number"
                      step="0.5"
                      value={desiredMargin}
                      onChange={(e) => setDesiredMargin(Number(e.target.value))}
                      className="w-full px-3 py-2 bg-[#14161A] border border-white/15 rounded-lg text-sm font-mono-tabular text-[#F2F3F5]"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-3 border-t border-white/10 text-sm">
                  <div>
                    <div className="text-xs text-[#8D95A5]">Custo Total Apurado</div>
                    <div className="text-lg font-bold text-[#F2F3F5] font-mono-tabular">
                      {formatBRL(totalCost)}
                    </div>
                  </div>
                  <div>
                    <div className="text-xs text-[#8D95A5]">Preço Sugerido ({desiredMargin}%)</div>
                    <div className="flex items-center gap-2">
                      <span className="text-lg font-bold text-[#C9A45C] font-mono-tabular">
                        {formatBRL(suggestedPrice)}
                      </span>
                      {suggestedPrice > 0 && (
                        <button
                          type="button"
                          onClick={() => setSalePrice(suggestedPrice)}
                          className="text-xs underline text-[#C9A45C] cursor-pointer"
                        >
                          Aplicar
                        </button>
                      )}
                    </div>
                  </div>
                  <div>
                    <div className="text-xs text-[#8D95A5]">Margem Real sobre Custo</div>
                    <div className="text-lg font-bold text-emerald-400 font-mono-tabular">
                      {realMarginPercent.toFixed(1)}%
                    </div>
                  </div>
                </div>
              </div>

              {/* Public Pricing & Showroom Location */}
              <div className="grid grid-cols-1 sm:grid-cols-4 gap-4">
                <div>
                  <label className="block text-xs text-[#A3AAB8] mb-1">Preço de venda (R$) *</label>
                  <input
                    type="number"
                    min={0}
                    step="0.01"
                    value={salePrice}
                    onChange={(e) => setSalePrice(Number(e.target.value))}
                    className="w-full px-3 py-2 bg-[#0B0C0E] border border-white/15 rounded-lg text-sm font-mono-tabular text-[#F2F3F5]"
                  />
                </div>
                <div>
                  <label className="block text-xs text-[#A3AAB8] mb-1">Preço promocional (R$)</label>
                  <input
                    type="number"
                    min={0}
                    step="0.01"
                    value={promoPrice}
                    onChange={(e) => setPromoPrice(Number(e.target.value))}
                    className="w-full px-3 py-2 bg-[#0B0C0E] border border-white/15 rounded-lg text-sm font-mono-tabular text-[#F2F3F5]"
                  />
                </div>
                <div>
                  <label className="block text-xs text-[#A3AAB8] mb-1">Início promoção (DD/MM/AAAA)</label>
                  <input
                    type="text"
                    value={promoStart}
                    onChange={(e) => setPromoStart(e.target.value)}
                    placeholder="DD/MM/AAAA"
                    className="w-full px-3 py-2 bg-[#0B0C0E] border border-white/15 rounded-lg text-sm font-mono-tabular text-[#F2F3F5]"
                  />
                </div>
                <div>
                  <label className="block text-xs text-[#A3AAB8] mb-1">Término promoção (DD/MM/AAAA)</label>
                  <input
                    type="text"
                    value={promoEnd}
                    onChange={(e) => setPromoEnd(e.target.value)}
                    placeholder="DD/MM/AAAA"
                    className="w-full px-3 py-2 bg-[#0B0C0E] border border-white/15 rounded-lg text-sm font-mono-tabular text-[#F2F3F5]"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-5 gap-4">
                <div>
                  <label className="block text-xs text-[#A3AAB8] mb-1">Quantidade em estoque</label>
                  <input
                    type="number"
                    min={0}
                    value={stockQty}
                    onChange={(e) => setStockQty(Number(e.target.value))}
                    className="w-full px-3 py-2 bg-[#0B0C0E] border border-white/15 rounded-lg text-sm font-mono-tabular text-[#F2F3F5]"
                  />
                </div>
                <div>
                  <label className="block text-xs text-[#A3AAB8] mb-1">Status do estoque</label>
                  <select
                    value={status}
                    onChange={(e) => setStatus(e.target.value as ProductStatus)}
                    className="w-full px-3 py-2 bg-[#0B0C0E] border border-white/15 rounded-lg text-sm text-[#F2F3F5]"
                  >
                    {PRODUCT_STATUSES.map((s) => (
                      <option key={s} value={s}>
                        {s}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs text-[#A3AAB8] mb-1">Sala do showroom</label>
                  <select
                    value={showroomRoom}
                    onChange={(e) => setShowroomRoom(e.target.value)}
                    className="w-full px-3 py-2 bg-[#0B0C0E] border border-white/15 rounded-lg text-sm text-[#F2F3F5]"
                  >
                    {(settings.showroomRooms || SHOWROOM_ROOMS).map((r) => (
                      <option key={r} value={r}>
                        {r}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs text-[#A3AAB8] mb-1">Setor</label>
                  <input
                    type="text"
                    value={showroomSector}
                    onChange={(e) => setShowroomSector(e.target.value)}
                    placeholder="Ex: Prateleira B"
                    className="w-full px-3 py-2 bg-[#0B0C0E] border border-white/15 rounded-lg text-sm text-[#F2F3F5]"
                  />
                </div>
                <div>
                  <label className="block text-xs text-[#A3AAB8] mb-1">Posição</label>
                  <input
                    type="text"
                    value={showroomPosition}
                    onChange={(e) => setShowroomPosition(e.target.value)}
                    placeholder="Ex: Ilha 02"
                    className="w-full px-3 py-2 bg-[#0B0C0E] border border-white/15 rounded-lg text-sm text-[#F2F3F5]"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs text-[#A3AAB8] mb-1">Observações internas (apenas admin)</label>
                <textarea
                  rows={2}
                  value={internalNotes}
                  onChange={(e) => setInternalNotes(e.target.value)}
                  className="w-full px-3 py-2 bg-[#0B0C0E] border border-white/15 rounded-lg text-sm text-[#F2F3F5]"
                />
              </div>
            </div>
          )}

          {activeTab === 'fotos' && (
            <ImageManagerEditor
              imageIds={imageIds}
              onChange={(ids, thumb) => {
                setImageIds(ids);
                setThumbnailUrl(thumb);
              }}
            />
          )}

          {activeTab === 'canais' && (
            <div className="space-y-4">
              <p className="text-xs text-[#8D95A5]">
                Textos comerciais reutilizáveis gerados no cadastro único (manuais ou via Cadastro Inteligente com IA).
              </p>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs text-[#A3AAB8] mb-1">Legenda para Instagram (@jmdrumsabc)</label>
                  <textarea
                    rows={5}
                    value={instagramCaption}
                    onChange={(e) => setInstagramCaption(e.target.value)}
                    className="w-full px-3 py-2 bg-[#0B0C0E] border border-white/15 rounded-lg text-xs text-[#F2F3F5]"
                  />
                </div>
                <div>
                  <label className="block text-xs text-[#A3AAB8] mb-1">Descrição para Mercado Livre</label>
                  <textarea
                    rows={5}
                    value={mercadoLivreDescription}
                    onChange={(e) => setMercadoLivreDescription(e.target.value)}
                    className="w-full px-3 py-2 bg-[#0B0C0E] border border-white/15 rounded-lg text-xs text-[#F2F3F5]"
                  />
                </div>
                <div>
                  <label className="block text-xs text-[#A3AAB8] mb-1">Descrição para OLX</label>
                  <textarea
                    rows={5}
                    value={olxDescription}
                    onChange={(e) => setOlxDescription(e.target.value)}
                    className="w-full px-3 py-2 bg-[#0B0C0E] border border-white/15 rounded-lg text-xs text-[#F2F3F5]"
                  />
                </div>
                <div>
                  <label className="block text-xs text-[#A3AAB8] mb-1">Descrição para Facebook Marketplace</label>
                  <textarea
                    rows={5}
                    value={facebookMarketplaceDescription}
                    onChange={(e) => setFacebookMarketplaceDescription(e.target.value)}
                    className="w-full px-3 py-2 bg-[#0B0C0E] border border-white/15 rounded-lg text-xs text-[#F2F3F5]"
                  />
                </div>
              </div>
              <div>
                <label className="block text-xs text-[#A3AAB8] mb-1">Palavras-chave SEO (separadas por vírgula)</label>
                <input
                  type="text"
                  value={seoKeywordsText}
                  onChange={(e) => setSeoKeywordsText(e.target.value)}
                  className="w-full px-3 py-2 bg-[#0B0C0E] border border-white/15 rounded-lg text-xs text-[#F2F3F5]"
                />
              </div>
            </div>
          )}

          {/* Footer Submit */}
          <div className="pt-4 border-t border-white/10 flex items-center justify-end gap-3">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2.5 bg-[#1C1F24] border border-white/10 rounded-lg text-xs font-medium text-[#C4C9D4] cursor-pointer"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={saving}
              className="inline-flex items-center gap-2 px-6 py-2.5 bg-[#C9A45C] hover:bg-[#D8B672] text-[#0B0C0E] text-xs font-semibold rounded-lg disabled:opacity-50 cursor-pointer"
            >
              <Save className="w-4 h-4" />
              {saving ? 'Salvando no banco de dados...' : isNew ? 'Salvar Produto' : 'Salvar Alterações'}
            </button>
          </div>
        </form>
      </div>

      <SmartCatalogAIModal
        open={aiModalOpen}
        onClose={() => setAiModalOpen(false)}
        initialBrand={brand}
        initialModel={model}
        initialCategory={selectedCategory?.name || ''}
        existingImageIds={imageIds}
        onApproveAndApply={handleApproveAI}
      />
    </div>
  );
};
