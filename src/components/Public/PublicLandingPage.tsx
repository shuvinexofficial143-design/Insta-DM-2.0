import { BrandMark } from '../Common/BrandMark';
import React, { useState } from 'react';
import { ArrowRight, Bot, Check, Instagram, Menu, MessageSquare, Package, ShieldCheck, Users, X, Zap, Sheet, CheckCircle2, SlidersHorizontal } from 'lucide-react';
import { usePlanCatalog } from '../../hooks/usePlanCatalog';

const features = [
  {icon:Package,title:'Product Catalog & Image Vision',text:'Upload your D2C catalog once. ReplyCart recognizes product screenshots sent in DMs and shares exact pricing and options.'},
  {icon:Bot,title:'Smart Customer Memory',text:'Your AI remembers customer preferences, budget and past chats so repeat questions convert into confident orders.'},
  {icon:MessageSquare,title:'Comment-to-DM & Story Replies',text:'Automatically turn post comments, reels and story replies into instant shopping conversations with zero manual chasing.'},
  {icon:Users,title:'Auto Follow-ups & Sheets Sync',text:'Capture buyer details automatically, run timely automated follow-ups, and organize every lead cleanly with Google Sheets sync.'},
];
const steps = [
  ['Connect Instagram','Link your eligible Instagram professional account securely through official Meta authorization.'],
  ['Add catalog & AI sales rules','Import your products, set Hinglish or English brand tone, and enable Smart Memory, Follow-ups and Sheets sync.'],
  ['Test, launch & sell 24/7','Preview real customer chats before going live, then manage orders and human handoffs in your inbox.'],
];
const faqs = [
  ['Do I need coding skills?','No. Connect Instagram, add your Product Catalog and AI instructions, preview a reply, and switch live in minutes.'],
  ['Which Instagram account can I connect?','Use an eligible Instagram professional (Business or Creator) account via the official Meta OAuth connection flow.'],
  ['How does Image Vision work in DMs?','When a shopper sends a product photo or screenshot in DM, ReplyCart matches it against your Product Catalog automatically.'],
  ['Can I still reply myself?','Yes. Read conversations in your Inbox, reply personally anytime, and take over from AI whenever a customer needs you.'],
  ['How are AI replies counted?','AI replies and standard keyword automations have separate monthly allowances so product-selling AI replies never exhaust standard flows.'],
];

export const PublicLandingPage = () => {
  const {plans,synced,error} = usePlanCatalog();
  const [menuOpen,setMenuOpen] = useState(false);
  const [demoType,setDemoType] = useState<'store'|'creator'|'service'>('store');
  return <div className="marketing-page">
    <a className="skip-link" href="#main-content">Skip to content</a>
    <header className="marketing-header"><div className="marketing-container marketing-header-inner">
      <a href="/" className="brand"><BrandMark />ReplyCart</a>
      <nav aria-label="Main navigation" className="desktop-marketing-nav"><a href="#features">Features</a><a href="#how-it-works">How it works</a><a href="#pricing">Pricing</a><a href="/about">About</a><a href="/help/faq">FAQ</a><a href="/login">Log in</a><a href="/login?mode=signup" className="button-primary">Start Free Trial <ArrowRight/></a></nav>
      <button className="marketing-menu-toggle" onClick={()=>setMenuOpen(v=>!v)} aria-label={menuOpen?'Close navigation':'Open navigation'} aria-expanded={menuOpen} aria-controls="marketing-mobile-nav">{menuOpen?<X/>:<Menu/>}</button>
    </div>{menuOpen&&<nav id="marketing-mobile-nav" className="marketing-mobile-nav" aria-label="Main navigation">{[['Features','#features'],['How it works','#how-it-works'],['Pricing','#pricing'],['About','/about'],['FAQ','/help/faq'],['Log in','/login'],['Start Free Trial','/login?mode=signup']].map(([label,href])=><a key={label} href={href} onClick={()=>setMenuOpen(false)}>{label}</a>)}</nav>}</header>
    <main id="main-content">
      <section className="marketing-hero"><div className="marketing-container hero-grid"><div>
        <span className="eyebrow-pill"><Instagram/>AI Sales Agent for Instagram DMs</span>
        <h1>Turn DMs into orders.<br/><em>Your 24/7 AI Sales Agent.</em></h1>
        <p className="hero-description">Built for Indian D2C brands and Instagram shops: Product Catalog matching, Image Vision, Smart Customer Memory, Auto Follow-ups & Google Sheets Sync — with you in full control.</p>
        <div className="hero-actions"><a className="button-primary" href="/login?mode=signup">Start Free Trial <ArrowRight/></a><a className="button-secondary" href="#how-it-works">See how it works</a></div>
        <div className="hero-benefits"><span><Check/>Free Trial available (₹0)</span><span><ShieldCheck/>Official Meta OAuth</span></div>
      </div><div className="hero-preview"><div className="demo-switcher" role="group" aria-label="Choose a conversation example">{([['store','D2C store'],['creator','Creator'],['service','Studio']] as const).map(([value,label])=><button key={value} type="button" aria-pressed={demoType===value} onClick={()=>setDemoType(value)}>{label}</button>)}</div><ConversationDemo type={demoType}/><p className="preview-caption">Illustrative D2C preview · Catalog & instructions shape every reply</p></div></div></section>
      <div className="marketing-container audience-strip"><span>Built for Indian D2C brands &amp; Instagram sellers</span><div><span>Apparel &amp; Jewelry</span><span>Beauty &amp; Skincare</span><span>Custom Gift Studios</span><span>Creators &amp; Coaches</span></div></div>
      <section id="features" className="marketing-section"><div className="marketing-container"><div className="section-heading"><span className="eyebrow">Built for high-converting Instagram DMs</span><h2>From product question<br/>to confirmed order.</h2><p>Product Catalog, Image Vision, Smart Customer Memory, Auto Follow-ups &amp; Google Sheets Sync in one workspace.</p></div><div className="feature-grid">{features.map(({icon:Icon,title,text})=><article key={title} className="feature-card"><span className="feature-icon"><Icon/></span><h3>{title}</h3><p>{text}</p></article>)}</div><div className="human-control"><ShieldCheck/><div><h3>AI speed with human takeover whenever you want.</h3><p>Read every thread in the live Inbox, step in manually anytime, and pause AI on VIP or support conversations.</p></div><a href="/help/faq">Read the FAQ <ArrowRight/></a></div></div></section>
      <section id="how-it-works" className="marketing-section setup-section"><div className="marketing-container"><div className="section-heading"><span className="eyebrow">A clear starting point</span><h2>Set up. Test. Start selling.</h2><p>Go live in minutes without managing complex flow charts.</p></div><div className="setup-grid">{steps.map(([title,text],i)=><article key={title}><span className="step-number">0{i+1}</span><h3>{title}</h3><p>{text}</p></article>)}</div></div></section>
      <section className="marketing-section workspace-showcase"><div className="marketing-container showcase-grid"><div className="section-heading"><span className="eyebrow">Made for D2C commerce</span><h2>Smart memory meets Google Sheets Sync.</h2><p>Remember customer context across days, trigger automated follow-ups, capture buyer details, and keep your team aligned with one dashboard.</p><a href="/login?mode=signup" className="button-primary">Launch your AI agent <ArrowRight/></a></div><div className="showcase-cards"><article><span className="showcase-icon"><SlidersHorizontal/></span><div><h3>Product Catalog + Image Vision</h3><p>Match product screenshots and natural Hinglish/English buyer queries to your live catalog automatically.</p></div></article><article><span className="showcase-icon sheets-icon"><Sheet/></span><div><h3>Auto Follow-ups &amp; Google Sheets Sync</h3><p>Capture customer-shared details automatically into structured tables alongside Google Sheets Sync and automated follow-ups.</p></div></article><article><span className="showcase-icon control-icon"><CheckCircle2/></span><div><h3>Smart Customer Memory</h3><p>Recall returning shoppers' preferred sizes, items and past messages without bloated prompts.</p></div></article></div></div></section>
      <section id="pricing" className="marketing-section"><div className="marketing-container"><div className="section-heading"><span className="eyebrow">Simple INR plans</span><h2>Start with Free Trial. Scale as orders grow.</h2><p>Pay per 30-day cycle with no forced recurring mandates. Usage allowances are tracked per calendar month.</p></div><div className="pricing-grid">{!synced&&<p role="status" className="rounded-xl border border-amber-200 bg-amber-50 p-5 text-sm text-amber-900">{error||'Checking live plan prices and limits…'}</p>}{plans.map(plan=><article key={plan.id} className={'pricing-card '+(plan.id==='pro'?'featured-plan':'')}><div className="plan-heading"><h3>{plan.name}</h3>{plan.id==='pro'&&<span>Most Popular</span>}</div><p className="plan-price">{plan.price}{plan.id!=='free'&&<small> / 30 days</small>}</p><ul>{[`${plan.messages.toLocaleString('en-IN')} standard DM/comment/story replies`,`${plan.ai.toLocaleString('en-IN')} AI replies`,`${plan.automations===null?'Unlimited':plan.automations} automations`,`${plan.accounts} Instagram account${plan.accounts===1?'':'s'}`].map(item=><li key={item}><Check/>{item}</li>)}</ul><a href="/login?mode=signup" className={plan.id==='pro'?'button-primary':'button-secondary'}>{plan.id==='free'?'Start Free Trial':'Choose '+plan.name}<ArrowRight/></a></article>)}</div><p className="pricing-note">Paid access lasts 30 days per purchase; renewal is manual. Standard automation and AI reply allowances are separate calendar-month limits. No automatic charges.</p></div></section>
      <section className="marketing-section faq-section"><div className="marketing-container faq-grid"><div className="section-heading"><span className="eyebrow">Before you start</span><h2>A few helpful answers.</h2><p>Need more detail? <a href="/help">Visit the Help Center.</a></p></div><div>{faqs.map(([question,answer])=><details key={question}><summary>{question}</summary><p>{answer}</p></details>)}</div></div></section>
      <section className="marketing-container final-cta"><div><span className="eyebrow">Ready to turn DMs into revenue?</span><h2>Put ReplyCart on your Instagram today.</h2><p>Connect your account, load your catalog and start closing DMs effortlessly.</p></div><a className="button-primary" href="/login?mode=signup">Start Free Trial <ArrowRight/></a></section>
    </main>
    <footer className="marketing-footer"><div className="marketing-container"><div><a href="/" className="brand"><BrandMark />ReplyCart</a><p>AI Sales Agent for Instagram DMs.</p><small>© {new Date().getFullYear()} ReplyCart</small></div><nav aria-label="Footer navigation">{[['About','/about'],['Help','/help'],['FAQ','/help/faq'],['Contact','/contact'],['Privacy','/privacy'],['Terms','/terms'],['Refunds & cancellation','/refunds']].map(([label,href])=><a key={label} href={href}>{label}</a>)}</nav></div></footer>
  </div>;
};

const demoContent = {
  store: {name:'Your store',question:'Hi! Can I customize a photo frame?',answer:'Yes! Choose your shape and share the photo you’d like to use. Which style do you prefer?',followup:'A heart frame. How do I order?',reply:'I can help with that. What’s your name and delivery city?'},
  creator: {name:'Your creator account',question:'Hi! Where can I find your beginner guide?',answer:'Happy to help! Are you looking for the getting-started guide or the full checklist?',followup:'The getting-started guide, please.',reply:'Of course! I’ll help you find it. What would you like to learn first?'},
  service: {name:'Your studio',question:'Hi! Do you offer product photography?',answer:'Yes! Tell me a little about your products and the kind of photos you need.',followup:'I need photos for my new collection.',reply:'Sounds good! How many products are there, and which city are you in?'},
};
const ConversationDemo = ({type}:{type:keyof typeof demoContent}) => {
  const example = demoContent[type];
  return <div id="conversation-demo" className="conversation-demo" aria-label="Example of an automated customer conversation">
    <div className="demo-title"><div className="demo-avatar"><Instagram/></div><div><strong>{example.name}</strong><span>Example conversation</span></div><span className="demo-ai-badge"><Bot/>AI assistant</span></div>
    <div className="demo-messages"><div className="bubble customer-bubble">{example.question}</div><div className="bubble assistant-bubble">{example.answer}</div>{type==='store'&&<div className="demo-product"><div className="demo-product-art"><div><span>YOUR<br/>MEMORIES</span></div></div><div><span>Example product</span><strong>Custom photo frame</strong><p>Square · Round · Heart</p></div></div>}<div className="bubble customer-bubble">{example.followup}</div><div className="bubble assistant-bubble">{example.reply}</div></div>
    <div className="demo-outcome"><Users/><div><strong>Ready for your next step</strong><span>Keep customer details and follow-up notes together.</span></div><Check/></div>
  </div>;
};
