import React, { useEffect, useState } from 'react';
import {
  ArrowLeft,
  BarChart3,
  FileSpreadsheet,
  FolderTree,
  LogOut,
  Package,
  ScanSearch,
  Settings,
  ShieldAlert,
} from 'lucide-react';
import { BOOTSTRAP_ADMIN_EMAIL } from '../../constants/initialData';
import { signInAdminWithGoogle, signOutAdmin } from '../../lib/firebase';
import {
  ensureDefaultSettings,
  getProductInternalById,
  seedInitialCategoriesIfEmpty,
  subscribeAdmins,
  subscribeAllInternalsAdmin,
  subscribeAllProductsAdmin,
  subscribeStockHistory,
} from '../../services/catalogService';
import type {
  AdminUser,
  Category,
  Manufacturer,
  ProductInternal,
  PublicProduct,
  StockHistoryEntry,
  StoreSettings,
} from '../../types/catalog';
import { BrandMark } from '../BrandMark';
import { AdminDashboard } from './AdminDashboard';
import { CatalogGeneratorPanel } from './CatalogGeneratorPanel';
import { CategoriesManufacturersPanel } from './CategoriesManufacturersPanel';
import { DrumIdentifierPanel } from './DrumIdentifierPanel';
import { InventoryStockPanel } from './InventoryStockPanel';
import { ProductFormModal } from './ProductFormModal';
import { SettingsBackupPanel } from './SettingsBackupPanel';
import type { User } from 'firebase/auth';

interface AdminPortalProps {
  user: User | null;
  authReady: boolean;
  isAdmin: boolean;
  categories: Category[];
  manufacturers: Manufacturer[];
  settings: StoreSettings;
  onExitToPublic: () => void;
}

type AdminTab = 'dashboard' | 'identifier' | 'inventory' | 'categories' | 'generator' | 'settings';

export const AdminPortal: React.FC<AdminPortalProps> = ({
  user,
  authReady,
  isAdmin,
  categories,
  manufacturers,
  settings,
  onExitToPublic,
}) => {
  const [tab, setTab] = useState<AdminTab>('dashboard');
  const [adminProducts, setAdminProducts] = useState<PublicProduct[]>([]);
  const [internals, setInternals] = useState<Record<string, ProductInternal>>({});
  const [history, setHistory] = useState<StockHistoryEntry[]>([]);
  const [admins, setAdmins] = useState<AdminUser[]>([]);
  const [authError, setAuthError] = useState('');

  const [formOpen, setFormOpen] = useState(false);
  const [editingProduct, setEditingProduct] = useState<PublicProduct | null>(null);
  const [editingInternal, setEditingInternal] = useState<ProductInternal | null>(null);

  useEffect(() => {
    if (!authReady || !isAdmin) return;

    void seedInitialCategoriesIfEmpty();
    void ensureDefaultSettings();

    const unsubProds = subscribeAllProductsAdmin(setAdminProducts);
    const unsubInternals = subscribeAllInternalsAdmin(setInternals);
    const unsubHist = subscribeStockHistory(setHistory);
    const unsubAdmins = subscribeAdmins(setAdmins);

    return () => {
      unsubProds();
      unsubInternals();
      unsubHist();
      unsubAdmins();
    };
  }, [authReady, isAdmin]);

  const handleLogin = async () => {
    setAuthError('');
    try {
      await signInAdminWithGoogle();
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : 'Não foi possível autenticar.');
    }
  };

  const openEditProduct = async (product: PublicProduct) => {
    const intr = internals[product.id] || (await getProductInternalById(product.id));
    setEditingProduct(product);
    setEditingInternal(intr);
    setFormOpen(true);
  };

  if (!authReady) {
    return (
      <div className="min-h-screen bg-[#0B0C0E] text-[#F2F3F5] flex items-center justify-center">
        <div className="text-sm text-[#8D95A5]">Verificando credenciais administrativas...</div>
      </div>
    );
  }

  if (!user || !isAdmin) {
    return (
      <div className="min-h-screen bg-[#0B0C0E] text-[#F2F3F5] flex items-center justify-center p-6">
        <div className="max-w-md w-full bg-[#14161A] border border-white/10 rounded-xl p-8 space-y-6">
          <div className="space-y-2">
            <BrandMark logoDataUrl={settings.logoDataUrl} storeName={settings.storeName} />
            <h1 className="font-display text-xl font-bold text-[#F2F3F5] pt-2">
              Área Administrativa
            </h1>
            <p className="text-xs text-[#8D95A5] leading-relaxed">
              Acesso restrito para gerenciamento de catálogo, custos internos, estoque do showroom e geração de documentos.
            </p>
          </div>

          {user && !isAdmin ? (
            <div className="p-4 bg-rose-950/40 border border-rose-500/40 rounded-lg space-y-2 text-xs text-rose-200">
              <div className="flex items-center gap-2 font-semibold">
                <ShieldAlert className="w-4 h-4 shrink-0" />
                Conta sem permissão administrativa
              </div>
              <p>
                A conta <strong>{user.email}</strong> não está autorizada. Entre com o e-mail administrador ({BOOTSTRAP_ADMIN_EMAIL}) ou solicite inclusão ao responsável.
              </p>
              <button
                type="button"
                onClick={() => void signOutAdmin()}
                className="underline text-white cursor-pointer"
              >
                Sair e trocar de conta
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => void handleLogin()}
              className="w-full py-3 px-4 bg-[#C9A45C] hover:bg-[#D8B672] text-[#0B0C0E] text-sm font-semibold rounded-lg transition-colors cursor-pointer"
            >
              Entrar com Google (Administrador)
            </button>
          )}

          {authError && (
            <div className="p-3 bg-rose-950/40 border border-rose-500/40 rounded text-xs text-rose-200">
              {authError}
            </div>
          )}

          <button
            type="button"
            onClick={onExitToPublic}
            className="w-full inline-flex items-center justify-center gap-2 py-2 text-xs text-[#A3AAB8] hover:text-[#F2F3F5] cursor-pointer"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            Voltar ao catálogo público
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#0B0C0E] text-[#F2F3F5] flex flex-col lg:flex-row">
      {/* Sidebar */}
      <aside className="lg:w-64 bg-[#101216] border-b lg:border-b-0 lg:border-r border-white/10 flex flex-col justify-between p-5 shrink-0">
        <div className="space-y-6">
          <div className="flex items-center justify-between lg:block space-y-1">
            <BrandMark logoDataUrl={settings.logoDataUrl} storeName={settings.storeName} size="sm" />
            <div className="text-[11px] text-[#8D95A5]">Painel Administrativo</div>
          </div>

          <nav className="flex lg:flex-col gap-1.5 overflow-x-auto">
            {[
              { id: 'dashboard', label: 'Indicadores', icon: BarChart3 },
              { id: 'identifier', label: 'Identificar Bateria com IA', icon: ScanSearch },
              { id: 'inventory', label: 'Produtos & Estoque', icon: Package },
              { id: 'categories', label: 'Categorias & Marcas', icon: FolderTree },
              { id: 'generator', label: 'Catálogos & Artes', icon: FileSpreadsheet },
              { id: 'settings', label: 'Configurações & Backup', icon: Settings },
            ].map((item) => {
              const Icon = item.icon;
              const active = tab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setTab(item.id as AdminTab)}
                  className={`flex items-center gap-2.5 px-3.5 py-2.5 rounded-lg text-xs font-semibold whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                    active
                      ? 'bg-[#C9A45C] text-[#0B0C0E]'
                      : 'text-[#C4C9D4] hover:text-[#F2F3F5] hover:bg-white/5'
                  }`}
                >
                  <Icon className="w-4 h-4 shrink-0" />
                  {item.label}
                </button>
              );
            })}
          </nav>
        </div>

        <div className="hidden lg:block space-y-3 pt-6 border-t border-white/10">
          <div className="text-xs text-[#8D95A5] truncate">{user.email}</div>
          <button
            type="button"
            onClick={onExitToPublic}
            className="w-full inline-flex items-center gap-2 px-3 py-2 bg-[#14161A] border border-white/10 rounded-lg text-xs text-[#C4C9D4] hover:text-[#F2F3F5] cursor-pointer"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            Ver catálogo público
          </button>
          <button
            type="button"
            onClick={() => void signOutAdmin()}
            className="w-full inline-flex items-center gap-2 px-3 py-2 text-xs text-rose-400 hover:bg-rose-950/30 rounded-lg cursor-pointer"
          >
            <LogOut className="w-3.5 h-3.5" />
            Sair do sistema
          </button>
        </div>
      </aside>

      {/* Main Content Area */}
      <main className="flex-1 p-5 sm:p-8 overflow-y-auto">
        <div className="lg:hidden flex items-center justify-between mb-6 pb-3 border-b border-white/10">
          <button
            type="button"
            onClick={onExitToPublic}
            className="inline-flex items-center gap-1.5 text-xs text-[#C9A45C]"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            Catálogo Público
          </button>
          <button
            type="button"
            onClick={() => void signOutAdmin()}
            className="inline-flex items-center gap-1.5 text-xs text-rose-400"
          >
            <LogOut className="w-3.5 h-3.5" />
            Sair
          </button>
        </div>

        {tab === 'dashboard' && (
          <AdminDashboard
            products={adminProducts}
            internals={internals}
            onEditProduct={(p) => void openEditProduct(p)}
          />
        )}

        {tab === 'identifier' && (
          <DrumIdentifierPanel
            categories={categories}
            manufacturers={manufacturers}
            settings={settings}
          />
        )}

        {tab === 'inventory' && (
          <InventoryStockPanel
            products={adminProducts}
            internals={internals}
            categories={categories}
            history={history}
            onCreateNew={() => {
              setEditingProduct(null);
              setEditingInternal(null);
              setFormOpen(true);
            }}
            onOpenIdentifier={() => setTab('identifier')}
            onEdit={(p) => void openEditProduct(p)}
          />
        )}

        {tab === 'categories' && (
          <CategoriesManufacturersPanel
            categories={categories}
            manufacturers={manufacturers}
          />
        )}

        {tab === 'generator' && (
          <CatalogGeneratorPanel
            products={adminProducts}
            categories={categories}
            settings={settings}
          />
        )}

        {tab === 'settings' && (
          <SettingsBackupPanel
            settings={settings}
            products={adminProducts}
            internals={internals}
            categories={categories}
            manufacturers={manufacturers}
            admins={admins}
          />
        )}
      </main>

      <ProductFormModal
        open={formOpen}
        onClose={() => setFormOpen(false)}
        editingProduct={editingProduct}
        editingInternal={editingInternal}
        categories={categories}
        manufacturers={manufacturers}
        settings={settings}
      />
    </div>
  );
};
