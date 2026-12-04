import React, { useEffect, useState } from 'react';
import {
  ArrowLeft,
  Check,
  ChevronLeft,
  ChevronRight,
  GitCompare,
  Heart,
  MapPin,
  MessageCircle,
  Share2,
  X,
  ZoomIn,
} from 'lucide-react';
import {
  buildWhatsAppUrl,
  formatBRL,
  formatDateBR,
  isPromoActive,
} from '../../constants/initialData';
import { getMediaAsset } from '../../services/catalogService';
import type { PublicProduct, StoreSettings } from '../../types/catalog';
import { ProductVisual } from '../ProductVisual';

interface ProductDetailViewProps {
  product: PublicProduct;
  relatedProducts: PublicProduct[];
  settings: StoreSettings;
  isInInterest: boolean;
  isInCompare: boolean;
  onBack: () => void;
  onSelectProduct: (id: string) => void;
  onToggleInterest: (id: string) => void;
  onToggleCompare: (id: string) => void;
}

export const ProductDetailView: React.FC<ProductDetailViewProps> = ({
  product,
  relatedProducts,
  settings,
  isInInterest,
  isInCompare,
  onBack,
  onSelectProduct,
  onToggleInterest,
  onToggleCompare,
}) => {
  const [galleryUrls, setGalleryUrls] = useState<string[]>(
    product.thumbnailUrl ? [product.thumbnailUrl] : []
  );
  const [activeIndex, setActiveIndex] = useState(0);
  const [zoomOpen, setZoomOpen] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);

  useEffect(() => {
    let active = true;
    setActiveIndex(0);
    setGalleryUrls(product.thumbnailUrl ? [product.thumbnailUrl] : []);

    async function loadHighRes() {
      if (!product.imageIds || product.imageIds.length === 0) return;
      const loaded: string[] = [];
      for (const id of product.imageIds) {
        try {
          const asset = await getMediaAsset(id);
          if (asset?.processedDataUrl) {
            loaded.push(asset.processedDataUrl);
          }
        } catch {
          // fallback to thumbnail
        }
      }
      if (active && loaded.length > 0) {
        setGalleryUrls(loaded);
      }
    }

    void loadHighRes();
    return () => {
      active = false;
    };
  }, [product.id, product.imageIds, product.thumbnailUrl]);

  const promoActive = isPromoActive(product.promoPrice, product.promoStart, product.promoEnd);
  const displayPrice = promoActive && product.promoPrice ? product.promoPrice : product.salePrice;
  const productUrl = `${window.location.origin}${window.location.pathname}#/produto/${product.id}`;

  const whatsappMessage = `Olá! Tenho interesse no instrumento da ${settings.storeName}:\n• Produto: ${product.brand} ${product.model}\n• Código SKU: ${product.sku}\n• Preço: ${formatBRL(displayPrice)}\n• Link: ${productUrl}`;

  const handleShare = async () => {
    if (navigator.share) {
      try {
        await navigator.share({
          title: `${product.brand} ${product.model} — ${settings.storeName}`,
          text: `${product.brand} ${product.model} (${product.sku}) - ${formatBRL(displayPrice)}`,
          url: productUrl,
        });
        return;
      } catch {
        // user canceled or unsupported, fallback to clipboard
      }
    }
    try {
      await navigator.clipboard.writeText(productUrl);
      setCopiedLink(true);
      setTimeout(() => setCopiedLink(false), 2500);
    } catch {
      // ignore
    }
  };

  const renderDynamicSpecsRows = (): Array<{ label: string; value: string }> => {
    const rows: Array<{ label: string; value: string }> = [];
    const ds = product.dynamicSpecs;
    if (!ds) return rows;

    const add = (label: string, val?: string | boolean) => {
      if (typeof val === 'boolean') {
        rows.push({ label, value: val ? 'Sim' : 'Não' });
      } else if (val && String(val).trim() !== '') {
        rows.push({ label, value: String(val).trim() });
      }
    };

    if (ds.template === 'acoustic_drums' && ds.acoustic) {
      add('Quantidade de tambores', ds.acoustic.drumCount);
      add('Configuração', ds.acoustic.kitConfiguration);
      add('Tipo de madeira', ds.acoustic.woodType);
      add('Número de camadas', ds.acoustic.pliesCount);
      add('Espessura dos cascos', ds.acoustic.shellThickness);
      add('Anéis de reforço', ds.acoustic.reinforcementRings);
      add('Tipo de acabamento', ds.acoustic.finishType);
      add('Tipo de canoas', ds.acoustic.lugType);
      add('Tipo de aros', ds.acoustic.hoopType);
      add('Afinações', ds.acoustic.tuningLugsPerSide);
      add('Sistema de suspensão', ds.acoustic.suspensionSystem);
      add('Peles instaladas', ds.acoustic.installedHeads);
      add('Ferragens inclusas', ds.acoustic.includedHardware);
      add('Pratos inclusos', ds.acoustic.includedCymbals);
    } else if (ds.template === 'snare' && ds.snare) {
      add('Diâmetro', ds.snare.diameter ? `${ds.snare.diameter}"` : '');
      add('Profundidade', ds.snare.depth ? `${ds.snare.depth}"` : '');
      add('Material do casco', ds.snare.shellMaterial);
      add('Espessura', ds.snare.thickness);
      add('Quantidade de afinações', ds.snare.tuningLugs);
      add('Tipo de aro', ds.snare.hoopType);
      add('Automático', ds.snare.throwOff);
      add('Esteira', ds.snare.snareWires);
      add('Peles', ds.snare.heads);
      add('Acabamento', ds.snare.finish);
    } else if (ds.template === 'cymbal' && ds.cymbal) {
      add('Tipo de prato', ds.cymbal.cymbalType);
      add('Diâmetro', ds.cymbal.diameter ? `${ds.cymbal.diameter}"` : '');
      add('Liga metálica', ds.cymbal.alloy);
      add('Peso', ds.cymbal.weight);
      add('Espessura', ds.cymbal.thickness);
      add('Série', ds.cymbal.series);
      add('Acabamento', ds.cymbal.finish);
      add('Características sonoras', ds.cymbal.soundCharacteristics);
      add('Conservação do prato', ds.cymbal.conservationState);
    } else if (ds.template === 'electronic_drums' && ds.edrum) {
      add('Modelo do módulo', ds.edrum.moduleModel);
      add('Quantidade de kits', ds.edrum.kitsCount);
      add('Quantidade de sons', ds.edrum.soundsCount);
      add('Configuração dos pads', ds.edrum.padsConfig);
      add('Tipo de pele', ds.edrum.headType);
      add('Zonas de sensibilidade', ds.edrum.sensitivityZones);
      add('Conexões', ds.edrum.connections);
      add('USB', ds.edrum.hasUsb);
      add('MIDI', ds.edrum.hasMidi);
      add('Bluetooth', ds.edrum.hasBluetooth);
      add('Acessórios inclusos', ds.edrum.includedAccessories);
    } else if (ds.template === 'hardware' && ds.hardware) {
      add('Material', ds.hardware.material);
      add('Peso', ds.hardware.weight);
      add('Altura mínima', ds.hardware.minHeight);
      add('Altura máxima', ds.hardware.maxHeight);
      add('Diâmetros compatíveis', ds.hardware.compatibleDiameters);
      add('Quantidade de estágios', ds.hardware.stagesCount);
      add('Tipo de pés', ds.hardware.feetType);
      add('Sistema de regulagem', ds.hardware.adjustmentSystem);
    }

    if (Array.isArray(ds.customFields)) {
      ds.customFields.forEach((f) => {
        if (f.label && f.value) rows.push({ label: f.label, value: f.value });
      });
    }

    return rows;
  };

  const specRows = renderDynamicSpecsRows();
  const drumsList = product.dynamicSpecs?.acoustic?.drums || [];

  const isSold = product.status === 'Vendido';
  const isAvailable = product.status === 'Disponível' && product.stockQty > 0;

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-12">
      {/* Breadcrumb */}
      <div className="flex items-center justify-between gap-4 border-b border-white/10 pb-4">
        <button
          type="button"
          onClick={onBack}
          className="inline-flex items-center gap-2 text-sm text-[#C4C9D4] hover:text-[#F2F3F5] transition-colors cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4" />
          Voltar ao catálogo
        </button>
        <div className="text-xs text-[#8D95A5] font-mono-tabular">
          {product.categoryName} · {product.sku}
        </div>
      </div>

      {/* Main Split: Sticky Gallery Left + Contiguous Purchase Module Right */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-start">
        {/* Left: Photo Gallery */}
        <div className="lg:col-span-7 space-y-4">
          <div className="relative aspect-[4/3] w-full bg-[#14161A] border border-white/10 rounded-xl overflow-hidden group">
            <ProductVisual
              src={galleryUrls[activeIndex]}
              alt={`${product.brand} ${product.model}`}
              className="w-full h-full object-contain bg-[#0F1115]"
            />
            {galleryUrls.length > 0 && (
              <button
                type="button"
                onClick={() => setZoomOpen(true)}
                className="absolute bottom-4 right-4 inline-flex items-center gap-1.5 px-3 py-2 bg-[#0B0C0E]/85 border border-white/15 rounded-lg text-xs font-medium text-[#F2F3F5] hover:border-[#C9A45C] transition-colors cursor-pointer"
              >
                <ZoomIn className="w-3.5 h-3.5 text-[#C9A45C]" />
                Ampliar imagem
              </button>
            )}
            {galleryUrls.length > 1 && (
              <>
                <button
                  type="button"
                  onClick={() =>
                    setActiveIndex((prev) => (prev - 1 + galleryUrls.length) % galleryUrls.length)
                  }
                  aria-label="Foto anterior"
                  className="absolute left-3 top-1/2 -translate-y-1/2 p-2 bg-[#0B0C0E]/80 border border-white/15 rounded-lg text-[#F2F3F5] hover:border-[#C9A45C] cursor-pointer"
                >
                  <ChevronLeft className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => setActiveIndex((prev) => (prev + 1) % galleryUrls.length)}
                  aria-label="Próxima foto"
                  className="absolute right-3 top-1/2 -translate-y-1/2 p-2 bg-[#0B0C0E]/80 border border-white/15 rounded-lg text-[#F2F3F5] hover:border-[#C9A45C] cursor-pointer"
                >
                  <ChevronRight className="w-4 h-4" />
                </button>
              </>
            )}
          </div>

          {galleryUrls.length > 1 && (
            <div className="grid grid-cols-5 sm:grid-cols-6 gap-3">
              {galleryUrls.map((url, idx) => (
                <button
                  key={idx}
                  type="button"
                  onClick={() => setActiveIndex(idx)}
                  className={`aspect-[4/3] rounded-lg overflow-hidden border transition-colors cursor-pointer ${
                    idx === activeIndex
                      ? 'border-[#C9A45C]'
                      : 'border-white/10 hover:border-white/30'
                  }`}
                >
                  <ProductVisual
                    src={url}
                    alt={`Foto ${idx + 1} de ${product.model}`}
                    className="w-full h-full object-cover"
                  />
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Right: Contiguous Quote / Info Module */}
        <div className="lg:col-span-5 lg:sticky lg:top-24 bg-[#14161A] border border-white/10 rounded-xl p-6 sm:p-8 space-y-6">
          <div className="space-y-2">
            <div className="flex flex-wrap items-center gap-2 text-xs text-[#A3AAB8]">
              <span className="font-semibold text-[#C9A45C]">{product.brand}</span>
              <span aria-hidden="true">·</span>
              <span>{product.categoryName}</span>
              {product.subcategory && (
                <>
                  <span aria-hidden="true">·</span>
                  <span>{product.subcategory}</span>
                </>
              )}
              <span aria-hidden="true">·</span>
              <span className="font-mono-tabular">SKU {product.sku}</span>
            </div>

            <h1 className="font-display text-2xl sm:text-3xl font-bold text-[#F2F3F5] leading-tight text-balance">
              {product.model}
            </h1>

            <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-[#C4C9D4] pt-1">
              <span>Condição: <strong className="text-[#F2F3F5] font-medium">{product.condition}</strong></span>
              {product.year && (
                <span>Ano: <strong className="text-[#F2F3F5] font-mono-tabular font-medium">{product.year}</strong></span>
              )}
              {product.originCountry && (
                <span>Origem: <strong className="text-[#F2F3F5] font-medium">{product.originCountry}</strong></span>
              )}
            </div>
          </div>

          {/* Pricing & Availability */}
          <div className="border-y border-white/10 py-5 space-y-2">
            <div className="flex items-baseline justify-between gap-4">
              <div>
                {promoActive && product.promoPrice ? (
                  <div className="space-y-1">
                    <div className="text-sm text-[#8D95A5] line-through font-mono-tabular">
                      {formatBRL(product.salePrice)}
                    </div>
                    <div className="text-3xl font-bold text-[#C9A45C] font-mono-tabular">
                      {formatBRL(product.promoPrice)}
                    </div>
                    {(product.promoStart || product.promoEnd) && (
                      <div className="text-xs text-[#A3AAB8] font-mono-tabular">
                        Oferta válida {product.promoStart ? `de ${formatDateBR(product.promoStart)}` : ''}{' '}
                        {product.promoEnd ? `até ${formatDateBR(product.promoEnd)}` : ''}
                      </div>
                    )}
                  </div>
                ) : (
                  <div className="text-3xl font-bold text-[#F2F3F5] font-mono-tabular">
                    {product.salePrice > 0 ? formatBRL(product.salePrice) : 'Sob consulta'}
                  </div>
                )}
              </div>

              <div className="text-right">
                <span
                  className={`text-sm font-semibold ${
                    isAvailable
                      ? 'text-emerald-400'
                      : isSold
                      ? 'text-rose-400'
                      : 'text-[#C9A45C]'
                  }`}
                >
                  {isSold ? 'Vendido (Indisponível)' : product.status}
                </span>
                {isAvailable && (
                  <div className="text-xs text-[#8D95A5] font-mono-tabular">
                    {product.stockQty} {product.stockQty === 1 ? 'unidade' : 'unidades'}
                  </div>
                )}
              </div>
            </div>

            {product.showroomRoom && (
              <div className="flex items-center gap-1.5 text-xs text-[#A3AAB8] pt-2">
                <MapPin className="w-3.5 h-3.5 text-[#C9A45C] shrink-0" />
                <span>Showroom: {product.showroomRoom}</span>
              </div>
            )}
          </div>

          {/* Primary Actions */}
          <div className="space-y-3">
            <a
              href={buildWhatsAppUrl(settings.whatsappNumber, whatsappMessage)}
              target="_blank"
              rel="noopener noreferrer"
              className="w-full inline-flex items-center justify-center gap-2 px-5 py-3.5 bg-[#C9A45C] hover:bg-[#D8B672] text-[#0B0C0E] font-semibold text-sm rounded-lg transition-colors"
            >
              <MessageCircle className="w-4 h-4" />
              {isSold ? 'Consultar peça similar no WhatsApp' : 'Solicitar orçamento pelo WhatsApp'}
            </a>

            <div className="grid grid-cols-2 gap-3">
              <button
                type="button"
                onClick={() => onToggleInterest(product.id)}
                className={`inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg text-xs font-semibold border transition-colors cursor-pointer ${
                  isInInterest
                    ? 'bg-[#C9A45C]/15 border-[#C9A45C] text-[#C9A45C]'
                    : 'bg-[#1C1F24] border-white/10 text-[#F2F3F5] hover:border-white/25'
                }`}
              >
                <Heart className={`w-4 h-4 ${isInInterest ? 'fill-current' : ''}`} />
                {isInInterest ? 'Na lista' : 'Tenho interesse'}
              </button>

              <button
                type="button"
                onClick={() => onToggleCompare(product.id)}
                className={`inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg text-xs font-semibold border transition-colors cursor-pointer ${
                  isInCompare
                    ? 'bg-[#C9A45C]/15 border-[#C9A45C] text-[#C9A45C]'
                    : 'bg-[#1C1F24] border-white/10 text-[#F2F3F5] hover:border-white/25'
                }`}
              >
                <GitCompare className="w-4 h-4" />
                {isInCompare ? 'Comparando' : 'Comparar'}
              </button>
            </div>

            <button
              type="button"
              onClick={handleShare}
              className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg text-xs font-medium bg-transparent border border-white/10 text-[#C4C9D4] hover:text-[#F2F3F5] hover:border-white/25 transition-colors cursor-pointer"
            >
              {copiedLink ? <Check className="w-4 h-4 text-emerald-400" /> : <Share2 className="w-4 h-4" />}
              {copiedLink ? 'Link do produto copiado!' : 'Compartilhar produto'}
            </button>
          </div>

          {/* Highlights */}
          {product.highlights && product.highlights.length > 0 && (
            <div className="pt-2 space-y-2">
              <h3 className="text-xs font-semibold text-[#C4C9D4] tracking-wide">Diferenciais</h3>
              <ul className="space-y-1.5 text-sm text-[#A3AAB8]">
                {product.highlights.map((h, i) => (
                  <li key={i} className="flex items-start gap-2">
                    <span className="text-[#C9A45C] mt-1">•</span>
                    <span>{h}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>
      </div>

      {/* Descriptions & Full Technical Spec Sheet */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 pt-4 border-t border-white/10">
        <div className="lg:col-span-6 space-y-6">
          {product.commercialDescription && (
            <section className="space-y-2">
              <h2 className="font-display text-xl font-semibold text-[#F2F3F5]">Apresentação</h2>
              <p className="text-sm sm:text-base text-[#C4C9D4] leading-relaxed whitespace-pre-line">
                {product.commercialDescription}
              </p>
            </section>
          )}

          {product.technicalDescription && (
            <section className="space-y-2">
              <h2 className="font-display text-xl font-semibold text-[#F2F3F5]">Detalhes Técnicos</h2>
              <p className="text-sm text-[#A3AAB8] leading-relaxed whitespace-pre-line">
                {product.technicalDescription}
              </p>
            </section>
          )}

          {(product.includedItems || product.excludedItems || product.publicNotes) && (
            <section className="bg-[#14161A] border border-white/10 rounded-xl p-5 space-y-4">
              {product.includedItems && (
                <div>
                  <h3 className="text-xs font-semibold text-[#C9A45C] mb-1">Componentes inclusos</h3>
                  <p className="text-sm text-[#C4C9D4] whitespace-pre-line">{product.includedItems}</p>
                </div>
              )}
              {product.excludedItems && (
                <div>
                  <h3 className="text-xs font-semibold text-[#8D95A5] mb-1">Não incluso</h3>
                  <p className="text-sm text-[#A3AAB8] whitespace-pre-line">{product.excludedItems}</p>
                </div>
              )}
              {product.publicNotes && (
                <div>
                  <h3 className="text-xs font-semibold text-[#8D95A5] mb-1">Observações</h3>
                  <p className="text-sm text-[#A3AAB8] whitespace-pre-line">{product.publicNotes}</p>
                </div>
              )}
            </section>
          )}
        </div>

        <div className="lg:col-span-6 space-y-6">
          <section className="bg-[#14161A] border border-white/10 rounded-xl p-6 space-y-4">
            <h2 className="font-display text-xl font-semibold text-[#F2F3F5]">Ficha Técnica Completa</h2>

            <div className="divide-y divide-white/10 text-sm">
              <div className="py-2.5 flex justify-between gap-4">
                <span className="text-[#8D95A5]">Fabricante / Marca</span>
                <span className="text-[#F2F3F5] font-medium text-right">
                  {product.manufacturerName || product.brand}
                </span>
              </div>
              {product.series && (
                <div className="py-2.5 flex justify-between gap-4">
                  <span className="text-[#8D95A5]">Série</span>
                  <span className="text-[#F2F3F5] text-right">{product.series}</span>
                </div>
              )}
              {product.color && (
                <div className="py-2.5 flex justify-between gap-4">
                  <span className="text-[#8D95A5]">Cor</span>
                  <span className="text-[#F2F3F5] text-right">{product.color}</span>
                </div>
              )}
              {product.finish && (
                <div className="py-2.5 flex justify-between gap-4">
                  <span className="text-[#8D95A5]">Acabamento</span>
                  <span className="text-[#F2F3F5] text-right">{product.finish}</span>
                </div>
              )}
              {product.material && (
                <div className="py-2.5 flex justify-between gap-4">
                  <span className="text-[#8D95A5]">Material</span>
                  <span className="text-[#F2F3F5] text-right">{product.material}</span>
                </div>
              )}
              {product.conservationState && (
                <div className="py-2.5 flex justify-between gap-4">
                  <span className="text-[#8D95A5]">Estado de conservação</span>
                  <span className="text-[#F2F3F5] text-right">{product.conservationState}</span>
                </div>
              )}
              {specRows.map((row, idx) => (
                <div key={idx} className="py-2.5 flex justify-between gap-4">
                  <span className="text-[#8D95A5]">{row.label}</span>
                  <span className="text-[#F2F3F5] text-right">{row.value}</span>
                </div>
              ))}
            </div>

            {/* Individual Drums Table (Acoustic Kits) */}
            {drumsList.length > 0 && (
              <div className="pt-4 border-t border-white/10 space-y-2">
                <h3 className="text-sm font-semibold text-[#C9A45C]">
                  Configuração dos Tambores (Polegadas)
                </h3>
                <div className="overflow-x-auto">
                  <table className="w-full text-sm text-left">
                    <thead>
                      <tr className="border-b border-white/10 text-xs text-[#8D95A5]">
                        <th className="py-2 pr-3 font-medium">Tambor</th>
                        <th className="py-2 px-3 font-medium">Diâmetro</th>
                        <th className="py-2 pl-3 font-medium">Profundidade</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-white/5 font-mono-tabular">
                      {drumsList.map((drum) => (
                        <tr key={drum.id}>
                          <td className="py-2 pr-3 font-sans text-[#F2F3F5]">{drum.pieceType}</td>
                          <td className="py-2 px-3 text-[#C4C9D4]">{drum.diameterInches}&quot;</td>
                          <td className="py-2 pl-3 text-[#C4C9D4]">{drum.depthInches}&quot;</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}
          </section>
        </div>
      </div>

      {/* Related Products */}
      {relatedProducts.length > 0 && (
        <section className="pt-8 border-t border-white/10 space-y-6">
          <h2 className="font-display text-xl font-semibold text-[#F2F3F5]">
            Instrumentos Relacionados
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
            {relatedProducts.map((item) => {
              const pActive = isPromoActive(item.promoPrice, item.promoStart, item.promoEnd);
              const price = pActive && item.promoPrice ? item.promoPrice : item.salePrice;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => onSelectProduct(item.id)}
                  className="text-left bg-[#14161A] border border-white/10 rounded-xl overflow-hidden hover:border-[#C9A45C]/50 transition-all group cursor-pointer"
                >
                  <div className="aspect-[4/3] bg-[#0F1115] overflow-hidden">
                    <ProductVisual
                      src={item.thumbnailUrl}
                      alt={`${item.brand} ${item.model}`}
                      className="w-full h-full object-cover group-hover:scale-[1.02] transition-transform duration-200"
                    />
                  </div>
                  <div className="p-4 space-y-1.5">
                    <div className="text-xs text-[#8D95A5]">
                      {item.brand} · {item.condition}
                    </div>
                    <div className="text-sm font-semibold text-[#F2F3F5] line-clamp-1">
                      {item.model}
                    </div>
                    <div className="text-sm font-bold text-[#C9A45C] font-mono-tabular">
                      {price > 0 ? formatBRL(price) : 'Sob consulta'}
                    </div>
                  </div>
                </button>
              );
            })}
          </div>
        </section>
      )}

      {/* Lightbox Zoom Modal */}
      {zoomOpen && galleryUrls[activeIndex] && (
        <div
          className="fixed inset-0 z-50 bg-black/90 flex items-center justify-center p-4"
          onClick={() => setZoomOpen(false)}
        >
          <button
            type="button"
            onClick={() => setZoomOpen(false)}
            aria-label="Fechar ampliação"
            className="absolute top-5 right-5 p-2.5 bg-[#14161A] border border-white/15 rounded-lg text-[#F2F3F5] hover:border-[#C9A45C] cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
          <img
            src={galleryUrls[activeIndex]}
            alt={`${product.brand} ${product.model} ampliado`}
            referrerPolicy="no-referrer"
            className="max-w-full max-h-[90vh] object-contain rounded-lg"
            onClick={(e) => e.stopPropagation()}
          />
        </div>
      )}
    </div>
  );
};
