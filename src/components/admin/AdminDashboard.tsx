import React, { useMemo } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { formatBRL, getDaysInStock, isPromoActive } from '../../constants/initialData';
import type { ProductInternal, PublicProduct } from '../../types/catalog';

interface AdminDashboardProps {
  products: PublicProduct[];
  internals: Record<string, ProductInternal>;
  onEditProduct: (product: PublicProduct) => void;
}

export const AdminDashboard: React.FC<AdminDashboardProps> = ({
  products,
  internals,
  onEditProduct,
}) => {
  const metrics = useMemo(() => {
    const total = products.length;
    const disponiveis = products.filter((p) => p.status === 'Disponível').length;
    const vendidos = products.filter((p) => p.status === 'Vendido').length;
    const reservados = products.filter((p) => p.status === 'Reservado').length;
    const manutencao = products.filter(
      (p) => p.status === 'Em manutenção' || p.status === 'Em restauração'
    ).length;
    const emPromocao = products.filter((p) =>
      isPromoActive(p.promoPrice, p.promoStart, p.promoEnd)
    ).length;

    let totalInvested = 0;
    let potentialSale = 0;
    let marginSum = 0;
    let marginCount = 0;

    const categoryMap = new Map<string, number>();
    const brandMap = new Map<string, number>();

    for (const p of products) {
      categoryMap.set(p.categoryName, (categoryMap.get(p.categoryName) || 0) + 1);
      const bName = p.manufacturerName || p.brand || 'Não informado';
      brandMap.set(bName, (brandMap.get(bName) || 0) + 1);

      const qty = p.status === 'Vendido' ? 0 : Math.max(1, p.stockQty || 1);
      const intr = internals[p.id];
      const cost = intr?.totalCost ?? 0;
      const activePrice =
        isPromoActive(p.promoPrice, p.promoStart, p.promoEnd) && p.promoPrice
          ? p.promoPrice
          : p.salePrice;

      if (p.status !== 'Vendido') {
        totalInvested += cost * qty;
        potentialSale += activePrice * qty;
      }
      if (cost > 0 && activePrice > 0) {
        marginSum += ((activePrice - cost) / cost) * 100;
        marginCount++;
      } else if (intr?.marginPercent) {
        marginSum += intr.marginPercent;
        marginCount++;
      }
    }

    const estimatedProfit = potentialSale - totalInvested;
    const avgMargin = marginCount > 0 ? marginSum / marginCount : 0;

    const categoryData = Array.from(categoryMap.entries())
      .map(([name, quantidade]) => ({ name, quantidade }))
      .sort((a, b) => b.quantidade - a.quantidade);

    const brandData = Array.from(brandMap.entries())
      .map(([name, quantidade]) => ({ name, quantidade }))
      .sort((a, b) => b.quantidade - a.quantidade)
      .slice(0, 10);

    const agingList = products
      .filter((p) => p.status !== 'Vendido')
      .map((p) => ({
        product: p,
        days: getDaysInStock(internals[p.id]?.acquisitionDate, p.createdAt),
        cost: internals[p.id]?.totalCost ?? 0,
      }))
      .sort((a, b) => b.days - a.days)
      .slice(0, 12);

    return {
      total,
      disponiveis,
      vendidos,
      reservados,
      manutencao,
      emPromocao,
      totalInvested,
      potentialSale,
      estimatedProfit,
      avgMargin,
      categoryData,
      brandData,
      agingList,
    };
  }, [products, internals]);

  return (
    <div className="space-y-8">
      <div>
        <h2 className="font-display text-2xl font-bold text-[#F2F3F5]">
          Painel de Indicadores
        </h2>
        <p className="text-sm text-[#8D95A5]">
          Visão consolidada do estoque, faturamento potencial, margens e permanência no showroom.
        </p>
      </div>

      {/* Inventory Status KPIs */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-4">
        {[
          { label: 'Total cadastrados', value: metrics.total, accent: 'text-[#F2F3F5]' },
          { label: 'Disponíveis', value: metrics.disponiveis, accent: 'text-emerald-400' },
          { label: 'Vendidos', value: metrics.vendidos, accent: 'text-rose-400' },
          { label: 'Reservados', value: metrics.reservados, accent: 'text-amber-300' },
          { label: 'Em manutenção', value: metrics.manutencao, accent: 'text-sky-400' },
          { label: 'Em promoção', value: metrics.emPromocao, accent: 'text-[#C9A45C]' },
        ].map((kpi) => (
          <div key={kpi.label} className="bg-[#14161A] border border-white/10 rounded-xl p-4">
            <div className="text-xs text-[#8D95A5]">{kpi.label}</div>
            <div className={`text-2xl font-bold font-mono-tabular mt-1 ${kpi.accent}`}>
              {kpi.value}
            </div>
          </div>
        ))}
      </div>

      {/* Financial KPIs */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-[#14161A] border border-white/10 rounded-xl p-5">
          <div className="text-xs text-[#8D95A5]">Valor total investido em estoque</div>
          <div className="text-2xl font-bold text-[#F2F3F5] font-mono-tabular mt-1">
            {formatBRL(metrics.totalInvested)}
          </div>
        </div>
        <div className="bg-[#14161A] border border-white/10 rounded-xl p-5">
          <div className="text-xs text-[#8D95A5]">Valor potencial de venda</div>
          <div className="text-2xl font-bold text-[#C9A45C] font-mono-tabular mt-1">
            {formatBRL(metrics.potentialSale)}
          </div>
        </div>
        <div className="bg-[#14161A] border border-white/10 rounded-xl p-5">
          <div className="text-xs text-[#8D95A5]">Lucro bruto estimado</div>
          <div className="text-2xl font-bold text-emerald-400 font-mono-tabular mt-1">
            {formatBRL(metrics.estimatedProfit)}
          </div>
        </div>
        <div className="bg-[#14161A] border border-white/10 rounded-xl p-5">
          <div className="text-xs text-[#8D95A5]">Margem média sobre o custo</div>
          <div className="text-2xl font-bold text-[#F2F3F5] font-mono-tabular mt-1">
            {metrics.avgMargin.toFixed(1)}%
          </div>
        </div>
      </div>

      {/* Charts */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-[#14161A] border border-white/10 rounded-xl p-5 space-y-4">
          <h3 className="font-display text-base font-semibold text-[#F2F3F5]">
            Distribuição por Categoria
          </h3>
          {metrics.categoryData.length === 0 ? (
            <div className="h-64 flex items-center justify-center text-xs text-[#8D95A5]">
              Cadastre instrumentos para visualizar a distribuição por categoria.
            </div>
          ) : (
            <div className="h-64">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={metrics.categoryData} margin={{ top: 8, right: 16, left: -12, bottom: 24 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.06)" />
                  <XAxis
                    dataKey="name"
                    tick={{ fill: '#A3AAB8', fontSize: 10 }}
                    angle={-20}
                    textAnchor="end"
                    height={55}
                  />
                  <YAxis tick={{ fill: '#A3AAB8', fontSize: 11 }} allowDecimals={false} />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: '#0B0C0E',
                      border: '1px solid rgba(255,255,255,0.12)',
                      borderRadius: '8px',
                      color: '#F2F3F5',
                      fontSize: '12px',
                    }}
                  />
                  <Bar dataKey="quantidade" fill="#C9A45C" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>

        <div className="bg-[#14161A] border border-white/10 rounded-xl p-5 space-y-4">
          <h3 className="font-display text-base font-semibold text-[#F2F3F5]">
            Distribuição por Fabricante
          </h3>
          {metrics.brandData.length === 0 ? (
            <div className="h-64 flex items-center justify-center text-xs text-[#8D95A5]">
              Cadastre instrumentos para visualizar os principais fabricantes.
            </div>
          ) : (
            <div className="h-64">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={metrics.brandData} margin={{ top: 8, right: 16, left: -12, bottom: 24 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.06)" />
                  <XAxis
                    dataKey="name"
                    tick={{ fill: '#A3AAB8', fontSize: 11 }}
                    angle={-20}
                    textAnchor="end"
                    height={55}
                  />
                  <YAxis tick={{ fill: '#A3AAB8', fontSize: 11 }} allowDecimals={false} />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: '#0B0C0E',
                      border: '1px solid rgba(255,255,255,0.12)',
                      borderRadius: '8px',
                      color: '#F2F3F5',
                      fontSize: '12px',
                    }}
                  />
                  <Bar dataKey="quantidade" fill="#C4C9D4" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>
      </div>

      {/* Stock Aging Table */}
      <div className="bg-[#14161A] border border-white/10 rounded-xl overflow-hidden">
        <div className="px-5 py-4 border-b border-white/10">
          <h3 className="font-display text-base font-semibold text-[#F2F3F5]">
            Tempo de Permanência em Estoque
          </h3>
        </div>
        {metrics.agingList.length === 0 ? (
          <div className="p-8 text-center text-xs text-[#8D95A5]">
            Nenhum instrumento ativo em estoque no momento.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-white/10 text-[#8D95A5] bg-[#0F1115]">
                  <th className="py-3 px-4 font-medium">SKU</th>
                  <th className="py-3 px-4 font-medium">Instrumento</th>
                  <th className="py-3 px-4 font-medium">Status</th>
                  <th className="py-3 px-4 font-medium text-right">Custo Total</th>
                  <th className="py-3 px-4 font-medium text-right">Preço Venda</th>
                  <th className="py-3 px-4 font-medium text-right">Permanência</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/5">
                {metrics.agingList.map(({ product, days, cost }) => (
                  <tr
                    key={product.id}
                    onClick={() => onEditProduct(product)}
                    className="hover:bg-white/5 cursor-pointer"
                  >
                    <td className="py-3 px-4 font-mono-tabular text-[#8D95A5]">{product.sku}</td>
                    <td className="py-3 px-4 font-medium text-[#F2F3F5]">
                      {product.brand} {product.model}
                    </td>
                    <td className="py-3 px-4 text-[#C4C9D4]">{product.status}</td>
                    <td className="py-3 px-4 text-right font-mono-tabular text-[#A3AAB8]">
                      {formatBRL(cost)}
                    </td>
                    <td className="py-3 px-4 text-right font-mono-tabular text-[#C9A45C]">
                      {formatBRL(product.salePrice)}
                    </td>
                    <td className="py-3 px-4 text-right font-mono-tabular text-[#F2F3F5]">
                      {days} {days === 1 ? 'dia' : 'dias'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
};
