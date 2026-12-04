import React, { useMemo, useState } from 'react';
import {
  Copy,
  Edit3,
  History,
  Plus,
  ScanSearch,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import { PRODUCT_STATUSES, formatBRL, formatDateBR } from '../../constants/initialData';
import {
  deleteProductCascade,
  duplicateProduct,
  quickUpdateProductStockOrStatus,
} from '../../services/catalogService';
import type {
  Category,
  ProductInternal,
  ProductStatus,
  PublicProduct,
  StockHistoryEntry,
} from '../../types/catalog';
import { ProductVisual } from '../ProductVisual';

interface InventoryStockPanelProps {
  products: PublicProduct[];
  internals: Record<string, ProductInternal>;
  categories: Category[];
  history: StockHistoryEntry[];
  onCreateNew: () => void;
  onOpenIdentifier?: () => void;
  onEdit: (product: PublicProduct) => void;
}

export const InventoryStockPanel: React.FC<InventoryStockPanelProps> = ({
  products,
  internals,
  categories,
  history,
  onCreateNew,
  onOpenIdentifier,
  onEdit,
}) => {
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>('all');
  const [catFilter, setCatFilter] = useState<string>('all');
  const [historyOpen, setHistoryOpen] = useState(false);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return products.filter((p) => {
      if (statusFilter !== 'all' && p.status !== statusFilter) return false;
      if (catFilter !== 'all' && p.categoryId !== catFilter) return false;
      if (q) {
        const hay = `${p.sku} ${p.brand} ${p.model} ${p.categoryName} ${internals[p.id]?.supplier || ''}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [products, internals, search, statusFilter, catFilter]);

  const handleDuplicate = async (p: PublicProduct) => {
    setBusyId(p.id);
    try {
      await duplicateProduct(p, internals[p.id] || null);
    } finally {
      setBusyId(null);
    }
  };

  const handleDelete = async (id: string) => {
    setBusyId(id);
    try {
      await deleteProductCascade(id);
      setConfirmDeleteId(null);
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="font-display text-2xl font-bold text-[#F2F3F5]">
            Produtos &amp; Controle de Estoque
          </h2>
          <p className="text-sm text-[#8D95A5]">
            Gerencie status, localização no showroom, custos internos, duplicações e histórico auditável.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {onOpenIdentifier && (
            <button
              type="button"
              onClick={onOpenIdentifier}
              className="inline-flex items-center gap-2 px-4 py-2.5 bg-[#1C1F24] border border-[#C9A45C]/45 rounded-lg text-xs font-semibold text-[#C9A45C] hover:bg-[#C9A45C] hover:text-[#0B0C0E] transition-colors cursor-pointer"
            >
              <ScanSearch className="w-4 h-4" />
              Identificar Bateria com IA
            </button>
          )}
          <button
            type="button"
            onClick={() => setHistoryOpen(true)}
            className="inline-flex items-center gap-2 px-4 py-2.5 bg-[#1C1F24] border border-white/15 rounded-lg text-xs font-semibold text-[#F2F3F5] hover:border-[#C9A45C] cursor-pointer"
          >
            <History className="w-4 h-4 text-[#C9A45C]" />
            Histórico ({history.length})
          </button>
          <button
            type="button"
            onClick={onCreateNew}
            className="inline-flex items-center gap-2 px-4 py-2.5 bg-[#C9A45C] hover:bg-[#D8B672] text-[#0B0C0E] text-xs font-semibold rounded-lg cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            Novo Produto
          </button>
        </div>
      </div>

      {/* Filters */}
      <div className="bg-[#14161A] border border-white/10 rounded-xl p-4 grid grid-cols-1 sm:grid-cols-3 gap-3">
        <div className="relative">
          <Search className="w-4 h-4 text-[#8D95A5] absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Buscar SKU, marca, modelo ou fornecedor..."
            className="w-full pl-9 pr-3 py-2 bg-[#0B0C0E] border border-white/15 rounded-lg text-xs text-[#F2F3F5]"
          />
        </div>
        <select
          value={catFilter}
          onChange={(e) => setCatFilter(e.target.value)}
          className="px-3 py-2 bg-[#0B0C0E] border border-white/15 rounded-lg text-xs text-[#F2F3F5]"
        >
          <option value="all">Todas as categorias</option>
          {categories.map((c) => (
            <option key={c.id} value={c.id}>
              {c.name}
            </option>
          ))}
        </select>
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="px-3 py-2 bg-[#0B0C0E] border border-white/15 rounded-lg text-xs text-[#F2F3F5]"
        >
          <option value="all">Todos os status</option>
          {PRODUCT_STATUSES.map((s) => (
            <option key={s} value={s}>
              {s}
            </option>
          ))}
        </select>
      </div>

      {/* Table */}
      <div className="bg-[#14161A] border border-white/10 rounded-xl overflow-hidden">
        {filtered.length === 0 ? (
          <div className="p-10 text-center space-y-3">
            <p className="text-sm text-[#A3AAB8]">
              {products.length === 0
                ? 'Nenhum instrumento cadastrado ainda.'
                : 'Nenhum produto encontrado com os filtros aplicados.'}
            </p>
            {products.length === 0 && (
              <button
                type="button"
                onClick={onCreateNew}
                className="inline-flex items-center gap-2 px-4 py-2 bg-[#C9A45C] text-[#0B0C0E] text-xs font-semibold rounded-lg cursor-pointer"
              >
                <Plus className="w-4 h-4" />
                Cadastrar primeiro instrumento
              </button>
            )}
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-white/10 bg-[#0F1115] text-[#8D95A5]">
                  <th className="py-3 px-4 font-medium">Instrumento</th>
                  <th className="py-3 px-4 font-medium">SKU / Cat.</th>
                  <th className="py-3 px-4 font-medium">Localização</th>
                  <th className="py-3 px-4 font-medium">Status</th>
                  <th className="py-3 px-4 font-medium text-right">Qtd</th>
                  <th className="py-3 px-4 font-medium text-right">Custo</th>
                  <th className="py-3 px-4 font-medium text-right">Venda</th>
                  <th className="py-3 px-4 font-medium text-right">Ações</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/5">
                {filtered.map((p) => {
                  const intr = internals[p.id];
                  const loc = [intr?.showroomRoom || p.showroomRoom, intr?.showroomSector, intr?.showroomPosition]
                    .filter(Boolean)
                    .join(' · ');
                  return (
                    <tr key={p.id} className="hover:bg-white/[0.02]">
                      <td className="py-3 px-4">
                        <div className="flex items-center gap-3">
                          <div className="w-12 h-10 rounded overflow-hidden bg-[#0B0C0E] shrink-0">
                            <ProductVisual src={p.thumbnailUrl} alt={p.model} className="w-full h-full object-cover" />
                          </div>
                          <div>
                            <div className="font-semibold text-[#F2F3F5]">
                              {p.brand} {p.model}
                            </div>
                            <div className="text-[11px] text-[#8D95A5]">
                              {p.condition} · {p.isPublished ? 'Publicado' : 'Oculto (Rascunho)'}
                            </div>
                          </div>
                        </div>
                      </td>
                      <td className="py-3 px-4">
                        <div className="font-mono-tabular text-[#C4C9D4]">{p.sku}</div>
                        <div className="text-[11px] text-[#8D95A5]">{p.categoryName}</div>
                      </td>
                      <td className="py-3 px-4 text-[#A3AAB8] max-w-[180px] truncate" title={loc}>
                        {loc || '—'}
                      </td>
                      <td className="py-3 px-4">
                        <select
                          value={p.status}
                          disabled={busyId === p.id}
                          onChange={(e) =>
                            void quickUpdateProductStockOrStatus(p, {
                              status: e.target.value as ProductStatus,
                            })
                          }
                          className="px-2 py-1 bg-[#0B0C0E] border border-white/15 rounded text-xs text-[#F2F3F5]"
                        >
                          {PRODUCT_STATUSES.map((st) => (
                            <option key={st} value={st}>
                              {st}
                            </option>
                          ))}
                        </select>
                      </td>
                      <td className="py-3 px-4 text-right font-mono-tabular">
                        <input
                          type="number"
                          min={0}
                          value={p.stockQty}
                          onChange={(e) =>
                            void quickUpdateProductStockOrStatus(p, {
                              stockQty: Math.max(0, Number(e.target.value) || 0),
                            })
                          }
                          className="w-16 px-2 py-1 bg-[#0B0C0E] border border-white/15 rounded text-right text-xs font-mono-tabular text-[#F2F3F5]"
                        />
                      </td>
                      <td className="py-3 px-4 text-right font-mono-tabular text-[#8D95A5]">
                        {formatBRL(intr?.totalCost ?? 0)}
                      </td>
                      <td className="py-3 px-4 text-right font-mono-tabular font-semibold text-[#C9A45C]">
                        {formatBRL(p.salePrice)}
                      </td>
                      <td className="py-3 px-4 text-right">
                        <div className="inline-flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => onEdit(p)}
                            title="Editar produto"
                            className="p-1.5 text-[#C4C9D4] hover:text-[#C9A45C] cursor-pointer"
                          >
                            <Edit3 className="w-4 h-4" />
                          </button>
                          <button
                            type="button"
                            disabled={busyId === p.id}
                            onClick={() => void handleDuplicate(p)}
                            title="Duplicar cadastro"
                            className="p-1.5 text-[#C4C9D4] hover:text-[#F2F3F5] cursor-pointer"
                          >
                            <Copy className="w-4 h-4" />
                          </button>
                          {confirmDeleteId === p.id ? (
                            <button
                              type="button"
                              disabled={busyId === p.id}
                              onClick={() => void handleDelete(p.id)}
                              className="px-2 py-1 bg-rose-600 text-white rounded text-[11px] font-semibold cursor-pointer"
                            >
                              Confirmar
                            </button>
                          ) : (
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteId(p.id)}
                              title="Excluir produto"
                              className="p-1.5 text-[#8D95A5] hover:text-rose-400 cursor-pointer"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Stock & Price Audit History Modal */}
      {historyOpen && (
        <div className="fixed inset-0 z-50 bg-black/80 flex items-center justify-center p-4">
          <div className="bg-[#14161A] border border-white/10 rounded-xl w-full max-w-4xl max-h-[88vh] flex flex-col overflow-hidden">
            <div className="flex items-center justify-between px-6 py-4 border-b border-white/10">
              <div>
                <h3 className="font-display text-base font-semibold text-[#F2F3F5]">
                  Histórico de Alterações de Estoque e Preços
                </h3>
                <p className="text-xs text-[#8D95A5]">
                  Registro cronológico automático de todas as movimentações.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setHistoryOpen(false)}
                className="p-2 text-[#A3AAB8] hover:text-[#F2F3F5] cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-6">
              {history.length === 0 ? (
                <div className="text-center py-8 text-xs text-[#8D95A5]">
                  Nenhuma movimentação registrada ainda.
                </div>
              ) : (
                <div className="divide-y divide-white/10 text-xs">
                  {history.map((h) => (
                    <div key={h.id} className="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                      <div>
                        <div className="font-semibold text-[#F2F3F5]">
                          {h.productName} <span className="font-mono-tabular text-[#8D95A5]">({h.sku})</span>
                        </div>
                        <div className="text-[#A3AAB8]">
                          [{h.changeType}] {h.previousValue} → <span className="text-[#C9A45C]">{h.newValue}</span>
                        </div>
                        {h.note && <div className="text-[11px] text-[#8D95A5]">{h.note}</div>}
                      </div>
                      <div className="text-right font-mono-tabular text-[#8D95A5] shrink-0">
                        <div>{formatDateBR(h.createdAt)}</div>
                        <div className="text-[11px]">{h.changedBy}</div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
