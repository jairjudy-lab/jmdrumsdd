import { useEffect, useState } from 'react';
import { onAuthStateChanged, type User } from 'firebase/auth';
import { doc, getDoc } from 'firebase/firestore';
import {
  BOOTSTRAP_ADMIN_EMAIL,
  DEFAULT_SETTINGS,
  INITIAL_CATEGORIES,
} from './constants/initialData';
import { auth, db } from './lib/firebase';
import {
  subscribeCategories,
  subscribeManufacturers,
  subscribePublicProducts,
  subscribeStoreSettings,
} from './services/catalogService';
import type {
  Category,
  Manufacturer,
  PublicProduct,
  StoreSettings,
} from './types/catalog';
import { ErrorBoundary } from './components/ErrorBoundary';
import { PublicStorefront } from './components/public/PublicStorefront';
import { AdminPortal } from './components/admin/AdminPortal';

function parseHashRoute(): { mode: 'public' | 'admin'; productId: string | null } {
  const hash = window.location.hash || '#/';
  if (hash.startsWith('#/admin')) {
    return { mode: 'admin', productId: null };
  }
  const prodMatch = hash.match(/^#\/produto\/([a-zA-Z0-9_-]+)/);
  if (prodMatch) {
    return { mode: 'public', productId: prodMatch[1] };
  }
  return { mode: 'public', productId: null };
}

export default function App() {
  const initialRoute = parseHashRoute();
  const [mode, setMode] = useState<'public' | 'admin'>(initialRoute.mode);
  const [selectedProductId, setSelectedProductId] = useState<string | null>(
    initialRoute.productId
  );

  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [isAdmin, setIsAdmin] = useState(false);

  const [products, setProducts] = useState<PublicProduct[]>([]);
  const [productsLoading, setProductsLoading] = useState(true);
  const [categories, setCategories] = useState<Category[]>(
    INITIAL_CATEGORIES as Category[]
  );
  const [manufacturers, setManufacturers] = useState<Manufacturer[]>([]);
  const [settings, setSettings] = useState<StoreSettings>(DEFAULT_SETTINGS);

  useEffect(() => {
    const onHashChange = () => {
      const parsed = parseHashRoute();
      setMode(parsed.mode);
      setSelectedProductId(parsed.productId);
    };
    window.addEventListener('hashchange', onHashChange);
    return () => window.removeEventListener('hashchange', onHashChange);
  }, []);

  useEffect(() => {
    const unsubAuth = onAuthStateChanged(auth, async (currentUser) => {
      setUser(currentUser);
      if (!currentUser || !currentUser.emailVerified) {
        setIsAdmin(false);
        setAuthReady(true);
        return;
      }

      if (currentUser.email === BOOTSTRAP_ADMIN_EMAIL) {
        setIsAdmin(true);
        setAuthReady(true);
        return;
      }

      try {
        const snap = await getDoc(doc(db, 'admins', currentUser.uid));
        setIsAdmin(snap.exists());
      } catch {
        setIsAdmin(false);
      } finally {
        setAuthReady(true);
      }
    });

    const unsubProducts = subscribePublicProducts(
      (list) => {
        setProducts(list);
        setProductsLoading(false);
      },
      () => setProductsLoading(false)
    );

    const unsubCategories = subscribeCategories((list) => {
      if (list.length > 0) {
        setCategories(list);
      } else {
        setCategories(INITIAL_CATEGORIES as Category[]);
      }
    });

    const unsubManufacturers = subscribeManufacturers(setManufacturers);
    const unsubSettings = subscribeStoreSettings(setSettings);

    return () => {
      unsubAuth();
      unsubProducts();
      unsubCategories();
      unsubManufacturers();
      unsubSettings();
    };
  }, []);

  const navigateToProduct = (id: string | null) => {
    setSelectedProductId(id);
    window.location.hash = id ? `#/produto/${id}` : '#/';
  };

  const navigateToAdmin = () => {
    setMode('admin');
    window.location.hash = '#/admin';
  };

  const navigateToPublic = () => {
    setMode('public');
    setSelectedProductId(null);
    window.location.hash = '#/';
  };

  return (
    <ErrorBoundary>
      {mode === 'admin' ? (
        <AdminPortal
          user={user}
          authReady={authReady}
          isAdmin={isAdmin}
          categories={categories}
          manufacturers={manufacturers}
          settings={settings}
          onExitToPublic={navigateToPublic}
        />
      ) : (
        <PublicStorefront
          products={products}
          categories={categories}
          manufacturers={manufacturers}
          settings={settings}
          loading={productsLoading}
          selectedProductId={selectedProductId}
          onSelectProduct={navigateToProduct}
          onGoAdmin={navigateToAdmin}
        />
      )}
    </ErrorBoundary>
  );
}
