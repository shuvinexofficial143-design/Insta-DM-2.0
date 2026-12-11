import { BrandMark } from '../Common/BrandMark';
import React, { useState } from 'react';
import {
  ArrowRight,
  Bot,
  Camera,
  Check,
  ChevronLeft,
  Clock,
  CreditCard,
  Instagram,
  Menu,
  Package,
  Play,
  Sheet,
  ShoppingCart,
  Sparkles,
  X,
  Zap,
} from 'lucide-react';
import { usePlanCatalog } from '../../hooks/usePlanCatalog';

type DemoScenarioKey = 'kurti' | 'sneaker' | 'jewelry';
type NicheKey = 'apparel' | 'jewelry' | 'footwear' | 'handicrafts' | 'cosmetics';

const niches: Array<{ id: NicheKey; emoji: string; label: string; tip: string }> = [
  { id: 'apparel', emoji: '👕', label: 'Apparel', tip: 'Size charts, kurti/saree variants & instant stock answers in DM' },
  { id: 'jewelry', emoji: '💍', label: 'Jewelry', tip: 'Identify earring, necklace & bridal set screenshots with Vision AI' },
  { id: 'footwear', emoji: '👞', label: 'Footwear', tip: 'UK/India size availability, color swaps & COD checks automatically' },
  { id: 'handicrafts', emoji: '🏺', label: 'Handicrafts', tip: 'Capture custom nameplates, frames & artisan delivery details' },
  { id: 'cosmetics', emoji: '💄', label: 'Cosmetics', tip: 'Shade recommendations, ingredients FAQ & repeat order follow-ups' },
];

const scenarios: Record<
  DemoScenarioKey,
  {
    tabLabel: string;
    storeName: string;
    handle: string;
    customerPhotoLabel: string;
    customerAsk: string;
    aiStatus: string;
    productTitle: string;
    productPrice: string;
    sizes: string[];
    orderStatus: string;
    nicheAccent: string;
  }
> = {
  kurti: {
    tabLabel: 'Ethnic Boutique',
    storeName: 'Indian boutique',
    handle: 'Active store',
    customerPhotoLabel: 'Customer sent photo',
    customerAsk: 'Hi! Is this kurti available in size M? Price please.',
    aiStatus: 'AI agent instantly recognizes the product',
    productTitle: 'Ethnic Floral Kurti • ₹1,299',
    productPrice: '₹1,299',
    sizes: ['S', 'M', 'L', 'XL'],
    orderStatus: '✓ Order Confirmed! 🇮🇳 Payment received via UPI',
    nicheAccent: '#ec4899',
  },
  sneaker: {
    tabLabel: 'Sneaker Drop',
    storeName: 'Desi Kicks Studio',
    handle: 'Active store',
    customerPhotoLabel: 'Customer sent reel frame',
    customerAsk: 'Bro UK 8 milega kya? Cashfree UPI se pay karna hai',
    aiStatus: 'AI agent instantly recognizes the product',
    productTitle: 'CloudStreet Retro Runner • ₹2,499',
    productPrice: '₹2,499',
    sizes: ['UK 7', 'UK 8', 'UK 9', 'UK 10'],
    orderStatus: '✓ Order Confirmed! 🇮🇳 Payment received via UPI',
    nicheAccent: '#6366f1',
  },
  jewelry: {
    tabLabel: 'Silver Jewelry',
    storeName: 'Jaipur Jewels Co.',
    handle: 'Active store',
    customerPhotoLabel: 'Customer sent screenshot',
    customerAsk: 'Price for this oxidized choker set? Gift pack chahiye',
    aiStatus: 'AI agent instantly recognizes the product',
    productTitle: 'Kundan Oxidized Choker • ₹1,650',
    productPrice: '₹1,650',
    sizes: ['Standard', 'Gift Box'],
    orderStatus: '✓ Order Confirmed! 🇮🇳 Payment received via UPI',
    nicheAccent: '#8b5cf6',
  },
};

const successStories = [
  {
    brand: 'Zari & Thread Boutique',
    city: 'Jaipur · Apparel',
    metric: '2 sec reply time',
    quote: 'Shoppers DM screenshots of festive kurtis at midnight. ReplyCart matches the exact catalog piece, shares sizes and sends the UPI checkout card without our team staying awake.',
  },
  {
    brand: 'StrideLab Footwear',
    city: 'Surat · Footwear',
    metric: '100% comment capture',
    quote: 'Every reel comment with "PP" or "PRICE" gets an instant DM with available UK sizes, and buyer phone/address syncs cleanly for dispatch.',
  },
  {
    brand: 'KalaCraft Studio',
    city: 'Delhi · Handmade Gifts',
    metric: 'Zero lost context',
    quote: 'Smart Customer Memory remembers whether a buyer already sent gift text two days ago, so our follow-ups feel helpful instead of robotic.',
  },
];

const faqs = [
  ['Do I need coding skills to set up ReplyCart?', 'No. Connect your Instagram Business or Creator account via official Meta OAuth, upload your Product Catalog, test replies in the preview sandbox, and go live in minutes.'],
  ['How does Vision AI recognize customer product photos?', 'When a buyer DMs a product screenshot or shares a post, ReplyCart compares it directly against your uploaded Product Catalog photos and responds only with verified saved pricing, sizes, and Buy Now details.'],
  ['Does ReplyCart remember past chats and follow up automatically?', 'Yes. Smart Customer Memory tracks key shopper facts (name, size, chosen design, city, PIN) cleanly across multi-day chats, and Auto Follow-ups nudge unfinished buyers gently.'],
  ['Can my team take over any DM manually?', 'Yes. Open your live ReplyCart Inbox anytime to read full threads, send manual replies, or pause AI for custom/VIP support conversations.'],
  ['How are AI Replies and standard DM replies billed?', 'AI Replies and standard keyword/comment/story replies have separate calendar-month allowances. Plans are clear 30-day passes in INR with manual renewal — no surprise auto-debits.'],
];

const ProductArt: React.FC<{ scenario: DemoScenarioKey }> = ({ scenario }) => {
  if (scenario === 'sneaker') {
    return (
      <svg viewBox="0 0 64 64" width="52" height="52" fill="none" aria-hidden="true">
        <rect width="64" height="64" rx="14" fill="#EEF2FF" />
        <path d="M12 39c6 0 11-9 16-14l6 6c4 4 12 4 18 6 2 .7 3 2.5 3 4.5V44H12v-5Z" fill="#6366F1" />
        <path d="M12 43h43v3a2 2 0 0 1-2 2H14a2 2 0 0 1-2-2v-3Z" fill="#0F172A" />
        <path d="M26 30l6-3M30 33l6-3" stroke="#fff" strokeWidth="2.2" strokeLinecap="round" />
      </svg>
    );
  }
  if (scenario === 'jewelry') {
    return (
      <svg viewBox="0 0 64 64" width="52" height="52" fill="none" aria-hidden="true">
        <rect width="64" height="64" rx="14" fill="#F5F3FF" />
        <path d="M18 18c4 14 24 14 28 0" stroke="#7C3AED" strokeWidth="3" strokeLinecap="round" />
        <circle cx="32" cy="36" r="8" fill="#EC4899" fillOpacity=".18" stroke="#7C3AED" strokeWidth="2.4" />
        <circle cx="32" cy="36" r="3" fill="#EC4899" />
        <circle cx="22" cy="31" r="2.2" fill="#8B5CF6" />
        <circle cx="42" cy="31" r="2.2" fill="#8B5CF6" />
      </svg>
    );
  }
  return (
    <svg viewBox="0 0 64 64" width="52" height="52" fill="none" aria-hidden="true">
      <rect width="64" height="64" rx="14" fill="#FDF2F8" />
      <path d="M23 14l9 4 9-4 7 9-5 5-3-3v25H24V25l-3 3-5-5 7-9Z" fill="#EC4899" fillOpacity=".88" />
      <path d="M28 16c2.5 4.5 5.5 4.5 8 0" stroke="#fff" strokeWidth="2" strokeLinecap="round" />
      <circle cx="32" cy="31" r="2.5" fill="#FDE68A" />
      <circle cx="28" cy="39" r="2" fill="#FCE7F3" />
      <circle cx="36" cy="39" r="2" fill="#FCE7F3" />
    </svg>
  );
};

export const PublicLandingPage = () => {
  const { plans, synced, error } = usePlanCatalog();
  const [menuOpen, setMenuOpen] = useState(false);
  const [demoScenario, setDemoScenario] = useState<DemoScenarioKey>('kurti');
  const [selectedNiche, setSelectedNiche] = useState<NicheKey>('apparel');
  const [demoOpen, setDemoOpen] = useState(false);

  const activeDemo = scenarios[demoScenario];
  const activeNiche = niches.find((n) => n.id === selectedNiche) || niches[0];

  return (
    <div className="marketing-page rc-landing">
      <a className="skip-link" href="#main-content">Skip to content</a>

      <header className="marketing-header rc-header">
        <div className="marketing-container marketing-header-inner">
          <a href="/" className="brand">
            <BrandMark size={38} />
            ReplyCart
          </a>
          <nav aria-label="Main navigation" className="desktop-marketing-nav rc-nav">
            <a href="#features">Features</a>
            <a href="#product-catalog">Product Catalog</a>
            <a href="#pricing">Pricing</a>
            <a href="#client-success">Client Success</a>
            <a href="/login">Login</a>
            <a href="/login?mode=signup" className="button-primary rc-nav-cta">
              Start Free Trial
            </a>
          </nav>
          <button
            className="marketing-menu-toggle"
            onClick={() => setMenuOpen((v) => !v)}
            aria-label={menuOpen ? 'Close navigation' : 'Open navigation'}
            aria-expanded={menuOpen}
            aria-controls="marketing-mobile-nav"
          >
            {menuOpen ? <X /> : <Menu />}
          </button>
        </div>
        {menuOpen && (
          <nav id="marketing-mobile-nav" className="marketing-mobile-nav" aria-label="Main navigation">
            {[
              ['Features', '#features'],
              ['Product Catalog', '#product-catalog'],
              ['Pricing', '#pricing'],
              ['Client Success', '#client-success'],
              ['Login', '/login'],
              ['Start Free Trial', '/login?mode=signup'],
            ].map(([label, href]) => (
              <a key={label} href={href} onClick={() => setMenuOpen(false)}>
                {label}
              </a>
            ))}
          </nav>
        )}
      </header>

      <main id="main-content">
        {/* HERO SECTION */}
        <section className="marketing-hero rc-hero">
          <div className="marketing-container hero-grid rc-hero-grid">
            <div className="rc-hero-copy">
              <span className="rc-pill-badge">
                <span aria-hidden="true">🛍️</span>
                Designed for Indian Instagram Shops &amp; D2C Brands
              </span>

              <h1 className="rc-hero-title">Instagram DMs Pe Sales, Ab Automatic.</h1>

              <p className="hero-description rc-hero-sub">
                Turn your Instagram DMs into a 24/7 AI-powered storefront. Automatically send product catalog cards,
                identify customer photo queries using Vision AI, and close UPI/Cashfree orders directly in chats.
                Works while you sleep.
              </p>

              <div className="hero-actions rc-hero-actions">
                <a className="button-primary rc-cta-primary" href="/login?mode=signup">
                  Start Free Trial (₹0)
                  <ArrowRight />
                </a>
                <button
                  type="button"
                  className="button-secondary rc-cta-demo"
                  onClick={() => setDemoOpen(true)}
                >
                  Watch Live Demo
                  <Play size={15} />
                </button>
              </div>

              <div className="rc-social-proof">
                <div className="rc-avatar-stack" aria-hidden="true">
                  <span style={{ background: '#7C3AED' }}>Z</span>
                  <span style={{ background: '#EC4899' }}>K</span>
                  <span style={{ background: '#6366F1' }}>S</span>
                  <span style={{ background: '#0F172A' }}>R</span>
                </div>
                <p>Trusted by 1,500+ Indian boutique &amp; apparel brands</p>
              </div>
            </div>

            {/* RIGHT SIDE: REALISTIC IPHONE MOCKUP + FLOATING STATS */}
            <div className="hero-preview rc-hero-stage">
              <div className="demo-switcher rc-demo-tabs" role="group" aria-label="Choose a live D2C store preview">
                {(['kurti', 'sneaker', 'jewelry'] as DemoScenarioKey[]).map((key) => (
                  <button
                    key={key}
                    type="button"
                    aria-pressed={demoScenario === key}
                    onClick={() => setDemoScenario(key)}
                  >
                    {scenarios[key].tabLabel}
                  </button>
                ))}
              </div>

              <div className="rc-mockup-canvas">
                {/* Floating Stat 1: Today's DM Sales */}
                <div className="rc-float-card rc-float-sales" aria-label="Today's DM Sales metric">
                  <span className="rc-coin-badge" aria-hidden="true">
                    <svg viewBox="0 0 36 36" width="34" height="34" fill="none">
                      <circle cx="18" cy="18" r="16" fill="#FDE68A" stroke="#F59E0B" strokeWidth="2" />
                      <circle cx="18" cy="18" r="11" fill="#FBBF24" />
                      <text x="18" y="23" textAnchor="middle" fill="#78350F" fontSize="14" fontWeight="800">₹</text>
                    </svg>
                  </span>
                  <div>
                    <small>Today&apos;s DM Sales</small>
                    <strong>₹34,250</strong>
                  </div>
                </div>

                {/* Floating Stat 2: Catalog Match 100% */}
                <div className="rc-float-card rc-float-match" aria-label="Catalog Match accuracy">
                  <span className="rc-bag-badge" aria-hidden="true">
                    <svg viewBox="0 0 36 36" width="32" height="32" fill="none">
                      <rect x="7" y="11" width="22" height="20" rx="5" fill="#DCFCE7" stroke="#16A34A" strokeWidth="2" />
                      <path d="M13 11V9a5 5 0 0 1 10 0v2" stroke="#16A34A" strokeWidth="2" strokeLinecap="round" />
                      <path d="m14 21 3 3 6-6" stroke="#15803D" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
                    </svg>
                  </span>
                  <div>
                    <small>Catalog Match</small>
                    <strong>100%</strong>
                  </div>
                </div>

                {/* Realistic iPhone Mockup */}
                <div className="rc-iphone" aria-label="Realistic iPhone Instagram DM store preview">
                  <div className="rc-iphone-statusbar" aria-hidden="true">
                    <span>9:41</span>
                    <span className="rc-dynamic-island" />
                    <span className="rc-signal-dots">5G</span>
                  </div>

                  <div className="rc-ig-topbar">
                    <ChevronLeft size={18} aria-hidden="true" />
                    <div className="rc-ig-avatar" style={{ background: `linear-gradient(135deg,#f59e0b,${activeDemo.nicheAccent},#7c3aed)` }}>
                      <Instagram size={16} />
                    </div>
                    <div className="rc-ig-store-meta">
                      <strong>{activeDemo.storeName}</strong>
                      <span>
                        <i aria-hidden="true" />
                        {activeDemo.handle}
                      </span>
                    </div>
                    <span className="rc-ai-live-tag">
                      <Bot size={13} />
                      AI Live
                    </span>
                  </div>

                  <div className="rc-ig-chat">
                    <div className="rc-msg-customer-photo">
                      <div className="rc-photo-thumb">
                        <ProductArt scenario={demoScenario} />
                        <span>{activeDemo.customerPhotoLabel}</span>
                      </div>
                      <p>{activeDemo.customerAsk}</p>
                    </div>

                    <div className="rc-vision-chip">
                      <Sparkles size={13} />
                      <span>{activeDemo.aiStatus}</span>
                    </div>

                    <div className="rc-product-dm-card">
                      <div className="rc-product-card-top">
                        <ProductArt scenario={demoScenario} />
                        <div className="rc-product-card-info">
                          <strong>{activeDemo.productTitle}</strong>
                          <div className="rc-size-chips">
                            <span className="rc-size-label">Sizes:</span>
                            {activeDemo.sizes.map((size) => (
                              <span key={size} className="rc-size-pill">
                                {size}
                              </span>
                            ))}
                          </div>
                        </div>
                      </div>
                      <a href="/login?mode=signup" className="rc-buy-now-btn">
                        Buy Now · Pay via UPI
                      </a>
                    </div>

                    <div className="rc-order-confirmed-pill">
                      <span>{activeDemo.orderStatus}</span>
                    </div>
                  </div>
                </div>

                {/* Floating Stat 3: 38 Orders Placed Today */}
                <div className="rc-float-card rc-float-orders" aria-label="Orders Placed Today">
                  <span className="rc-cart-badge" aria-hidden="true">
                    <ShoppingCart size={18} />
                  </span>
                  <div>
                    <strong>38 Orders Placed Today</strong>
                    <small>Closed automatically in DMs</small>
                  </div>
                </div>

                {/* Floating Stat 4: Auto-Sync to Google Sheets */}
                <div className="rc-float-card rc-float-sheets" aria-label="Auto-Sync to Google Sheets preview">
                  <div className="rc-sheets-mini-head">
                    <Sheet size={15} />
                    <strong>Auto-Sync to Google Sheets</strong>
                  </div>
                  <div className="rc-sheets-mini-grid" aria-hidden="true">
                    <span>Buyer</span>
                    <span>SKU</span>
                    <span>Status</span>
                    <span>Asha R.</span>
                    <span>Kurti · M</span>
                    <span className="is-paid">UPI ✓</span>
                    <span>Riya S.</span>
                    <span>Kurti · L</span>
                    <span className="is-paid">UPI ✓</span>
                  </div>
                </div>
              </div>

              <p className="preview-caption">
                Example conversation · Vision AI photo matching, Catalog cards &amp; Cashfree UPI checkout
              </p>
            </div>
          </div>
        </section>

        {/* NICHE CATEGORIES BAR */}
        <section className="rc-niche-strip" aria-label="Supported Indian D2C niches">
          <div className="marketing-container rc-niche-inner">
            <span className="rc-niche-label">Works with top Indian D2C niches:</span>
            <div className="rc-niche-pills" role="group" aria-label="Select a niche">
              {niches.map((niche) => (
                <button
                  key={niche.id}
                  type="button"
                  aria-pressed={selectedNiche === niche.id}
                  onClick={() => setSelectedNiche(niche.id)}
                  className="rc-niche-pill"
                >
                  <span aria-hidden="true">{niche.emoji}</span>
                  {niche.label}
                </button>
              ))}
            </div>
            <p className="rc-niche-tip">{activeNiche.tip}</p>
          </div>
        </section>

        {/* FEATURES BENTO GRID */}
        <section id="features" className="marketing-section rc-bento-section">
          <div className="marketing-container">
            <div className="section-heading rc-section-head">
              <span className="eyebrow">Built for high-converting Instagram stores</span>
              <h2>Everything needed to turn DMs into paid orders.</h2>
              <p>
                Purpose-built for Hinglish &amp; English shoppers, screenshot questions, product catalogs, and Indian UPI workflows.
              </p>
            </div>

            <div className="rc-bento-grid">
              <article id="product-catalog" className="rc-bento-card rc-bento-wide">
                <div className="rc-bento-icon is-purple">
                  <Camera size={22} />
                </div>
                <div className="rc-bento-copy">
                  <span className="rc-bento-tag">VISION AI + CATALOG MATCH</span>
                  <h3>Product Catalog Cards &amp; Screenshot Recognition</h3>
                  <p>
                    Upload your catalog with sizes, colors, and INR pricing once. When shoppers DM a blurry photo,
                    screenshot, or Reel frame asking &ldquo;Ye milega?&rdquo;, Vision AI identifies the exact item and
                    replies with your rich product card and Buy Now link.
                  </p>
                </div>
                <div className="rc-bento-mini-preview" aria-hidden="true">
                  <div>
                    <Package size={16} />
                    <span>Matched SKU · ₹1,299 · S/M/L/XL in stock</span>
                  </div>
                </div>
              </article>

              <article className="rc-bento-card">
                <div className="rc-bento-icon is-emerald">
                  <CreditCard size={22} />
                </div>
                <h3>Cashfree &amp; UPI Order Closing</h3>
                <p>
                  Collect name, phone, PIN code, and payment via UPI directly inside DM flows with instant confirmation.
                </p>
              </article>

              <article className="rc-bento-card">
                <div className="rc-bento-icon is-pink">
                  <Bot size={22} />
                </div>
                <h3>Smart Customer Memory</h3>
                <p>
                  Recalls buyer size preferences, budget, and custom order notes across multi-day chats automatically.
                </p>
              </article>

              <article className="rc-bento-card">
                <div className="rc-bento-icon is-indigo">
                  <Zap size={22} />
                </div>
                <h3>Comment-to-DM &amp; Story Replies</h3>
                <p>
                  Send product prices &amp; links automatically whenever users comment &ldquo;PP&rdquo;, &ldquo;LINK&rdquo;, or reply to your Stories.
                </p>
              </article>

              <article className="rc-bento-card">
                <div className="rc-bento-icon is-amber">
                  <Clock size={22} />
                </div>
                <h3>Automated Smart Follow-ups</h3>
                <p>
                  Nudge hesitant shoppers automatically when an order pauses halfway—never lose warm leads overnight.
                </p>
              </article>

              <article className="rc-bento-card rc-bento-sheets">
                <div className="rc-bento-icon is-green">
                  <Sheet size={22} />
                </div>
                <h3>Auto-Sync to Google Sheets &amp; Live Inbox</h3>
                <p>
                  Capture buyer details cleanly in Customer Data tables, sync rows to Google Sheets, and step into the inbox manually anytime.
                </p>
              </article>
            </div>
          </div>
        </section>

        {/* CLIENT SUCCESS SECTION */}
        <section id="client-success" className="marketing-section setup-section rc-success-section">
          <div className="marketing-container">
            <div className="section-heading rc-section-head">
              <span className="eyebrow">Client Success</span>
              <h2>Trusted by fast-growing Indian boutiques &amp; D2C labels.</h2>
              <p>See how everyday Instagram teams convert DMs faster without hiring extra overnight support.</p>
            </div>

            <div className="rc-success-grid">
              {successStories.map((item) => (
                <article key={item.brand} className="rc-success-card">
                  <span className="rc-success-metric">{item.metric}</span>
                  <p className="rc-success-quote">&ldquo;{item.quote}&rdquo;</p>
                  <div className="rc-success-author">
                    <strong>{item.brand}</strong>
                    <span>{item.city}</span>
                  </div>
                </article>
              ))}
            </div>
          </div>
        </section>

        {/* INDIAN PRICING CARDS */}
        <section id="pricing" className="marketing-section rc-pricing-section">
          <div className="marketing-container">
            <div className="section-heading rc-section-head">
              <span className="eyebrow">Simple INR Plans</span>
              <h2>Start Free. Upgrade when DM orders take off.</h2>
              <p>
                Transparent 30-day plans in INR. Usage allowances track per calendar month with manual renewal — zero hidden mandates.
              </p>
            </div>

            <div className="pricing-grid rc-pricing-grid">
              {!synced && (
                <p role="status" className="col-span-full rounded-xl border border-amber-200 bg-amber-50 p-5 text-sm text-amber-900">
                  {error || 'Checking live plan prices and limits…'}
                </p>
              )}
              {plans.map((plan) => (
                <article
                  key={plan.id}
                  className={'pricing-card rc-price-card ' + (plan.id === 'pro' ? 'featured-plan rc-popular-card' : '')}
                >
                  <div className="plan-heading">
                    <h3>{plan.name}</h3>
                    {plan.id === 'pro' && <span>Popular</span>}
                  </div>
                  <p className="plan-price">
                    {plan.price}
                    {plan.id!=='free'&&<small> / 30 days</small>}
                  </p>
                  <ul>
                    {[
                      `${plan.ai.toLocaleString('en-IN')} AI Replies`,
                      `${plan.messages.toLocaleString('en-IN')} standard replies`,
                      `${plan.automations === null ? 'Unlimited' : plan.automations} automations`,
                      `${plan.accounts} Instagram account${plan.accounts === 1 ? '' : 's'}`,
                    ].map((item) => (
                      <li key={item}>
                        <Check />
                        {item}
                      </li>
                    ))}
                  </ul>
                  <a
                    href="/login?mode=signup"
                    className={plan.id === 'pro' ? 'button-primary rc-cta-primary' : 'button-secondary'}
                  >
                    {plan.id === 'free' ? 'Start Free Trial (₹0)' : 'Choose ' + plan.name}
                    <ArrowRight />
                  </a>
                </article>
              ))}
            </div>

            <p className="pricing-note">
              Paid access lasts 30 days per purchase; renewal is manual. AI replies and standard automation replies have separate calendar-month limits.
            </p>
          </div>
        </section>

        {/* FAQ */}
        <section className="marketing-section faq-section">
          <div className="marketing-container faq-grid">
            <div className="section-heading">
              <span className="eyebrow">Frequently Asked Questions</span>
              <h2>Clear answers before you launch.</h2>
              <p>
                Need more detail? <a href="/help">Visit the Help Center.</a>
              </p>
            </div>
            <div>
              {faqs.map(([question, answer]) => (
                <details key={question}>
                  <summary>{question}</summary>
                  <p>{answer}</p>
                </details>
              ))}
            </div>
          </div>
        </section>

        {/* FINAL CTA */}
        <section className="marketing-container final-cta rc-final-cta">
          <div>
            <span className="eyebrow">Ready in 3 minutes</span>
            <h2>Turn your Instagram inbox into an automatic sales channel.</h2>
            <p>Connect Meta OAuth, upload your catalog and test your first AI sales reply today.</p>
          </div>
          <a className="button-primary rc-cta-primary" href="/login?mode=signup">
            Start Free Trial (₹0)
            <ArrowRight />
          </a>
        </section>
      </main>

      <footer className="marketing-footer">
        <div className="marketing-container">
          <div>
            <a href="/" className="brand">
              <BrandMark size={36} />
              ReplyCart
            </a>
            <p>Instagram AI Sales Agent for Indian D2C Brands.</p>
            <small>© {new Date().getFullYear()} ReplyCart</small>
          </div>
          <nav aria-label="Footer navigation">
            {[
              ['About', '/about'],
              ['Help', '/help'],
              ['FAQ', '/help/faq'],
              ['Contact', '/contact'],
              ['Privacy', '/privacy'],
              ['Terms', '/terms'],
              ['Refunds & cancellation', '/refunds'],
            ].map(([label, href]) => (
              <a key={label} href={href}>
                {label}
              </a>
            ))}
          </nav>
        </div>
      </footer>

      {demoOpen && (
        <div className="rc-demo-modal-overlay" role="dialog" aria-modal="true" aria-labelledby="rc-live-demo-title" onClick={() => setDemoOpen(false)}>
          <div className="rc-demo-modal" onClick={(e) => e.stopPropagation()}>
            <div className="rc-demo-modal-head">
              <div>
                <span className="rc-pill-badge">Interactive Walkthrough</span>
                <h2 id="rc-live-demo-title">How ReplyCart closes an Instagram DM order</h2>
              </div>
              <button type="button" onClick={() => setDemoOpen(false)} aria-label="Close live demo">
                <X size={20} />
              </button>
            </div>
            <div className="rc-demo-steps">
              <div>
                <strong>1. Buyer DMs a photo or comments &ldquo;PP&rdquo;</strong>
                <p>Meta webhooks deliver the screenshot or reel inquiry instantly to ReplyCart.</p>
              </div>
              <div>
                <strong>2. Vision AI matches your Product Catalog</strong>
                <p>Matches {activeDemo.productTitle} with exact saved sizes ({activeDemo.sizes.join(', ')}) and sends an Instagram product card.</p>
              </div>
              <div>
                <strong>3. Cashfree UPI + Smart Memory + Sheets Sync</strong>
                <p>Captures buyer delivery info, remembers context, and syncs confirmed orders cleanly.</p>
              </div>
            </div>
            <div className="rc-demo-modal-actions">
              <a href="/templates" className="button-primary rc-cta-primary">
                Try Templates &amp; Fake Insta Sandbox <ArrowRight />
              </a>
              <button type="button" className="button-secondary" onClick={() => setDemoOpen(false)}>
                Close preview
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
