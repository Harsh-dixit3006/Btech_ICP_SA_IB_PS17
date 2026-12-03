import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  Box,
  ClipboardList,
  CreditCard,
  GitBranch,
  Heart,
  LayoutDashboard,
  Package,
  Search,
  ShieldCheck,
  ShoppingCart,
  Star,
  Tag,
} from 'lucide-react';
import { api } from '../services/api.js';
import { useAuth } from '../context/AuthContext.jsx';

const ICON_MAP = {
  ShieldCheck,
  Package,
  ShoppingCart,
  ClipboardList,
  CreditCard,
  LayoutDashboard,
  Star,
  Tag,
  Heart,
  Search,
  Box,
};

export default function LandingPage() {
  const { user } = useAuth();
  const [modules, setModules] = useState([]);

  useEffect(() => {
    api
      .get('/modules')
      .then((res) => setModules(res.data?.data?.modules || []))
      .catch(() => setModules([]));
  }, []);

  return (
    <div className="space-y-24 pb-20">
      {/* Hero Section */}
      <section className="max-w-7xl mx-auto px-6 pt-14 lg:pt-20">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-stretch">
          <div className="lg:col-span-6 flex flex-col justify-center space-y-6">
            <p className="text-xs font-mono text-[#14B8A6] tracking-wide">
              MERN Code-Generation Engine
            </p>
            <h1
              className="text-4xl lg:text-5xl font-bold text-[#E5E9F5] leading-[1.12] tracking-tight"
              style={{ textWrap: 'balance' }}
            >
              Configure modular e-commerce stores and download runnable MERN codebases
            </h1>
            <p className="text-base text-[#8A93AD] leading-relaxed max-w-xl">
              Select your storefront branding, choose commerce modules, let the dependency engine
              resolve prerequisites topologically, and export a formatted, independent React,
              Express, and MongoDB project as a ZIP archive.
            </p>
            <div className="flex flex-wrap items-center gap-4 pt-2">
              <Link
                to={user ? '/build' : '/signup'}
                className="inline-flex items-center gap-2 px-6 py-3 rounded-lg bg-[#6366F1] text-sm font-semibold text-white hover:bg-[#5558E6] transition-colors whitespace-nowrap shrink-0"
              >
                <span>{user ? 'Open Store Builder' : 'Get Started'}</span>
                <ArrowRight className="w-4 h-4" />
              </Link>
              <Link
                to={user ? '/dashboard' : '/login'}
                className="inline-flex items-center px-5 py-3 rounded-lg border border-[#27304A] bg-[#151B2E] text-sm font-medium text-[#E5E9F5] hover:border-[#6366F1] transition-colors whitespace-nowrap shrink-0"
              >
                {user ? 'View Saved Builds' : 'Sign In'}
              </Link>
            </div>
          </div>

          <div className="lg:col-span-6">
            <div className="h-full rounded-xl border border-[#27304A] bg-[#151B2E] overflow-hidden">
              <img
                src="/src/assets/images/hero_store_architecture_1796295361534.jpg"
                alt="Modular MERN e-commerce storefront architecture blocks"
                className="w-full h-full object-cover min-h-[280px]"
                referrerPolicy="no-referrer"
              />
            </div>
          </div>
        </div>
      </section>

      {/* How It Works */}
      <section className="max-w-7xl mx-auto px-6 space-y-8">
        <div className="max-w-2xl space-y-2">
          <h2 className="text-2xl lg:text-3xl font-bold text-[#E5E9F5]">
            How the builder pipeline works
          </h2>
          <p className="text-sm text-[#8A93AD]">
            Every downloaded ZIP is deterministically assembled from EJS templates, Prettier
            formatting, and marker-based route merging.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          <div className="rounded-xl border border-[#27304A] bg-[#151B2E] p-6 space-y-3">
            <p className="text-xs font-mono text-[#6366F1]">01. Configure & Select</p>
            <h3 className="text-lg font-semibold text-[#E5E9F5]">Store Basics & Modules</h3>
            <p className="text-sm text-[#8A93AD] leading-relaxed">
              Define store name, currency (INR, USD, EUR), accent theme, and toggle modules from
              catalog and cart to payments and reviews.
            </p>
          </div>
          <div className="rounded-xl border border-[#27304A] bg-[#151B2E] p-6 space-y-3">
            <p className="text-xs font-mono text-[#14B8A6]">02. Resolve Graph</p>
            <h3 className="text-lg font-semibold text-[#E5E9F5]">Automatic Dependencies</h3>
            <p className="text-sm text-[#8A93AD] leading-relaxed">
              Enabling Payments automatically resolves Orders, Cart, Products, and Auth in
              topological order while rejecting cycles or invalid states.
            </p>
          </div>
          <div className="rounded-xl border border-[#27304A] bg-[#151B2E] p-6 space-y-3">
            <p className="text-xs font-mono text-[#F59E0B]">03. Generate & Run</p>
            <h3 className="text-lg font-semibold text-[#E5E9F5]">Independent MERN ZIP</h3>
            <p className="text-sm text-[#8A93AD] leading-relaxed">
              Outputs Express routes, Mongoose schemas, React pages, dynamic .env.example, seed
              scripts, and README packaged via archiver.
            </p>
          </div>
        </div>
      </section>

      {/* Module Catalogue Showcase */}
      <section className="max-w-7xl mx-auto px-6 space-y-8">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div className="space-y-2">
            <h2 className="text-2xl lg:text-3xl font-bold text-[#E5E9F5]">
              Centralized Module Catalogue
            </h2>
            <p className="text-sm text-[#8A93AD]">
              Live modules loaded from the builder database with explicit dependency edges.
            </p>
          </div>
          <Link
            to="/build"
            className="text-sm font-medium text-[#6366F1] hover:underline whitespace-nowrap shrink-0"
          >
            Launch Builder Wizard
          </Link>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {modules.map((mod) => {
            const Icon = ICON_MAP[mod.icon] || Box;
            return (
              <div
                key={mod.key}
                className="rounded-xl border border-[#27304A] bg-[#151B2E] p-5 space-y-3"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-3">
                    <div className="w-9 h-9 rounded-lg border border-[#27304A] bg-[#0B1020] flex items-center justify-center text-[#6366F1] shrink-0">
                      <Icon className="w-4 h-4" />
                    </div>
                    <div>
                      <h3 className="text-sm font-semibold text-[#E5E9F5]">{mod.name}</h3>
                      <p className="text-xs font-mono text-[#8A93AD]">
                        {mod.category} · {mod.key}
                      </p>
                    </div>
                  </div>
                </div>
                <p className="text-xs text-[#8A93AD] leading-relaxed">{mod.description}</p>
                <div className="pt-2 border-t border-[#27304A] flex items-center gap-2 text-xs font-mono text-[#8A93AD]">
                  <GitBranch className="w-3.5 h-3.5 text-[#14B8A6] shrink-0" />
                  <span>
                    {mod.dependsOn?.length
                      ? `Requires: ${mod.dependsOn.join(', ')}`
                      : 'Standalone core module'}
                  </span>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* Example Generated Storefront */}
      <section className="max-w-7xl mx-auto px-6">
        <div className="rounded-xl border border-[#27304A] bg-[#151B2E] p-8 lg:p-10 grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
          <div className="lg:col-span-5 space-y-4">
            <p className="text-xs font-mono text-[#14B8A6]">Generated Output Specimen</p>
            <h2 className="text-2xl font-bold text-[#E5E9F5]">
              Example Store: Nordic Hardware
            </h2>
            <p className="text-sm text-[#8A93AD] leading-relaxed">
              Generated with <span className="font-mono text-[#E5E9F5]">auth</span>,{' '}
              <span className="font-mono text-[#E5E9F5]">products</span>,{' '}
              <span className="font-mono text-[#E5E9F5]">cart</span>,{' '}
              <span className="font-mono text-[#E5E9F5]">orders</span>, and{' '}
              <span className="font-mono text-[#E5E9F5]">payments</span>. Supports catalog
              browsing, persistent carts, order creation, and simulated checkout verification.
            </p>
            <div className="rounded-lg border border-[#27304A] bg-[#0B1020] p-4 font-mono text-xs text-[#8A93AD] space-y-1">
              <p className="text-[#E5E9F5]">$ npm run install:all</p>
              <p className="text-[#E5E9F5]">$ npm run seed</p>
              <p className="text-[#14B8A6]">$ npm run dev</p>
            </div>
          </div>

          <div className="lg:col-span-7 grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="rounded-lg border border-[#27304A] bg-[#0B1020] overflow-hidden">
              <img
                src="/src/assets/images/example_store_audio_1796295363619.jpg"
                alt="Studio Wireless Headphones in generated store catalog"
                className="w-full aspect-[4/3] object-cover"
                referrerPolicy="no-referrer"
              />
              <div className="p-4 flex items-center justify-between">
                <div>
                  <p className="text-sm font-medium text-[#E5E9F5]">Studio Headphones</p>
                  <p className="text-xs text-[#8A93AD]">Audio · In Stock</p>
                </div>
                <span className="font-mono text-sm font-semibold text-[#E5E9F5]">$249.00</span>
              </div>
            </div>

            <div className="rounded-lg border border-[#27304A] bg-[#0B1020] overflow-hidden">
              <img
                src="/src/assets/images/example_store_watch_1796295362755.jpg"
                alt="Titanium Field Watch in generated store catalog"
                className="w-full aspect-[4/3] object-cover"
                referrerPolicy="no-referrer"
              />
              <div className="p-4 flex items-center justify-between">
                <div>
                  <p className="text-sm font-medium text-[#E5E9F5]">Titanium Field Watch</p>
                  <p className="text-xs text-[#8A93AD]">Watches · In Stock</p>
                </div>
                <span className="font-mono text-sm font-semibold text-[#E5E9F5]">$389.00</span>
              </div>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
