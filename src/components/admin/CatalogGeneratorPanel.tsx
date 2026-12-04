import React, { useMemo, useState } from 'react';
import { jsPDF } from 'jspdf';
import { Download, FileText, Image as ImageIcon } from 'lucide-react';
import { formatBRL, isPromoActive } from '../../constants/initialData';
import { getMediaAsset } from '../../services/catalogService';
import type { Category, PublicProduct, StoreSettings } from '../../types/catalog';

interface CatalogGeneratorPanelProps {
  products: PublicProduct[];
  categories: Category[];
  settings: StoreSettings;
}

type CatalogScope = 'all' | 'category' | 'brand' | 'offers' | 'vintage' | 'manual';
type OutputKind = 'pdf_catalog' | 'pdf_spec' | 'pdf_quote' | 'ig_feed' | 'ig_story' | 'ig_carousel';

export const CatalogGeneratorPanel: React.FC<CatalogGeneratorPanelProps> = ({
  products,
  categories,
  settings,
}) => {
  const [scope, setScope] = useState<CatalogScope>('all');
  const [selectedCat, setSelectedCat] = useState<string>(categories[0]?.id || '');
  const [selectedBrand, setSelectedBrand] = useState<string>('');
  const [manualIds, setManualIds] = useState<string[]>([]);
  const [quoteClientName, setQuoteClientName] = useState('');
  const [quoteValidity, setQuoteValidity] = useState('7 dias');
  const [generating, setGenerating] = useState(false);
  const [statusMsg, setStatusMsg] = useState('');

  const availableBrands = useMemo(
    () =>
      Array.from(new Set(products.map((p) => p.brand).filter(Boolean))).sort((a, b) =>
        a.localeCompare(b, 'pt-BR')
      ),
    [products]
  );

  const selectedProducts = useMemo(() => {
    const active = products.filter((p) => p.status !== 'Vendido');
    const targetCat = selectedCat || categories[0]?.id || '';
    if (scope === 'category') return active.filter((p) => p.categoryId === targetCat);
    if (scope === 'brand') return active.filter((p) => p.brand === (selectedBrand || availableBrands[0]));
    if (scope === 'offers')
      return active.filter((p) => isPromoActive(p.promoPrice, p.promoStart, p.promoEnd));
    if (scope === 'vintage')
      return active.filter(
        (p) => p.isVintage || p.condition === 'Vintage' || p.categoryId === 'vintage-raridades'
      );
    if (scope === 'manual') return products.filter((p) => manualIds.includes(p.id));
    return active;
  }, [products, scope, selectedCat, selectedBrand, availableBrands, manualIds]);

  const loadImageAsElement = (src: string): Promise<HTMLImageElement | null> =>
    new Promise((resolve) => {
      if (!src) {
        resolve(null);
        return;
      }
      const img = new Image();
      img.crossOrigin = 'anonymous';
      img.onload = () => resolve(img);
      img.onerror = () => resolve(null);
      img.src = src;
    });

  const getProductBestImage = async (p: PublicProduct): Promise<string> => {
    if (p.imageIds?.[0]) {
      try {
        const asset = await getMediaAsset(p.imageIds[0]);
        if (asset?.processedDataUrl) return asset.processedDataUrl;
      } catch {
        // fallback to thumbnail
      }
    }
    return p.thumbnailUrl || '';
  };

  const generatePDF = async (kind: 'pdf_catalog' | 'pdf_spec' | 'pdf_quote') => {
    if (selectedProducts.length === 0) {
      setStatusMsg('Selecione ao menos um produto para gerar o PDF.');
      return;
    }
    setGenerating(true);
    setStatusMsg('Gerando documento PDF...');
    try {
      const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
      const pageW = doc.internal.pageSize.getWidth();
      const pageH = doc.internal.pageSize.getHeight();

      const drawHeader = async (subtitle: string) => {
        doc.setFillColor(11, 12, 14);
        doc.rect(0, 0, pageW, 34, 'F');
        doc.setFillColor(201, 164, 92);
        doc.rect(0, 34, pageW, 0.8, 'F');

        let textX = 14;
        if (settings.logoDataUrl) {
          const logoImg = await loadImageAsElement(settings.logoDataUrl);
          if (logoImg) {
            doc.addImage(logoImg, 'PNG', 14, 6, 22, 22);
            textX = 40;
          }
        }
        doc.setTextColor(242, 243, 245);
        doc.setFontSize(15);
        doc.text(settings.storeName || 'JM Drums ABC', textX, 15);
        doc.setFontSize(9);
        doc.setTextColor(201, 164, 92);
        doc.text(subtitle, textX, 22);
        doc.setTextColor(163, 170, 184);
        doc.setFontSize(8);
        doc.text(settings.slogan || '', textX, 28);
      };

      const subtitleMap = {
        pdf_catalog:
          scope === 'offers'
            ? 'Catálogo de Ofertas Especiais'
            : scope === 'vintage'
            ? 'Catálogo Vintage & Raridades'
            : 'Catálogo Comercial Oficial',
        pdf_spec: 'Ficha Técnica Individual',
        pdf_quote: `Orçamento Comercial${quoteClientName ? ` — ${quoteClientName}` : ''}`,
      };

      await drawHeader(subtitleMap[kind]);

      let y = 44;
      if (kind === 'pdf_quote') {
        doc.setTextColor(40, 40, 40);
        doc.setFontSize(10);
        doc.text(`Cliente: ${quoteClientName || 'A/C'}`, 14, y);
        doc.text(`Validade: ${quoteValidity}`, pageW - 55, y);
        y += 8;
      }

      const itemsToPrint = kind === 'pdf_spec' ? [selectedProducts[0]] : selectedProducts;
      let quoteTotal = 0;

      for (const item of itemsToPrint) {
        if (y > pageH - 58) {
          doc.addPage();
          await drawHeader(subtitleMap[kind]);
          y = 44;
        }

        const promo = isPromoActive(item.promoPrice, item.promoStart, item.promoEnd);
        const price = promo && item.promoPrice ? item.promoPrice : item.salePrice;
        quoteTotal += price;

        const imgSrc = await getProductBestImage(item);
        const imgEl = await loadImageAsElement(imgSrc);

        doc.setDrawColor(225, 225, 228);
        doc.roundedRect(14, y, pageW - 28, kind === 'pdf_spec' ? 95 : 44, 2, 2);

        if (imgEl) {
          doc.addImage(imgEl, 'JPEG', 17, y + 3, 44, 38);
        } else {
          doc.setFillColor(24, 27, 32);
          doc.rect(17, y + 3, 44, 38, 'F');
        }

        const infoX = 66;
        doc.setTextColor(20, 22, 26);
        doc.setFontSize(11);
        doc.text(`${item.brand} ${item.model}`, infoX, y + 9);

        doc.setFontSize(8.5);
        doc.setTextColor(100, 105, 115);
        doc.text(`SKU: ${item.sku} · ${item.categoryName} · Condição: ${item.condition} · ${item.status}`, infoX, y + 15);

        doc.setFontSize(11);
        doc.setTextColor(150, 112, 42);
        doc.text(price > 0 ? formatBRL(price) : 'Sob consulta', infoX, y + 22);

        if (item.commercialDescription) {
          doc.setFontSize(8);
          doc.setTextColor(60, 65, 75);
          const lines = doc.splitTextToSize(item.commercialDescription, pageW - infoX - 18) as string[];
          doc.text(lines.slice(0, kind === 'pdf_spec' ? 8 : 3), infoX, y + 28);
        }

        if (kind === 'pdf_spec') {
          y += 50;
          doc.setFontSize(9.5);
          doc.setTextColor(20, 22, 26);
          doc.text('Especificações Técnicas:', 18, y);
          y += 6;
          doc.setFontSize(8.5);
          doc.setTextColor(60, 65, 75);
          const specs = [
            item.series ? `Série: ${item.series}` : '',
            item.year ? `Ano: ${item.year}` : '',
            item.originCountry ? `Origem: ${item.originCountry}` : '',
            item.material ? `Material: ${item.material}` : '',
            item.finish ? `Acabamento: ${item.finish}` : '',
            item.includedItems ? `Incluso: ${item.includedItems}` : '',
          ].filter(Boolean);
          for (const line of specs) {
            doc.text(`• ${line}`, 18, y);
            y += 5;
          }
          y += 10;
        } else {
          y += 49;
        }
      }

      if (kind === 'pdf_quote') {
        doc.setFontSize(12);
        doc.setTextColor(20, 22, 26);
        doc.text(`Total do Orçamento: ${formatBRL(quoteTotal)}`, 14, Math.min(pageH - 22, y + 6));
      }

      // Footer
      doc.setFontSize(8);
      doc.setTextColor(120, 125, 135);
      doc.text(
        `${settings.storeName} · ${settings.instagramHandle} · WhatsApp: ${settings.whatsappNumber}`,
        14,
        pageH - 8
      );

      doc.save(`${kind}_${Date.now()}.pdf`);
      setStatusMsg('PDF gerado e baixado com sucesso.');
    } catch (err) {
      setStatusMsg(err instanceof Error ? err.message : 'Erro ao gerar PDF.');
    } finally {
      setGenerating(false);
    }
  };

  const generateSocialArt = async (kind: 'ig_feed' | 'ig_story' | 'ig_carousel') => {
    if (selectedProducts.length === 0) {
      setStatusMsg('Selecione ao menos um produto para gerar a arte.');
      return;
    }
    setGenerating(true);
    setStatusMsg('Gerando arte com fotografia real do instrumento...');
    try {
      const itemsToRender = kind === 'ig_carousel' ? selectedProducts.slice(0, 5) : [selectedProducts[0]];
      const w = 1080;
      const h = kind === 'ig_story' ? 1920 : 1080;

      for (let i = 0; i < itemsToRender.length; i++) {
        const item = itemsToRender[i];
        const canvas = document.createElement('canvas');
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext('2d');
        if (!ctx) continue;

        // Obsidian & Graphite backdrop
        ctx.fillStyle = '#0B0C0E';
        ctx.fillRect(0, 0, w, h);

        // Subtle gold border frame
        ctx.strokeStyle = '#C9A45C';
        ctx.lineWidth = 4;
        ctx.strokeRect(28, 28, w - 56, h - 56);

        // Logo or store title
        let headerY = 92;
        if (settings.logoDataUrl) {
          const logo = await loadImageAsElement(settings.logoDataUrl);
          if (logo) {
            const lh = 76;
            const lw = Math.min(340, (logo.width / logo.height) * lh);
            ctx.drawImage(logo, (w - lw) / 2, 54, lw, lh);
            headerY = 160;
          }
        } else {
          ctx.fillStyle = '#F2F3F5';
          ctx.font = 'bold 42px Outfit, sans-serif';
          ctx.textAlign = 'center';
          ctx.fillText(settings.storeName.toUpperCase(), w / 2, 102);
        }

        // Product Real Photo
        const imgSrc = await getProductBestImage(item);
        const imgEl = await loadImageAsElement(imgSrc);
        const photoBoxY = headerY + 20;
        const photoBoxH = kind === 'ig_story' ? 920 : 540;
        const photoBoxW = w - 120;

        ctx.fillStyle = '#14161A';
        ctx.fillRect(60, photoBoxY, photoBoxW, photoBoxH);

        if (imgEl) {
          const scale = Math.min(photoBoxW / imgEl.width, photoBoxH / imgEl.height);
          const dw = imgEl.width * scale;
          const dh = imgEl.height * scale;
          ctx.drawImage(imgEl, 60 + (photoBoxW - dw) / 2, photoBoxY + (photoBoxH - dh) / 2, dw, dh);
        }

        // Product Info
        ctx.textAlign = 'center';
        const infoTop = photoBoxY + photoBoxH + 64;
        ctx.fillStyle = '#C9A45C';
        ctx.font = '600 28px Plus Jakarta Sans, sans-serif';
        ctx.fillText(`${item.brand.toUpperCase()} · ${item.categoryName.toUpperCase()}`, w / 2, infoTop);

        ctx.fillStyle = '#F2F3F5';
        ctx.font = 'bold 46px Outfit, sans-serif';
        ctx.fillText(item.model.slice(0, 34), w / 2, infoTop + 62);

        const promo = isPromoActive(item.promoPrice, item.promoStart, item.promoEnd);
        const price = promo && item.promoPrice ? item.promoPrice : item.salePrice;
        ctx.fillStyle = '#C9A45C';
        ctx.font = 'bold 54px JetBrains Mono, monospace';
        ctx.fillText(price > 0 ? formatBRL(price) : 'SOB CONSULTA', w / 2, infoTop + 138);

        // Footer Slogan & Instagram
        ctx.fillStyle = '#A3AAB8';
        ctx.font = '24px Plus Jakarta Sans, sans-serif';
        ctx.fillText(settings.slogan, w / 2, h - 98);
        ctx.fillStyle = '#C9A45C';
        ctx.font = '600 26px Plus Jakarta Sans, sans-serif';
        ctx.fillText(`${settings.instagramHandle} · SKU ${item.sku}`, w / 2, h - 60);

        const link = document.createElement('a');
        link.download = `${kind}_${item.sku}_${i + 1}.png`;
        link.href = canvas.toDataURL('image/png');
        link.click();
      }
      setStatusMsg(`${itemsToRender.length} arte(s) PNG gerada(s) com sucesso.`);
    } finally {
      setGenerating(false);
    }
  };

  return (
    <div className="space-y-8">
      <div>
        <h2 className="font-display text-2xl font-bold text-[#F2F3F5]">
          Gerador de Catálogos, Orçamentos e Artes
        </h2>
        <p className="text-sm text-[#8D95A5]">
          Utilize as fotografias reais cadastradas e a identidade visual oficial da {settings.storeName}.
        </p>
      </div>

      {/* Scope Selection */}
      <div className="bg-[#14161A] border border-white/10 rounded-xl p-6 space-y-5">
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div>
            <label className="block text-xs text-[#A3AAB8] mb-1">Escopo do catálogo</label>
            <select
              value={scope}
              onChange={(e) => setScope(e.target.value as CatalogScope)}
              className="w-full px-3 py-2 bg-[#0B0C0E] border border-white/15 rounded-lg text-sm text-[#F2F3F5]"
            >
              <option value="all">Catálogo Completo (Ativos)</option>
              <option value="category">Por Categoria</option>
              <option value="brand">Por Fabricante / Marca</option>
              <option value="offers">Somente Ofertas</option>
              <option value="vintage">Vintage &amp; Raridades</option>
              <option value="manual">Seleção Manual</option>
            </select>
          </div>

          {scope === 'category' && (
            <div>
              <label className="block text-xs text-[#A3AAB8] mb-1">Categoria</label>
              <select
                value={selectedCat}
                onChange={(e) => setSelectedCat(e.target.value)}
                className="w-full px-3 py-2 bg-[#0B0C0E] border border-white/15 rounded-lg text-sm text-[#F2F3F5]"
              >
                {categories.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </div>
          )}

          {scope === 'brand' && (
            <div>
              <label className="block text-xs text-[#A3AAB8] mb-1">Fabricante / Marca</label>
              <select
                value={selectedBrand || availableBrands[0] || ''}
                onChange={(e) => setSelectedBrand(e.target.value)}
                className="w-full px-3 py-2 bg-[#0B0C0E] border border-white/15 rounded-lg text-sm text-[#F2F3F5]"
              >
                {availableBrands.map((b) => (
                  <option key={b} value={b}>
                    {b}
                  </option>
                ))}
              </select>
            </div>
          )}

          <div>
            <label className="block text-xs text-[#A3AAB8] mb-1">Cliente (para Orçamento PDF)</label>
            <input
              type="text"
              value={quoteClientName}
              onChange={(e) => setQuoteClientName(e.target.value)}
              placeholder="Nome do cliente / estúdio"
              className="w-full px-3 py-2 bg-[#0B0C0E] border border-white/15 rounded-lg text-sm text-[#F2F3F5]"
            />
          </div>
          <div>
            <label className="block text-xs text-[#A3AAB8] mb-1">Validade do Orçamento</label>
            <input
              type="text"
              value={quoteValidity}
              onChange={(e) => setQuoteValidity(e.target.value)}
              className="w-full px-3 py-2 bg-[#0B0C0E] border border-white/15 rounded-lg text-sm text-[#F2F3F5]"
            />
          </div>
        </div>

        {scope === 'manual' && (
          <div className="border-t border-white/10 pt-4 space-y-2 max-h-56 overflow-y-auto">
            <div className="text-xs text-[#8D95A5]">Marque os produtos desejados:</div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
              {products.map((p) => (
                <label
                  key={p.id}
                  className="flex items-center gap-2 p-2 bg-[#0B0C0E] border border-white/10 rounded text-xs cursor-pointer"
                >
                  <input
                    type="checkbox"
                    checked={manualIds.includes(p.id)}
                    onChange={(e) =>
                      setManualIds((prev) =>
                        e.target.checked ? [...prev, p.id] : prev.filter((x) => x !== p.id)
                      )
                    }
                    className="accent-[#C9A45C]"
                  />
                  <span className="truncate text-[#F2F3F5]">
                    {p.sku} · {p.brand} {p.model}
                  </span>
                </label>
              ))}
            </div>
          </div>
        )}

        <div className="text-xs text-[#C9A45C] font-mono-tabular">
          {selectedProducts.length} {selectedProducts.length === 1 ? 'produto selecionado' : 'produtos selecionados'} para geração.
        </div>
      </div>

      {/* Actions Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <div className="bg-[#14161A] border border-white/10 rounded-xl p-6 space-y-4">
          <div className="flex items-center gap-2 text-[#C9A45C]">
            <FileText className="w-5 h-5" />
            <h3 className="font-display text-base font-semibold text-[#F2F3F5]">
              Documentos Comerciais em PDF
            </h3>
          </div>
          <div className="space-y-2.5">
            {(
              [
                { k: 'pdf_catalog', label: 'Gerar Catálogo em PDF (Escopo Selecionado)' },
                { k: 'pdf_spec', label: 'Gerar Ficha Técnica Individual (1º item selecionado)' },
                { k: 'pdf_quote', label: 'Gerar Orçamento Comercial em PDF' },
              ] as Array<{ k: OutputKind; label: string }>
            ).map((btn) => (
              <button
                key={btn.k}
                type="button"
                disabled={generating}
                onClick={() => void generatePDF(btn.k as 'pdf_catalog' | 'pdf_spec' | 'pdf_quote')}
                className="w-full flex items-center justify-between px-4 py-3 bg-[#0B0C0E] border border-white/15 rounded-lg text-xs font-semibold text-[#F2F3F5] hover:border-[#C9A45C] disabled:opacity-50 cursor-pointer"
              >
                <span>{btn.label}</span>
                <Download className="w-4 h-4 text-[#C9A45C]" />
              </button>
            ))}
          </div>
        </div>

        <div className="bg-[#14161A] border border-white/10 rounded-xl p-6 space-y-4">
          <div className="flex items-center gap-2 text-[#C9A45C]">
            <ImageIcon className="w-5 h-5" />
            <h3 className="font-display text-base font-semibold text-[#F2F3F5]">
              Artes para Redes Sociais (PNG Alta Resolução)
            </h3>
          </div>
          <div className="space-y-2.5">
            {(
              [
                { k: 'ig_feed', label: 'Arte para Instagram Feed (1080×1080)' },
                { k: 'ig_story', label: 'Arte para Instagram Stories (1080×1920)' },
                { k: 'ig_carousel', label: 'Carrossel Promocional (até 5 slides)' },
              ] as Array<{ k: 'ig_feed' | 'ig_story' | 'ig_carousel'; label: string }>
            ).map((btn) => (
              <button
                key={btn.k}
                type="button"
                disabled={generating}
                onClick={() => void generateSocialArt(btn.k)}
                className="w-full flex items-center justify-between px-4 py-3 bg-[#0B0C0E] border border-white/15 rounded-lg text-xs font-semibold text-[#F2F3F5] hover:border-[#C9A45C] disabled:opacity-50 cursor-pointer"
              >
                <span>{btn.label}</span>
                <Download className="w-4 h-4 text-[#C9A45C]" />
              </button>
            ))}
          </div>
        </div>
      </div>

      {statusMsg && (
        <div className="p-3.5 bg-[#14161A] border border-[#C9A45C]/40 rounded-lg text-xs text-[#C9A45C]">
          {statusMsg}
        </div>
      )}
    </div>
  );
};
