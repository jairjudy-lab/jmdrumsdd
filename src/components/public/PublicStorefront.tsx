import React, { useMemo, useState } from 'react';
import {
  ArrowRight,
  GitCompare,
  Heart,
  Instagram,
  MapPin,
  Menu,
  MessageCircle,
  Search,
  SlidersHorizontal,
  X,
} from 'lucide-react';
import {
  CYMBAL_BRONZE_IMG,
  HERO_WORKSHOP_IMG,
  PRODUCT_CONDITIONS,
  SHOWROOM_ROOM_IMG,
  VINTAGE_BRASS_IMG,
  buildWhatsAppUrl,
  formatBRL,
  isPromoActive,
} from '../../constants/initialData';
import type { Category, Manufacturer, PublicProduct, StoreSettings } from '../../types/catalog';
import { BrandMark } from '../BrandMark';
import { ProductVisual } from '../ProductVisual';
import { CompareModal, InterestDrawer } from './CompareAndInterestDrawers';
import { ProductDetailView } from './ProductDetailView';

interface PublicStorefrontProps {
  products: PublicProduct[];
  categories: Category[];
  manufacturers: Manufacturer[];
  settings: StoreSettings;
  loading: boolean;
  selectedProductId: string | null;
  onSelectProduct: (id: string | null) => void;
  onGoAdmin: () => void;
}

type PublicSection = 'home' | 'catalog' | 'showroom';
type SortKey = 'recent' | 'price_asc' | 'price_desc' | 'brand_asc';

export const PublicStorefront: React.FC<PublicStorefrontProps> = ({
  products,
  categories,
  manufacturers,
  settings,
  loading,
  selectedProductId,
  onSelectProduct,
  onGoAdmin,
}) => {
  const [section, setSection] = useState<PublicSection>('home');
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedCategoryId, setSelectedCategoryId] = useState<string>('all');
  const [selectedSubcategory, setSelectedSubcategory] = useState<string>('all');
  const [selectedManufacturer, setSelectedManufacturer] = useState<string>('all');
  const [selectedCondition, setSelectedCondition] = useState<string>('all');
  const [availabilityFilter, setAvailabilityFilter] = useState<'all_active' | 'available_only' | 'promo_only'>('all_active');
  const [sortKey, setSortKey] = useState<SortKey>('recent');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const [interestIds, setInterestIds] = useState<string[]>(() => {
    try {
      const saved = localStorage.getItem('jm_interest_ids');
      return saved ? (JSON.parse(saved) as string[]) : [];
    } catch {
      return [];
    }
  });
  const [compareIds, setCompareIds] = useState<string[]>([]);
  const [interestDrawerOpen, setInterestDrawerOpen] = useState(false);
  const [compareModalOpen, setCompareModalOpen] = useState(false);

  const toggleInterest = (id: string) => {
    setInterestIds((prev) => {
      const next = prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id];
      try {
        localStorage.setItem('jm_interest_ids', JSON.stringify(next));
      } catch {
        // ignore
      }
      return next;
    });
  };

  const toggleCompare = (id: string) => {
    setCompareIds((prev) => {
      if (prev.includes(id)) return prev.filter((x) => x !== id);
      if (prev.length >= 4) return [...prev.slice(1), id];
      return [...prev, id];
    });
  };

  const activeCategories = useMemo(
    () => categories.filter((c) => c.active),
    [categories]
  );

  // Sold products are never shown as available
  const filteredProducts = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    const list = products.filter((p) => {
      if (availabilityFilter === 'available_only' && (p.status !== 'Disponível' || p.stockQty <= 0)) {
        return false;
      }
      if (availabilityFilter === 'promo_only' && !isPromoActive(p.promoPrice, p.promoStart, p.promoEnd)) {
        return false;
      }
      if (selectedCategoryId !== 'all' && p.categoryId !== selectedCategoryId) return false;
      if (selectedSubcategory !== 'all' && p.subcategory !== selectedSubcategory) return false;
      if (selectedManufacturer !== 'all' && p.brand !== selectedManufacturer && p.manufacturerName !== selectedManufacturer) {
        return false;
      }
      if (selectedCondition !== 'all' && p.condition !== selectedCondition) return false;

      if (q) {
        const haystack = [
          p.brand,
          p.model,
          p.series,
          p.sku,
          p.categoryName,
          p.subcategory,
          p.material,
          p.color,
          p.commercialDescription,
        ]
          .join(' ')
          .toLowerCase();
        if (!haystack.includes(q)) return false;
      }
      return true;
    });

    const sorted = [...list];
    sorted.sort((a, b) => {
      const priceA = isPromoActive(a.promoPrice, a.promoStart, a.promoEnd) && a.promoPrice ? a.promoPrice : a.salePrice;
      const priceB = isPromoActive(b.promoPrice, b.promoStart, b.promoEnd) && b.promoPrice ? b.promoPrice : b.salePrice;
      if (sortKey === 'price_asc') return priceA - priceB;
      if (sortKey === 'price_desc') return priceB - priceA;
      if (sortKey === 'brand_asc') return a.brand.localeCompare(b.brand, 'pt-BR');
      const ta = (a.createdAt as { toMillis?: () => number })?.toMillis?.() ?? 0;
      const tb = (b.createdAt as { toMillis?: () => number })?.toMillis?.() ?? 0;
      return tb - ta;
    });
    return sorted;
  }, [
    products,
    searchTerm,
    selectedCategoryId,
    selectedSubcategory,
    selectedManufacturer,
    selectedCondition,
    availabilityFilter,
    sortKey,
  ]);

  const selectedCategoryObj = activeCategories.find((c) => c.id === selectedCategoryId);
  const selectedProduct = products.find((p) => p.id === selectedProductId) || null;

  const interestProducts = useMemo(
    () => products.filter((p) => interestIds.includes(p.id)),
    [products, interestIds]
  );
  const compareProducts = useMemo(
    () => products.filter((p) => compareIds.includes(p.id)),
    [products, compareIds]
  );

  // Curated collections for Homepage (only real products)
  const featuredProducts = useMemo(
    () => products.filter((p) => p.featured && p.status !== 'Vendido').slice(0, 6),
    [products]
  );
  const promoProducts = useMemo(
    () =>
      products
        .filter((p) => p.status !== 'Vendido' && isPromoActive(p.promoPrice, p.promoStart, p.promoEnd))
        .slice(0, 6),
    [products]
  );
  const vintageProducts = useMemo(
    () =>
      products
        .filter(
          (p) =>
            p.status !== 'Vendido' &&
            (p.isVintage || p.condition === 'Vintage' || p.categoryId === 'vintage-raridades')
        )
        .slice(0, 4),
    [products]
  );
  const newArrivalProducts = useMemo(
    () => products.filter((p) => p.status !== 'Vendido' && p.isNewArrival).slice(0, 4),
    [products]
  );

  const openCategoryInCatalog = (categoryId: string) => {
    setSelectedCategoryId(categoryId);
    setSelectedSubcategory('all');
    onSelectProduct(null);
    setSection('catalog');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const renderProductCard = (product: PublicProduct) => {
    const promo = isPromoActive(product.promoPrice, product.promoStart, product.promoEnd);
    const displayPrice = promo && product.promoPrice ? product.promoPrice : product.salePrice;
    const isSold = product.status === 'Vendido';
    const isInInterest = interestIds.includes(product.id);
    const isInCompare = compareIds.includes(product.id);

    return (
      <article
        key={product.id}
        className="bg-[#14161A] border border-white/10 rounded-xl overflow-hidden flex flex-col hover:border-[#C9A45C]/45 transition-all duration-200 group"
      >
        <button
          type="button"
          onClick={() => {
            onSelectProduct(product.id);
            window.scrollTo({ top: 0, behavior: 'smooth' });
          }}
          className="aspect-[4/3] w-full bg-[#0F1115] overflow-hidden relative cursor-pointer"
        >
          <ProductVisual
            src={product.thumbnailUrl}
            alt={`${product.brand} ${product.model}`}
            className="w-full h-full object-cover group-hover:scale-[1.02] transition-transform duration-200"
          />
        </button>

        <div className="p-5 flex-1 flex flex-col justify-between gap-4">
          <div className="space-y-1.5">
            <div className="text-xs text-[#8D95A5] truncate">
              <span className="text-[#C9A45C] font-medium">{product.brand}</span>
              <span aria-hidden="true"> · </span>
              <span>{product.categoryName}</span>
              <span aria-hidden="true"> · </span>
              <span>{product.condition}</span>
            </div>

            <button
              type="button"
              onClick={() => {
                onSelectProduct(product.id);
                window.scrollTo({ top: 0, behavior: 'smooth' });
              }}
              className="text-left block w-full cursor-pointer"
            >
              <h3 className="font-display text-base font-semibold text-[#F2F3F5] group-hover:text-[#C9A45C] transition-colors line-clamp-2">
                {product.model}
              </h3>
            </button>

            <div className="text-xs text-[#8D95A5] font-mono-tabular">
              SKU {product.sku} ·{' '}
              <span className={isSold ? 'text-rose-400' : product.status === 'Disponível' ? 'text-emerald-400' : 'text-[#C4C9D4]'}>
                {isSold ? 'Vendido (Indisponível)' : product.status}
              </span>
            </div>
          </div>

          <div className="pt-3 border-t border-white/10 flex items-center justify-between gap-2">
            <div>
              {promo && product.promoPrice ? (
                <div>
                  <div className="text-xs text-[#8D95A5] line-through font-mono-tabular">
                    {formatBRL(product.salePrice)}
                  </div>
                  <div className="text-base font-bold text-[#C9A45C] font-mono-tabular">
                    {formatBRL(product.promoPrice)}
                  </div>
                </div>
              ) : (
                <div className="text-base font-bold text-[#F2F3F5] font-mono-tabular">
                  {displayPrice > 0 ? formatBRL(displayPrice) : 'Sob consulta'}
                </div>
              )}
            </div>

            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => toggleCompare(product.id)}
                title="Comparar produto"
                aria-label="Comparar produto"
                className={`p-2 rounded-lg border transition-colors cursor-pointer ${
                  isInCompare
                    ? 'bg-[#C9A45C]/15 border-[#C9A45C] text-[#C9A45C]'
                    : 'border-white/10 text-[#A3AAB8] hover:text-[#F2F3F5] hover:border-white/25'
                }`}
              >
                <GitCompare className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => toggleInterest(product.id)}
                title="Adicionar à lista de interesse"
                aria-label="Tenho interesse"
                className={`p-2 rounded-lg border transition-colors cursor-pointer ${
                  isInInterest
                    ? 'bg-[#C9A45C]/15 border-[#C9A45C] text-[#C9A45C]'
                    : 'border-white/10 text-[#A3AAB8] hover:text-[#F2F3F5] hover:border-white/25'
                }`}
              >
                <Heart className={`w-4 h-4 ${isInInterest ? 'fill-current' : ''}`} />
              </button>
            </div>
          </div>
        </div>
      </article>
    );
  };

  return (
    <div className="min-h-screen bg-[#0B0C0E] text-[#F2F3F5] flex flex-col">
      {/* 3-Zone Top Bar Contract */}
      <header className="sticky top-0 z-40 bg-[#0B0C0E]/95 backdrop-blur border-b border-white/10">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-8">
          {/* Zone 1: Brand Mark */}
          <BrandMark
            logoDataUrl={settings.logoDataUrl}
            storeName={settings.storeName}
            onClick={() => {
              onSelectProduct(null);
              setSection('home');
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
          />

          {/* Zone 2: 5 concise single-line nav links */}
          <nav className="hidden md:flex items-center gap-6 text-sm font-medium text-[#C4C9D4]">
            <button
              type="button"
              onClick={() => {
                onSelectProduct(null);
                setSection('home');
              }}
              className={`hover:text-[#F2F3F5] transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                section === 'home' && !selectedProduct ? 'text-[#C9A45C]' : ''
              }`}
            >
              Início
            </button>
            <button
              type="button"
              onClick={() => {
                onSelectProduct(null);
                setSection('catalog');
              }}
              className={`hover:text-[#F2F3F5] transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                section === 'catalog' && !selectedProduct ? 'text-[#C9A45C]' : ''
              }`}
            >
              Catálogo
            </button>
            <button
              type="button"
              onClick={() => {
                onSelectProduct(null);
                setSection('showroom');
              }}
              className={`hover:text-[#F2F3F5] transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                section === 'showroom' && !selectedProduct ? 'text-[#C9A45C]' : ''
              }`}
            >
              Showroom
            </button>
            <button
              type="button"
              onClick={() => setCompareModalOpen(true)}
              className="hover:text-[#F2F3F5] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Comparar ({compareIds.length})
            </button>
            <button
              type="button"
              onClick={onGoAdmin}
              className="hover:text-[#F2F3F5] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Admin
            </button>
          </nav>

          {/* Zone 3: Primary Action */}
          <div className="flex items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={() => setInterestDrawerOpen(true)}
              className="inline-flex items-center gap-2 px-4 py-2 bg-[#C9A45C] hover:bg-[#D8B672] text-[#0B0C0E] text-xs font-semibold rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Heart className="w-3.5 h-3.5" />
              Interesses ({interestIds.length})
            </button>
            <button
              type="button"
              onClick={() => setMobileMenuOpen((v) => !v)}
              aria-label="Menu"
              className="md:hidden p-2 text-[#C4C9D4] hover:text-[#F2F3F5] cursor-pointer"
            >
              {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </button>
          </div>
        </div>

        {/* Mobile Nav Menu */}
        {mobileMenuOpen && (
          <div className="md:hidden border-t border-white/10 bg-[#14161A] px-4 py-4 space-y-2">
            <button
              type="button"
              onClick={() => {
                onSelectProduct(null);
                setSection('home');
                setMobileMenuOpen(false);
              }}
              className="block w-full text-left py-2 text-sm text-[#F2F3F5]"
            >
              Início
            </button>
            <button
              type="button"
              onClick={() => {
                onSelectProduct(null);
                setSection('catalog');
                setMobileMenuOpen(false);
              }}
              className="block w-full text-left py-2 text-sm text-[#F2F3F5]"
            >
              Catálogo Completo
            </button>
            <button
              type="button"
              onClick={() => {
                onSelectProduct(null);
                setSection('showroom');
                setMobileMenuOpen(false);
              }}
              className="block w-full text-left py-2 text-sm text-[#F2F3F5]"
            >
              Showroom
            </button>
            <button
              type="button"
              onClick={() => {
                setCompareModalOpen(true);
                setMobileMenuOpen(false);
              }}
              className="block w-full text-left py-2 text-sm text-[#F2F3F5]"
            >
              Comparar ({compareIds.length})
            </button>
            <button
              type="button"
              onClick={() => {
                setMobileMenuOpen(false);
                onGoAdmin();
              }}
              className="block w-full text-left py-2 text-sm text-[#C9A45C] font-semibold"
            >
              Área Administrativa
            </button>
          </div>
        )}
      </header>

      {/* Main Content */}
      <main className="flex-1">
        {selectedProduct ? (
          <ProductDetailView
            product={selectedProduct}
            relatedProducts={products
              .filter(
                (p) =>
                  p.id !== selectedProduct.id &&
                  p.status !== 'Vendido' &&
                  (p.categoryId === selectedProduct.categoryId || p.brand === selectedProduct.brand)
              )
              .slice(0, 4)}
            settings={settings}
            isInInterest={interestIds.includes(selectedProduct.id)}
            isInCompare={compareIds.includes(selectedProduct.id)}
            onBack={() => onSelectProduct(null)}
            onSelectProduct={(id) => onSelectProduct(id)}
            onToggleInterest={toggleInterest}
            onToggleCompare={toggleCompare}
          />
        ) : section === 'home' ? (
          <div>
            {/* Institutional Hero Banner */}
            <section className="relative overflow-hidden border-b border-white/10">
              <div className="absolute inset-0">
                <img
                  src={HERO_WORKSHOP_IMG}
                  alt="JM Drums ABC — Baterias Acústicas e Percussão"
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover opacity-55"
                />
                <div className="absolute inset-0 bg-gradient-to-r from-[#0B0C0E] via-[#0B0C0E]/85 to-[#0B0C0E]/40" />
              </div>

              <div className="relative max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16 sm:py-24">
                <div className="max-w-2xl space-y-6">
                  <p className="text-sm font-medium text-[#C9A45C]">
                    {settings.storeName} · Catálogo Digital
                  </p>
                  <h1 className="font-display text-3xl sm:text-5xl font-bold text-[#F2F3F5] leading-tight text-balance">
                    Sua próxima bateria está aqui.
                  </h1>
                  <p className="text-base sm:text-lg text-[#C4C9D4] leading-relaxed">
                    {settings.slogan}
                  </p>
                  <p className="text-xs sm:text-sm text-[#8D95A5]">
                    Novas · Seminovas · Vintage · Raridades · Caixas · Pratos · Ferragens
                  </p>

                  {/* Search Input */}
                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      setSection('catalog');
                    }}
                    className="flex flex-col sm:flex-row gap-3 pt-2"
                  >
                    <div className="relative flex-1">
                      <Search className="w-4 h-4 text-[#8D95A5] absolute left-3.5 top-1/2 -translate-y-1/2" />
                      <input
                        type="text"
                        value={searchTerm}
                        onChange={(e) => setSearchTerm(e.target.value)}
                        placeholder="Pesquisar marca, modelo, SKU ou instrumento..."
                        className="w-full pl-10 pr-4 py-3 bg-[#14161A]/95 border border-white/15 rounded-lg text-sm text-[#F2F3F5] placeholder:text-[#8D95A5] focus:outline-none focus:border-[#C9A45C]"
                      />
                    </div>
                    <button
                      type="submit"
                      className="px-6 py-3 bg-[#C9A45C] hover:bg-[#D8B672] text-[#0B0C0E] text-sm font-semibold rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      Explorar Catálogo
                    </button>
                  </form>
                </div>
              </div>
            </section>

            {/* Category Navigation */}
            <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-14 space-y-6">
              <div className="flex items-end justify-between gap-4">
                <div>
                  <h2 className="font-display text-2xl font-bold text-[#F2F3F5]">
                    Explore nossas categorias
                  </h2>
                  <p className="text-sm text-[#8D95A5]">
                    Curadoria especializada por tipo de instrumento e aplicação.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setSection('catalog')}
                  className="text-sm font-medium text-[#C9A45C] hover:text-[#D8B672] inline-flex items-center gap-1 cursor-pointer whitespace-nowrap"
                >
                  Ver tudo <ArrowRight className="w-4 h-4" />
                </button>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
                {activeCategories.map((cat) => {
                  const count = products.filter(
                    (p) => p.categoryId === cat.id && p.status !== 'Vendido'
                  ).length;
                  return (
                    <button
                      key={cat.id}
                      type="button"
                      onClick={() => openCategoryInCatalog(cat.id)}
                      className="p-4 bg-[#14161A] border border-white/10 rounded-xl text-left hover:border-[#C9A45C]/50 transition-colors group cursor-pointer"
                    >
                      <div className="text-sm font-semibold text-[#F2F3F5] group-hover:text-[#C9A45C] transition-colors truncate">
                        {cat.name}
                      </div>
                      <div className="text-xs text-[#8D95A5] mt-1 font-mono-tabular">
                        {count} {count === 1 ? 'item' : 'itens'}
                      </div>
                    </button>
                  );
                })}
              </div>
            </section>

            {/* Featured / Offers / Vintage / New Arrivals (only real registered products) */}
            <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pb-16 space-y-14">
              {loading ? (
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
                  {[1, 2, 3].map((n) => (
                    <div key={n} className="h-80 bg-[#14161A] border border-white/10 rounded-xl animate-pulse" />
                  ))}
                </div>
              ) : products.length === 0 ? (
                <div className="bg-[#14161A] border border-white/10 rounded-xl p-8 sm:p-12 grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
                  <div className="lg:col-span-7 space-y-4">
                    <h2 className="font-display text-2xl font-bold text-[#F2F3F5]">
                      Catálogo em atualização com estoque real
                    </h2>
                    <p className="text-sm sm:text-base text-[#A3AAB8] leading-relaxed">
                      A {settings.storeName} exibe exclusivamente instrumentos reais disponíveis ou em curadoria no showroom. Novos kits acústicos, caixas, pratos e raridades estão sendo cadastrados pela equipe.
                    </p>
                    <div className="flex flex-wrap gap-3 pt-2">
                      <a
                        href={buildWhatsAppUrl(
                          settings.whatsappNumber,
                          `Olá! Gostaria de saber quais baterias e instrumentos estão disponíveis no showroom da ${settings.storeName}.`
                        )}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-2 px-5 py-2.5 bg-[#C9A45C] text-[#0B0C0E] text-sm font-semibold rounded-lg hover:bg-[#D8B672] transition-colors"
                      >
                        <MessageCircle className="w-4 h-4" />
                        Consultar disponibilidade no WhatsApp
                      </a>
                      <button
                        type="button"
                        onClick={onGoAdmin}
                        className="inline-flex items-center gap-2 px-5 py-2.5 bg-[#1C1F24] border border-white/10 text-[#F2F3F5] text-sm font-medium rounded-lg hover:border-[#C9A45C] transition-colors cursor-pointer"
                      >
                        Acessar Painel Administrativo
                      </button>
                    </div>
                  </div>
                  <div className="lg:col-span-5 grid grid-cols-2 gap-3">
                    <div className="aspect-[4/3] rounded-lg overflow-hidden border border-white/10">
                      <img
                        src={VINTAGE_BRASS_IMG}
                        alt="Detalhes de ferragens e caixas"
                        referrerPolicy="no-referrer"
                        className="w-full h-full object-cover"
                      />
                    </div>
                    <div className="aspect-[4/3] rounded-lg overflow-hidden border border-white/10">
                      <img
                        src={CYMBAL_BRONZE_IMG}
                        alt="Pratos em bronze B20"
                        referrerPolicy="no-referrer"
                        className="w-full h-full object-cover"
                      />
                    </div>
                  </div>
                </div>
              ) : (
                <>
                  {featuredProducts.length > 0 && (
                    <div className="space-y-6">
                      <div className="flex items-end justify-between">
                        <div>
                          <h2 className="font-display text-2xl font-bold text-[#F2F3F5]">
                            Instrumentos em Destaque
                          </h2>
                          <p className="text-sm text-[#8D95A5]">
                            Selecionados pela curadoria técnica da {settings.storeName}.
                          </p>
                        </div>
                      </div>
                      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
                        {featuredProducts.map(renderProductCard)}
                      </div>
                    </div>
                  )}

                  {promoProducts.length > 0 && (
                    <div className="space-y-6">
                      <div className="flex items-end justify-between">
                        <div>
                          <h2 className="font-display text-2xl font-bold text-[#F2F3F5]">
                            Ofertas Especiais
                          </h2>
                          <p className="text-sm text-[#8D95A5]">
                            Condições promocionais vigentes por tempo limitado.
                          </p>
                        </div>
                      </div>
                      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
                        {promoProducts.map(renderProductCard)}
                      </div>
                    </div>
                  )}

                  {vintageProducts.length > 0 && (
                    <div className="space-y-6">
                      <div className="flex items-end justify-between">
                        <div>
                          <h2 className="font-display text-2xl font-bold text-[#F2F3F5]">
                            Vintage &amp; Raridades
                          </h2>
                          <p className="text-sm text-[#8D95A5]">
                            Peças históricas e colecionáveis revisadas.
                          </p>
                        </div>
                      </div>
                      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
                        {vintageProducts.map(renderProductCard)}
                      </div>
                    </div>
                  )}

                  {(newArrivalProducts.length > 0 || (featuredProducts.length === 0 && promoProducts.length === 0)) && (
                    <div className="space-y-6">
                      <div className="flex items-end justify-between">
                        <div>
                          <h2 className="font-display text-2xl font-bold text-[#F2F3F5]">
                            Recém-chegados ao Showroom
                          </h2>
                          <p className="text-sm text-[#8D95A5]">
                            Últimos instrumentos cadastrados no catálogo.
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() => setSection('catalog')}
                          className="text-sm font-medium text-[#C9A45C] hover:text-[#D8B672] cursor-pointer"
                        >
                          Ver catálogo completo
                        </button>
                      </div>
                      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
                        {(newArrivalProducts.length > 0 ? newArrivalProducts : products.slice(0, 6)).map(
                          renderProductCard
                        )}
                      </div>
                    </div>
                  )}
                </>
              )}
            </section>

            {/* Showroom Presentation */}
            <section className="border-t border-white/10 bg-[#101216]">
              <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16 grid grid-cols-1 lg:grid-cols-12 gap-10 items-stretch">
                <div className="lg:col-span-6 rounded-xl overflow-hidden border border-white/10 min-h-[280px]">
                  <img
                    src={SHOWROOM_ROOM_IMG}
                    alt="Showroom JM Drums ABC"
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover"
                  />
                </div>
                <div className="lg:col-span-6 flex flex-col justify-center space-y-5">
                  <div className="text-xs font-medium text-[#C9A45C]">Estrutura Especializada</div>
                  <h2 className="font-display text-2xl sm:text-3xl font-bold text-[#F2F3F5]">
                    Conheça nossas 6 salas de showroom
                  </h2>
                  <p className="text-sm sm:text-base text-[#A3AAB8] leading-relaxed">
                    {settings.showroomIntro}
                  </p>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs text-[#C4C9D4]">
                    {(settings.showroomRooms || []).slice(0, 6).map((room, i) => (
                      <div key={i} className="p-3 bg-[#14161A] border border-white/10 rounded-lg">
                        {room}
                      </div>
                    ))}
                  </div>
                  <div className="flex flex-wrap items-center gap-4 pt-2">
                    <a
                      href={buildWhatsAppUrl(
                        settings.whatsappNumber,
                        `Olá! Gostaria de agendar uma visita ao showroom da ${settings.storeName}.`
                      )}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-2 px-5 py-2.5 bg-[#C9A45C] text-[#0B0C0E] text-sm font-semibold rounded-lg hover:bg-[#D8B672] transition-colors"
                    >
                      <MessageCircle className="w-4 h-4" />
                      Agendar visita pelo WhatsApp
                    </a>
                    <span className="inline-flex items-center gap-1.5 text-xs text-[#8D95A5]">
                      <MapPin className="w-3.5 h-3.5 text-[#C9A45C]" />
                      {settings.cityState}
                    </span>
                  </div>
                </div>
              </div>
            </section>
          </div>
        ) : section === 'showroom' ? (
          <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 space-y-10">
            <div className="space-y-3 max-w-3xl">
              <h1 className="font-display text-3xl font-bold text-[#F2F3F5]">
                Showroom {settings.storeName}
              </h1>
              <p className="text-base text-[#A3AAB8] leading-relaxed">{settings.showroomIntro}</p>
            </div>
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-stretch">
              <div className="lg:col-span-7 rounded-xl overflow-hidden border border-white/10">
                <img
                  src={SHOWROOM_ROOM_IMG}
                  alt="Showroom JM Drums ABC"
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover"
                />
              </div>
              <div className="lg:col-span-5 bg-[#14161A] border border-white/10 rounded-xl p-6 space-y-5">
                <h2 className="font-display text-lg font-semibold text-[#F2F3F5]">
                  Localização e Atendimento
                </h2>
                <div className="space-y-3 text-sm text-[#C4C9D4]">
                  <div>
                    <div className="text-xs text-[#8D95A5]">Endereço</div>
                    <div>{settings.address}</div>
                    <div className="text-xs text-[#A3AAB8]">{settings.cityState}</div>
                  </div>
                  <div>
                    <div className="text-xs text-[#8D95A5]">Horário de atendimento</div>
                    <div>{settings.businessHours}</div>
                  </div>
                  <div>
                    <div className="text-xs text-[#8D95A5]">Instagram oficial</div>
                    <div>{settings.instagramHandle}</div>
                  </div>
                </div>
                <a
                  href={buildWhatsAppUrl(
                    settings.whatsappNumber,
                    `Olá! Quero agendar um horário no showroom da ${settings.storeName}.`
                  )}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="w-full inline-flex items-center justify-center gap-2 px-5 py-3 bg-[#C9A45C] text-[#0B0C0E] text-sm font-semibold rounded-lg hover:bg-[#D8B672] transition-colors"
                >
                  <MessageCircle className="w-4 h-4" />
                  Agendar visita no WhatsApp
                </a>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {(settings.showroomRooms || []).map((room, idx) => (
                <div key={idx} className="p-5 bg-[#14161A] border border-white/10 rounded-xl space-y-1">
                  <div className="text-xs font-mono-tabular text-[#C9A45C]">Ambiente 0{idx + 1}</div>
                  <div className="text-sm font-semibold text-[#F2F3F5]">{room}</div>
                </div>
              ))}
            </div>
          </section>
        ) : (
          /* Catalog View with Search & Multi-Filters */
          <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-8">
            <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 border-b border-white/10 pb-6">
              <div>
                <h1 className="font-display text-2xl sm:text-3xl font-bold text-[#F2F3F5]">
                  Catálogo de Instrumentos
                </h1>
                <p className="text-sm text-[#8D95A5] font-mono-tabular">
                  {filteredProducts.length} {filteredProducts.length === 1 ? 'produto encontrado' : 'produtos encontrados'}
                </p>
              </div>

              <div className="relative w-full md:w-80">
                <Search className="w-4 h-4 text-[#8D95A5] absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  placeholder="Buscar marca, modelo, SKU..."
                  className="w-full pl-10 pr-4 py-2.5 bg-[#14161A] border border-white/15 rounded-lg text-sm text-[#F2F3F5] placeholder:text-[#8D95A5] focus:outline-none focus:border-[#C9A45C]"
                />
              </div>
            </div>

            {/* Filter Bar */}
            <div className="bg-[#14161A] border border-white/10 rounded-xl p-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-3">
              <div>
                <label className="block text-xs text-[#8D95A5] mb-1">Categoria</label>
                <select
                  value={selectedCategoryId}
                  onChange={(e) => {
                    setSelectedCategoryId(e.target.value);
                    setSelectedSubcategory('all');
                  }}
                  className="w-full px-3 py-2 bg-[#0B0C0E] border border-white/15 rounded-lg text-xs text-[#F2F3F5]"
                >
                  <option value="all">Todas as categorias</option>
                  {activeCategories.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs text-[#8D95A5] mb-1">Subcategoria</label>
                <select
                  value={selectedSubcategory}
                  onChange={(e) => setSelectedSubcategory(e.target.value)}
                  disabled={!selectedCategoryObj}
                  className="w-full px-3 py-2 bg-[#0B0C0E] border border-white/15 rounded-lg text-xs text-[#F2F3F5] disabled:opacity-50"
                >
                  <option value="all">Todas</option>
                  {selectedCategoryObj?.subcategories.map((sub) => (
                    <option key={sub} value={sub}>
                      {sub}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs text-[#8D95A5] mb-1">Marca / Fabricante</label>
                <select
                  value={selectedManufacturer}
                  onChange={(e) => setSelectedManufacturer(e.target.value)}
                  className="w-full px-3 py-2 bg-[#0B0C0E] border border-white/15 rounded-lg text-xs text-[#F2F3F5]"
                >
                  <option value="all">Todas as marcas</option>
                  {Array.from(
                    new Set([
                      ...manufacturers.map((m) => m.name),
                      ...products.map((p) => p.brand).filter(Boolean),
                    ])
                  )
                    .sort((a, b) => a.localeCompare(b, 'pt-BR'))
                    .map((brand) => (
                      <option key={brand} value={brand}>
                        {brand}
                      </option>
                    ))}
                </select>
              </div>

              <div>
                <label className="block text-xs text-[#8D95A5] mb-1">Condição</label>
                <select
                  value={selectedCondition}
                  onChange={(e) => setSelectedCondition(e.target.value)}
                  className="w-full px-3 py-2 bg-[#0B0C0E] border border-white/15 rounded-lg text-xs text-[#F2F3F5]"
                >
                  <option value="all">Todas</option>
                  {PRODUCT_CONDITIONS.map((cond) => (
                    <option key={cond} value={cond}>
                      {cond}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs text-[#8D95A5] mb-1">Disponibilidade</label>
                <select
                  value={availabilityFilter}
                  onChange={(e) =>
                    setAvailabilityFilter(e.target.value as 'all_active' | 'available_only' | 'promo_only')
                  }
                  className="w-full px-3 py-2 bg-[#0B0C0E] border border-white/15 rounded-lg text-xs text-[#F2F3F5]"
                >
                  <option value="all_active">Todos publicados</option>
                  <option value="available_only">Somente disponíveis</option>
                  <option value="promo_only">Em promoção</option>
                </select>
              </div>

              <div>
                <label className="block text-xs text-[#8D95A5] mb-1">Ordenar por</label>
                <select
                  value={sortKey}
                  onChange={(e) => setSortKey(e.target.value as SortKey)}
                  className="w-full px-3 py-2 bg-[#0B0C0E] border border-white/15 rounded-lg text-xs text-[#F2F3F5]"
                >
                  <option value="recent">Mais recentes</option>
                  <option value="price_asc">Menor preço</option>
                  <option value="price_desc">Maior preço</option>
                  <option value="brand_asc">Marca (A–Z)</option>
                </select>
              </div>
            </div>

            {/* Product Grid */}
            {loading ? (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
                {[1, 2, 3, 4, 5, 6].map((n) => (
                  <div key={n} className="h-80 bg-[#14161A] border border-white/10 rounded-xl animate-pulse" />
                ))}
              </div>
            ) : filteredProducts.length === 0 ? (
              <div className="bg-[#14161A] border border-white/10 rounded-xl p-10 text-center space-y-4">
                <SlidersHorizontal className="w-8 h-8 text-[#C9A45C] mx-auto" />
                <div className="space-y-1">
                  <h2 className="font-display text-lg font-semibold text-[#F2F3F5]">
                    Nenhum instrumento encontrado para os filtros selecionados
                  </h2>
                  <p className="text-sm text-[#8D95A5]">
                    {products.length === 0
                      ? 'Ainda não há produtos publicados no catálogo.'
                      : 'Tente limpar a busca ou selecionar outra categoria.'}
                  </p>
                </div>
                {(searchTerm || selectedCategoryId !== 'all' || selectedCondition !== 'all' || selectedManufacturer !== 'all') && (
                  <button
                    type="button"
                    onClick={() => {
                      setSearchTerm('');
                      setSelectedCategoryId('all');
                      setSelectedSubcategory('all');
                      setSelectedManufacturer('all');
                      setSelectedCondition('all');
                      setAvailabilityFilter('all_active');
                    }}
                    className="px-4 py-2 bg-[#1C1F24] border border-white/15 rounded-lg text-xs font-semibold text-[#F2F3F5] hover:border-[#C9A45C] cursor-pointer"
                  >
                    Limpar filtros
                  </button>
                )}
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
                {filteredProducts.map(renderProductCard)}
              </div>
            )}
          </section>
        )}
      </main>

      {/* Footer */}
      <footer className="border-t border-white/10 bg-[#08090B]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 grid grid-cols-1 md:grid-cols-3 gap-8 items-start">
          <div className="space-y-2">
            <div className="font-display text-base font-bold text-[#F2F3F5]">{settings.storeName}</div>
            <p className="text-xs text-[#8D95A5] leading-relaxed">{settings.slogan}</p>
            <p className="text-xs text-[#8D95A5]">{settings.cityState}</p>
          </div>

          <div className="space-y-2 text-xs text-[#A3AAB8]">
            <div className="font-semibold text-[#F2F3F5]">Canais Oficiais</div>
            <div className="flex flex-col gap-1.5">
              <a
                href={buildWhatsAppUrl(settings.whatsappNumber, `Olá ${settings.storeName}!`)}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-2 hover:text-[#C9A45C]"
              >
                <MessageCircle className="w-3.5 h-3.5 text-[#C9A45C]" />
                WhatsApp Comercial
              </a>
              <a
                href={`https://instagram.com/${(settings.instagramHandle || '@jmdrumsabc').replace('@', '')}`}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-2 hover:text-[#C9A45C]"
              >
                <Instagram className="w-3.5 h-3.5 text-[#C9A45C]" />
                {settings.instagramHandle || '@jmdrumsabc'}
              </a>
            </div>
          </div>

          <div className="space-y-2 text-xs text-[#A3AAB8] md:text-right">
            <div className="font-semibold text-[#F2F3F5]">Sistema</div>
            <div className="flex flex-col md:items-end gap-1.5">
              <button
                type="button"
                onClick={onGoAdmin}
                className="text-[#C9A45C] hover:underline cursor-pointer"
              >
                Acesso Administrativo
              </button>
              <span className="text-[#8D95A5]">
                © {new Date().getFullYear()} {settings.storeName}
              </span>
            </div>
          </div>
        </div>
      </footer>

      {/* Drawers */}
      <InterestDrawer
        open={interestDrawerOpen}
        onClose={() => setInterestDrawerOpen(false)}
        items={interestProducts}
        settings={settings}
        onRemove={(id) => toggleInterest(id)}
        onClear={() => {
          setInterestIds([]);
          try {
            localStorage.removeItem('jm_interest_ids');
          } catch {
            // ignore
          }
        }}
        onSelectProduct={(id) => onSelectProduct(id)}
      />

      <CompareModal
        open={compareModalOpen}
        onClose={() => setCompareModalOpen(false)}
        items={compareProducts}
        onRemove={(id) => toggleCompare(id)}
        onSelectProduct={(id) => onSelectProduct(id)}
      />
    </div>
  );
};
