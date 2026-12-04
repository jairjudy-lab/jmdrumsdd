import React, { useEffect, useState } from 'react';
import {
  Download,
  ExternalLink,
  Plus,
  Save,
  Shield,
  Trash2,
  Upload,
} from 'lucide-react';
import { BOOTSTRAP_ADMIN_EMAIL } from '../../constants/initialData';
import { auth } from '../../lib/firebase';
import {
  addAdminUser,
  exportProductsCSV,
  importBackupJSON,
  removeAdminUser,
  saveStoreSettings,
} from '../../services/catalogService';
import type {
  AdminUser,
  Category,
  Manufacturer,
  ProductInternal,
  PublicProduct,
  StoreSettings,
} from '../../types/catalog';

interface SettingsBackupPanelProps {
  settings: StoreSettings;
  products: PublicProduct[];
  internals: Record<string, ProductInternal>;
  categories: Category[];
  manufacturers: Manufacturer[];
  admins: AdminUser[];
}

export const SettingsBackupPanel: React.FC<SettingsBackupPanelProps> = ({
  settings,
  products,
  internals,
  categories,
  manufacturers,
  admins,
}) => {
  const [form, setForm] = useState<StoreSettings>(settings);

  useEffect(() => {
    setForm(settings);
  }, [settings]);
  const [saving, setSaving] = useState(false);
  const [msg, setMsg] = useState('');
  const [newAdminUid, setNewAdminUid] = useState('');
  const [newAdminEmail, setNewAdminEmail] = useState('');
  const [newAdminName, setNewAdminName] = useState('');

  const isBootstrap = auth.currentUser?.email === BOOTSTRAP_ADMIN_EMAIL;

  const handleUploadLogo = (files: FileList | null) => {
    const file = files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const result = String(reader.result || '');
      if (result.length > 295000) {
        setMsg('A logomarca deve ter no máximo ~220 KB para armazenamento direto.');
        return;
      }
      setForm((prev) => ({ ...prev, logoDataUrl: result }));
      setMsg('Logomarca carregada (preservada sem modificações). Clique em Salvar Configurações.');
    };
    reader.readAsDataURL(file);
  };

  const handleSaveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setMsg('');
    try {
      await saveStoreSettings(form);
      setMsg('Configurações institucionais salvas com sucesso.');
    } catch (err) {
      setMsg(err instanceof Error ? err.message : 'Erro ao salvar.');
    } finally {
      setSaving(false);
    }
  };

  const handleExportJSON = () => {
    const payload = {
      exportedAt: new Date().toISOString(),
      store: form.storeName,
      categories,
      manufacturers,
      products,
      internals,
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `jm_drums_abc_backup_${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleExportCSV = () => {
    const csv = exportProductsCSV(products, internals);
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `jm_drums_abc_estoque_${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleImportJSON = async (files: FileList | null) => {
    const file = files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      const res = await importBackupJSON(text);
      setMsg(
        `Importação concluída: ${res.importedCategories} categorias, ${res.importedManufacturers} fabricantes e ${res.importedProducts} produtos restaurados.`
      );
    } catch (err) {
      setMsg(err instanceof Error ? err.message : 'Arquivo JSON inválido.');
    }
  };

  const handleAddAdmin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newAdminUid.trim() || !newAdminEmail.trim()) return;
    await addAdminUser(newAdminUid.trim(), newAdminEmail.trim(), newAdminName.trim(), 'admin');
    setNewAdminUid('');
    setNewAdminEmail('');
    setNewAdminName('');
  };

  return (
    <div className="space-y-10">
      {/* Institutional & Official Logo */}
      <form onSubmit={handleSaveSettings} className="bg-[#14161A] border border-white/10 rounded-xl p-6 space-y-6">
        <div className="flex items-center justify-between gap-4 border-b border-white/10 pb-4">
          <div>
            <h2 className="font-display text-xl font-bold text-[#F2F3F5]">
              Informações Institucionais &amp; Logomarca Oficial
            </h2>
            <p className="text-xs text-[#8D95A5]">
              Envie o arquivo original da logomarca oficial da JM Drums ABC. Ela será exibida sem recortes ou recriações.
            </p>
          </div>
          <button
            type="submit"
            disabled={saving}
            className="inline-flex items-center gap-2 px-5 py-2.5 bg-[#C9A45C] hover:bg-[#D8B672] text-[#0B0C0E] text-xs font-semibold rounded-lg cursor-pointer"
          >
            <Save className="w-4 h-4" />
            {saving ? 'Salvando...' : 'Salvar Configurações'}
          </button>
        </div>

        {msg && (
          <div className="p-3 bg-[#0B0C0E] border border-[#C9A45C]/40 rounded-lg text-xs text-[#C9A45C]">
            {msg}
          </div>
        )}

        <div className="grid grid-cols-1 md:grid-cols-12 gap-6 items-center">
          <div className="md:col-span-4 bg-[#0B0C0E] border border-white/10 rounded-xl p-4 flex flex-col items-center justify-center gap-3 min-h-[140px]">
            {form.logoDataUrl ? (
              <>
                <img
                  src={form.logoDataUrl}
                  alt="Logomarca Oficial JM Drums ABC"
                  className="max-h-20 w-auto object-contain"
                />
                <button
                  type="button"
                  onClick={() => setForm((prev) => ({ ...prev, logoDataUrl: '' }))}
                  className="text-xs text-rose-400 hover:underline cursor-pointer"
                >
                  Remover logomarca
                </button>
              </>
            ) : (
              <span className="text-xs text-[#8D95A5] text-center">
                Nenhuma logomarca enviada. Exibindo título tipográfico padrão.
              </span>
            )}
            <label className="inline-flex items-center gap-2 px-3 py-1.5 bg-[#1C1F24] border border-white/15 rounded-lg text-xs text-[#F2F3F5] hover:border-[#C9A45C] cursor-pointer">
              <Upload className="w-3.5 h-3.5 text-[#C9A45C]" />
              Enviar logomarca oficial (PNG/SVG)
              <input
                type="file"
                accept="image/png,image/jpeg,image/svg+xml,image/webp"
                onChange={(e) => handleUploadLogo(e.target.files)}
                className="hidden"
              />
            </label>
          </div>

          <div className="md:col-span-8 grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs text-[#A3AAB8] mb-1">Nome da Empresa</label>
              <input
                type="text"
                value={form.storeName}
                onChange={(e) => setForm((p) => ({ ...p, storeName: e.target.value }))}
                className="w-full px-3 py-2 bg-[#0B0C0E] border border-white/15 rounded-lg text-sm text-[#F2F3F5]"
              />
            </div>
            <div>
              <label className="block text-xs text-[#A3AAB8] mb-1">Prefixo SKU padrão</label>
              <input
                type="text"
                value={form.skuPrefix}
                onChange={(e) => setForm((p) => ({ ...p, skuPrefix: e.target.value }))}
                className="w-full px-3 py-2 bg-[#0B0C0E] border border-white/15 rounded-lg text-sm font-mono-tabular text-[#F2F3F5]"
              />
            </div>
            <div className="sm:col-span-2">
              <label className="block text-xs text-[#A3AAB8] mb-1">Slogan institucional</label>
              <input
                type="text"
                value={form.slogan}
                onChange={(e) => setForm((p) => ({ ...p, slogan: e.target.value }))}
                className="w-full px-3 py-2 bg-[#0B0C0E] border border-white/15 rounded-lg text-sm text-[#F2F3F5]"
              />
            </div>
            <div>
              <label className="block text-xs text-[#A3AAB8] mb-1">WhatsApp Comercial (com DDI/DDD)</label>
              <input
                type="text"
                value={form.whatsappNumber}
                onChange={(e) => setForm((p) => ({ ...p, whatsappNumber: e.target.value }))}
                placeholder="5511999999999"
                className="w-full px-3 py-2 bg-[#0B0C0E] border border-white/15 rounded-lg text-sm font-mono-tabular text-[#F2F3F5]"
              />
            </div>
            <div>
              <label className="block text-xs text-[#A3AAB8] mb-1">Instagram Oficial</label>
              <input
                type="text"
                value={form.instagramHandle}
                onChange={(e) => setForm((p) => ({ ...p, instagramHandle: e.target.value }))}
                className="w-full px-3 py-2 bg-[#0B0C0E] border border-white/15 rounded-lg text-sm text-[#F2F3F5]"
              />
            </div>
            <div>
              <label className="block text-xs text-[#A3AAB8] mb-1">E-mail de contato</label>
              <input
                type="email"
                value={form.email}
                onChange={(e) => setForm((p) => ({ ...p, email: e.target.value }))}
                className="w-full px-3 py-2 bg-[#0B0C0E] border border-white/15 rounded-lg text-sm text-[#F2F3F5]"
              />
            </div>
            <div>
              <label className="block text-xs text-[#A3AAB8] mb-1">Cidade / Região</label>
              <input
                type="text"
                value={form.cityState}
                onChange={(e) => setForm((p) => ({ ...p, cityState: e.target.value }))}
                className="w-full px-3 py-2 bg-[#0B0C0E] border border-white/15 rounded-lg text-sm text-[#F2F3F5]"
              />
            </div>
            <div className="sm:col-span-2">
              <label className="block text-xs text-[#A3AAB8] mb-1">Endereço &amp; Horário de Atendimento</label>
              <input
                type="text"
                value={form.address}
                onChange={(e) => setForm((p) => ({ ...p, address: e.target.value }))}
                className="w-full px-3 py-2 bg-[#0B0C0E] border border-white/15 rounded-lg text-sm text-[#F2F3F5] mb-2"
              />
              <input
                type="text"
                value={form.businessHours}
                onChange={(e) => setForm((p) => ({ ...p, businessHours: e.target.value }))}
                className="w-full px-3 py-2 bg-[#0B0C0E] border border-white/15 rounded-lg text-sm text-[#F2F3F5]"
              />
            </div>
          </div>
        </div>

        {/* 6 Showroom Rooms */}
        <div className="pt-4 border-t border-white/10 space-y-3">
          <h3 className="text-sm font-semibold text-[#F2F3F5]">As 6 Salas do Showroom</h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {(form.showroomRooms || []).map((room, i) => (
              <input
                key={i}
                type="text"
                value={room}
                onChange={(e) => {
                  const copy = [...(form.showroomRooms || [])];
                  copy[i] = e.target.value;
                  setForm((p) => ({ ...p, showroomRooms: copy }));
                }}
                className="px-3 py-2 bg-[#0B0C0E] border border-white/15 rounded-lg text-xs text-[#F2F3F5]"
              />
            ))}
          </div>
        </div>
      </form>

      {/* Backup, Export & Import */}
      <section className="bg-[#14161A] border border-white/10 rounded-xl p-6 space-y-4">
        <h3 className="font-display text-lg font-semibold text-[#F2F3F5]">
          Backup, Exportação e Recuperação de Dados
        </h3>
        <div className="flex flex-wrap gap-3">
          <button
            type="button"
            onClick={handleExportJSON}
            className="inline-flex items-center gap-2 px-4 py-2.5 bg-[#1C1F24] border border-white/15 rounded-lg text-xs font-semibold text-[#F2F3F5] hover:border-[#C9A45C] cursor-pointer"
          >
            <Download className="w-4 h-4 text-[#C9A45C]" />
            Exportar Backup Completo (JSON)
          </button>
          <button
            type="button"
            onClick={handleExportCSV}
            className="inline-flex items-center gap-2 px-4 py-2.5 bg-[#1C1F24] border border-white/15 rounded-lg text-xs font-semibold text-[#F2F3F5] hover:border-[#C9A45C] cursor-pointer"
          >
            <Download className="w-4 h-4 text-[#C9A45C]" />
            Exportar Planilha de Estoque (CSV)
          </button>
          <label className="inline-flex items-center gap-2 px-4 py-2.5 bg-[#0B0C0E] border border-white/15 rounded-lg text-xs font-semibold text-[#C9A45C] hover:border-[#C9A45C] cursor-pointer">
            <Upload className="w-4 h-4" />
            Importar / Restaurar Backup (JSON)
            <input
              type="file"
              accept="application/json"
              onChange={(e) => void handleImportJSON(e.target.files)}
              className="hidden"
            />
          </label>
        </div>
      </section>

      {/* Admin Access Control */}
      <section className="bg-[#14161A] border border-white/10 rounded-xl p-6 space-y-4">
        <div className="flex items-center gap-2">
          <Shield className="w-5 h-5 text-[#C9A45C]" />
          <h3 className="font-display text-lg font-semibold text-[#F2F3F5]">
            Administradores Autorizados
          </h3>
        </div>
        <p className="text-xs text-[#8D95A5]">
          Administrador principal: <span className="font-mono-tabular text-[#F2F3F5]">{BOOTSTRAP_ADMIN_EMAIL}</span>
        </p>

        {isBootstrap && (
          <form onSubmit={handleAddAdmin} className="grid grid-cols-1 sm:grid-cols-4 gap-3 pt-2">
            <input
              type="text"
              required
              value={newAdminUid}
              onChange={(e) => setNewAdminUid(e.target.value)}
              placeholder="UID Firebase do usuário"
              className="px-3 py-2 bg-[#0B0C0E] border border-white/15 rounded-lg text-xs font-mono-tabular text-[#F2F3F5]"
            />
            <input
              type="email"
              required
              value={newAdminEmail}
              onChange={(e) => setNewAdminEmail(e.target.value)}
              placeholder="E-mail Google verificado"
              className="px-3 py-2 bg-[#0B0C0E] border border-white/15 rounded-lg text-xs text-[#F2F3F5]"
            />
            <input
              type="text"
              value={newAdminName}
              onChange={(e) => setNewAdminName(e.target.value)}
              placeholder="Nome"
              className="px-3 py-2 bg-[#0B0C0E] border border-white/15 rounded-lg text-xs text-[#F2F3F5]"
            />
            <button
              type="submit"
              className="inline-flex items-center justify-center gap-1.5 px-4 py-2 bg-[#C9A45C] text-[#0B0C0E] text-xs font-semibold rounded-lg cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              Adicionar Admin
            </button>
          </form>
        )}

        {admins.length > 0 && (
          <div className="divide-y divide-white/10 text-xs">
            {admins.map((a) => (
              <div key={a.uid} className="py-2.5 flex items-center justify-between">
                <div>
                  <span className="font-semibold text-[#F2F3F5]">{a.name || a.email}</span>
                  <span className="text-[#8D95A5] ml-2 font-mono-tabular">({a.email})</span>
                </div>
                {isBootstrap && (
                  <button
                    type="button"
                    onClick={() => void removeAdminUser(a.uid)}
                    className="p-1.5 text-[#8D95A5] hover:text-rose-400 cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Future Integrations Readiness (Honest Status, Zero Fake Mocks) */}
      <section className="bg-[#14161A] border border-white/10 rounded-xl p-6 space-y-4">
        <div className="flex items-center gap-2">
          <ExternalLink className="w-4 h-4 text-[#C9A45C]" />
          <h3 className="font-display text-lg font-semibold text-[#F2F3F5]">
            Arquitetura para Expansões e Integrações Externas
          </h3>
        </div>
        <p className="text-xs text-[#8D95A5]">
          O modelo de dados e os textos gerados já estão estruturados para futura conexão. As integrações abaixo requerem credenciais OAuth/API ou contratação externa antes da ativação:
        </p>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
          {[
            { name: 'Mercado Livre API', req: 'Requer App ID, Client Secret e OAuth Seller.' },
            { name: 'Wix eCommerce / Stores', req: 'Requer Wix API Key e Site ID.' },
            { name: 'WhatsApp Business Cloud API', req: 'Requer conta Meta Business verificada e token.' },
            { name: 'Instagram Shopping / Meta Catalog', req: 'Requer Meta Commerce Manager e feed XML/API.' },
            { name: 'Google Shopping (Merchant Center)', req: 'Requer conta Merchant Center e feed aprovado.' },
            { name: 'Pagamentos, Financeiro e Pedidos', req: 'Requer gateway (Mercado Pago / Stripe / Pagar.me).' },
          ].map((item) => (
            <div key={item.name} className="p-3.5 bg-[#0B0C0E] border border-white/10 rounded-lg space-y-1">
              <div className="font-semibold text-[#F2F3F5]">{item.name}</div>
              <div className="text-[#8D95A5]">{item.req}</div>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
};
