import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import {
  DEFAULT_SETTINGS,
  INITIAL_CATEGORIES,
  formatBRL,
} from '../constants/initialData';
import { auth, db, handleFirestoreError, OperationType } from '../lib/firebase';
import type {
  AIInvestigation,
  AIReferenceCorrection,
  AdminUser,
  Category,
  Manufacturer,
  MediaAsset,
  ProductInternal,
  PublicProduct,
  StockHistoryEntry,
  StoreSettings,
} from '../types/catalog';

function createDocId(prefix: string): string {
  const rand = Math.random().toString(36).slice(2, 8);
  return `${prefix}_${Date.now()}_${rand}`.replace(/[^a-zA-Z0-9_-]/g, '');
}

// === Subscriptions ===

export function subscribePublicProducts(
  onData: (products: PublicProduct[]) => void,
  onError?: (err: unknown) => void
) {
  const q = query(
    collection(db, 'public_products'),
    where('isPublished', '==', true)
  );
  return onSnapshot(
    q,
    (snapshot) => {
      const items = snapshot.docs.map((d) => ({
        id: d.id,
        ...(d.data() as Omit<PublicProduct, 'id'>),
      }));
      items.sort((a, b) => {
        const ta = (a.createdAt as { toMillis?: () => number })?.toMillis?.() ?? 0;
        const tb = (b.createdAt as { toMillis?: () => number })?.toMillis?.() ?? 0;
        return tb - ta;
      });
      onData(items);
    },
    (error) => {
      if (onError) onError(error);
      handleFirestoreError(error, OperationType.LIST, 'public_products');
    }
  );
}

export function subscribeAllProductsAdmin(
  onData: (products: PublicProduct[]) => void,
  onError?: (err: unknown) => void
) {
  const q = query(collection(db, 'public_products'));
  return onSnapshot(
    q,
    (snapshot) => {
      const items = snapshot.docs.map((d) => ({
        id: d.id,
        ...(d.data() as Omit<PublicProduct, 'id'>),
      }));
      items.sort((a, b) => {
        const ta = (a.createdAt as { toMillis?: () => number })?.toMillis?.() ?? 0;
        const tb = (b.createdAt as { toMillis?: () => number })?.toMillis?.() ?? 0;
        return tb - ta;
      });
      onData(items);
    },
    (error) => {
      if (onError) onError(error);
      handleFirestoreError(error, OperationType.LIST, 'public_products');
    }
  );
}

export function subscribeAllInternalsAdmin(
  onData: (internals: Record<string, ProductInternal>) => void,
  onError?: (err: unknown) => void
) {
  return onSnapshot(
    collection(db, 'product_internals'),
    (snapshot) => {
      const map: Record<string, ProductInternal> = {};
      snapshot.docs.forEach((d) => {
        map[d.id] = d.data() as ProductInternal;
      });
      onData(map);
    },
    (error) => {
      if (onError) onError(error);
      handleFirestoreError(error, OperationType.LIST, 'product_internals');
    }
  );
}

export function subscribeCategories(
  onData: (categories: Category[]) => void,
  onError?: (err: unknown) => void
) {
  const q = query(collection(db, 'categories'), orderBy('order', 'asc'));
  return onSnapshot(
    q,
    (snapshot) => {
      const items = snapshot.docs.map((d) => ({
        id: d.id,
        ...(d.data() as Omit<Category, 'id'>),
      }));
      onData(items);
    },
    (error) => {
      if (onError) onError(error);
      handleFirestoreError(error, OperationType.LIST, 'categories');
    }
  );
}

export function subscribeManufacturers(
  onData: (manufacturers: Manufacturer[]) => void,
  onError?: (err: unknown) => void
) {
  const q = query(collection(db, 'manufacturers'), orderBy('name', 'asc'));
  return onSnapshot(
    q,
    (snapshot) => {
      const items = snapshot.docs.map((d) => ({
        id: d.id,
        ...(d.data() as Omit<Manufacturer, 'id'>),
      }));
      onData(items);
    },
    (error) => {
      if (onError) onError(error);
      handleFirestoreError(error, OperationType.LIST, 'manufacturers');
    }
  );
}

export function subscribeStockHistory(
  onData: (entries: StockHistoryEntry[]) => void,
  onError?: (err: unknown) => void
) {
  const q = query(collection(db, 'stock_history'), orderBy('createdAt', 'desc'));
  return onSnapshot(
    q,
    (snapshot) => {
      const items = snapshot.docs.map((d) => ({
        id: d.id,
        ...(d.data() as Omit<StockHistoryEntry, 'id'>),
      }));
      onData(items);
    },
    (error) => {
      if (onError) onError(error);
      handleFirestoreError(error, OperationType.LIST, 'stock_history');
    }
  );
}

export function subscribeStoreSettings(
  onData: (settings: StoreSettings) => void,
  onError?: (err: unknown) => void
) {
  return onSnapshot(
    doc(db, 'settings', 'institutional'),
    (snapshot) => {
      if (snapshot.exists()) {
        onData({ ...DEFAULT_SETTINGS, ...(snapshot.data() as StoreSettings) });
      } else {
        onData(DEFAULT_SETTINGS);
      }
    },
    (error) => {
      if (onError) onError(error);
      handleFirestoreError(error, OperationType.GET, 'settings/institutional');
    }
  );
}

export function subscribeAdmins(
  onData: (admins: AdminUser[]) => void,
  onError?: (err: unknown) => void
) {
  return onSnapshot(
    collection(db, 'admins'),
    (snapshot) => {
      const list = snapshot.docs.map((d) => ({
        uid: d.id,
        ...(d.data() as Omit<AdminUser, 'uid'>),
      }));
      onData(list);
    },
    (error) => {
      if (onError) onError(error);
      handleFirestoreError(error, OperationType.LIST, 'admins');
    }
  );
}

// === Single-Document Fetches ===

export async function getPublicProductById(productId: string): Promise<PublicProduct | null> {
  try {
    const snap = await getDoc(doc(db, 'public_products', productId));
    if (!snap.exists()) return null;
    return { id: snap.id, ...(snap.data() as Omit<PublicProduct, 'id'>) };
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, `public_products/${productId}`);
  }
}

export async function getProductInternalById(productId: string): Promise<ProductInternal | null> {
  try {
    const snap = await getDoc(doc(db, 'product_internals', productId));
    if (!snap.exists()) return null;
    return snap.data() as ProductInternal;
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, `product_internals/${productId}`);
  }
}

export async function getMediaAsset(mediaId: string): Promise<MediaAsset | null> {
  try {
    const snap = await getDoc(doc(db, 'media_assets', mediaId));
    if (!snap.exists()) return null;
    return { id: snap.id, ...(snap.data() as Omit<MediaAsset, 'id'>) };
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, `media_assets/${mediaId}`);
  }
}

// === Admin Bootstrap & Categories Seeding ===

export async function seedInitialCategoriesIfEmpty(): Promise<void> {
  if (!auth.currentUser) return;
  try {
    const existingSnap = await getDocs(collection(db, 'categories'));
    if (!existingSnap.empty) return;

    const batch = writeBatch(db);
    for (const cat of INITIAL_CATEGORIES) {
      const ref = doc(db, 'categories', cat.id);
      batch.set(ref, {
        name: cat.name,
        slug: cat.slug,
        description: cat.description,
        order: cat.order,
        active: cat.active,
        subcategories: cat.subcategories,
        specTemplate: cat.specTemplate,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'categories');
  }
}

export async function restoreDefaultCategories(): Promise<void> {
  if (!auth.currentUser) throw new Error('Autenticação obrigatória.');
  try {
    const batch = writeBatch(db);
    for (const cat of INITIAL_CATEGORIES) {
      const ref = doc(db, 'categories', cat.id);
      const snap = await getDoc(ref);
      if (!snap.exists()) {
        batch.set(ref, {
          name: cat.name,
          slug: cat.slug,
          description: cat.description,
          order: cat.order,
          active: cat.active,
          subcategories: cat.subcategories,
          specTemplate: cat.specTemplate,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }
    }
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'categories');
  }
}

export async function ensureDefaultSettings(): Promise<void> {
  if (!auth.currentUser) return;
  try {
    const ref = doc(db, 'settings', 'institutional');
    const snap = await getDoc(ref);
    if (!snap.exists()) {
      await setDoc(ref, {
        ...DEFAULT_SETTINGS,
        updatedBy: auth.currentUser.uid,
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'settings/institutional');
  }
}

// === Categories & Manufacturers CRUD ===

export async function saveCategory(cat: Omit<Category, 'createdAt' | 'updatedAt'>, isNew: boolean): Promise<void> {
  const path = `categories/${cat.id}`;
  try {
    if (isNew) {
      await setDoc(doc(db, 'categories', cat.id), {
        name: cat.name.slice(0, 100),
        slug: cat.slug.slice(0, 100),
        description: (cat.description || '').slice(0, 500),
        order: cat.order,
        active: cat.active,
        subcategories: cat.subcategories.slice(0, 50),
        specTemplate: cat.specTemplate,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } else {
      await updateDoc(doc(db, 'categories', cat.id), {
        name: cat.name.slice(0, 100),
        slug: cat.slug.slice(0, 100),
        description: (cat.description || '').slice(0, 500),
        order: cat.order,
        active: cat.active,
        subcategories: cat.subcategories.slice(0, 50),
        specTemplate: cat.specTemplate,
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, isNew ? OperationType.CREATE : OperationType.UPDATE, path);
  }
}

export async function deleteCategory(categoryId: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'categories', categoryId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `categories/${categoryId}`);
  }
}

export async function saveManufacturer(
  man: Omit<Manufacturer, 'createdAt' | 'updatedAt'>,
  isNew: boolean
): Promise<string> {
  const id = man.id || createDocId('man');
  const path = `manufacturers/${id}`;
  try {
    if (isNew) {
      await setDoc(doc(db, 'manufacturers', id), {
        name: man.name.slice(0, 120),
        country: (man.country || '').slice(0, 80),
        website: (man.website || '').slice(0, 250),
        notes: (man.notes || '').slice(0, 1000),
        active: man.active,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } else {
      await updateDoc(doc(db, 'manufacturers', id), {
        name: man.name.slice(0, 120),
        country: (man.country || '').slice(0, 80),
        website: (man.website || '').slice(0, 250),
        notes: (man.notes || '').slice(0, 1000),
        active: man.active,
        updatedAt: serverTimestamp(),
      });
    }
    return id;
  } catch (error) {
    handleFirestoreError(error, isNew ? OperationType.CREATE : OperationType.UPDATE, path);
  }
}

export async function deleteManufacturer(id: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'manufacturers', id));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `manufacturers/${id}`);
  }
}

// === Media Assets ===

export async function saveMediaAsset(params: {
  filename: string;
  mimeType: string;
  originalDataUrl: string;
  processedDataUrl: string;
  width?: number;
  height?: number;
  isLogo: boolean;
}): Promise<string> {
  if (!auth.currentUser) throw new Error('Autenticação administrativa obrigatória.');
  const id = createDocId('media');
  try {
    await setDoc(doc(db, 'media_assets', id), {
      filename: params.filename.slice(0, 200),
      mimeType: params.mimeType.slice(0, 64),
      originalDataUrl: params.originalDataUrl,
      processedDataUrl: params.processedDataUrl,
      width: params.width ?? 0,
      height: params.height ?? 0,
      isLogo: params.isLogo,
      uploadedBy: auth.currentUser.uid,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `media_assets/${id}`);
  }
}

export async function updateMediaAssetProcessed(
  mediaId: string,
  processedDataUrl: string,
  width?: number,
  height?: number
): Promise<void> {
  try {
    await updateDoc(doc(db, 'media_assets', mediaId), {
      processedDataUrl,
      width: width ?? 0,
      height: height ?? 0,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `media_assets/${mediaId}`);
  }
}

// === Products & Internals & History ===

async function appendStockHistory(entry: Omit<StockHistoryEntry, 'id' | 'createdAt'>) {
  const histId = createDocId('hist');
  try {
    await setDoc(doc(db, 'stock_history', histId), {
      productId: entry.productId,
      productName: entry.productName.slice(0, 200),
      sku: entry.sku.slice(0, 64),
      changeType: entry.changeType,
      previousValue: entry.previousValue.slice(0, 300),
      newValue: entry.newValue.slice(0, 300),
      note: (entry.note || '').slice(0, 500),
      changedBy: entry.changedBy.slice(0, 160),
      createdAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `stock_history/${histId}`);
  }
}

export async function saveProductWithInternal(params: {
  isNew: boolean;
  product: Omit<PublicProduct, 'createdAt' | 'updatedAt' | 'createdBy'> & { createdBy?: string };
  internal: Omit<ProductInternal, 'productId' | 'createdAt' | 'updatedAt' | 'updatedBy'>;
  previousProduct?: PublicProduct | null;
  previousInternal?: ProductInternal | null;
}): Promise<string> {
  if (!auth.currentUser) throw new Error('Autenticação administrativa obrigatória.');
  const uid = auth.currentUser.uid;
  const userEmail = auth.currentUser.email || uid;
  const productId = params.product.id || createDocId('prod');

  const safeSku = params.product.sku.trim().replace(/\s+/g, '-').replace(/[^a-zA-Z0-9_.\-]/g, '') || createDocId('SKU');

  const publicPayload = {
    sku: safeSku.slice(0, 64),
    categoryId: params.product.categoryId,
    categoryName: params.product.categoryName.slice(0, 120),
    subcategory: (params.product.subcategory || '').slice(0, 120),
    manufacturerId: (params.product.manufacturerId || '').slice(0, 128),
    manufacturerName: (params.product.manufacturerName || '').slice(0, 120),
    brand: params.product.brand.slice(0, 120),
    model: params.product.model.slice(0, 160),
    series: (params.product.series || '').slice(0, 120),
    year: (params.product.year || '').slice(0, 24),
    originCountry: (params.product.originCountry || '').slice(0, 80),
    color: (params.product.color || '').slice(0, 80),
    finish: (params.product.finish || '').slice(0, 120),
    material: (params.product.material || '').slice(0, 160),
    condition: params.product.condition,
    conservationState: (params.product.conservationState || '').slice(0, 160),
    commercialDescription: (params.product.commercialDescription || '').slice(0, 5000),
    technicalDescription: (params.product.technicalDescription || '').slice(0, 5000),
    highlights: (params.product.highlights || []).slice(0, 20),
    includedItems: (params.product.includedItems || '').slice(0, 2000),
    excludedItems: (params.product.excludedItems || '').slice(0, 2000),
    publicNotes: (params.product.publicNotes || '').slice(0, 2000),
    salePrice: Number(params.product.salePrice) || 0,
    promoPrice: Number(params.product.promoPrice) || 0,
    promoStart: (params.product.promoStart || '').slice(0, 20),
    promoEnd: (params.product.promoEnd || '').slice(0, 20),
    stockQty: Math.max(0, Number(params.product.stockQty) || 0),
    status: params.product.status,
    showroomRoom: (params.product.showroomRoom || '').slice(0, 80),
    dynamicSpecs: params.product.dynamicSpecs || { template: 'generic', customFields: [] },
    imageIds: (params.product.imageIds || []).slice(0, 20),
    thumbnailUrl: (params.product.thumbnailUrl || '').slice(0, 200000),
    featured: Boolean(params.product.featured),
    isNewArrival: Boolean(params.product.isNewArrival),
    isVintage: Boolean(params.product.isVintage),
    isProInstrument: Boolean(params.product.isProInstrument),
    isPublished: Boolean(params.product.isPublished),
    aiGeneratedContent: params.product.aiGeneratedContent || {},
  };

  const internalPayload = {
    supplier: (params.internal.supplier || '').slice(0, 160),
    acquisitionDate: (params.internal.acquisitionDate || '').slice(0, 20),
    acquisitionValue: Math.max(0, Number(params.internal.acquisitionValue) || 0),
    transportCost: Math.max(0, Number(params.internal.transportCost) || 0),
    maintenanceCost: Math.max(0, Number(params.internal.maintenanceCost) || 0),
    additionalCosts: Math.max(0, Number(params.internal.additionalCosts) || 0),
    totalCost: Math.max(0, Number(params.internal.totalCost) || 0),
    marginPercent: Number(params.internal.marginPercent) || 0,
    suggestedPrice: Math.max(0, Number(params.internal.suggestedPrice) || 0),
    showroomRoom: (params.internal.showroomRoom || '').slice(0, 80),
    showroomSector: (params.internal.showroomSector || '').slice(0, 80),
    showroomPosition: (params.internal.showroomPosition || '').slice(0, 80),
    internalNotes: (params.internal.internalNotes || '').slice(0, 3000),
    updatedBy: uid,
  };

  try {
    if (params.isNew) {
      await setDoc(doc(db, 'public_products', productId), {
        ...publicPayload,
        createdBy: uid,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      await setDoc(doc(db, 'product_internals', productId), {
        productId,
        ...internalPayload,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      await appendStockHistory({
        productId,
        productName: `${publicPayload.brand} ${publicPayload.model}`,
        sku: publicPayload.sku,
        changeType: 'created',
        previousValue: '—',
        newValue: `${publicPayload.status} (${publicPayload.stockQty} un. · ${formatBRL(publicPayload.salePrice)})`,
        note: 'Cadastro inicial do instrumento.',
        changedBy: userEmail,
      });
    } else {
      await updateDoc(doc(db, 'public_products', productId), {
        ...publicPayload,
        updatedAt: serverTimestamp(),
      });

      const intSnap = await getDoc(doc(db, 'product_internals', productId));
      if (intSnap.exists()) {
        await updateDoc(doc(db, 'product_internals', productId), {
          ...internalPayload,
          updatedAt: serverTimestamp(),
        });
      } else {
        await setDoc(doc(db, 'product_internals', productId), {
          productId,
          ...internalPayload,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }

      const prev = params.previousProduct;
      const productName = `${publicPayload.brand} ${publicPayload.model}`;
      if (prev) {
        if (prev.status !== publicPayload.status) {
          await appendStockHistory({
            productId,
            productName,
            sku: publicPayload.sku,
            changeType: 'status',
            previousValue: prev.status,
            newValue: publicPayload.status,
            note: 'Alteração de status no cadastro.',
            changedBy: userEmail,
          });
        }
        if (prev.stockQty !== publicPayload.stockQty) {
          await appendStockHistory({
            productId,
            productName,
            sku: publicPayload.sku,
            changeType: 'stock',
            previousValue: `${prev.stockQty} un.`,
            newValue: `${publicPayload.stockQty} un.`,
            note: 'Ajuste de quantidade em estoque.',
            changedBy: userEmail,
          });
        }
        if (prev.salePrice !== publicPayload.salePrice || (prev.promoPrice || 0) !== publicPayload.promoPrice) {
          await appendStockHistory({
            productId,
            productName,
            sku: publicPayload.sku,
            changeType: 'price',
            previousValue: `${formatBRL(prev.salePrice)}${prev.promoPrice ? ` (Promo ${formatBRL(prev.promoPrice)})` : ''}`,
            newValue: `${formatBRL(publicPayload.salePrice)}${publicPayload.promoPrice ? ` (Promo ${formatBRL(publicPayload.promoPrice)})` : ''}`,
            note: 'Atualização de preço de venda/promocional.',
            changedBy: userEmail,
          });
        }
      }
      if (params.previousInternal) {
        const prevLoc = `${params.previousInternal.showroomRoom} / ${params.previousInternal.showroomSector} / ${params.previousInternal.showroomPosition}`;
        const newLoc = `${internalPayload.showroomRoom} / ${internalPayload.showroomSector} / ${internalPayload.showroomPosition}`;
        if (prevLoc !== newLoc) {
          await appendStockHistory({
            productId,
            productName,
            sku: publicPayload.sku,
            changeType: 'location',
            previousValue: prevLoc,
            newValue: newLoc,
            note: 'Movimentação física no showroom.',
            changedBy: userEmail,
          });
        }
      }
    }
    return productId;
  } catch (error) {
    handleFirestoreError(error, params.isNew ? OperationType.CREATE : OperationType.UPDATE, `public_products/${productId}`);
  }
}

export async function quickUpdateProductStockOrStatus(
  product: PublicProduct,
  patch: Partial<Pick<PublicProduct, 'status' | 'stockQty' | 'salePrice' | 'promoPrice' | 'isPublished'>>
): Promise<void> {
  if (!auth.currentUser) throw new Error('Autenticação obrigatória.');
  const userEmail = auth.currentUser.email || auth.currentUser.uid;
  try {
    await updateDoc(doc(db, 'public_products', product.id), {
      ...patch,
      updatedAt: serverTimestamp(),
    });
    const productName = `${product.brand} ${product.model}`;
    if (patch.status && patch.status !== product.status) {
      await appendStockHistory({
        productId: product.id,
        productName,
        sku: product.sku,
        changeType: 'status',
        previousValue: product.status,
        newValue: patch.status,
        note: 'Atualização rápida no controle de estoque.',
        changedBy: userEmail,
      });
    }
    if (typeof patch.stockQty === 'number' && patch.stockQty !== product.stockQty) {
      await appendStockHistory({
        productId: product.id,
        productName,
        sku: product.sku,
        changeType: 'stock',
        previousValue: `${product.stockQty} un.`,
        newValue: `${patch.stockQty} un.`,
        note: 'Ajuste rápido de quantidade.',
        changedBy: userEmail,
      });
    }
    if (typeof patch.salePrice === 'number' && patch.salePrice !== product.salePrice) {
      await appendStockHistory({
        productId: product.id,
        productName,
        sku: product.sku,
        changeType: 'price',
        previousValue: formatBRL(product.salePrice),
        newValue: formatBRL(patch.salePrice),
        note: 'Alteração rápida de preço.',
        changedBy: userEmail,
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `public_products/${product.id}`);
  }
}

export async function duplicateProduct(source: PublicProduct, sourceInternal?: ProductInternal | null): Promise<string> {
  if (!auth.currentUser) throw new Error('Autenticação obrigatória.');
  const newId = createDocId('prod');
  const newSku = `${source.sku}-CP${String(Math.floor(10 + Math.random() * 89))}`;
  return saveProductWithInternal({
    isNew: true,
    product: {
      ...source,
      id: newId,
      sku: newSku,
      model: `${source.model} (Cópia)`,
      isPublished: false,
      status: 'Aguardando cadastro',
    },
    internal: sourceInternal
      ? {
          supplier: sourceInternal.supplier,
          acquisitionDate: sourceInternal.acquisitionDate,
          acquisitionValue: sourceInternal.acquisitionValue,
          transportCost: sourceInternal.transportCost,
          maintenanceCost: sourceInternal.maintenanceCost,
          additionalCosts: sourceInternal.additionalCosts,
          totalCost: sourceInternal.totalCost,
          marginPercent: sourceInternal.marginPercent,
          suggestedPrice: sourceInternal.suggestedPrice,
          showroomRoom: sourceInternal.showroomRoom,
          showroomSector: sourceInternal.showroomSector,
          showroomPosition: sourceInternal.showroomPosition,
          internalNotes: sourceInternal.internalNotes,
        }
      : {
          supplier: '',
          acquisitionDate: '',
          acquisitionValue: 0,
          transportCost: 0,
          maintenanceCost: 0,
          additionalCosts: 0,
          totalCost: 0,
          marginPercent: 0,
          suggestedPrice: 0,
          showroomRoom: source.showroomRoom || '',
          showroomSector: '',
          showroomPosition: '',
          internalNotes: '',
        },
  });
}

export async function deleteProductCascade(productId: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'public_products', productId));
    await deleteDoc(doc(db, 'product_internals', productId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `public_products/${productId}`);
  }
}

// === Settings & Admins ===

export async function saveStoreSettings(settings: StoreSettings): Promise<void> {
  if (!auth.currentUser) throw new Error('Autenticação obrigatória.');
  const ref = doc(db, 'settings', 'institutional');
  try {
    const snap = await getDoc(ref);
    const payload = {
      storeName: settings.storeName.slice(0, 120),
      slogan: (settings.slogan || '').slice(0, 240),
      logoDataUrl: (settings.logoDataUrl || '').slice(0, 300000),
      whatsappNumber: (settings.whatsappNumber || '').slice(0, 32),
      instagramHandle: (settings.instagramHandle || '').slice(0, 80),
      email: (settings.email || '').slice(0, 160),
      address: (settings.address || '').slice(0, 300),
      cityState: (settings.cityState || '').slice(0, 120),
      businessHours: (settings.businessHours || '').slice(0, 200),
      showroomIntro: (settings.showroomIntro || '').slice(0, 1500),
      showroomRooms: (settings.showroomRooms || []).slice(0, 12),
      skuPrefix: (settings.skuPrefix || 'JM').slice(0, 16),
      updatedBy: auth.currentUser.uid,
      updatedAt: serverTimestamp(),
    };
    if (snap.exists()) {
      await updateDoc(ref, payload);
    } else {
      await setDoc(ref, payload);
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'settings/institutional');
  }
}

export async function addAdminUser(uid: string, email: string, name: string, role: 'admin' | 'super_admin'): Promise<void> {
  try {
    await setDoc(doc(db, 'admins', uid), {
      email: email.slice(0, 160),
      name: name.slice(0, 120),
      role,
      createdAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `admins/${uid}`);
  }
}

export async function removeAdminUser(uid: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'admins', uid));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `admins/${uid}`);
  }
}

// === Backup Export & Import ===

export function exportProductsCSV(
  products: PublicProduct[],
  internals: Record<string, ProductInternal>
): string {
  const headers = [
    'SKU',
    'Categoria',
    'Subcategoria',
    'Fabricante',
    'Marca',
    'Modelo',
    'Série',
    'Ano',
    'Condição',
    'Status',
    'Publicado',
    'Estoque',
    'Preço Venda (BRL)',
    'Preço Promo (BRL)',
    'Custo Total (BRL)',
    'Margem (%)',
    'Fornecedor',
    'Sala Showroom',
    'Setor',
    'Posição',
  ];
  const esc = (v: unknown) => `"${String(v ?? '').replace(/"/g, '""')}"`;
  const rows = products.map((p) => {
    const intr = internals[p.id];
    return [
      p.sku,
      p.categoryName,
      p.subcategory,
      p.manufacturerName,
      p.brand,
      p.model,
      p.series,
      p.year,
      p.condition,
      p.status,
      p.isPublished ? 'Sim' : 'Não',
      p.stockQty,
      p.salePrice,
      p.promoPrice || 0,
      intr?.totalCost ?? 0,
      intr?.marginPercent ?? 0,
      intr?.supplier ?? '',
      intr?.showroomRoom || p.showroomRoom || '',
      intr?.showroomSector || '',
      intr?.showroomPosition || '',
    ]
      .map(esc)
      .join(';');
  });
  return '\uFEFF' + [headers.map(esc).join(';'), ...rows].join('\n');
}

export async function importBackupJSON(rawJson: string): Promise<{ importedProducts: number; importedCategories: number; importedManufacturers: number }> {
  if (!auth.currentUser) throw new Error('Autenticação obrigatória.');
  const parsed = JSON.parse(rawJson) as {
    categories?: Array<Omit<Category, 'createdAt' | 'updatedAt'>>;
    manufacturers?: Array<Omit<Manufacturer, 'createdAt' | 'updatedAt'>>;
    products?: PublicProduct[];
    internals?: Record<string, ProductInternal>;
  };

  let importedCategories = 0;
  let importedManufacturers = 0;
  let importedProducts = 0;

  if (Array.isArray(parsed.categories)) {
    for (const c of parsed.categories) {
      if (c?.id && c?.name && c?.slug) {
        const snap = await getDoc(doc(db, 'categories', c.id));
        await saveCategory(c, !snap.exists());
        importedCategories++;
      }
    }
  }

  if (Array.isArray(parsed.manufacturers)) {
    for (const m of parsed.manufacturers) {
      if (m?.id && m?.name) {
        const snap = await getDoc(doc(db, 'manufacturers', m.id));
        await saveManufacturer(m, !snap.exists());
        importedManufacturers++;
      }
    }
  }

  if (Array.isArray(parsed.products)) {
    for (const p of parsed.products) {
      if (p?.id && p?.sku && p?.categoryId && p?.brand && p?.model) {
        const snap = await getDoc(doc(db, 'public_products', p.id));
        const intr = parsed.internals?.[p.id];
        await saveProductWithInternal({
          isNew: !snap.exists(),
          product: p,
          internal: intr
            ? {
                supplier: intr.supplier || '',
                acquisitionDate: intr.acquisitionDate || '',
                acquisitionValue: Number(intr.acquisitionValue) || 0,
                transportCost: Number(intr.transportCost) || 0,
                maintenanceCost: Number(intr.maintenanceCost) || 0,
                additionalCosts: Number(intr.additionalCosts) || 0,
                totalCost: Number(intr.totalCost) || 0,
                marginPercent: Number(intr.marginPercent) || 0,
                suggestedPrice: Number(intr.suggestedPrice) || 0,
                showroomRoom: intr.showroomRoom || '',
                showroomSector: intr.showroomSector || '',
                showroomPosition: intr.showroomPosition || '',
                internalNotes: intr.internalNotes || '',
              }
            : {
                supplier: '',
                acquisitionDate: '',
                acquisitionValue: 0,
                transportCost: 0,
                maintenanceCost: 0,
                additionalCosts: 0,
                totalCost: 0,
                marginPercent: 0,
                suggestedPrice: 0,
                showroomRoom: p.showroomRoom || '',
                showroomSector: '',
                showroomPosition: '',
                internalNotes: '',
              },
        });
        importedProducts++;
      }
    }
  }

  return { importedProducts, importedCategories, importedManufacturers };
}

// === Módulo Identificar Bateria com IA ===

export function subscribeAIInvestigations(
  onData: (items: AIInvestigation[]) => void,
  onError?: (err: unknown) => void
) {
  const q = query(collection(db, 'ai_investigations'), orderBy('updatedAt', 'desc'));
  return onSnapshot(
    q,
    (snapshot) => {
      const list = snapshot.docs.map((d) => ({
        id: d.id,
        ...(d.data() as Omit<AIInvestigation, 'id'>),
      }));
      onData(list);
    },
    (error) => {
      if (onError) onError(error);
      handleFirestoreError(error, OperationType.LIST, 'ai_investigations');
    }
  );
}

export async function saveAIInvestigation(
  investigation: Omit<AIInvestigation, 'createdBy' | 'createdAt' | 'updatedAt'> & { id?: string },
  isNew: boolean
): Promise<string> {
  if (!auth.currentUser) throw new Error('Autenticação administrativa obrigatória.');
  const id = investigation.id || createDocId('inv');
  const path = `ai_investigations/${id}`;
  const payload = {
    title: investigation.title.slice(0, 200),
    status: investigation.status,
    imageIds: (investigation.imageIds || []).slice(0, 20),
    imageTags: (investigation.imageTags || []).slice(0, 20),
    primaryImageId: (investigation.primaryImageId || '').slice(0, 128),
    adminNotes: (investigation.adminNotes || '').slice(0, 3000),
    analysisResult: investigation.analysisResult || {},
    consultedSources: (investigation.consultedSources || []).slice(0, 40),
    researchHistory: (investigation.researchHistory || []).slice(0, 30),
    adminCorrections: investigation.adminCorrections || {},
    linkedProductId: (investigation.linkedProductId || '').slice(0, 128),
  };

  try {
    if (isNew) {
      await setDoc(doc(db, 'ai_investigations', id), {
        ...payload,
        createdBy: auth.currentUser.uid,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } else {
      await updateDoc(doc(db, 'ai_investigations', id), {
        ...payload,
        updatedAt: serverTimestamp(),
      });
    }
    return id;
  } catch (error) {
    handleFirestoreError(error, isNew ? OperationType.CREATE : OperationType.UPDATE, path);
  }
}

export async function deleteAIInvestigation(id: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'ai_investigations', id));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `ai_investigations/${id}`);
  }
}

export function subscribeAIReferenceCorrections(
  onData: (items: AIReferenceCorrection[]) => void,
  onError?: (err: unknown) => void
) {
  const q = query(collection(db, 'ai_reference_corrections'), orderBy('createdAt', 'desc'));
  return onSnapshot(
    q,
    (snapshot) => {
      const list = snapshot.docs.map((d) => ({
        id: d.id,
        ...(d.data() as Omit<AIReferenceCorrection, 'id'>),
      }));
      onData(list);
    },
    (error) => {
      if (onError) onError(error);
      handleFirestoreError(error, OperationType.LIST, 'ai_reference_corrections');
    }
  );
}

export async function saveAIReferenceCorrection(
  correction: Omit<AIReferenceCorrection, 'id' | 'approvedBy' | 'createdAt'>
): Promise<string> {
  if (!auth.currentUser) throw new Error('Autenticação administrativa obrigatória.');
  const id = createDocId('ref');
  try {
    await setDoc(doc(db, 'ai_reference_corrections', id), {
      detectedSummary: (correction.detectedSummary || '').slice(0, 240),
      approvedBrand: correction.approvedBrand.slice(0, 120),
      approvedModel: correction.approvedModel.slice(0, 160),
      approvedSeries: (correction.approvedSeries || '').slice(0, 120),
      approvedYear: (correction.approvedYear || '').slice(0, 40),
      correctionNotes: (correction.correctionNotes || '').slice(0, 2000),
      investigationId: (correction.investigationId || '').slice(0, 128),
      approvedBy: (auth.currentUser.email || auth.currentUser.uid).slice(0, 160),
      createdAt: serverTimestamp(),
    });
    return id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `ai_reference_corrections/${id}`);
  }
}
