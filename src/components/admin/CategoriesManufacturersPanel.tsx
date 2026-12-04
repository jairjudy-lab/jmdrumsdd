import React, { useState } from 'react';
import { ArrowDown, ArrowUp, Edit3, Plus, RotateCcw, Trash2 } from 'lucide-react';
import { slugify } from '../../constants/initialData';
import {
  deleteCategory,
  deleteManufacturer,
  restoreDefaultCategories,
  saveCategory,
  saveManufacturer,
} from '../../services/catalogService';
import type { Category, Manufacturer, SpecTemplateType } from '../../types/catalog';

interface CategoriesManufacturersPanelProps {
  categories: Category[];
  manufacturers: Manufacturer[];
}

export const CategoriesManufacturersPanel: React.FC<CategoriesManufacturersPanelProps> = ({
  categories,
  manufacturers,
}) => {
  // Category form state
  const [catId, setCatId] = useState<string | null>(null);
  const [catName, setCatName] = useState('');
  const [catDesc, setCatDesc] = useState('');
  const [catSubs, setCatSubs] = useState('');
  const [catTemplate, setCatTemplate] = useState<SpecTemplateType>('generic');
  const [catActive, setCatActive] = useState(true);
  const [savingCat, setSavingCat] = useState(false);

  // Manufacturer form state
  const [manId, setManId] = useState<string | null>(null);
  const [manName, setManName] = useState('');
  const [manCountry, setManCountry] = useState('');
  const [manWebsite, setManWebsite] = useState('');
  const [manNotes, setManNotes] = useState('');
  const [savingMan, setSavingMan] = useState(false);

  const resetCatForm = () => {
    setCatId(null);
    setCatName('');
    setCatDesc('');
    setCatSubs('');
    setCatTemplate('generic');
    setCatActive(true);
  };

  const handleSaveCategory = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!catName.trim()) return;
    setSavingCat(true);
    try {
      const slug = slugify(catName);
      const id = catId || slug;
      const existing = categories.find((c) => c.id === id);
      const subcategories = catSubs
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean);

      await saveCategory(
        {
          id,
          name: catName.trim(),
          slug,
          description: catDesc.trim(),
          order: existing?.order ?? categories.length + 1,
          active: catActive,
          subcategories,
          specTemplate: catTemplate,
        },
        !existing
      );
      resetCatForm();
    } finally {
      setSavingCat(false);
    }
  };

  const moveCategoryOrder = async (index: number, delta: number) => {
    const targetIdx = index + delta;
    if (targetIdx < 0 || targetIdx >= categories.length) return;
    const current = categories[index];
    const neighbor = categories[targetIdx];
    await saveCategory({ ...current, order: neighbor.order }, false);
    await saveCategory({ ...neighbor, order: current.order }, false);
  };

  const resetManForm = () => {
    setManId(null);
    setManName('');
    setManCountry('');
    setManWebsite('');
    setManNotes('');
  };

  const handleSaveManufacturer = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!manName.trim()) return;
    setSavingMan(true);
    try {
      await saveManufacturer(
        {
          id: manId || slugify(manName),
          name: manName.trim(),
          country: manCountry.trim(),
          website: manWebsite.trim(),
          notes: manNotes.trim(),
          active: true,
        },
        !manId
      );
      resetManForm();
    } finally {
      setSavingMan(false);
    }
  };

  return (
    <div className="space-y-10">
      {/* Categories Section */}
      <section className="space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h2 className="font-display text-2xl font-bold text-[#F2F3F5]">
              Categorias &amp; Subcategorias
            </h2>
            <p className="text-sm text-[#8D95A5]">
              Crie, edite, reordene ou desative categorias e associe o modelo de ficha técnica.
            </p>
          </div>
          <button
            type="button"
            onClick={() => void restoreDefaultCategories()}
            className="inline-flex items-center gap-2 px-4 py-2 bg-[#1C1F24] border border-white/15 rounded-lg text-xs font-medium text-[#F2F3F5] hover:border-[#C9A45C] cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5 text-[#C9A45C]" />
            Garantir 13 categorias iniciais
          </button>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <form
            onSubmit={handleSaveCategory}
            className="lg:col-span-4 bg-[#14161A] border border-white/10 rounded-xl p-5 space-y-4"
          >
            <h3 className="text-sm font-semibold text-[#C9A45C]">
              {catId ? 'Editar Categoria' : 'Nova Categoria'}
            </h3>
            <div>
              <label className="block text-xs text-[#A3AAB8] mb-1">Nome *</label>
              <input
                type="text"
                required
                value={catName}
                onChange={(e) => setCatName(e.target.value)}
                className="w-full px-3 py-2 bg-[#0B0C0E] border border-white/15 rounded-lg text-sm text-[#F2F3F5]"
              />
            </div>
            <div>
              <label className="block text-xs text-[#A3AAB8] mb-1">Modelo de Ficha Técnica</label>
              <select
                value={catTemplate}
                onChange={(e) => setCatTemplate(e.target.value as SpecTemplateType)}
                className="w-full px-3 py-2 bg-[#0B0C0E] border border-white/15 rounded-lg text-sm text-[#F2F3F5]"
              >
                <option value="acoustic_drums">Baterias Acústicas</option>
                <option value="snare">Caixas</option>
                <option value="cymbal">Pratos</option>
                <option value="electronic_drums">Baterias Eletrônicas</option>
                <option value="hardware">Ferragens</option>
                <option value="generic">Genérico / Personalizável</option>
              </select>
            </div>
            <div>
              <label className="block text-xs text-[#A3AAB8] mb-1">Subcategorias (separadas por vírgula)</label>
              <input
                type="text"
                value={catSubs}
                onChange={(e) => setCatSubs(e.target.value)}
                placeholder="Ex: Shellpack, Kit Completo"
                className="w-full px-3 py-2 bg-[#0B0C0E] border border-white/15 rounded-lg text-sm text-[#F2F3F5]"
              />
            </div>
            <div>
              <label className="block text-xs text-[#A3AAB8] mb-1">Descrição</label>
              <textarea
                rows={2}
                value={catDesc}
                onChange={(e) => setCatDesc(e.target.value)}
                className="w-full px-3 py-2 bg-[#0B0C0E] border border-white/15 rounded-lg text-sm text-[#F2F3F5]"
              />
            </div>
            <label className="inline-flex items-center gap-2 text-xs text-[#C4C9D4] cursor-pointer">
              <input
                type="checkbox"
                checked={catActive}
                onChange={(e) => setCatActive(e.target.checked)}
                className="accent-[#C9A45C]"
              />
              Categoria ativa no catálogo
            </label>
            <div className="flex gap-2">
              <button
                type="submit"
                disabled={savingCat}
                className="flex-1 inline-flex items-center justify-center gap-2 px-4 py-2 bg-[#C9A45C] text-[#0B0C0E] text-xs font-semibold rounded-lg cursor-pointer"
              >
                <Plus className="w-4 h-4" />
                {catId ? 'Atualizar' : 'Salvar Categoria'}
              </button>
              {catId && (
                <button
                  type="button"
                  onClick={resetCatForm}
                  className="px-3 py-2 bg-[#1C1F24] border border-white/10 rounded-lg text-xs text-[#C4C9D4] cursor-pointer"
                >
                  Cancelar
                </button>
              )}
            </div>
          </form>

          <div className="lg:col-span-8 bg-[#14161A] border border-white/10 rounded-xl overflow-hidden">
            <div className="divide-y divide-white/10">
              {categories.map((cat, idx) => (
                <div key={cat.id} className="p-4 flex items-center justify-between gap-4">
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="font-mono-tabular text-xs text-[#C9A45C]">
                        {String(idx + 1).padStart(2, '0')}
                      </span>
                      <span className="font-semibold text-sm text-[#F2F3F5]">{cat.name}</span>
                      {!cat.active && (
                        <span className="text-[11px] text-rose-400">(Inativa)</span>
                      )}
                    </div>
                    {cat.subcategories.length > 0 && (
                      <div className="text-xs text-[#8D95A5] truncate mt-0.5">
                        Subcategorias: {cat.subcategories.join(' · ')}
                      </div>
                    )}
                  </div>
                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      onClick={() => void moveCategoryOrder(idx, -1)}
                      disabled={idx === 0}
                      className="p-1.5 text-[#8D95A5] hover:text-[#F2F3F5] disabled:opacity-30 cursor-pointer"
                    >
                      <ArrowUp className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => void moveCategoryOrder(idx, 1)}
                      disabled={idx === categories.length - 1}
                      className="p-1.5 text-[#8D95A5] hover:text-[#F2F3F5] disabled:opacity-30 cursor-pointer"
                    >
                      <ArrowDown className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setCatId(cat.id);
                        setCatName(cat.name);
                        setCatDesc(cat.description || '');
                        setCatSubs(cat.subcategories.join(', '));
                        setCatTemplate(cat.specTemplate);
                        setCatActive(cat.active);
                      }}
                      className="p-1.5 text-[#C4C9D4] hover:text-[#C9A45C] cursor-pointer"
                    >
                      <Edit3 className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => void deleteCategory(cat.id)}
                      className="p-1.5 text-[#8D95A5] hover:text-rose-400 cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* Manufacturers Section */}
      <section className="space-y-5 pt-6 border-t border-white/10">
        <div>
          <h2 className="font-display text-2xl font-bold text-[#F2F3F5]">Fabricantes &amp; Marcas</h2>
          <p className="text-sm text-[#8D95A5]">
            Cadastre fabricantes oficiais para padronizar fichas técnicas e catálogos por marca.
          </p>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <form
            onSubmit={handleSaveManufacturer}
            className="lg:col-span-4 bg-[#14161A] border border-white/10 rounded-xl p-5 space-y-4"
          >
            <h3 className="text-sm font-semibold text-[#C9A45C]">
              {manId ? 'Editar Fabricante' : 'Novo Fabricante'}
            </h3>
            <div>
              <label className="block text-xs text-[#A3AAB8] mb-1">Nome do fabricante *</label>
              <input
                type="text"
                required
                value={manName}
                onChange={(e) => setManName(e.target.value)}
                placeholder="Ex: Pearl, Tama, Ludwig, Zildjian..."
                className="w-full px-3 py-2 bg-[#0B0C0E] border border-white/15 rounded-lg text-sm text-[#F2F3F5]"
              />
            </div>
            <div>
              <label className="block text-xs text-[#A3AAB8] mb-1">País sede</label>
              <input
                type="text"
                value={manCountry}
                onChange={(e) => setManCountry(e.target.value)}
                placeholder="Ex: Japão, EUA, Alemanha, Brasil"
                className="w-full px-3 py-2 bg-[#0B0C0E] border border-white/15 rounded-lg text-sm text-[#F2F3F5]"
              />
            </div>
            <div>
              <label className="block text-xs text-[#A3AAB8] mb-1">Site oficial</label>
              <input
                type="text"
                value={manWebsite}
                onChange={(e) => setManWebsite(e.target.value)}
                placeholder="https://..."
                className="w-full px-3 py-2 bg-[#0B0C0E] border border-white/15 rounded-lg text-sm text-[#F2F3F5]"
              />
            </div>
            <div>
              <label className="block text-xs text-[#A3AAB8] mb-1">Observações</label>
              <textarea
                rows={2}
                value={manNotes}
                onChange={(e) => setManNotes(e.target.value)}
                className="w-full px-3 py-2 bg-[#0B0C0E] border border-white/15 rounded-lg text-sm text-[#F2F3F5]"
              />
            </div>
            <div className="flex gap-2">
              <button
                type="submit"
                disabled={savingMan}
                className="flex-1 inline-flex items-center justify-center gap-2 px-4 py-2 bg-[#C9A45C] text-[#0B0C0E] text-xs font-semibold rounded-lg cursor-pointer"
              >
                <Plus className="w-4 h-4" />
                {manId ? 'Atualizar' : 'Cadastrar Fabricante'}
              </button>
              {manId && (
                <button
                  type="button"
                  onClick={resetManForm}
                  className="px-3 py-2 bg-[#1C1F24] border border-white/10 rounded-lg text-xs text-[#C4C9D4] cursor-pointer"
                >
                  Cancelar
                </button>
              )}
            </div>
          </form>

          <div className="lg:col-span-8 bg-[#14161A] border border-white/10 rounded-xl overflow-hidden">
            {manufacturers.length === 0 ? (
              <div className="p-8 text-center text-xs text-[#8D95A5]">
                Nenhum fabricante cadastrado ainda. Utilize o formulário ao lado para adicionar.
              </div>
            ) : (
              <div className="divide-y divide-white/10">
                {manufacturers.map((m) => (
                  <div key={m.id} className="p-4 flex items-center justify-between gap-4">
                    <div>
                      <div className="font-semibold text-sm text-[#F2F3F5]">{m.name}</div>
                      <div className="text-xs text-[#8D95A5]">
                        {[m.country, m.website].filter(Boolean).join(' · ') || 'Sem detalhes adicionais'}
                      </div>
                    </div>
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => {
                          setManId(m.id);
                          setManName(m.name);
                          setManCountry(m.country || '');
                          setManWebsite(m.website || '');
                          setManNotes(m.notes || '');
                        }}
                        className="p-1.5 text-[#C4C9D4] hover:text-[#C9A45C] cursor-pointer"
                      >
                        <Edit3 className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => void deleteManufacturer(m.id)}
                        className="p-1.5 text-[#8D95A5] hover:text-rose-400 cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </section>
    </div>
  );
};
