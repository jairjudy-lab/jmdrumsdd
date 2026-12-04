import React from 'react';
import { MessageCircle, Trash2, X } from 'lucide-react';
import { buildWhatsAppUrl, formatBRL, isPromoActive } from '../../constants/initialData';
import type { PublicProduct, StoreSettings } from '../../types/catalog';
import { ProductVisual } from '../ProductVisual';

interface InterestDrawerProps {
  open: boolean;
  onClose: () => void;
  items: PublicProduct[];
  settings: StoreSettings;
  onRemove: (id: string) => void;
  onClear: () => void;
  onSelectProduct: (id: string) => void;
}

export const InterestDrawer: React.FC<InterestDrawerProps> = ({
  open,
  onClose,
  items,
  settings,
  onRemove,
  onClear,
  onSelectProduct,
}) => {
  if (!open) return null;

  const totalEstimate = items.reduce((acc, item) => {
    const promo = isPromoActive(item.promoPrice, item.promoStart, item.promoEnd);
    return acc + (promo && item.promoPrice ? item.promoPrice : item.salePrice);
  }, 0);

  const lines = items.map((item, idx) => {
    const promo = isPromoActive(item.promoPrice, item.promoStart, item.promoEnd);
    const price = promo && item.promoPrice ? item.promoPrice : item.salePrice;
    return `${idx + 1}. ${item.brand} ${item.model} (SKU: ${item.sku}) — ${formatBRL(price)}`;
  });

  const whatsappMessage = `Olá ${settings.storeName}! Gostaria de solicitar um orçamento para minha Lista de Interesse:\n\n${lines.join('\n')}\n\nTotal estimado: ${formatBRL(totalEstimate)}`;

  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-black/75">
      <div className="w-full max-w-md bg-[#14161A] border-l border-white/10 h-full flex flex-col">
        <div className="flex items-center justify-between px-6 py-5 border-b border-white/10">
          <div>
            <h2 className="font-display text-lg font-semibold text-[#F2F3F5]">
              Lista de Interesse
            </h2>
            <p className="text-xs text-[#8D95A5]">
              {items.length} {items.length === 1 ? 'instrumento selecionado' : 'instrumentos selecionados'}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Fechar lista de interesse"
            className="p-2 text-[#A3AAB8] hover:text-[#F2F3F5] cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-6 space-y-4">
          {items.length === 0 ? (
            <div className="text-center py-12 space-y-2">
              <p className="text-sm text-[#A3AAB8]">
                Sua lista de interesse está vazia.
              </p>
              <p className="text-xs text-[#8D95A5]">
                Explore o catálogo e clique em &ldquo;Tenho interesse&rdquo; para montar seu orçamento.
              </p>
            </div>
          ) : (
            items.map((item) => {
              const promo = isPromoActive(item.promoPrice, item.promoStart, item.promoEnd);
              const price = promo && item.promoPrice ? item.promoPrice : item.salePrice;
              return (
                <div
                  key={item.id}
                  className="flex items-center gap-3 p-3 bg-[#1C1F24] border border-white/10 rounded-lg"
                >
                  <button
                    type="button"
                    onClick={() => {
                      onSelectProduct(item.id);
                      onClose();
                    }}
                    className="w-16 h-14 rounded overflow-hidden shrink-0 cursor-pointer"
                  >
                    <ProductVisual
                      src={item.thumbnailUrl}
                      alt={item.model}
                      className="w-full h-full object-cover"
                    />
                  </button>
                  <div className="flex-1 min-w-0">
                    <div className="text-xs text-[#8D95A5] truncate">
                      {item.brand} · {item.sku}
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        onSelectProduct(item.id);
                        onClose();
                      }}
                      className="text-sm font-semibold text-[#F2F3F5] hover:text-[#C9A45C] truncate block text-left w-full cursor-pointer"
                    >
                      {item.model}
                    </button>
                    <div className="text-xs font-semibold text-[#C9A45C] font-mono-tabular">
                      {price > 0 ? formatBRL(price) : 'Sob consulta'}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => onRemove(item.id)}
                    aria-label="Remover item"
                    className="p-2 text-[#8D95A5] hover:text-rose-400 cursor-pointer"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              );
            })
          )}
        </div>

        {items.length > 0 && (
          <div className="p-6 border-t border-white/10 space-y-4 bg-[#0F1115]">
            <div className="flex items-center justify-between text-sm">
              <span className="text-[#A3AAB8]">Total estimado</span>
              <span className="text-lg font-bold text-[#F2F3F5] font-mono-tabular">
                {formatBRL(totalEstimate)}
              </span>
            </div>
            <a
              href={buildWhatsAppUrl(settings.whatsappNumber, whatsappMessage)}
              target="_blank"
              rel="noopener noreferrer"
              className="w-full inline-flex items-center justify-center gap-2 px-4 py-3 bg-[#C9A45C] hover:bg-[#D8B672] text-[#0B0C0E] text-sm font-semibold rounded-lg transition-colors"
            >
              <MessageCircle className="w-4 h-4" />
              Solicitar Orçamento no WhatsApp
            </a>
            <button
              type="button"
              onClick={onClear}
              className="w-full text-xs text-[#8D95A5] hover:text-[#F2F3F5] py-1 cursor-pointer"
            >
              Limpar lista
            </button>
          </div>
        )}
      </div>
    </div>
  );
};

interface CompareModalProps {
  open: boolean;
  onClose: () => void;
  items: PublicProduct[];
  onRemove: (id: string) => void;
  onSelectProduct: (id: string) => void;
}

export const CompareModal: React.FC<CompareModalProps> = ({
  open,
  onClose,
  items,
  onRemove,
  onSelectProduct,
}) => {
  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 bg-black/80 flex items-center justify-center p-4">
      <div className="bg-[#14161A] border border-white/10 rounded-xl w-full max-w-5xl max-h-[90vh] flex flex-col overflow-hidden">
        <div className="flex items-center justify-between px-6 py-4 border-b border-white/10">
          <div>
            <h2 className="font-display text-lg font-semibold text-[#F2F3F5]">
              Comparativo de Instrumentos
            </h2>
            <p className="text-xs text-[#8D95A5]">
              Compare até 4 produtos lado a lado ({items.length}/4 selecionados)
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Fechar comparativo"
            className="p-2 text-[#A3AAB8] hover:text-[#F2F3F5] cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="flex-1 overflow-auto p-6">
          {items.length === 0 ? (
            <div className="text-center py-12 text-sm text-[#A3AAB8]">
              Selecione instrumentos no catálogo clicando em &ldquo;Comparar&rdquo; para analisá-los lado a lado.
            </div>
          ) : (
            <table className="w-full text-sm text-left border-collapse min-w-[600px]">
              <thead>
                <tr className="border-b border-white/10">
                  <th className="py-3 pr-4 text-xs font-medium text-[#8D95A5] w-40">Atributo</th>
                  {items.map((item) => (
                    <th key={item.id} className="py-3 px-4 align-top min-w-[200px]">
                      <div className="space-y-2">
                        <div className="aspect-[4/3] rounded-lg overflow-hidden bg-[#0F1115] border border-white/10">
                          <ProductVisual
                            src={item.thumbnailUrl}
                            alt={item.model}
                            className="w-full h-full object-cover"
                          />
                        </div>
                        <button
                          type="button"
                          onClick={() => {
                            onSelectProduct(item.id);
                            onClose();
                          }}
                          className="font-semibold text-[#F2F3F5] hover:text-[#C9A45C] text-left block cursor-pointer"
                        >
                          {item.brand} {item.model}
                        </button>
                        <button
                          type="button"
                          onClick={() => onRemove(item.id)}
                          className="text-xs text-[#8D95A5] hover:text-rose-400 cursor-pointer"
                        >
                          Remover
                        </button>
                      </div>
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-white/10">
                <tr>
                  <td className="py-3 pr-4 text-[#8D95A5]">Preço</td>
                  {items.map((item) => {
                    const promo = isPromoActive(item.promoPrice, item.promoStart, item.promoEnd);
                    const price = promo && item.promoPrice ? item.promoPrice : item.salePrice;
                    return (
                      <td key={item.id} className="py-3 px-4 font-bold text-[#C9A45C] font-mono-tabular">
                        {price > 0 ? formatBRL(price) : 'Sob consulta'}
                      </td>
                    );
                  })}
                </tr>
                <tr>
                  <td className="py-3 pr-4 text-[#8D95A5]">Categoria</td>
                  {items.map((item) => (
                    <td key={item.id} className="py-3 px-4 text-[#C4C9D4]">{item.categoryName}</td>
                  ))}
                </tr>
                <tr>
                  <td className="py-3 pr-4 text-[#8D95A5]">Condição</td>
                  {items.map((item) => (
                    <td key={item.id} className="py-3 px-4 text-[#C4C9D4]">{item.condition}</td>
                  ))}
                </tr>
                <tr>
                  <td className="py-3 pr-4 text-[#8D95A5]">Status</td>
                  {items.map((item) => (
                    <td key={item.id} className="py-3 px-4 text-[#C4C9D4]">{item.status}</td>
                  ))}
                </tr>
                <tr>
                  <td className="py-3 pr-4 text-[#8D95A5]">Ano / Origem</td>
                  {items.map((item) => (
                    <td key={item.id} className="py-3 px-4 text-[#C4C9D4] font-mono-tabular">
                      {[item.year, item.originCountry].filter(Boolean).join(' · ') || '—'}
                    </td>
                  ))}
                </tr>
                <tr>
                  <td className="py-3 pr-4 text-[#8D95A5]">Material / Acabamento</td>
                  {items.map((item) => (
                    <td key={item.id} className="py-3 px-4 text-[#C4C9D4]">
                      {[item.material, item.finish].filter(Boolean).join(' · ') || '—'}
                    </td>
                  ))}
                </tr>
                <tr>
                  <td className="py-3 pr-4 text-[#8D95A5]">Código SKU</td>
                  {items.map((item) => (
                    <td key={item.id} className="py-3 px-4 text-[#8D95A5] font-mono-tabular">{item.sku}</td>
                  ))}
                </tr>
              </tbody>
            </table>
          )}
        </div>
      </div>
    </div>
  );
};
