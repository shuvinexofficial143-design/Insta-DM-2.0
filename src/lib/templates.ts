import { auth } from './supabase';
import type { AutomationTemplate, SandboxSimulationResult, TemplateCategory } from '../types';

export const TEMPLATE_CATEGORY_LABELS: Record<TemplateCategory, string> = {
  d2c_sales: 'D2C Sales',
  comment_to_dm: 'Comment-to-DM',
  cod_orders: 'COD Orders',
  custom_gifts: 'Custom Gifts',
  story_leads: 'Story Leads',
};

export const PENDING_TEMPLATE_ACTIVATE_KEY = 'replycart_pending_activate_template';

async function templateHeaders(workspaceId?: string) {
  const token = await auth.currentUser?.getIdToken().catch(() => '');
  const headers: Record<string, string> = { 'Content-Type': 'application/json' };
  if (token) headers.Authorization = `Bearer ${token}`;
  if (workspaceId) headers['X-Autoreply-Workspace'] = workspaceId;
  return headers;
}

export async function fetchTemplates(workspaceId?: string): Promise<AutomationTemplate[]> {
  const headers = await templateHeaders(workspaceId);
  const res = await fetch('/api/automations?action=templates', {
    method: 'GET',
    credentials: 'same-origin',
    headers,
    cache: 'no-store',
    signal: AbortSignal.timeout(18000),
  });
  const data = await res.json().catch(() => null);
  if (!res.ok || !data?.ok) {
    throw new Error(data?.error || 'Templates could not be loaded.');
  }
  return Array.isArray(data.templates) ? data.templates : [];
}

export async function saveWorkspaceTemplate(
  template: Partial<AutomationTemplate>,
  workspaceId?: string,
): Promise<AutomationTemplate> {
  const headers = await templateHeaders(workspaceId);
  const action = template.id && template.id.startsWith('tpl_ws_') ? 'update-template' : 'create-template';
  const res = await fetch(`/api/automations?action=${action}`, {
    method: 'POST',
    credentials: 'same-origin',
    headers,
    body: JSON.stringify({ template }),
    signal: AbortSignal.timeout(20000),
  });
  const data = await res.json().catch(() => null);
  if (!res.ok || !data?.ok || !data?.template) {
    throw new Error(data?.error || 'Template could not be saved.');
  }
  return data.template;
}

export async function deleteWorkspaceTemplate(templateId: string, workspaceId?: string): Promise<void> {
  const headers = await templateHeaders(workspaceId);
  const res = await fetch(`/api/automations?action=delete-template&id=${encodeURIComponent(templateId)}`, {
    method: 'DELETE',
    credentials: 'same-origin',
    headers,
    signal: AbortSignal.timeout(15000),
  });
  const data = await res.json().catch(() => null);
  if (!res.ok || !data?.ok) {
    throw new Error(data?.error || 'Template could not be deleted.');
  }
}

export async function cloneTemplateToRealInstagram(
  params: {
    templateId: string;
    catalogId?: string | null;
    name?: string;
    postScope?: 'all_posts' | 'specific_post';
    selectedMedia?: {
      id: string;
      content_type?: string;
      media_type?: string;
      permalink?: string;
      thumbnail_url?: string;
      media_url?: string;
      caption?: string;
    } | null;
    activate?: boolean;
  },
  workspaceId?: string,
): Promise<{ ok: boolean; automation?: any; pausedAutomationIds?: string[] }> {
  const headers = await templateHeaders(workspaceId);
  const res = await fetch('/api/automations?action=clone-template', {
    method: 'POST',
    credentials: 'same-origin',
    headers,
    body: JSON.stringify(params),
    signal: AbortSignal.timeout(22000),
  });
  const data = await res.json().catch(() => null);
  if (!res.ok || !data?.ok) {
    throw new Error(data?.error || 'Template could not be activated on Instagram.');
  }
  return data;
}

export async function runInstagramSandbox(
  params: {
    eventType: 'comment' | 'story_reply' | 'dm';
    text: string;
    images?: string[];
    history?: Array<{ role: 'user' | 'assistant'; content: string }>;
    template: Partial<AutomationTemplate>;
    postId?: string;
    postTitle?: string;
    postCaption?: string;
    postPrice?: string;
    catalogId?: string;
    useWorkspaceCatalog?: boolean;
    captureFields?: string[];
    customerUsername?: string;
  },
  workspaceId?: string,
): Promise<SandboxSimulationResult> {
  const headers = await templateHeaders(workspaceId);
  const res = await fetch('/api/openai/chat', {
    method: 'POST',
    credentials: 'same-origin',
    headers,
    body: JSON.stringify({
      previewMode: 'instagram_sandbox',
      ...params,
    }),
    signal: AbortSignal.timeout(22000),
  });
  const data = await res.json().catch(() => null);
  if (!res.ok || !data?.ok) {
    throw new Error(data?.error || 'Sandbox simulation could not run right now.');
  }
  return data;
}

/** Local curated fallback templates if database is briefly unreachable during SSR/guest preview. */
export const FALLBACK_TEMPLATES: AutomationTemplate[] = [
  {
    id: 'tpl_d2c_sales_agent',
    title: '24/7 D2C AI Sales Agent (Catalog + Vision)',
    slug: 'd2c-ai-sales-agent',
    category: 'd2c_sales',
    description: 'Answers price, size, delivery & customer photo queries automatically with matching Indian D2C catalog cards.',
    badge: 'AI Sales Pro',
    trigger_type: 'dm_ai_conversation',
    trigger_config: {
      all_or_keywords: 'ai_conversation',
      keywords: ['PRICE', 'AVAILABLE', 'SIZE', 'ORDER'],
      smart_matching: true,
      public_comment_replies: ['Sent you a DM with full price & sizes! Check requests.'],
      dm_handoff_text: 'Namaste! Thanks for reaching out. Share your size preference or photo to see matching stock!',
    },
    ai_config: {
      system_prompt: 'You are a warm, conversion-focused Indian D2C sales stylist for our Instagram store. Match the customer language (English, Hindi, or Hinglish), share INR prices & sizes clearly, and guide buyers smoothly.',
      business_instructions: 'Pan-India delivery in 3-5 business days. COD & UPI available. 7-day size exchange.',
      tone: 'Sales Expert',
      language: 'Auto detect',
      catalog_matching: true,
      vision_enabled: true,
      followup_enabled: true,
      followup_delay_minutes: 120,
      handoff_enabled: true,
    },
    data_capture_config: {
      enabled: true,
      fields: ['Name', 'Phone', 'Product', 'Size/Variant', 'Address', 'Pincode'],
    },
    sandbox_preview_data: {
      ig_handle: 'zari_thread_boutique',
      store_name: 'Zari & Thread Boutique',
      posts: [
        {
          id: 'post_kurti',
          title: 'Festive Floral Kurti Set',
          caption: 'Festive Floral Kurti in Pure Cotton! Comment PRICE for instant DM catalog + UPI checkout link.',
          price: '₹1,299',
          sizes: ['S', 'M', 'L', 'XL'],
          image_hint: 'kurti',
          default_comment: 'Price please? Size M chahiye',
        },
        {
          id: 'post_sneaker',
          title: 'CloudStreet Retro Sneakers',
          caption: 'Limited restock! Drop SIZE or LINK below to get UK sizing & Cashfree checkout.',
          price: '₹2,499',
          sizes: ['UK 7', 'UK 8', 'UK 9', 'UK 10'],
          image_hint: 'sneaker',
          default_comment: 'Link bhejo bro UK 8',
        },
        {
          id: 'post_frame',
          title: 'Personalized Heart Photo Frame',
          caption: 'Custom wooden engraved gift frame. Comment GIFT to personalize with your photo!',
          price: '₹799',
          sizes: ['6x8', '8x10', '12x15'],
          image_hint: 'frame',
          default_comment: 'Price and delivery time?',
        },
      ],
      catalog_items: [
        {
          id: 'sku_kurti_01',
          name: 'Ethnic Floral Kurti',
          style_number: 'ZT-01',
          price: '₹1,299',
          description: 'Breathable Mulmul cotton festive kurti. Sizes S, M, L, XL. COD & free shipping.',
          cod: 'COD Available',
          delivery_time: '3-5 days across India',
          image_hint: 'kurti',
        },
      ],
    },
    scope: 'system',
  },
];
