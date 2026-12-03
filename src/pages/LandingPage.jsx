import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { motion, useReducedMotion } from 'motion/react';
import {
  ArrowRight,
  ArrowUpRight,
  Check,
  ChevronRight,
  Code2,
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
import heroArtwork from '../assets/images/hero_store_architecture_1796295361534.jpg';
import headphonesImage from '../assets/images/example_store_audio_1796295363619.jpg';
import watchImage from '../assets/images/example_store_watch_1796295362755.jpg';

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
  const reduceMotion = useReducedMotion();
  const [modules, setModules] = useState([]);

  useEffect(() => {
    api
      .get('/modules')
      .then((res) => setModules(res.data?.data?.modules || []))
      .catch(() => setModules([]));
  }, []);

  return (
    <div className="landing-page space-y-24 pb-20">
      {/* Hero Section */}
      <section className="hero-section max-w-7xl mx-auto px-6 pt-14 lg:pt-24">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 lg:gap-8 items-center">
          <div className="hero-copy lg:col-span-5 flex flex-col justify-center space-y-6">
            <p className="hero-eyebrow inline-flex w-fit items-center gap-2 rounded-full border border-[#14B8A6]/20 bg-[#14B8A6]/[0.06] px-3 py-1.5 text-[11px] font-mono text-[#69DBCE] tracking-wide">
              <span className="hero-live-dot h-1.5 w-1.5 rounded-full bg-[#14B8A6]" />
              YOUR STORE. YOUR STACK.
            </p>
            <h1
              className="hero-title text-4xl lg:text-[3.6rem] font-semibold text-[#F5F6FF] leading-[1.06] tracking-[-0.045em]"
              style={{ textWrap: 'balance' }}
            >
              Your next store starts with a few smart choices.
            </h1>
            <p className="text-[15px] text-[#9CA5BC] leading-[1.8] max-w-xl">
              Shape the storefront. Pick the features you need. Get a clean, runnable React,
              Express, and MongoDB codebase—ready to make your own.
            </p>
            <div className="flex flex-wrap items-center gap-4 pt-2">
              <Link
                to={user ? '/build' : '/signup'}
                className="hero-cta inline-flex items-center gap-2 px-6 py-3.5 rounded-xl bg-[#7069F7] text-sm font-semibold text-white hover:bg-[#817BF9] transition-colors whitespace-nowrap shrink-0"
              >
                <span>{user ? 'Open Store Builder' : 'Get Started'}</span>
                <ArrowRight className="w-4 h-4" />
              </Link>
              <Link
                to={user ? '/dashboard' : '/login'}
                className="inline-flex items-center px-5 py-3.5 rounded-xl border border-white/[0.11] bg-white/[0.035] text-sm font-medium text-[#D7DAE7] hover:border-white/25 transition-colors whitespace-nowrap shrink-0"
              >
                {user ? 'View Saved Builds' : 'Sign In'}
              </Link>
            </div>
          </div>

          <div className="hero-stage lg:col-span-7 relative">
            <div className="hero-glow" aria-hidden="true" />
            <div className="hero-window">
              <div className="hero-window-bar">
                <div className="flex items-center gap-1.5"><i /><i /><i /></div>
                <span>YOUR STORE PREVIEW</span>
                <span className="hero-window-ready"><span /> READY TO BUILD</span>
              </div>
              <div className="hero-artwork">
                <img src={heroArtwork} alt="Store builder preview showing a modular e-commerce storefront architecture" />
                <div className="hero-art-overlay" />
                <div className="hero-build-label"><span className="font-mono text-[10px] text-[#7DDDD2]">LIVE PREVIEW</span><strong>Your vision, in modules.</strong><span>Composable commerce, ready for your brand.</span></div>
                <div className="hero-stack-chip"><span>REACT</span><span>EXPRESS</span><span>MONGODB</span><span className="hero-chip-dot" /></div>
              </div>
              <div className="hero-window-footer"><span><Check /> Modules snap together automatically</span><span>FULL-STACK EXPORT <ChevronRight /></span></div>
            </div>
            <div className="hero-float-card"><div className="hero-float-icon"><Code2 /></div><div><strong>Your codebase</strong><span>Generated for your build</span></div><div className="hero-float-check"><Check /></div></div>
          </div>
        </div>
      </section>

      {/* How It Works */}
      <section className="how-section max-w-7xl mx-auto px-6 space-y-10">
        <div className="how-heading max-w-2xl space-y-3">
          <p className="text-[11px] font-mono tracking-[0.2em] text-[#70D6CC]">THOUGHTFULLY SIMPLE</p>
          <h2 className="text-2xl lg:text-3xl font-semibold tracking-tight text-[#F0F1F8]">
            From first idea to ready-to-run.
          </h2>
          <p className="text-sm text-[#8A93AD]">
            A clear path from the store you imagine to a codebase you can run and shape.
          </p>
        </div>

        <motion.div className="how-grid" initial={reduceMotion ? false : 'hidden'} whileInView={reduceMotion ? undefined : 'visible'} viewport={{ once: true, amount: 0.2 }} variants={{ visible: { transition: { staggerChildren: 0.16 } } }}>
          {[
            { number: '01', label: 'MAKE IT YOURS', color: 'purple', icon: '✳', title: 'Start with your storefront', text: 'Choose a name, currency, and accent color. Set the feeling before the features.', chips: ['Your brand', 'Your currency'] },
            { number: '02', label: 'PICK WHAT MATTERS', color: 'teal', icon: '⌘', title: 'Choose your building blocks', text: 'Select the commerce modules you want. Dependencies are resolved for you, in the right order.', chips: ['Smart dependencies', 'Clear module map'] },
            { number: '03', label: 'READY WHEN YOU ARE', color: 'amber', icon: '↗', title: 'Take your code and run', text: 'Download a formatted MERN project with routes, data models, setup instructions, and seed scripts.', chips: ['Runnable project', 'Ready to extend'] },
          ].map((step, index) => (
            <motion.article key={step.number} className={`how-card how-card-${step.color}`} variants={{ hidden: { opacity: 0, y: 25 }, visible: { opacity: 1, y: 0, transition: { duration: 0.65, ease: [0.22, 1, 0.36, 1] } } }}>
              <div className="how-card-top"><span className="how-number">{step.number}</span><span className="how-icon" aria-hidden="true">{step.icon}</span></div>
              <p className="how-label">{step.label}</p>
              <h3>{step.title}</h3>
              <p className="how-description">{step.text}</p>
              <div className="how-chips">{step.chips.map((chip) => <span key={chip}>{chip}</span>)}</div>
              <div className="how-card-orb" aria-hidden="true" />
            </motion.article>
          ))}
          <div className="how-connector" aria-hidden="true"><span /><span /></div>
        </motion.div>
      </section>

      {/* Module Catalogue Showcase */}
      <section id="modules" className="max-w-7xl mx-auto px-6 space-y-8 scroll-mt-24">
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
      <section className="sample-section max-w-7xl mx-auto px-6">
        <div className="sample-layout">
          <div className="sample-copy">
            <p className="sample-eyebrow">A STORE, MADE YOURS</p>
            <h2>From building blocks to a storefront that feels like you.</h2>
            <p>Here’s a sample generated storefront using the products shown. Your finished project includes the pieces behind the shop, too: catalog, cart, orders, and checkout.</p>
            <div className="sample-module-list"><span>AUTH</span><span>PRODUCTS</span><span>CART</span><span>ORDERS</span><span>PAYMENTS</span></div>
            <div className="sample-command"><span><i /> YOUR PROJECT, READY TO RUN</span><code>npm run dev <ArrowUpRight /></code></div>
          </div>
          <div className="store-preview" aria-label="Sample Nordic Hardware storefront preview">
            <div className="store-browser-bar"><div><i /><i /><i /></div><span>nordic-hardware.local</span><span>STORE PREVIEW</span></div>
            <div className="storefront">
              <div className="store-nav"><span className="store-brand-mark">N<span>.</span></span><strong>NORDIC <em>HARDWARE</em></strong><div className="store-nav-links"><span>Shop</span><span>Our story</span></div><span className="store-bag">BAG <b>02</b></span></div>
              <div className="store-hero"><span>OBJECTS FOR EVERY DAY</span><h3>Good things,<br />made to last.</h3><p>Considered essentials for a life well lived.</p><span className="store-shop-link">EXPLORE THE COLLECTION <ArrowRight /></span></div>
              <div className="store-products-heading"><span>THE COLLECTION</span><span>01 — 02</span></div>
              <div className="store-product-grid">
                <article className="store-product"><div className="store-product-image"><img src={headphonesImage} alt="Studio wireless headphones in the sample storefront" /><span>BESTSELLER</span></div><div className="store-product-info"><div><strong>Studio Headphones</strong><span>Audio · Sandstone</span></div><strong>$249</strong></div></article>
                <article className="store-product"><div className="store-product-image"><img src={watchImage} alt="Titanium field watch in the sample storefront" /><span>NEW ARRIVAL</span></div><div className="store-product-info"><div><strong>Titanium Field Watch</strong><span>Watches · Brushed steel</span></div><strong>$389</strong></div></article>
              </div>
            </div>
            <div className="store-preview-caption"><span><i /> SAMPLE GENERATED STOREFRONT</span><span>Built with your selected modules</span></div>
          </div>
        </div>
      </section>

      <section className="closing-cta max-w-7xl mx-auto px-6">
        <div className="closing-cta-inner"><span className="closing-cta-glow" aria-hidden="true" /><div className="closing-cta-copy"><p>YOUR STORE STARTS HERE</p><h2>Ready to make it yours?</h2><span>Choose your storefront, pick your modules, and bring your codebase home.</span></div><div className="closing-cta-actions"><Link to={user ? '/build' : '/signup'} className="closing-cta-primary">Start building <ArrowRight /></Link><a href="#modules" className="closing-cta-secondary">Explore features <ChevronRight /></a></div></div>
      </section>
    </div>
  );
}
