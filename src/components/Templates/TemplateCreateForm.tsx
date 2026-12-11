import React, { useState, useEffect } from 'react';
import { Bot, CheckCircle2, MessageSquare, Play, Plus, Save, Sparkles, Tag, X } from 'lucide-react';
import type { AutomationTemplate, TemplateCategory, TriggerType } from '../../types';
import { SmartPromptAnalyzer } from '../Automations/SmartPromptAnalyzer';
import { DataCaptureSetup } from '../Automations/DataCaptureSetup';
import { CatalogPicker } from '../Catalog/CatalogPicker';
import { SmartTextDesigner } from '../Catalog/SmartTextDesigner';
import { TEMPLATE_CATEGORY_LABELS, saveWorkspaceTemplate } from '../../lib/templates';
import { useApp } from '../../context/AppContext';

interface Props {
  initialTemplate?: AutomationTemplate | null;
  onSaved: (template: AutomationTemplate, jumpToSandbox?: boolean) => void;
  onTestDraft: (draft: AutomationTemplate) => void;
}

const DEFAULT_DRAFT: AutomationTemplate = {
  id: '',
  title: '',
  slug: '',
  category: 'd2c_sales',
  description: '',
  badge: 'My Template',
  trigger_type: 'dm_ai_conversation',
  trigger_config: {
    all_or_keywords: 'ai_conversation',
    keywords: ['PRICE', 'LINK', 'PP', 'SIZE'],
    smart_matching: true,
    public_comment_replies: ['Sent you a DM with price & sizes! Check inbox.'],
    dm_handoff_text: 'Namaste! Thanks for messaging our store. Here are full details & prices — reply with your size or question!',
  },
  ai_config: {
    system_prompt: 'You are a polite, high-converting Indian D2C sales stylist for our boutique. Match customer language (English, Hindi, or Hinglish), share exact INR prices, explain COD/UPI options clearly, and guide buyers smoothly.',
    business_instructions: 'Pan-India delivery in 3-5 days. Cash on Delivery (COD) and instant UPI checkout supported.',
    tone: 'Sales Expert',
    language: 'Auto detect',
    catalog_matching: true,
    vision_enabled: true,
    followup_enabled: true,
    followup_delay_minutes: 120,
    handoff_enabled: true,
    fallback_message: 'Thanks for reaching out! Our team will help you right away.',
  },
  data_capture_config: {
    enabled: true,
    fields: ['Name', 'Phone', 'Product', 'Size/Variant', 'Address', 'Pincode'],
  },
  sandbox_preview_data: {
    ig_handle: 'my_d2c_brand',
    store_name: 'My Instagram Store',
    posts: [
      {
        id: 'post_demo_1',
        title: 'Featured Bestseller',
        caption: 'Drop PRICE or LINK in comments for instant DM catalog & quick order!',
        price: '₹1,299',
        sizes: ['S', 'M', 'L', 'XL'],
        image_hint: 'kurti',
        default_comment: 'Price please?',
      },
    ],
  },
  scope: 'workspace',
};

export const TemplateCreateForm: React.FC<Props> = ({ initialTemplate, onSaved, onTestDraft }) => {
  const { workspaceId, user } = useApp();
  const [title, setTitle] = useState(initialTemplate?.title || '');
  const [category, setCategory] = useState<TemplateCategory>(initialTemplate?.category || 'd2c_sales');
  const [description, setDescription] = useState(initialTemplate?.description || '');
  const [triggerType, setTriggerType] = useState<TriggerType>(initialTemplate?.trigger_type || 'dm_ai_conversation');
  const [keywords, setKeywords] = useState<string[]>(
    initialTemplate?.trigger_config?.keywords || DEFAULT_DRAFT.trigger_config.keywords || [],
  );
  const [kwInput, setKwInput] = useState('');
  const [publicReply, setPublicReply] = useState(
    initialTemplate?.trigger_config?.public_comment_replies?.[0] || DEFAULT_DRAFT.trigger_config.public_comment_replies?.[0] || '',
  );
  const [dmHandoffText, setDmHandoffText] = useState(
    initialTemplate?.trigger_config?.dm_handoff_text || DEFAULT_DRAFT.trigger_config.dm_handoff_text || '',
  );
  const [systemPrompt, setSystemPrompt] = useState(
    initialTemplate?.ai_config?.system_prompt || DEFAULT_DRAFT.ai_config.system_prompt || '',
  );
  const [businessInstructions, setBusinessInstructions] = useState(
    initialTemplate?.ai_config?.business_instructions || DEFAULT_DRAFT.ai_config.business_instructions || '',
  );
  const [tone, setTone] = useState(initialTemplate?.ai_config?.tone || 'Sales Expert');
  const [language, setLanguage] = useState(initialTemplate?.ai_config?.language || 'Auto detect');
  const [catalogMatching, setCatalogMatching] = useState(initialTemplate?.ai_config?.catalog_matching !== false);
  const [visionEnabled, setVisionEnabled] = useState(initialTemplate?.ai_config?.vision_enabled !== false);
  const [followupEnabled, setFollowupEnabled] = useState(Boolean(initialTemplate?.ai_config?.followup_enabled));
  const [captureEnabled, setCaptureEnabled] = useState(initialTemplate?.data_capture_config?.enabled !== false);
  const [captureFields, setCaptureFields] = useState<string[]>(
    initialTemplate?.data_capture_config?.fields?.length
      ? initialTemplate.data_capture_config.fields
      : ['Name', 'Phone', 'Product', 'Size/Variant', 'Address', 'Pincode'],
  );
  const [selectedCatalogId, setSelectedCatalogId] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [savedOk, setSavedOk] = useState('');

  useEffect(() => {
    if (!initialTemplate) return;
    const isEditingOwn = initialTemplate.scope === 'workspace';
    setTitle(isEditingOwn ? initialTemplate.title : `${initialTemplate.title} (Custom)`);
    setCategory(initialTemplate.category);
    setDescription(initialTemplate.description);
    setTriggerType(initialTemplate.trigger_type);
    setKeywords(initialTemplate.trigger_config?.keywords || []);
    setPublicReply(initialTemplate.trigger_config?.public_comment_replies?.[0] || 'Sent you a DM!');
    setDmHandoffText(initialTemplate.trigger_config?.dm_handoff_text || '');
    setSystemPrompt(initialTemplate.ai_config?.system_prompt || '');
    setBusinessInstructions(initialTemplate.ai_config?.business_instructions || '');
    setTone(initialTemplate.ai_config?.tone || 'Sales Expert');
    setLanguage(initialTemplate.ai_config?.language || 'Auto detect');
    setCatalogMatching(initialTemplate.ai_config?.catalog_matching !== false);
    setVisionEnabled(initialTemplate.ai_config?.vision_enabled !== false);
    setFollowupEnabled(Boolean(initialTemplate.ai_config?.followup_enabled));
    setCaptureEnabled(initialTemplate.data_capture_config?.enabled !== false);
    if (initialTemplate.data_capture_config?.fields?.length) {
      setCaptureFields(initialTemplate.data_capture_config.fields);
    }
    setSavedOk('');
    setError('');
  }, [initialTemplate]);

  const addKeyword = () => {
    const clean = kwInput.trim().toUpperCase().slice(0, 40);
    if (!clean) return;
    if (!keywords.includes(clean)) setKeywords([...keywords, clean]);
    setKwInput('');
  };

  const assembleTemplate = (): AutomationTemplate => ({
    ...(initialTemplate?.scope === 'workspace' ? initialTemplate : DEFAULT_DRAFT),
    id: initialTemplate?.scope === 'workspace' ? initialTemplate.id : `tpl_draft_${Date.now()}`,
    title: title.trim() || 'Custom D2C AI Template',
    slug: 'custom-template-draft',
    category,
    description: description.trim() || 'Custom-trained ReplyCart automation template with AI DM, product matching & lead capture.',
    badge: 'My Template',
    trigger_type: triggerType,
    trigger_config: {
      all_or_keywords: triggerType === 'dm_ai_conversation' ? 'ai_conversation' : keywords.length ? 'keywords' : 'all',
      keywords,
      smart_matching: true,
      public_comment_replies: [publicReply.trim() || 'Sent you a DM with full details!'],
      dm_handoff_text: dmHandoffText.trim() || 'Thanks for reaching out! How can I help you today?',
    },
    ai_config: {
      system_prompt: systemPrompt.trim(),
      business_instructions: businessInstructions.trim(),
      tone,
      language,
      catalog_matching: catalogMatching,
      vision_enabled: visionEnabled,
      followup_enabled: followupEnabled,
      followup_delay_minutes: 120,
      handoff_enabled: true,
      fallback_message: dmHandoffText.trim() || 'Our store team will assist you shortly.',
    },
    data_capture_config: {
      enabled: captureEnabled,
      fields: captureFields,
    },
    sandbox_preview_data: initialTemplate?.sandbox_preview_data || DEFAULT_DRAFT.sandbox_preview_data,
    scope: 'workspace',
  });

  const handleSave = async (andTest = false) => {
    if (!title.trim()) {
      setError('Enter a clear template name first.');
      return;
    }
    setSaving(true);
    setError('');
    setSavedOk('');
    try {
      const payload = assembleTemplate();
      if (!user?.id || user.id.startsWith('guest_')) {
        if (andTest) {
          onTestDraft(payload);
          return;
        }
        throw new Error('Sign in with your account to save custom templates permanently (or click Test Now in Fake Insta!).');
      }
      const saved = await saveWorkspaceTemplate(
        {
          ...payload,
          id: initialTemplate?.scope === 'workspace' ? initialTemplate.id : undefined,
        },
        workspaceId,
      );
      setSavedOk('Template saved to My Templates!');
      onSaved(saved, andTest);
    } catch (err: any) {
      setError(err?.message || 'Could not save template.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      {error && (
        <div role="alert" className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm font-medium text-rose-700">
          {error}
        </div>
      )}
      {savedOk && (
        <div role="status" className="flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm font-semibold text-emerald-800">
          <CheckCircle2 className="h-4 w-4 text-emerald-600" />
          {savedOk}
        </div>
      )}

      <div className="grid gap-6 lg:grid-cols-12">
        {/* Left column: Template Identity, Triggers, AI Brain */}
        <div className="space-y-6 lg:col-span-7">
          <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs space-y-4">
            <div className="flex items-center gap-2.5">
              <span className="grid h-9 w-9 place-items-center rounded-xl bg-violet-100 text-violet-700">
                <Sparkles className="h-4 w-4" />
              </span>
              <div>
                <h2 className="text-base font-bold text-slate-900">1. Template Identity &amp; Automation Mode</h2>
                <p className="text-xs text-slate-500">Define how this template behaves when customers message or comment.</p>
              </div>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <label className="block text-xs font-semibold text-slate-700 sm:col-span-2">
                Template Name *
                <input
                  type="text"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="e.g., Festive Kurti AI Sales + COD Flow"
                  maxLength={120}
                  className="mt-1.5 h-11 w-full rounded-xl border border-slate-200 bg-white px-3.5 text-sm text-slate-900 focus:border-violet-500 focus:outline-none"
                />
              </label>

              <label className="block text-xs font-semibold text-slate-700">
                Niche Category
                <select
                  value={category}
                  onChange={(e) => setCategory(e.target.value as TemplateCategory)}
                  className="mt-1.5 h-11 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm text-slate-900"
                >
                  {(Object.keys(TEMPLATE_CATEGORY_LABELS) as TemplateCategory[]).map((cat) => (
                    <option key={cat} value={cat}>{TEMPLATE_CATEGORY_LABELS[cat]}</option>
                  ))}
                </select>
              </label>

              <label className="block text-xs font-semibold text-slate-700">
                Instagram Trigger Type
                <select
                  value={triggerType}
                  onChange={(e) => setTriggerType(e.target.value as TriggerType)}
                  className="mt-1.5 h-11 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm text-slate-900"
                >
                  <option value="dm_ai_conversation">Full 24/7 AI Sales Agent (DM + Catalog)</option>
                  <option value="comment">Comment-to-DM Public Reply + Link</option>
                  <option value="story_reply">Story Reply &amp; Mention Auto-DM</option>
                  <option value="dm">Keyword-to-DM Fixed Flow</option>
                </select>
              </label>

              <label className="block text-xs font-semibold text-slate-700 sm:col-span-2">
                Short Description
                <input
                  type="text"
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="What does this workflow help close or automate?"
                  maxLength={300}
                  className="mt-1.5 h-11 w-full rounded-xl border border-slate-200 bg-white px-3.5 text-sm text-slate-900"
                />
              </label>
            </div>
          </section>

          <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs space-y-4">
            <div className="flex items-center gap-2.5">
              <span className="grid h-9 w-9 place-items-center rounded-xl bg-amber-100 text-amber-700">
                <Tag className="h-4 w-4" />
              </span>
              <div>
                <h2 className="text-base font-bold text-slate-900">2. Comment &amp; DM Trigger Keywords</h2>
                <p className="text-xs text-slate-500">Test these exact words in the Fake Instagram Posts Feed or Story bar.</p>
              </div>
            </div>

            <div>
              <div className="flex gap-2">
                <input
                  type="text"
                  value={kwInput}
                  onChange={(e) => setKwInput(e.target.value)}
                  onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); addKeyword(); } }}
                  placeholder="Add keyword e.g. PRICE, PP, LINK, COD"
                  className="h-10 flex-1 rounded-xl border border-slate-200 px-3 text-sm"
                />
                <button
                  type="button"
                  onClick={addKeyword}
                  className="inline-flex h-10 items-center gap-1.5 rounded-xl bg-slate-900 px-4 text-xs font-bold text-white hover:bg-slate-800"
                >
                  <Plus className="h-3.5 w-3.5" /> Add
                </button>
              </div>
              <div className="mt-2.5 flex flex-wrap gap-2">
                {keywords.map((kw) => (
                  <span key={kw} className="inline-flex items-center gap-1.5 rounded-lg border border-violet-200 bg-violet-50 px-2.5 py-1 text-xs font-bold text-violet-800">
                    {kw}
                    <button type="button" aria-label={`Remove ${kw}`} onClick={() => setKeywords(keywords.filter((k) => k !== kw))}>
                      <X className="h-3 w-3" />
                    </button>
                  </span>
                ))}
              </div>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <label className="block text-xs font-semibold text-slate-700">
                Public Comment Reply
                <input
                  type="text"
                  value={publicReply}
                  onChange={(e) => setPublicReply(e.target.value)}
                  placeholder="Sent you a DM with price & link!"
                  className="mt-1.5 h-10 w-full rounded-xl border border-slate-200 px-3 text-sm"
                />
              </label>
              <label className="block text-xs font-semibold text-slate-700">
                First DM Handoff Greeting
                <input
                  type="text"
                  value={dmHandoffText}
                  onChange={(e) => setDmHandoffText(e.target.value)}
                  placeholder="Namaste! Here is your product link..."
                  className="mt-1.5 h-10 w-full rounded-xl border border-slate-200 px-3 text-sm"
                />
              </label>
            </div>
          </section>

          <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs space-y-4">
            <div className="flex items-center gap-2.5">
              <span className="grid h-9 w-9 place-items-center rounded-xl bg-indigo-100 text-indigo-700">
                <Bot className="h-4 w-4" />
              </span>
              <div>
                <h2 className="text-base font-bold text-slate-900">3. AI Sales Training &amp; Business Rules</h2>
                <p className="text-xs text-slate-500">Train how the AI speaks, quotes INR pricing, handles Hindi/Hinglish, and closes buyers.</p>
              </div>
            </div>

            <label className="block text-xs font-semibold text-slate-700">
              AI System Prompt *
              <textarea
                rows={4}
                value={systemPrompt}
                onChange={(e) => setSystemPrompt(e.target.value)}
                placeholder="Describe your store persona, selling style, sizes, custom rules..."
                className="mt-1.5 w-full rounded-xl border border-slate-200 p-3 text-sm leading-6 text-slate-900"
              />
            </label>

            <SmartPromptAnalyzer
              currentPrompt={systemPrompt}
              onApplyStructuredPrompt={(nextPrompt) => setSystemPrompt(nextPrompt)}
              onAnalysisComplete={(res) => {
                if (res.customer_data_fields?.length) {
                  setCaptureEnabled(true);
                  setCaptureFields(res.customer_data_fields);
                }
              }}
            />

            <label className="block text-xs font-semibold text-slate-700">
              Store Policies (COD, Shipping, Exchanges, UPI Offers)
              <textarea
                rows={2}
                value={businessInstructions}
                onChange={(e) => setBusinessInstructions(e.target.value)}
                placeholder="Pan-India delivery in 3-5 days. COD available on ₹499+. Flat 10% off prepaid UPI..."
                className="mt-1.5 w-full rounded-xl border border-slate-200 p-3 text-sm text-slate-900"
              />
            </label>

            <div className="grid gap-3 sm:grid-cols-2">
              <label className="block text-xs font-semibold text-slate-700">
                Tone
                <select value={tone} onChange={(e) => setTone(e.target.value)} className="mt-1 h-10 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm">
                  <option value="Sales Expert">Sales Expert (Persuasive)</option>
                  <option value="Friendly">Friendly D2C Stylist</option>
                  <option value="Luxury Boutique">Boutique Luxury</option>
                  <option value="Professional">Concise &amp; Direct</option>
                </select>
              </label>
              <label className="block text-xs font-semibold text-slate-700">
                Reply Language
                <select value={language} onChange={(e) => setLanguage(e.target.value)} className="mt-1 h-10 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm">
                  <option value="Auto detect">Auto Detect (Hindi / Hinglish / English)</option>
                  <option value="Hinglish">Hinglish Default</option>
                  <option value="Hindi">Hindi (Devanagari)</option>
                  <option value="English">English</option>
                </select>
              </label>
            </div>

            <div className="grid gap-2.5 pt-1 sm:grid-cols-3">
              {[
                { label: 'Catalog Product Cards', checked: catalogMatching, set: setCatalogMatching },
                { label: 'Vision AI Photo Match', checked: visionEnabled, set: setVisionEnabled },
                { label: 'Auto Follow-Up Nudge', checked: followupEnabled, set: setFollowupEnabled },
              ].map((item) => (
                <label key={item.label} className="flex cursor-pointer items-center gap-2 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-xs font-semibold text-slate-700">
                  <input type="checkbox" checked={item.checked} onChange={(e) => item.set(e.target.checked)} className="rounded text-violet-600" />
                  {item.label}
                </label>
              ))}
            </div>
          </section>
        </div>

        {/* Right column: Linked Catalog, Customer Data Capture & Smart Text Preview */}
        <div className="space-y-6 lg:col-span-5">
          <DataCaptureSetup
            enabled={captureEnabled}
            onEnabledChange={setCaptureEnabled}
            fields={captureFields}
            onFieldsChange={setCaptureFields}
          />

          <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
            <p className="text-xs font-bold uppercase tracking-wider text-slate-500">4. Optional Store Catalog Preview</p>
            <CatalogPicker value={selectedCatalogId} onChange={setSelectedCatalogId} ai />
          </div>

          <SmartTextDesigner
            products={[
              {
                name: 'Ethnic Floral Kurti Set',
                price: '₹1,299',
                description: 'Pure Cotton • Sizes S, M, L, XL • Free Delivery & COD Available',
                cod: 'Available',
                delivery_time: '3-5 days across India',
              },
            ]}
          />
        </div>
      </div>

      <div className="sticky bottom-3 z-20 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-violet-200 bg-white/95 p-4 shadow-lg backdrop-blur">
        <div className="flex items-center gap-2 text-xs font-medium text-slate-600">
          <MessageSquare className="h-4 w-4 text-violet-600" />
          Save permanently to <strong>My Templates</strong> or test live immediately in Fake Instagram.
        </div>
        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            disabled={saving}
            onClick={() => void handleSave(false)}
            className="inline-flex h-11 items-center gap-2 rounded-xl border border-slate-300 bg-white px-4 text-xs font-bold text-slate-800 hover:bg-slate-50 disabled:opacity-50"
          >
            <Save className="h-4 w-4" /> {saving ? 'Saving…' : 'Save Template'}
          </button>
          <button
            type="button"
            disabled={saving}
            onClick={() => {
              if (!user?.id || user.id.startsWith('guest_')) {
                onTestDraft(assembleTemplate());
              } else {
                void handleSave(true);
              }
            }}
            className="inline-flex h-11 items-center gap-2 rounded-xl bg-gradient-to-r from-violet-600 to-indigo-600 px-5 text-xs font-bold text-white shadow-md shadow-violet-200 hover:from-violet-700 hover:to-indigo-700 disabled:opacity-50"
          >
            <Play className="h-4 w-4" /> Test Now in Fake Insta
          </button>
        </div>
      </div>
    </div>
  );
};
