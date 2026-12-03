export const DEFAULT_MODULE_CATALOGUE = [
  {
    key: 'auth',
    name: 'Authentication & RBAC',
    description:
      'User registration, login, bcrypt password hashing, JWT or session auth, and role-based access control.',
    dependsOn: [],
    category: 'Core',
    order: 1,
    icon: 'ShieldCheck',
    isActive: true,
    options: {
      strategy: {
        type: 'select',
        label: 'Auth Strategy',
        choices: ['jwt', 'session'],
        default: 'jwt',
      },
      roles: {
        type: 'multiselect',
        label: 'Enabled User Roles',
        choices: ['customer', 'admin', 'moderator'],
        default: ['customer', 'admin'],
      },
    },
    envKeys: [
      {
        key: 'JWT_SECRET',
        description: 'Secret key used to sign authentication tokens',
        example: 'replace_with_long_random_secret',
        required: true,
      },
      {
        key: 'JWT_EXPIRES_IN',
        description: 'Token expiration duration',
        example: '7d',
        required: false,
      },
    ],
    templates: [
      'server/src/models/User.js',
      'server/src/middleware/auth.js',
      'server/src/controllers/authController.js',
      'server/src/routes/authRoutes.js',
      'client/src/context/AuthContext.jsx',
      'client/src/pages/LoginPage.jsx',
      'client/src/pages/RegisterPage.jsx',
    ],
  },
  {
    key: 'products',
    name: 'Products & Catalog',
    description:
      'Product catalog schema, listing & detail APIs, category management, variants, and storefront product grid.',
    dependsOn: [],
    category: 'Core',
    order: 2,
    icon: 'Package',
    isActive: true,
    options: {
      categoriesEnabled: {
        type: 'boolean',
        label: 'Enable Product Categories',
        default: true,
      },
      variantsEnabled: {
        type: 'boolean',
        label: 'Enable Product Variants (Size/Color)',
        default: true,
      },
      multipleImages: {
        type: 'boolean',
        label: 'Support Multiple Product Images',
        default: true,
      },
    },
    envKeys: [
      {
        key: 'DEFAULT_CURRENCY',
        description: 'Default storefront currency code (INR, USD, EUR)',
        example: 'USD',
        required: false,
      },
    ],
    templates: [
      'server/src/models/Product.js',
      'server/src/controllers/productController.js',
      'server/src/routes/productRoutes.js',
      'client/src/components/ProductCard.jsx',
      'client/src/pages/ProductsPage.jsx',
      'client/src/pages/ProductDetailPage.jsx',
    ],
  },
  {
    key: 'cart',
    name: 'Shopping Cart',
    description:
      'Persistent cart state with quantity updates, item removal, subtotal calculations, and optional guest cart support.',
    dependsOn: ['products'],
    category: 'Commerce',
    order: 3,
    icon: 'ShoppingCart',
    isActive: true,
    options: {
      guestCartEnabled: {
        type: 'boolean',
        label: 'Allow Guest Cart Before Sign-In',
        default: true,
      },
      maxQuantityPerItem: {
        type: 'number',
        label: 'Max Quantity Per Item',
        default: 10,
      },
    },
    envKeys: [],
    templates: [
      'server/src/models/Cart.js',
      'server/src/controllers/cartController.js',
      'server/src/routes/cartRoutes.js',
      'client/src/context/CartContext.jsx',
      'client/src/pages/CartPage.jsx',
    ],
  },
  {
    key: 'orders',
    name: 'Checkout & Orders',
    description:
      'End-to-end checkout flow, order creation linked to User & Product documents, order history, and invoice generation.',
    dependsOn: ['cart', 'products', 'auth'],
    category: 'Commerce',
    order: 4,
    icon: 'ClipboardList',
    isActive: true,
    options: {
      orderStatuses: {
        type: 'multiselect',
        label: 'Order Lifecycle Statuses',
        choices: ['pending', 'paid', 'processing', 'shipped', 'delivered', 'cancelled'],
        default: ['pending', 'paid', 'processing', 'shipped', 'delivered'],
      },
      invoiceSupport: {
        type: 'boolean',
        label: 'Generate Printable Order Invoices',
        default: true,
      },
    },
    envKeys: [],
    templates: [
      'server/src/models/Order.js',
      'server/src/controllers/orderController.js',
      'server/src/routes/orderRoutes.js',
      'client/src/pages/CheckoutPage.jsx',
      'client/src/pages/OrdersPage.jsx',
    ],
  },
  {
    key: 'payments',
    name: 'Payments Gateway',
    description:
      'Checkout payment intent and verification endpoints with Stripe/Razorpay test modes and clearly labeled mock mode.',
    dependsOn: ['orders'],
    category: 'Commerce',
    order: 5,
    icon: 'CreditCard',
    isActive: true,
    options: {
      provider: {
        type: 'select',
        label: 'Payment Provider Mode',
        choices: ['mock', 'stripe_test', 'razorpay_test'],
        default: 'mock',
      },
      mockFallbackEnabled: {
        type: 'boolean',
        label: 'Enable Explicit Mock Payment Fallback',
        default: true,
      },
    },
    envKeys: [
      {
        key: 'PAYMENT_MODE',
        description: 'Active payment mode (mock, stripe_test, or razorpay_test)',
        example: 'mock',
        required: true,
      },
      {
        key: 'STRIPE_SECRET_KEY',
        description: 'Stripe test secret key (required if using stripe_test)',
        example: 'sk_test_replace_me',
        required: false,
        whenOption: { key: 'provider', value: 'stripe_test' },
      },
      {
        key: 'STRIPE_PUBLISHABLE_KEY',
        description: 'Stripe test publishable key',
        example: 'pk_test_replace_me',
        required: false,
        whenOption: { key: 'provider', value: 'stripe_test' },
      },
      {
        key: 'RAZORPAY_KEY_ID',
        description: 'Razorpay test key ID (required if using razorpay_test)',
        example: 'rzp_test_replace_me',
        required: false,
        whenOption: { key: 'provider', value: 'razorpay_test' },
      },
      {
        key: 'RAZORPAY_KEY_SECRET',
        description: 'Razorpay test key secret',
        example: 'replace_with_razorpay_secret',
        required: false,
        whenOption: { key: 'provider', value: 'razorpay_test' },
      },
    ],
    templates: [
      'server/src/controllers/paymentController.js',
      'server/src/routes/paymentRoutes.js',
    ],
  },
  {
    key: 'admin',
    name: 'Admin Dashboard',
    description:
      'Role-protected store management console for managing products, updating order statuses, and moderating store data.',
    dependsOn: ['auth'],
    category: 'Operations',
    order: 6,
    icon: 'LayoutDashboard',
    isActive: true,
    options: {
      analyticsWidgets: {
        type: 'boolean',
        label: 'Show Real Store Revenue & Order Counters',
        default: true,
      },
      auditLog: {
        type: 'boolean',
        label: 'Track Order Status Change Timestamps',
        default: true,
      },
    },
    envKeys: [
      {
        key: 'ADMIN_EMAIL',
        description: 'Initial admin email used by the local seed script',
        example: 'admin@store.local',
        required: false,
      },
      {
        key: 'ADMIN_PASSWORD',
        description: 'Initial admin password used by the local seed script',
        example: 'ChangeMe123!',
        required: false,
      },
    ],
    templates: [
      'server/src/controllers/adminController.js',
      'server/src/routes/adminRoutes.js',
      'client/src/pages/AdminPage.jsx',
    ],
  },
  {
    key: 'reviews',
    name: 'Reviews & Ratings',
    description:
      'Verified customer product ratings, written feedback, average score aggregation, and optional admin moderation.',
    dependsOn: ['products', 'auth'],
    category: 'Engagement',
    order: 7,
    icon: 'Star',
    isActive: true,
    options: {
      allowRatings: {
        type: 'boolean',
        label: 'Allow 1-5 Star Ratings',
        default: true,
      },
      moderationEnabled: {
        type: 'boolean',
        label: 'Require Admin Approval Before Publishing',
        default: false,
      },
    },
    envKeys: [],
    templates: [
      'server/src/models/Review.js',
      'server/src/controllers/reviewController.js',
      'server/src/routes/reviewRoutes.js',
    ],
  },
  {
    key: 'coupons',
    name: 'Promo Coupons',
    description:
      'Discount codes supporting percentage or fixed-amount reductions, expiration dates, and per-coupon usage limits.',
    dependsOn: ['orders'],
    category: 'Growth',
    order: 8,
    icon: 'Tag',
    isActive: true,
    options: {
      discountTypes: {
        type: 'select',
        label: 'Supported Discount Types',
        choices: ['both', 'percentage', 'fixed'],
        default: 'both',
      },
      usageLimitsEnabled: {
        type: 'boolean',
        label: 'Enforce Maximum Redemption Limits',
        default: true,
      },
    },
    envKeys: [],
    templates: [
      'server/src/models/Coupon.js',
      'server/src/controllers/couponController.js',
      'server/src/routes/couponRoutes.js',
    ],
  },
  {
    key: 'wishlist',
    name: 'Customer Wishlist',
    description:
      'Authenticated saved-items list allowing shoppers to bookmark products and move items directly to their cart.',
    dependsOn: ['products', 'auth'],
    category: 'Engagement',
    order: 9,
    icon: 'Heart',
    isActive: true,
    options: {
      maxWishlistItems: {
        type: 'number',
        label: 'Maximum Saved Items Per User',
        default: 50,
      },
    },
    envKeys: [],
    templates: [
      'server/src/models/Wishlist.js',
      'server/src/controllers/wishlistController.js',
      'server/src/routes/wishlistRoutes.js',
      'client/src/pages/WishlistPage.jsx',
    ],
  },
  {
    key: 'search',
    name: 'Search & Filter',
    description:
      'Keyword search, category filtering, min/max price range filtering, and catalog sorting on the API and storefront.',
    dependsOn: ['products'],
    category: 'Discovery',
    order: 10,
    icon: 'Search',
    isActive: true,
    options: {
      priceRangeFilter: {
        type: 'boolean',
        label: 'Enable Min/Max Price Range Filter',
        default: true,
      },
      sortOptions: {
        type: 'boolean',
        label: 'Enable Price & Newest Sorting',
        default: true,
      },
    },
    envKeys: [],
    templates: ['server/src/controllers/searchController.js'],
  },
];
