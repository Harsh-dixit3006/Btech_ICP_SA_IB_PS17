import { createContext, useContext, useState } from 'react';

const DEFAULT_WIZARD_STATE = {
  buildId: null,
  buildName: 'My Commerce Store',
  store: {
    name: 'Nordic Hardware',
    currency: 'USD',
    theme: '#6366F1',
    logoUrl: '',
    description: 'Curated precision hardware and studio tools.',
  },
  selectedModules: ['auth', 'products', 'cart', 'orders', 'payments'],
  options: {
    auth: { strategy: 'jwt', roles: ['customer', 'admin'] },
    products: { categoriesEnabled: true, variantsEnabled: true, multipleImages: true },
    cart: { guestCartEnabled: true, maxQuantityPerItem: 10 },
    orders: {
      orderStatuses: ['pending', 'paid', 'processing', 'shipped', 'delivered'],
      invoiceSupport: true,
    },
    payments: { provider: 'mock', mockFallbackEnabled: true },
    admin: { analyticsWidgets: true, auditLog: true },
    reviews: { allowRatings: true, moderationEnabled: false },
    coupons: { discountTypes: 'both', usageLimitsEnabled: true },
    wishlist: { maxWishlistItems: 50 },
    search: { priceRangeFilter: true, sortOptions: true },
  },
};

const WizardContext = createContext(null);

export function WizardProvider({ children }) {
  const [draft, setDraft] = useState(DEFAULT_WIZARD_STATE);
  const [resolutionData, setResolutionData] = useState(null);

  function loadBuildIntoWizard(buildDoc) {
    if (!buildDoc) return;
    setDraft({
      buildId: buildDoc._id,
      buildName: buildDoc.name,
      store: {
        name: buildDoc.store?.name || 'Store',
        currency: buildDoc.store?.currency || 'USD',
        theme: buildDoc.store?.theme || '#6366F1',
        logoUrl: buildDoc.store?.logoUrl || '',
        description: buildDoc.store?.description || '',
      },
      selectedModules: Array.isArray(buildDoc.modules) ? buildDoc.modules : ['products'],
      options: {
        ...DEFAULT_WIZARD_STATE.options,
        ...(buildDoc.options || {}),
      },
    });
    setResolutionData(null);
  }

  function resetWizard() {
    setDraft(DEFAULT_WIZARD_STATE);
    setResolutionData(null);
  }

  return (
    <WizardContext.Provider
      value={{
        draft,
        setDraft,
        resolutionData,
        setResolutionData,
        loadBuildIntoWizard,
        resetWizard,
      }}
    >
      {children}
    </WizardContext.Provider>
  );
}

export function useWizard() {
  return useContext(WizardContext);
}
