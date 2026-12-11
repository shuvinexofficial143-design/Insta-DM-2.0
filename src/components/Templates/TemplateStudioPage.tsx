import React, { useEffect, useMemo, useState } from 'react';
import {
  Bot,
  Camera,
  Database,
  Instagram,
  Layers,
  MessageSquare,
  Package,
  Pencil,
  Play,
  Plus,
  Rocket,
  Sparkles,
  Star,
  Trash2,
  Wand2,
} from 'lucide-react';
import type { AutomationTemplate, TemplateCategory } from '../../types';
import { useApp } from '../../context/AppContext';
import {
  FALLBACK_TEMPLATES,
  PENDING_TEMPLATE_ACTIVATE_KEY,
  TEMPLATE_CATEGORY_LABELS,
  deleteWorkspaceTemplate,
  fetchTemplates,
} from '../../lib/templates';
import { TemplateCreateForm } from './TemplateCreateForm';
import { FakeInstagramSandbox } from './FakeInstagramSandbox';
import { TemplateActivatePanel } from './TemplateActivatePanel';

type StudioTab = 'choose' | 'create' | 'sandbox' | 'activate';
type FilterKey = 'all' | 'built_for_you' | 'my_templates' | TemplateCategory;

export const TemplateStudioPage: React.FC = () => {
  const { workspaceId, user } = useApp();
  const [studioTab, setStudioTab] = useState<StudioTab>('choose');
  const [templates, setTemplates] = useState<AutomationTemplate[]>(FALLBACK_TEMPLATES);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [filter, setFilter] = useState<FilterKey>('all');
  const [selectedTemplate, setSelectedTemplate] = useState<AutomationTemplate>(FALLBACK_TEMPLATES[0]);
  const [draftEditingTemplate, setDraftEditingTemplate] = useState<AutomationTemplate | null>(null);

  const loadTemplates = async () => {
    setLoading(true);
    setError('');
    try {
      const list = await fetchTemplates(workspaceId);
      if (list.length > 0) {
        setTemplates(list);
        // Preserve pending template selected before Instagram OAuth connect if present
        let pendingId = '';
        try {
          pendingId = sessionStorage.getItem(PENDING_TEMPLATE_ACTIVATE_KEY) || '';
        } catch {
          pendingId = '';
        }
        const params = typeof window !== 'undefined' ? new URLSearchParams(window.location.search) : null;
        const urlTemplateId = params?.get('template') || pendingId;
        const urlTab = params?.get('studioTab') as StudioTab | null;

        const match = urlTemplateId ? list.find((t) => t.id === urlTemplateId) : null;
        if (match) {
          setSelectedTemplate(match);
          if (pendingId) setStudioTab('activate');
        } else {
          setSelectedTemplate((prev) => list.find((t) => t.id === prev.id) || list[0]);
        }
        if (urlTab && ['choose', 'create', 'sandbox', 'activate'].includes(urlTab)) {
          setStudioTab(urlTab);
        }
      }
    } catch (err: any) {
      setError(err?.message || 'Using built-in templates while offline.');
      setTemplates(FALLBACK_TEMPLATES);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadTemplates();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [workspaceId, user?.id]);

  const builtForYouTemplates = useMemo(
    () => templates.filter((t) => t.scope === 'client_custom'),
    [templates],
  );

  const filteredTemplates = useMemo(() => {
    if (filter === 'all') return templates;
    if (filter === 'built_for_you') return templates.filter((t) => t.scope === 'client_custom');
    if (filter === 'my_templates') return templates.filter((t) => t.scope === 'workspace');
    return templates.filter((t) => t.category === filter);
  }, [templates, filter]);

  const openSandboxWith = (tpl: AutomationTemplate) => {
    setSelectedTemplate(tpl);
    setStudioTab('sandbox');
  };

  const openActivateWith = (tpl: AutomationTemplate) => {
    setSelectedTemplate(tpl);
    setStudioTab('activate');
  };

  const handleDeleteWorkspaceTpl = async (id: string) => {
    if (!window.confirm('Delete this custom template? Active automations already cloned from it stay live.')) return;
    try {
      await deleteWorkspaceTemplate(id, workspaceId);
      setTemplates((prev) => prev.filter((t) => t.id !== id));
    } catch (err: any) {
      setError(err?.message || 'Could not delete template.');
    }
  };

  const renderTemplateCard = (tpl: AutomationTemplate, highlight = false) => {
    const isWorkspace = tpl.scope === 'workspace';
    const isClientCustom = tpl.scope === 'client_custom';
    const keywords = tpl.trigger_config?.keywords || [];

    return (
      <article
        key={tpl.id}
        className={`flex flex-col justify-between rounded-2xl border p-5 shadow-xs transition hover:shadow-md ${
          highlight || isClientCustom
            ? 'border-violet-300 bg-gradient-to-br from-violet-50/70 via-white to-indigo-50/50'
            : 'border-slate-200 bg-white hover:border-violet-200'
        }`}
      >
        <div className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1 rounded-full bg-slate-100 px-2.5 py-1 text-[11px] font-bold text-slate-700">
              {TEMPLATE_CATEGORY_LABELS[tpl.category] || tpl.category}
            </span>
            <div className="flex items-center gap-1.5">
              {isClientCustom && (
                <span className="inline-flex items-center gap-1 rounded-full bg-violet-600 px-2.5 py-0.5 text-[10px] font-extrabold text-white">
                  <Star className="h-3 w-3 fill-white" /> Built For Your Store
                </span>
              )}
              {!isClientCustom && tpl.badge && (
                <span className={`rounded-full px-2.5 py-0.5 text-[10px] font-extrabold ${isWorkspace ? 'bg-emerald-100 text-emerald-800' : 'bg-indigo-50 text-indigo-700'}`}>
                  {tpl.badge}
                </span>
              )}
            </div>
          </div>

          <div>
            <h3 className="text-base font-extrabold text-slate-900 leading-snug">{tpl.title}</h3>
            <p className="mt-1.5 text-xs leading-5 text-slate-600">{tpl.description}</p>
          </div>

          <div className="flex flex-wrap gap-1.5 pt-1 text-[11px] font-semibold text-slate-600">
            <span className="inline-flex items-center gap-1 rounded-lg bg-slate-50 px-2 py-1 border border-slate-200">
              <Bot className="h-3 w-3 text-violet-600" />
              {tpl.trigger_type === 'comment' ? 'Comment + DM' : tpl.trigger_type === 'story_reply' ? 'Story Auto-DM' : 'AI Sales DM'}
            </span>
            {tpl.ai_config?.catalog_matching !== false && (
              <span className="inline-flex items-center gap-1 rounded-lg bg-slate-50 px-2 py-1 border border-slate-200">
                <Package className="h-3 w-3 text-indigo-600" /> Catalog
              </span>
            )}
            {tpl.ai_config?.vision_enabled && (
              <span className="inline-flex items-center gap-1 rounded-lg bg-slate-50 px-2 py-1 border border-slate-200">
                <Camera className="h-3 w-3 text-pink-600" /> Vision AI
              </span>
            )}
            {tpl.data_capture_config?.enabled && (
              <span className="inline-flex items-center gap-1 rounded-lg bg-slate-50 px-2 py-1 border border-slate-200">
                <Database className="h-3 w-3 text-emerald-600" /> Sheets Capture
              </span>
            )}
          </div>

          {keywords.length > 0 && (
            <p className="text-[11px] text-slate-500 truncate">
              Triggers: <span className="font-mono font-bold text-slate-700">{keywords.slice(0, 4).join(', ')}</span>
            </p>
          )}
        </div>

        <div className="mt-5 flex flex-wrap items-center gap-2 border-t border-slate-100 pt-4">
          <button
            type="button"
            onClick={() => openSandboxWith(tpl)}
            className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl border border-violet-200 bg-violet-50 px-3 py-2 text-xs font-bold text-violet-800 hover:bg-violet-100"
          >
            <Play className="h-3.5 w-3.5" /> Test in Fake Insta
          </button>
          <button
            type="button"
            onClick={() => openActivateWith(tpl)}
            className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-gradient-to-r from-violet-600 to-indigo-600 px-3 py-2 text-xs font-bold text-white hover:from-violet-700 hover:to-indigo-700"
          >
            <Rocket className="h-3.5 w-3.5" /> 1-Click Activate
          </button>
          <button
            type="button"
            title="Duplicate & customize in Builder"
            onClick={() => { setDraftEditingTemplate(tpl); setStudioTab('create'); }}
            className="grid h-8 w-8 shrink-0 place-items-center rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-100"
          >
            <Pencil className="h-3.5 w-3.5" />
          </button>
          {isWorkspace && (
            <button
              type="button"
              title="Delete workspace template"
              onClick={() => void handleDeleteWorkspaceTpl(tpl.id)}
              className="grid h-8 w-8 shrink-0 place-items-center rounded-lg border border-rose-200 text-rose-600 hover:bg-rose-50"
            >
              <Trash2 className="h-3.5 w-3.5" />
            </button>
          )}
        </div>
      </article>
    );
  };

  return (
    <div className="min-h-screen space-y-6 p-4 sm:p-8">
      {/* Studio Top Hero Header */}
      <header className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 rounded-3xl border border-violet-200/80 bg-gradient-to-r from-white via-violet-50/50 to-indigo-50/50 p-6 shadow-xs">
        <div>
          <span className="inline-flex items-center gap-1.5 rounded-full bg-violet-100 px-3 py-1 text-[11px] font-extrabold uppercase tracking-wider text-violet-800">
            <Sparkles className="h-3.5 w-3.5" /> ReplyCart Template Studio
          </span>
          <h1 className="mt-2 text-2xl sm:text-3xl font-black tracking-tight text-slate-900">
            Templates &amp; Fake Instagram Sandbox
          </h1>
          <p className="mt-1 text-sm text-slate-600 max-w-2xl">
            Pick a high-converting Indian D2C template, test Comment-to-DM &amp; Vision AI inside a simulated Instagram phone first, then go live with 1 click.
          </p>
        </div>

        <button
          type="button"
          onClick={() => { setDraftEditingTemplate(null); setStudioTab('create'); }}
          className="inline-flex shrink-0 items-center justify-center gap-2 rounded-xl bg-slate-900 px-4 py-3 text-xs font-bold text-white shadow-sm hover:bg-slate-800"
        >
          <Plus className="h-4 w-4" /> Create Custom Template
        </button>
      </header>

      {/* 4-Tab Navigation Bar */}
      <nav aria-label="Template Studio tabs" className="flex flex-wrap gap-2 rounded-2xl border border-slate-200 bg-white p-2 shadow-2xs">
        {[
          { id: 'choose', label: '1. Choose Template', icon: Layers },
          { id: 'create', label: '2. Create & Train', icon: Wand2 },
          { id: 'sandbox', label: '3. Fake Insta Sandbox', icon: MessageSquare, pill: 'Test Live' },
          { id: 'activate', label: '4. Activate to Real IG', icon: Instagram },
        ].map((item) => {
          const Icon = item.icon;
          const active = studioTab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setStudioTab(item.id as StudioTab)}
              className={`inline-flex items-center gap-2 rounded-xl px-4 py-2.5 text-xs font-bold transition ${
                active
                  ? 'bg-gradient-to-r from-violet-600 to-indigo-600 text-white shadow-sm'
                  : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
              }`}
            >
              <Icon className="h-4 w-4" />
              <span>{item.label}</span>
              {item.pill && (
                <span className={`rounded-full px-2 py-0.5 text-[10px] font-extrabold ${active ? 'bg-white/20 text-white' : 'bg-emerald-100 text-emerald-800'}`}>
                  {item.pill}
                </span>
              )}
            </button>
          );
        })}
      </nav>

      {error && (
        <div role="status" className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-2.5 text-xs font-semibold text-amber-800">
          {error}
        </div>
      )}

      {/* TAB 1: CHOOSE TEMPLATE */}
      {studioTab === 'choose' && (
        <div className="space-y-6">
          {builtForYouTemplates.length > 0 && (
            <section className="space-y-3 rounded-3xl border border-violet-200 bg-gradient-to-br from-violet-50 to-indigo-50/40 p-5">
              <div className="flex items-center gap-2">
                <Star className="h-5 w-5 text-violet-600 fill-violet-600" />
                <div>
                  <h2 className="text-base font-extrabold text-slate-900">Built For Your Store</h2>
                  <p className="text-xs text-slate-600">Custom-trained workflows prepared specifically for your account by our team.</p>
                </div>
              </div>
              <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
                {builtForYouTemplates.map((tpl) => renderTemplateCard(tpl, true))}
              </div>
            </section>
          )}

          {/* Filter pills */}
          <div className="flex flex-wrap items-center gap-2">
            {(
              [
                ['all', 'All Templates'],
                ...(builtForYouTemplates.length ? [['built_for_you', 'Built For You']] : []),
                ['d2c_sales', 'D2C Sales'],
                ['comment_to_dm', 'Comment-to-DM'],
                ['cod_orders', 'COD Orders'],
                ['custom_gifts', 'Custom Gifts'],
                ['story_leads', 'Story Leads'],
                ['my_templates', 'My Templates'],
              ] as Array<[FilterKey, string]>
            ).map(([key, label]) => (
              <button
                key={key}
                type="button"
                onClick={() => setFilter(key)}
                className={`rounded-full px-3.5 py-1.5 text-xs font-bold transition ${
                  filter === key
                    ? 'bg-slate-900 text-white'
                    : 'border border-slate-200 bg-white text-slate-600 hover:border-violet-300 hover:text-violet-700'
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          {loading ? (
            <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
              {[1, 2, 3].map((n) => (
                <div key={n} className="h-56 animate-pulse rounded-2xl border border-slate-200 bg-white" />
              ))}
            </div>
          ) : filteredTemplates.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-10 text-center space-y-3">
              <p className="text-sm font-bold text-slate-800">No templates match this filter yet.</p>
              <button
                type="button"
                onClick={() => { setDraftEditingTemplate(null); setStudioTab('create'); }}
                className="inline-flex items-center gap-2 rounded-xl bg-violet-600 px-4 py-2 text-xs font-bold text-white"
              >
                <Plus className="h-4 w-4" /> Create Your First Custom Template
              </button>
            </div>
          ) : (
            <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
              {filteredTemplates.map((tpl) => renderTemplateCard(tpl))}
            </div>
          )}
        </div>
      )}

      {/* TAB 2: CREATE & TRAIN TEMPLATE */}
      {studioTab === 'create' && (
        <TemplateCreateForm
          initialTemplate={draftEditingTemplate}
          onSaved={(saved, jumpToSandbox) => {
            setTemplates((prev) => {
              const without = prev.filter((t) => t.id !== saved.id);
              return [saved, ...without];
            });
            setSelectedTemplate(saved);
            if (jumpToSandbox) setStudioTab('sandbox');
          }}
          onTestDraft={(draft) => {
            setTemplates((prev) => [draft, ...prev.filter((t) => t.id !== draft.id)]);
            openSandboxWith(draft);
          }}
        />
      )}

      {/* TAB 3: INTERACTIVE FAKE INSTAGRAM SANDBOX */}
      {studioTab === 'sandbox' && (
        <FakeInstagramSandbox
          templates={templates}
          selectedTemplate={selectedTemplate}
          onSelectTemplate={(tpl) => setSelectedTemplate(tpl)}
          onActivateTemplate={(tpl) => openActivateWith(tpl)}
        />
      )}

      {/* TAB 4: 1-CLICK ACTIVATE TO REAL INSTAGRAM */}
      {studioTab === 'activate' && (
        <TemplateActivatePanel
          template={selectedTemplate}
          onActivated={() => {
            // stays on celebratory panel where "Open in Automations" routes seamlessly
          }}
        />
      )}
    </div>
  );
};
