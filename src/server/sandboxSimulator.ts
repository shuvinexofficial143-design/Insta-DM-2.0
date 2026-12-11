import { DM_AI_MODEL, customerAwareBusinessPrompt } from '../../supabase/functions/instagram-live-webhook/openaiConfig.js';
import {
  deterministicCustomerFacts,
  mergeCustomerFacts,
  customerFactValues,
  canonicalCustomerField,
  scanCustomerFacts,
  type CustomerFacts,
} from '../../supabase/functions/instagram-live-webhook/customerFacts.js';
import {
  generateCatalogReply,
  rankCatalogProducts,
  catalogMessage,
  safeImageUrl,
  type RuntimeCatalog,
  type CatalogProduct,
} from '../../supabase/functions/instagram-live-webhook/catalogRuntime.js';

export type SandboxEventType = 'comment' | 'story_reply' | 'dm';

export interface SandboxTemplateInput {
  id?: string;
  title?: string;
  trigger_type?: string;
  trigger_config?: Record<string, any>;
  ai_config?: Record<string, any>;
  data_capture_config?: Record<string, any>;
  sandbox_preview_data?: Record<string, any>;
}

export interface SandboxChatTurn {
  role: 'user' | 'assistant';
  content: string;
}

export interface SandboxSimulateParams {
  openAiKey: string;
  eventType?: SandboxEventType;
  text: string;
  images?: string[];
  history?: SandboxChatTurn[];
  postId?: string;
  postTitle?: string;
  postCaption?: string;
  postPrice?: string;
  template?: SandboxTemplateInput;
  systemInstruction?: string;
  businessInstructions?: string;
  tone?: string;
  language?: string;
  assistantName?: string;
  customerUsername?: string;
  captureFields?: string[];
  workspaceCatalog?: RuntimeCatalog | null;
  catalogWarning?: string;
  fetcher?: typeof fetch;
}

const DEFAULT_SAMPLE_PRODUCTS: Array<Record<string, any>> = [
  {
    id: 'sku_kurti_demo',
    name: 'Ethnic Floral Kurti',
    style_number: 'ZT-01',
    price: '₹1,299',
    description: 'Pure Mulmul cotton Jaipur floral kurti set. Sizes: S, M, L, XL. Pan-India free delivery & COD available.',
    cod: 'COD Available',
    delivery_time: '3-5 days across India',
    url: 'https://insta-dm-2-0.vercel.app/catalog/kurti',
    image_hint: 'kurti',
  },
  {
    id: 'sku_sneaker_demo',
    name: 'CloudStreet Retro Sneakers',
    style_number: 'CS-02',
    price: '₹2,499',
    description: 'Ultra-lightweight chunky sole streetwear sneakers. Sizes: UK 7, UK 8, UK 9, UK 10. Prepaid UPI 10% OFF + COD.',
    cod: 'COD & UPI Available',
    delivery_time: '2-4 business days',
    url: 'https://insta-dm-2-0.vercel.app/catalog/sneaker',
    image_hint: 'sneaker',
  },
  {
    id: 'sku_frame_demo',
    name: 'Custom Heart Memory Frame',
    style_number: 'KM-03',
    price: '₹799',
    description: 'Handcrafted engraved wooden photo frame customized with your couple or family photo. Sizes: 6x8, 8x10, 12x15.',
    cod: 'Prepaid UPI / COD',
    delivery_time: '4-6 business days',
    url: 'https://insta-dm-2-0.vercel.app/catalog/frame',
    image_hint: 'frame',
  },
];

const SMART_COMMENT_REGEX = /\b(price|cost|rate|kitna|kitne|link|dm|details|detail|pp|send|bhej|bhejo|available|avail|stock|size|order|buy|book|gift|frame|kurti|sneaker|vip|info|costing|discount|offer|code)\b/i;

function normalizeText(value: unknown): string {
  return String(value ?? '').replace(/\s+/g, ' ').trim();
}

function cleanCaptureFieldList(fields: unknown): string[] {
  if (!Array.isArray(fields)) return [];
  return [...new Set(fields.map((item) => normalizeText(item)).filter(Boolean))].slice(0, 15);
}

/** Build a runtime catalog using the user's real catalog or clean Indian D2C demo items. */
export function buildSandboxRuntimeCatalog(
  template?: SandboxTemplateInput | null,
  workspaceCatalog?: RuntimeCatalog | null,
): RuntimeCatalog {
  if (workspaceCatalog && Array.isArray(workspaceCatalog.products) && workspaceCatalog.products.length > 0) {
    return workspaceCatalog;
  }
  const rawItems = Array.isArray(template?.sandbox_preview_data?.catalog_items) && template!.sandbox_preview_data!.catalog_items.length > 0
    ? template!.sandbox_preview_data!.catalog_items
    : DEFAULT_SAMPLE_PRODUCTS;

  const products: CatalogProduct[] = rawItems.map((item: any, idx: number) => ({
    id: String(item.id || `demo_sku_${idx + 1}`),
    name: String(item.name || 'D2C Bestseller').slice(0, 150),
    style_number: String(item.style_number || `RC-0${idx + 1}`),
    price: String(item.price || '₹1,299'),
    description: String(item.description || ''),
    cod: String(item.cod || 'COD Available'),
    delivery_time: String(item.delivery_time || '3-5 business days'),
    availability: String(item.availability || 'In Stock'),
    url: safeImageUrl(item.url) || 'https://insta-dm-2-0.vercel.app/#catalog',
    images: Array.isArray(item.images)
      ? item.images.map((u: unknown) => safeImageUrl(u, true)).filter(Boolean)
      : [],
  }));

  return {
    id: 'sandbox_demo_catalog',
    name: String(template?.sandbox_preview_data?.store_name || 'ReplyCart Demo Store'),
    products,
    delivery_style: 'cards',
  };
}

/** Match Instagram comment text against template keywords & smart buyer-intent rules. */
export function evaluateCommentTrigger(template: SandboxTemplateInput | null | undefined, commentText: string): {
  matched: boolean;
  matchedKeyword: string | null;
  publicCommentReply: string;
  dmHandoffText: string;
} {
  const triggerConfig = template?.trigger_config || {};
  const mode = String(triggerConfig.all_or_keywords || (template?.trigger_type === 'comment' ? 'keywords' : 'all')).toLowerCase();
  const keywords = Array.isArray(triggerConfig.keywords)
    ? triggerConfig.keywords.map((k: unknown) => String(k || '').trim()).filter(Boolean)
    : [];
  const smartMatching = triggerConfig.smart_matching !== false;
  const text = normalizeText(commentText);
  const lower = text.toLowerCase();

  let matched = false;
  let matchedKeyword: string | null = null;

  if (mode === 'all' || mode === 'ai_conversation' || keywords.length === 0) {
    if (keywords.length > 0) {
      const hit = keywords.find((kw: string) => lower.includes(kw.toLowerCase()));
      if (hit) {
        matched = true;
        matchedKeyword = hit;
      } else if (smartMatching && SMART_COMMENT_REGEX.test(text)) {
        matched = true;
        matchedKeyword = text.match(SMART_COMMENT_REGEX)?.[1]?.toUpperCase() || 'SMART_INTENT';
      } else if (mode === 'all') {
        matched = true;
        matchedKeyword = 'ALL_COMMENTS';
      }
    } else {
      matched = text.length > 0;
      matchedKeyword = 'ALL_COMMENTS';
    }
  } else {
    const hit = keywords.find((kw: string) => {
      const normalizedKw = kw.toLowerCase();
      return lower === normalizedKw || new RegExp(`(^|\\W)${normalizedKw.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}(\\W|$)`, 'i').test(lower) || lower.includes(normalizedKw);
    });
    if (hit) {
      matched = true;
      matchedKeyword = hit;
    } else if (smartMatching && SMART_COMMENT_REGEX.test(text)) {
      matched = true;
      matchedKeyword = text.match(SMART_COMMENT_REGEX)?.[1]?.toUpperCase() || 'SMART_INTENT';
    }
  }

  const publicReplies = Array.isArray(triggerConfig.public_comment_replies)
    ? triggerConfig.public_comment_replies.map((r: unknown) => normalizeText(r)).filter(Boolean)
    : [];
  const publicCommentReply = publicReplies.length
    ? publicReplies[text.length % publicReplies.length]
    : 'Sent you a DM with price & details! Check your inbox.';

  const dmHandoffText = normalizeText(triggerConfig.dm_handoff_text)
    || normalizeText(template?.ai_config?.fallback_message)
    || 'Hey! Thanks for commenting on our post — here are the full product details, price & quick order options!';

  return { matched, matchedKeyword, publicCommentReply, dmHandoffText };
}

/** Match Instagram Story reply text against template story settings. */
export function evaluateStoryTrigger(template: SandboxTemplateInput | null | undefined, replyText: string): {
  matched: boolean;
  matchedKeyword: string | null;
  dmHandoffText: string;
} {
  const triggerConfig = template?.trigger_config || {};
  const keywords = Array.isArray(triggerConfig.keywords)
    ? triggerConfig.keywords.map((k: unknown) => String(k || '').trim()).filter(Boolean)
    : [];
  const mode = String(triggerConfig.all_or_keywords || 'all').toLowerCase();
  const text = normalizeText(replyText);
  const lower = text.toLowerCase();

  let matched = false;
  let matchedKeyword: string | null = null;
  if (!keywords.length || mode !== 'keywords') {
    matched = text.length > 0;
    matchedKeyword = keywords.find((kw: string) => lower.includes(kw.toLowerCase())) || 'ANY_STORY_REPLY';
  } else {
    const hit = keywords.find((kw: string) => lower.includes(kw.toLowerCase()));
    if (hit) {
      matched = true;
      matchedKeyword = hit;
    } else if (triggerConfig.smart_matching !== false && SMART_COMMENT_REGEX.test(text)) {
      matched = true;
      matchedKeyword = 'SMART_INTENT';
    }
  }

  const dmHandoffText = normalizeText(triggerConfig.dm_handoff_text)
    || normalizeText(template?.ai_config?.fallback_message)
    || 'Thanks for replying to our Story! Use code STORY15 for 15% off today, or let me know which item you want.';

  return { matched, matchedKeyword, dmHandoffText };
}

function buildSandboxProductCard(product: CatalogProduct, catalog: RuntimeCatalog) {
  const elements = [
    {
      id: product.id,
      title: product.style_number ? `${product.name} (${product.style_number})` : product.name,
      subtitle: [product.price, product.delivery_time, product.cod].filter(Boolean).join(' • '),
      price: product.price,
      description: product.description,
      image_url: product.images?.[0] || '',
      buttons: product.url ? [{ type: 'web_url', title: 'Buy / View Details', url: product.url }] : [],
    },
  ];
  return {
    id: catalog.id,
    name: catalog.name,
    products: [product],
    elements,
    page: 1,
    pages: 1,
    delivery_style: catalog.delivery_style || 'cards',
    message_text: catalogMessage({ ...catalog, products: [product], elements }),
  };
}

/** Deterministic Hinglish/Hindi/English buyer fact extraction (works even without OpenAI). */
export function extractSandboxFactsDeterministic(
  text: string,
  history: SandboxChatTurn[] = [],
  configuredFields: string[] = [],
  catalog?: RuntimeCatalog | null,
): Record<string, string> {
  const sources = [
    ...history
      .filter((m) => m.role === 'user' && normalizeText(m.content))
      .map((m, i) => ({ id: `sb_h_${i}`, text: m.content, timestamp: new Date(1700000000000 + i * 1000).toISOString() })),
    ...(normalizeText(text)
      ? [{ id: 'sb_cur', text, timestamp: new Date(1700000999000).toISOString() }]
      : []),
  ];

  let state: CustomerFacts = { facts: {} };
  const lastQuestion = [...history].reverse().find((m) => m.role === 'assistant')?.content || '';
  for (const src of sources) {
    const patch = deterministicCustomerFacts(src, lastQuestion);
    state = mergeCustomerFacts(state, patch);
  }

  const values: Record<string, string> = { ...customerFactValues(state) };
  const combinedUserText = sources.map((s) => s.text).join('\n');

  // Extract explicit Size / Variant
  const sizeMatch = combinedUserText.match(/\b(?:size\s*[:=-]?\s*)?(UK\s*(?:[6-9]|1[0-2])|XXL|XL|XS|[SML]|6x8|8x10|12x15)\b/i);
  if (sizeMatch && (configuredFields.some((f) => /size|variant/i.test(f)) || /\b(?:size|uk|xs|s|m|l|xl|xxl|6x8|8x10)\b/i.test(combinedUserText))) {
    values.size = sizeMatch[1].toUpperCase();
  }

  // Extract payment mode
  const payMatch = combinedUserText.match(/\b(COD|Cash on Delivery|UPI|GPay|PhonePe|Paytm|Prepaid)\b/i);
  if (payMatch) {
    values.payment_mode = /cod|cash/i.test(payMatch[1]) ? 'Cash on Delivery (COD)' : `Prepaid (${payMatch[1].toUpperCase()})`;
  }

  // Extract address if multiline/comma-rich location line appears after PIN or address keywords
  if (!values.address) {
    const addrMatch = combinedUserText.match(/(?:address|addr|pata|deliver(?:y)?(?:\s+at|\s+to)?)\s*[:=-]\s*([^\n]{8,160})/i)
      || combinedUserText.match(/\b([A-Za-z0-9/,\- ]{6,100}\b[1-9]\d{5}\b[A-Za-z0-9, ]{0,40})/);
    if (addrMatch) {
      values.address = addrMatch[1].trim();
    }
  }

  // Extract Name from common "Name: Rahul Sharma" or comma-separated lines "Rahul Sharma, 9876543210..."
  if (!values.name) {
    const labeledName = combinedUserText.match(/(?:name|naam)\s*[:=-]\s*([A-Za-z][A-Za-z .'-]{1,40})/i);
    if (labeledName) {
      values.name = labeledName[1].trim();
    }
  }

  // Detect matched product interest from catalog
  if (!values.product && catalog?.products?.length && combinedUserText.trim()) {
    const ranked = rankCatalogProducts(catalog, combinedUserText);
    const top = ranked[0];
    if (top) {
      const topWords = top.name.toLowerCase().split(/\s+/).filter((w) => w.length > 2);
      if (topWords.some((w) => combinedUserText.toLowerCase().includes(w))) {
        values.product = top.name;
      }
    }
  }

  return values;
}

function detectLanguageStyle(text: string, preferredLanguage: string): 'hinglish' | 'hindi' | 'english' {
  if (/hindi/i.test(preferredLanguage)) return 'hindi';
  if (/hinglish/i.test(preferredLanguage)) return 'hinglish';
  if (/[\u0900-\u097F]/.test(text)) return 'hindi';
  if (/\b(hai|kya|chahiye|bhejo|kitna|kitne|milega|hoga|mera|naam|pata|haan|ji|bhai|bro|mam|sir)\b/i.test(text)) {
    return 'hinglish';
  }
  return 'english';
}

/** Realistic simulated D2C AI response used when OPENAI_API_KEY is not configured in env. */
export function generateSimulatedSandboxReply(options: {
  text: string;
  images?: string[];
  template?: SandboxTemplateInput | null;
  catalog: RuntimeCatalog;
  capturedFacts: Record<string, string>;
  configuredFields: string[];
  language: string;
  tone: string;
  postTitle?: string;
}): { reply: string; matchedProduct: CatalogProduct | null } {
  const { text, images = [], template, catalog, capturedFacts, configuredFields, language, tone, postTitle } = options;
  const query = [text, postTitle].filter(Boolean).join(' ');
  const ranked = rankCatalogProducts(catalog, query || catalog.products[0]?.name || '');
  const matchedProduct = ranked[0] || catalog.products[0] || null;
  const style = detectLanguageStyle(text, language);
  const instructions = normalizeText(template?.ai_config?.business_instructions || template?.ai_config?.system_prompt);
  const codSupported = !instructions || !/no\s+cod/i.test(instructions);

  // Determine missing configured fields for checkout flows
  const wantedFields = (configuredFields.length ? configuredFields : ['Name', 'Phone', 'Address', 'Pincode'])
    .filter((f) => !/product/i.test(f))
    .filter((f) => {
      const canonical = canonicalCustomerField(f);
      if (canonical && capturedFacts[canonical]) return false;
      if (/size|variant/i.test(f) && capturedFacts.size) return false;
      if (/name/i.test(f) && capturedFacts.name) return false;
      if (/phone|mobile/i.test(f) && capturedFacts.phone) return false;
      if (/pin/i.test(f) && capturedFacts.pincode) return false;
      if (/address/i.test(f) && capturedFacts.address) return false;
      return true;
    });

  // 1. Vision photo query simulation
  if (images.length > 0 && matchedProduct) {
    if (style === 'hinglish' || style === 'hindi') {
      return {
        matchedProduct,
        reply: `Aapne jo photo bheji hai woh hamara **${matchedProduct.name}** (${matchedProduct.price}) hai! ✨ ${matchedProduct.description} ${codSupported ? 'COD & UPI dono available hain.' : ''} Kya main aapke liye size lock karoon?`,
      };
    }
    return {
      matchedProduct,
      reply: `I matched your photo to our **${matchedProduct.name}** (${matchedProduct.price})! ${matchedProduct.description} ${codSupported ? 'Both COD and instant UPI are available across India.' : ''} Which size would you like to order?`,
    };
  }

  // 2. Customer shared phone/pincode/address/order details
  if (capturedFacts.phone || capturedFacts.pincode || capturedFacts.address || /\b(order|book|buy|cod|confirm|chahiye|lena)\b/i.test(text)) {
    const capturedSummary = [
      capturedFacts.name && `Name: ${capturedFacts.name}`,
      capturedFacts.phone && `Phone: ${capturedFacts.phone}`,
      capturedFacts.size && `Size: ${capturedFacts.size}`,
      capturedFacts.pincode && `PIN: ${capturedFacts.pincode}`,
    ].filter(Boolean);

    if (wantedFields.length === 0) {
      return {
        matchedProduct,
        reply: style === 'hinglish' || style === 'hindi'
          ? `Shukriya${capturedFacts.name ? ` ${capturedFacts.name} ji` : ''}! Aapke order details (${capturedSummary.join(', ')}) save ho gaye hain ✅. Kya main ${matchedProduct?.name || 'aapka order'} (${matchedProduct?.price || ''}) dispatch ke liye confirm kar doon?`
          : `Got all your details${capturedFacts.name ? `, ${capturedFacts.name}` : ''}! (${capturedSummary.join(' · ')}) ✅ Should I finalize your ${matchedProduct?.name || 'order'} for dispatch?`,
      };
    }

    const nextMissing = wantedFields.slice(0, 2).join(' and ');
    const prefix = capturedSummary.length ? `Noted (${capturedSummary.join(', ')})! ` : '';
    return {
      matchedProduct,
      reply: style === 'hinglish' || style === 'hindi'
        ? `${prefix}${matchedProduct ? `${matchedProduct.name} (${matchedProduct.price}) ` : ''}book karne ke liye kripya apna **${nextMissing}** share karein. 🛍️`
        : `${prefix}To book ${matchedProduct ? `${matchedProduct.name} (${matchedProduct.price})` : 'your order'}, please share your **${nextMissing}**.`,
    };
  }

  // 3. Price / Size / Shipping / Story code query
  if (/\b(price|cost|rate|kitna|kitne|size|delivery|shipping|cod|upi|discount|vip|inst|story|gift|custom|frame|photo)\b/i.test(text) && matchedProduct) {
    const promoHint = /vip|story/i.test(text) || template?.trigger_type === 'story_reply'
      ? ' Use code **STORY15** for 15% off today!'
      : /pp|link|insta10/i.test(text) || template?.trigger_type === 'comment'
        ? ' Use code **INSTA10** on prepaid UPI for flat 10% OFF!'
        : '';

    return {
      matchedProduct,
      reply: style === 'hinglish' || style === 'hindi'
        ? `Ji bilkul! **${matchedProduct.name}** ka price **${matchedProduct.price}** hai. ${matchedProduct.description}${promoHint} Batayein kaunsa size ya color chahiye?`
        : `Here are the details for **${matchedProduct.name}** — **${matchedProduct.price}**. ${matchedProduct.description}${promoHint} Would you like to book one?`,
    };
  }

  // 4. Default conversational greeting tailored to template tone
  const greetingTag = /luxury/i.test(tone)
    ? 'Welcome to our boutique.'
    : /sales/i.test(tone)
      ? 'Namaste! Welcome to our store ✨'
      : 'Hey there! 👋';
  return {
    matchedProduct,
    reply: matchedProduct
      ? `${greetingTag} I can help with pricing, sizes, product photos, and quick COD/UPI orders. Check out **${matchedProduct.name} (${matchedProduct.price})** below or tell me what you're looking for!`
      : `${greetingTag} Ask me anything about our products, prices, sizes, or delivery across India!`,
  };
}

/** Run isolated Fake Instagram Sandbox simulation (zero Meta API calls, zero production DB writes). */
export async function simulateSandboxInteraction(params: SandboxSimulateParams) {
  const eventType: SandboxEventType = params.eventType === 'comment' || params.eventType === 'story_reply'
    ? params.eventType
    : 'dm';
  const template = params.template || {};
  const catalog = buildSandboxRuntimeCatalog(template, params.workspaceCatalog || null);
  const configuredFields = cleanCaptureFieldList(
    params.captureFields?.length
      ? params.captureFields
      : template.data_capture_config?.fields || ['Name', 'Phone', 'Address', 'Pincode', 'Size/Variant'],
  );
  const history = Array.isArray(params.history) ? params.history.slice(-16) : [];
  const language = normalizeText(params.language || template.ai_config?.language || 'Auto detect');
  const tone = normalizeText(params.tone || template.ai_config?.tone || 'Friendly');

  // Step 1: Fake Comment or Story Reply event
  if (eventType === 'comment') {
    const commentEval = evaluateCommentTrigger(template, params.text);
    const query = [params.postTitle, params.postCaption, params.text].filter(Boolean).join(' ');
    const matchedProduct = rankCatalogProducts(catalog, query)[0] || catalog.products[0] || null;
    const cardPayload = commentEval.matched && matchedProduct
      ? buildSandboxProductCard(matchedProduct, catalog)
      : null;

    return {
      ok: true,
      previewOnly: true,
      sandboxMode: true,
      eventType: 'comment' as const,
      matched: commentEval.matched,
      matchedKeyword: commentEval.matchedKeyword,
      publicCommentReply: commentEval.matched ? commentEval.publicCommentReply : null,
      dmReply: commentEval.matched ? commentEval.dmHandoffText : null,
      catalog: cardPayload,
      scannedFacts: extractSandboxFactsDeterministic(params.text, history, configuredFields, catalog),
      simulatedFallback: !params.openAiKey,
      fallbackNotice: !params.openAiKey ? 'Simulated Preview — add OpenAI key for live GPT replies' : '',
    };
  }

  if (eventType === 'story_reply') {
    const storyEval = evaluateStoryTrigger(template, params.text);
    const matchedProduct = rankCatalogProducts(catalog, params.text)[0] || catalog.products[0] || null;
    const cardPayload = storyEval.matched && matchedProduct
      ? buildSandboxProductCard(matchedProduct, catalog)
      : null;

    return {
      ok: true,
      previewOnly: true,
      sandboxMode: true,
      eventType: 'story_reply' as const,
      matched: storyEval.matched,
      matchedKeyword: storyEval.matchedKeyword,
      publicCommentReply: null,
      dmReply: storyEval.matched ? storyEval.dmHandoffText : null,
      catalog: cardPayload,
      scannedFacts: extractSandboxFactsDeterministic(params.text, history, configuredFields, catalog),
      simulatedFallback: !params.openAiKey,
      fallbackNotice: !params.openAiKey ? 'Simulated Preview — add OpenAI key for live GPT replies' : '',
    };
  }

  // Step 2: Fake DM event (Catalog + Vision + Smart Customer Fact Capture)
  const deterministicFacts = extractSandboxFactsDeterministic(params.text, history, configuredFields, catalog);
  const catalogEnabled = template.ai_config?.catalog_matching !== false;

  if (!params.openAiKey) {
    const simulated = generateSimulatedSandboxReply({
      text: params.text,
      images: params.images,
      template,
      catalog,
      capturedFacts: deterministicFacts,
      configuredFields,
      language,
      tone,
      postTitle: params.postTitle,
    });
    const showCard = Boolean(
      catalogEnabled
      && simulated.matchedProduct
      && ((params.images && params.images.length > 0)
        || /\b(price|cost|kitna|kitne|catalog|product|kurti|sneaker|shoe|frame|gift|link|show|photo|pic|size|order|buy|book)\b/i.test(params.text)
        || history.length === 0),
    );
    return {
      ok: true,
      previewOnly: true,
      sandboxMode: true,
      eventType: 'dm' as const,
      matched: true,
      reply: simulated.reply,
      dmReply: simulated.reply,
      catalog: showCard && simulated.matchedProduct ? buildSandboxProductCard(simulated.matchedProduct, catalog) : null,
      scannedFacts: deterministicFacts,
      warning: params.catalogWarning || '',
      simulatedFallback: true,
      fallbackNotice: 'Simulated Preview — add OpenAI key for live GPT replies',
    };
  }

  // Live OpenAI path (when OPENAI_API_KEY is configured) — zero Meta calls, zero DB writes
  const promptParts = [
    normalizeText(params.systemInstruction || template.ai_config?.system_prompt)
      || 'You are a helpful Indian D2C Instagram sales assistant. Reply naturally and concisely.',
    normalizeText(params.businessInstructions || template.ai_config?.business_instructions)
      ? `Business Rules: ${normalizeText(params.businessInstructions || template.ai_config?.business_instructions)}`
      : '',
    `Tone: ${tone}. Language: ${language === 'Auto detect' ? 'Match customer language (English, Hindi, or Hinglish)' : language}.`,
    params.assistantName ? `Assistant persona name: ${params.assistantName}.` : '',
  ].filter(Boolean).join('\n');

  const combinedSystemPrompt = customerAwareBusinessPrompt(promptParts, params.customerUsername || 'demo_buyer');
  const sources = [
    ...history
      .filter((m) => m.role === 'user' && normalizeText(m.content))
      .map((m, i) => ({ id: `preview_${i}`, text: m.content, timestamp: new Date(1700000000000 + i * 1000).toISOString() })),
    ...(normalizeText(params.text)
      ? [{ id: 'preview_current', text: params.text, timestamp: new Date().toISOString() }]
      : []),
  ];

  const fetcher = params.fetcher || fetch;
  try {
    const scanned = await scanCustomerFacts({
      key: params.openAiKey,
      sources,
      history,
      fetcher,
    });
    const mergedFacts = { ...deterministicFacts, ...customerFactValues(scanned) };
    const result = await generateCatalogReply({
      customerFacts: { ...scanned, configuredFields },
      key: params.openAiKey,
      model: DM_AI_MODEL,
      systemPrompt: combinedSystemPrompt,
      history,
      text: params.text,
      images: params.images || [],
      postId: String(params.postId || '').slice(0, 200),
      catalog: catalogEnabled ? catalog : null,
      catalogWarning: params.catalogWarning || '',
      timeoutMs: 14000,
      maxTokens: 260,
      fetcher,
    });

    const card = result.catalog
      ? {
          id: result.catalog.id,
          name: result.catalog.name,
          elements: result.catalog.elements,
          page: result.catalog.page,
          pages: result.catalog.pages,
          delivery_style: result.catalog.delivery_style,
          message_text: catalogMessage(result.catalog),
        }
      : null;

    const replyText = result.handoff
      ? `Human handoff requested: ${result.handoff.summary || 'Transferring to store team.'}`
      : String(result.text || '').trim();

    return {
      ok: true,
      previewOnly: true,
      sandboxMode: true,
      eventType: 'dm' as const,
      matched: true,
      reply: replyText,
      dmReply: replyText,
      catalog: card,
      scannedFacts: mergedFacts,
      warning: result.warning || params.catalogWarning || '',
      handoff: Boolean(result.handoff),
      simulatedFallback: false,
      fallbackNotice: '',
    };
  } catch (err: any) {
    // Graceful simulated fallback if OpenAI rejects/fails during preview so demo never crashes
    const simulated = generateSimulatedSandboxReply({
      text: params.text,
      images: params.images,
      template,
      catalog,
      capturedFacts: deterministicFacts,
      configuredFields,
      language,
      tone,
      postTitle: params.postTitle,
    });
    return {
      ok: true,
      previewOnly: true,
      sandboxMode: true,
      eventType: 'dm' as const,
      matched: true,
      reply: simulated.reply,
      dmReply: simulated.reply,
      catalog: simulated.matchedProduct ? buildSandboxProductCard(simulated.matchedProduct, catalog) : null,
      scannedFacts: deterministicFacts,
      warning: params.catalogWarning || '',
      simulatedFallback: true,
      fallbackNotice: `Simulated Preview (${err?.message ? 'live OpenAI unavailable' : 'offline fallback'})`,
    };
  }
}
