export function mergeMarkers(content, replacements = {}) {
  let output = content;
  for (const [marker, snippet] of Object.entries(replacements)) {
    if (output.includes(marker)) {
      output = output.split(marker).join(snippet || '');
    }
  }
  return output;
}

export function buildServerRouteMarkers(resolvedModules) {
  const importLines = [];
  const mountLines = [];

  if (resolvedModules.includes('auth')) {
    importLines.push("import authRoutes from './routes/authRoutes.js';");
    mountLines.push("app.use('/api/v1/auth', authRoutes);");
  }
  if (resolvedModules.includes('products')) {
    importLines.push("import productRoutes from './routes/productRoutes.js';");
    mountLines.push("app.use('/api/v1/products', productRoutes);");
  }
  if (resolvedModules.includes('cart')) {
    importLines.push("import cartRoutes from './routes/cartRoutes.js';");
    mountLines.push("app.use('/api/v1/cart', cartRoutes);");
  }
  if (resolvedModules.includes('orders')) {
    importLines.push("import orderRoutes from './routes/orderRoutes.js';");
    mountLines.push("app.use('/api/v1/orders', orderRoutes);");
  }
  if (resolvedModules.includes('payments')) {
    importLines.push("import paymentRoutes from './routes/paymentRoutes.js';");
    mountLines.push("app.use('/api/v1/payments', paymentRoutes);");
  }
  if (resolvedModules.includes('admin')) {
    importLines.push("import adminRoutes from './routes/adminRoutes.js';");
    mountLines.push("app.use('/api/v1/admin', adminRoutes);");
  }
  if (resolvedModules.includes('reviews')) {
    importLines.push("import reviewRoutes from './routes/reviewRoutes.js';");
    mountLines.push("app.use('/api/v1/reviews', reviewRoutes);");
  }
  if (resolvedModules.includes('coupons')) {
    importLines.push("import couponRoutes from './routes/couponRoutes.js';");
    mountLines.push("app.use('/api/v1/coupons', couponRoutes);");
  }
  if (resolvedModules.includes('wishlist')) {
    importLines.push("import wishlistRoutes from './routes/wishlistRoutes.js';");
    mountLines.push("app.use('/api/v1/wishlist', wishlistRoutes);");
  }

  return {
    '// @MODULE_ROUTES_IMPORTS': importLines.join('\n'),
    '// @MODULE_ROUTES_MOUNT': mountLines.join('\n'),
  };
}

export function buildClientAppMarkers(resolvedModules) {
  const imports = [];
  const routes = [];
  const navLinks = [];

  if (resolvedModules.includes('products')) {
    imports.push("import ProductsPage from './pages/ProductsPage.jsx';");
    imports.push("import ProductDetailPage from './pages/ProductDetailPage.jsx';");
    routes.push('<Route path="/products" element={<ProductsPage />} />');
    routes.push('<Route path="/products/:id" element={<ProductDetailPage />} />');
    navLinks.push('<Link to="/products" className="hover:opacity-80">Products</Link>');
  }

  if (resolvedModules.includes('cart')) {
    imports.push("import { CartProvider } from './context/CartContext.jsx';");
    imports.push("import CartPage from './pages/CartPage.jsx';");
    routes.push('<Route path="/cart" element={<CartPage />} />');
  }

  if (resolvedModules.includes('orders')) {
    imports.push("import CheckoutPage from './pages/CheckoutPage.jsx';");
    imports.push("import OrdersPage from './pages/OrdersPage.jsx';");
    routes.push('<Route path="/checkout" element={<CheckoutPage />} />');
    routes.push('<Route path="/orders" element={<OrdersPage />} />');
  }

  if (resolvedModules.includes('wishlist')) {
    imports.push("import WishlistPage from './pages/WishlistPage.jsx';");
    routes.push('<Route path="/wishlist" element={<WishlistPage />} />');
  }

  if (resolvedModules.includes('auth')) {
    imports.push("import { AuthProvider } from './context/AuthContext.jsx';");
    imports.push("import LoginPage from './pages/LoginPage.jsx';");
    imports.push("import RegisterPage from './pages/RegisterPage.jsx';");
    routes.push('<Route path="/login" element={<LoginPage />} />');
    routes.push('<Route path="/register" element={<RegisterPage />} />');
  }

  if (resolvedModules.includes('admin')) {
    imports.push("import AdminPage from './pages/AdminPage.jsx';");
    routes.push('<Route path="/admin" element={<AdminPage />} />');
  }

  const openProviders = [];
  const closeProviders = [];
  if (resolvedModules.includes('auth')) {
    openProviders.push('<AuthProvider>');
    closeProviders.unshift('</AuthProvider>');
  }
  if (resolvedModules.includes('cart')) {
    openProviders.push('<CartProvider>');
    closeProviders.unshift('</CartProvider>');
  }

  return {
    '// @MODULE_IMPORTS': imports.join('\n'),
    '{/* @MODULE_ROUTES */}': routes.join('\n          '),
    '{/* @MODULE_NAV_LINKS */}': navLinks.join('\n          '),
    '{/* @MODULE_PROVIDERS_OPEN */}': openProviders.join('\n      '),
    '{/* @MODULE_PROVIDERS_CLOSE */}': closeProviders.join('\n      '),
  };
}
