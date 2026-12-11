import React, { useEffect, useState } from 'react';
import { Bot, CheckCircle2, Copy, Pencil, Plus, RefreshCw, Sparkles, Star, Trash2, UserCheck } from 'lucide-react';
import { adminToolsRequest } from '../../lib/adminTools';
import { TEMPLATE_CATEGORY_LABELS } from '../../lib/templates';
import type { AutomationTemplate, TemplateCategory, TriggerType } from '../../types';

interface ClientRow {
  user_id: string;
  email?: string;
  full_name?: string;
}

export const AdminTemplatesManager: React.FC = () => {
  const [templates, setTemplates] = useState<AutomationTemplate[]>([]);
  const [clients, setClients] = useState<ClientRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [saving, setSaving] = useState(false);

  // Form state
  const [editingId, setEditingId] = useState<string>('');
  const [scope, setScope] = useState<'system' | 'client_custom'>('client_custom');
  const [clientEmail, setClientEmail] = useState('');
  const [title, setTitle] = useState('');
  const [badge, setBadge] = useState('Built For Your Store');
  const [category, setCategory] = useState<TemplateCategory>('d2c_sales');
  const [triggerType, setTriggerType] = useState<TriggerType>('dm_ai_conversation');
  const [description, setDescription] = useState('');
  const [keywords, setKeywords] = useState('PRICE, LINK, PP, SIZE');
  const [publicReply, setPublicReply] = useState('Sent you a DM with full pricing & catalog!');
  const [dmHandoff, setDmHandoff] = useState('Namaste! Welcome to our store — share your size or item question below.');
  const [systemPrompt, setSystemPrompt] = useState('');
  const [businessInstructions, setBusinessInstructions] = useState('');
  const [captureFields, setCaptureFields] = useState('Name, Phone, Product, Size/Variant, Address, Pincode');

  const loadData = async () => {
    setLoading(true);
    setError('');
    try {
      const res = await adminToolsRequest('admin-templates');
      setTemplates(Array.isArray(res.templates) ? res.templates : []);
      setClients(Array.isArray(res.clients) ? res.clients : []);
    } catch (err: any) {
      setError(err?.message || 'Admin templates could not be loaded.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadData();
  }, []);

  const resetForm = (nextScope: 'system' | 'client_custom' = 'client_custom') => {
    setEditingId('');
    setScope(nextScope);
    setClientEmail('');
    setTitle('');
    setBadge(nextScope === 'client_custom' ? 'Built For Your Store' : 'Official Template');
    setCategory('d2c_sales');
    setTriggerType('dm_ai_conversation');
    setDescription('');
    setKeywords('PRICE, LINK, PP, SIZE');
    setPublicReply('Sent you a DM with full pricing & catalog!');
    setDmHandoff('Namaste! Welcome to our store — share your size or item question below.');
    setSystemPrompt('');
    setBusinessInstructions('');
    setCaptureFields('Name, Phone, Product, Size/Variant, Address, Pincode');
    setError('');
    setNotice('');
  };

  const populateFromTemplate = (tpl: AutomationTemplate, forceClientAssign = false) => {
    setEditingId(forceClientAssign ? '' : tpl.id);
    setScope(forceClientAssign ? 'client_custom' : (tpl.scope === 'client_custom' ? 'client_custom' : 'system'));
    setClientEmail(forceClientAssign ? '' : (tpl.assigned_client_email || ''));
    setTitle(forceClientAssign ? `${tpl.title} (VIP Store Setup)` : tpl.title);
    setBadge(forceClientAssign ? 'Built For Your Store' : (tpl.badge || 'Official Template'));
    setCategory(tpl.category);
    setTriggerType(tpl.trigger_type);
    setDescription(tpl.description || '');
    setKeywords((tpl.trigger_config?.keywords || []).join(', '));
    setPublicReply(tpl.trigger_config?.public_comment_replies?.[0] || 'Sent you a DM!');
    setDmHandoff(tpl.trigger_config?.dm_handoff_text || '');
    setSystemPrompt(tpl.ai_config?.system_prompt || '');
    setBusinessInstructions(tpl.ai_config?.business_instructions || '');
    setCaptureFields((tpl.data_capture_config?.fields || ['Name', 'Phone', 'Address', 'Pincode']).join(', '));
    setNotice('');
    setError('');
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) {
      setError('Template title is required.');
      return;
    }
    if (scope === 'client_custom' && !clientEmail.trim()) {
      setError('Enter the client account email to assign this Built-For-You template.');
      return;
    }

    setSaving(true);
    setError('');
    setNotice('');
    try {
      const kwList = keywords.split(',').map((k) => k.trim().toUpperCase()).filter(Boolean);
      const fieldList = captureFields.split(',').map((f) => f.trim()).filter(Boolean);

      const templatePayload = {
        ...(editingId ? { id: editingId } : {}),
        title: title.trim(),
        badge: badge.trim() || (scope === 'client_custom' ? 'Built For Your Store' : 'Official Template'),
        category,
        trigger_type: triggerType,
        description: description.trim() || 'Custom ReplyCart D2C sales workflow configured by Admin.',
        scope,
        trigger_config: {
          all_or_keywords: triggerType === 'dm_ai_conversation' ? 'ai_conversation' : kwList.length ? 'keywords' : 'all',
          keywords: kwList,
          smart_matching: true,
          public_comment_replies: [publicReply.trim() || 'Sent you a DM!'],
          dm_handoff_text: dmHandoff.trim(),
        },
        ai_config: {
          system_prompt: systemPrompt.trim() || 'You are a helpful Indian D2C sales assistant.',
          business_instructions: businessInstructions.trim(),
          tone: 'Sales Expert',
          language: 'Auto detect',
          catalog_matching: true,
          vision_enabled: true,
          followup_enabled: true,
          followup_delay_minutes: 120,
          handoff_enabled: true,
        },
        data_capture_config: {
          enabled: fieldList.length > 0,
          fields: fieldList,
        },
      };

      const action = scope === 'client_custom' ? 'admin-assign-template' : 'admin-save-template';
      const body = scope === 'client_custom'
        ? { clientEmail: clientEmail.trim(), template: templatePayload }
        : { template: templatePayload };

      const res = await adminToolsRequest(action, body);
      setNotice(
        scope === 'client_custom'
          ? `Assigned "${title.trim()}" to ${clientEmail.trim()} — live in their "Built For Your Store" section.`
          : `Saved global official template "${title.trim()}".`,
      );
      if (res.template) {
        await loadData();
      }
    } catch (err: any) {
      setError(err?.message || 'Could not save admin template.');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (templateId: string) => {
    if (!window.confirm('Archive this template from client/system lists?')) return;
    try {
      await adminToolsRequest('admin-delete-template', { templateId });
      setTemplates((prev) => prev.filter((t) => t.id !== templateId));
      setNotice('Template archived.');
    } catch (err: any) {
      setError(err?.message || 'Could not delete template.');
    }
  };

  return (
    <div className="space-y-6">
      <div className="rounded-3xl border border-slate-200 bg-white p-6 shadow-xs">
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-100 pb-4">
          <div>
            <p className="text-[11px] font-black uppercase tracking-[0.18em] text-indigo-600">Client Setup &amp; Curated Library</p>
            <h2 className="mt-1 text-2xl font-black text-slate-900">Client Templates &amp; Official Blueprints</h2>
            <p className="mt-1 text-xs text-slate-500">
              Build global starter templates or assign custom AI-trained templates directly into a client&apos;s <strong>Built For Your Store</strong> dashboard.
            </p>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => resetForm('client_custom')}
              className="inline-flex items-center gap-1.5 rounded-xl bg-violet-600 px-3.5 py-2 text-xs font-bold text-white hover:bg-violet-700"
            >
              <Plus className="h-3.5 w-3.5" /> Assign Client Template
            </button>
            <button
              type="button"
              onClick={() => void loadData()}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 px-3 py-2 text-xs font-bold text-slate-700 hover:bg-slate-50"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} /> Refresh
            </button>
          </div>
        </div>

        {error && <p role="alert" className="mt-4 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs font-bold text-rose-700">{error}</p>}
        {notice && <p role="status" className="mt-4 flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs font-bold text-emerald-800"><CheckCircle2 className="h-4 w-4" /> {notice}</p>}

        <div className="mt-6 grid gap-6 lg:grid-cols-12">
          {/* Left: Existing System & Client-Custom Templates */}
          <div className="lg:col-span-5 space-y-3">
            <h3 className="text-xs font-black uppercase tracking-wider text-slate-500">
              Active Library ({templates.length})
            </h3>
            <div className="max-h-[620px] space-y-2.5 overflow-y-auto pr-1">
              {templates.map((tpl) => (
                <div key={tpl.id} className="rounded-2xl border border-slate-200 bg-slate-50/70 p-3.5 space-y-2">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-1.5 mb-1">
                        {tpl.scope === 'client_custom' ? (
                          <span className="inline-flex items-center gap-1 rounded-full bg-violet-600 px-2 py-0.5 text-[10px] font-bold text-white">
                            <Star className="h-2.5 w-2.5 fill-white" /> Client: {tpl.assigned_client_email || tpl.owner_user_id}
                          </span>
                        ) : tpl.scope === 'system' ? (
                          <span className="rounded-full bg-indigo-100 px-2 py-0.5 text-[10px] font-bold text-indigo-800">
                            Global Official
                          </span>
                        ) : (
                          <span className="rounded-full bg-slate-200 px-2 py-0.5 text-[10px] font-bold text-slate-700">
                            Workspace ({tpl.owner_user_id?.slice(0, 8)})
                          </span>
                        )}
                        <span className="text-[10px] font-semibold text-slate-500">
                          {TEMPLATE_CATEGORY_LABELS[tpl.category] || tpl.category}
                        </span>
                      </div>
                      <p className="text-sm font-bold text-slate-900 truncate">{tpl.title}</p>
                    </div>
                  </div>
                  <p className="text-xs text-slate-600 line-clamp-2">{tpl.description}</p>
                  <div className="flex flex-wrap items-center gap-1.5 pt-1">
                    <button
                      type="button"
                      onClick={() => populateFromTemplate(tpl, false)}
                      className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-[11px] font-bold text-slate-700 hover:bg-slate-100"
                    >
                      <Pencil className="h-3 w-3" /> Edit
                    </button>
                    <button
                      type="button"
                      onClick={() => populateFromTemplate(tpl, true)}
                      className="inline-flex items-center gap-1 rounded-lg border border-violet-200 bg-violet-50 px-2.5 py-1 text-[11px] font-bold text-violet-700 hover:bg-violet-100"
                    >
                      <Copy className="h-3 w-3" /> Assign to Client
                    </button>
                    <button
                      type="button"
                      onClick={() => void handleDelete(tpl.id)}
                      className="ml-auto inline-flex items-center gap-1 rounded-lg border border-rose-200 bg-white px-2 py-1 text-[11px] font-bold text-rose-600 hover:bg-rose-50"
                      aria-label={`Archive ${tpl.title}`}
                    >
                      <Trash2 className="h-3 w-3" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Right: Create / Assign Editor Form */}
          <form onSubmit={(e) => void handleSave(e)} className="lg:col-span-7 rounded-2xl border border-slate-200 bg-white p-5 space-y-4">
            <div className="flex items-center justify-between gap-2 border-b border-slate-100 pb-3">
              <div className="flex items-center gap-2">
                <Sparkles className="h-4 w-4 text-violet-600" />
                <h3 className="text-sm font-extrabold text-slate-900">
                  {editingId ? 'Edit Existing Template' : 'Create / Assign New Template'}
                </h3>
              </div>
              {editingId && (
                <button type="button" onClick={() => resetForm(scope)} className="text-xs font-bold text-slate-500 underline">
                  Clear / New
                </button>
              )}
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <button
                type="button"
                onClick={() => { setScope('client_custom'); if (!badge || badge === 'Official Template') setBadge('Built For Your Store'); }}
                className={`flex items-center gap-2 rounded-xl border p-3 text-left text-xs font-bold ${scope === 'client_custom' ? 'border-violet-600 bg-violet-50 text-violet-900' : 'border-slate-200 text-slate-600'}`}
              >
                <UserCheck className="h-4 w-4" /> Assign to Specific Client
              </button>
              <button
                type="button"
                onClick={() => { setScope('system'); if (badge === 'Built For Your Store') setBadge('Official Template'); }}
                className={`flex items-center gap-2 rounded-xl border p-3 text-left text-xs font-bold ${scope === 'system' ? 'border-indigo-600 bg-indigo-50 text-indigo-900' : 'border-slate-200 text-slate-600'}`}
              >
                <Bot className="h-4 w-4" /> Global System Template
              </button>
            </div>

            {scope === 'client_custom' && (
              <label className="block text-xs font-bold text-slate-700">
                Target Client Email *
                <input
                  type="email"
                  list="admin-client-email-list"
                  value={clientEmail}
                  onChange={(e) => setClientEmail(e.target.value)}
                  placeholder="clientbrand@gmail.com"
                  className="mt-1 h-10 w-full rounded-xl border border-violet-200 bg-violet-50/40 px-3 text-xs font-semibold text-slate-900"
                />
                <datalist id="admin-client-email-list">
                  {clients.filter((c) => c.email).map((c) => (
                    <option key={c.user_id} value={c.email}>
                      {c.full_name || c.email}
                    </option>
                  ))}
                </datalist>
              </label>
            )}

            <div className="grid gap-3 sm:grid-cols-2">
              <label className="block text-xs font-bold text-slate-700">
                Template Title *
                <input
                  type="text"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="e.g., Zari Boutique Festive AI Flow"
                  className="mt-1 h-10 w-full rounded-xl border border-slate-200 px-3 text-xs"
                />
              </label>
              <label className="block text-xs font-bold text-slate-700">
                Badge Label
                <input
                  type="text"
                  value={badge}
                  onChange={(e) => setBadge(e.target.value)}
                  placeholder="Built For Your Store"
                  className="mt-1 h-10 w-full rounded-xl border border-slate-200 px-3 text-xs"
                />
              </label>
              <label className="block text-xs font-bold text-slate-700">
                Category
                <select value={category} onChange={(e) => setCategory(e.target.value as TemplateCategory)} className="mt-1 h-10 w-full rounded-xl border border-slate-200 bg-white px-3 text-xs">
                  {(Object.keys(TEMPLATE_CATEGORY_LABELS) as TemplateCategory[]).map((cat) => (
                    <option key={cat} value={cat}>{TEMPLATE_CATEGORY_LABELS[cat]}</option>
                  ))}
                </select>
              </label>
              <label className="block text-xs font-bold text-slate-700">
                Trigger Mode
                <select value={triggerType} onChange={(e) => setTriggerType(e.target.value as TriggerType)} className="mt-1 h-10 w-full rounded-xl border border-slate-200 bg-white px-3 text-xs">
                  <option value="dm_ai_conversation">AI Sales DM Agent</option>
                  <option value="comment">Comment-to-DM</option>
                  <option value="story_reply">Story Auto-DM</option>
                  <option value="dm">Keyword DM</option>
                </select>
              </label>
            </div>

            <label className="block text-xs font-bold text-slate-700">
              Description
              <input
                type="text"
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="What this tailored setup automates for the brand..."
                className="mt-1 h-10 w-full rounded-xl border border-slate-200 px-3 text-xs"
              />
            </label>

            <div className="grid gap-3 sm:grid-cols-2">
              <label className="block text-xs font-bold text-slate-700">
                Trigger Keywords (comma separated)
                <input type="text" value={keywords} onChange={(e) => setKeywords(e.target.value)} className="mt-1 h-10 w-full rounded-xl border border-slate-200 px-3 text-xs" />
              </label>
              <label className="block text-xs font-bold text-slate-700">
                Public Comment Reply
                <input type="text" value={publicReply} onChange={(e) => setPublicReply(e.target.value)} className="mt-1 h-10 w-full rounded-xl border border-slate-200 px-3 text-xs" />
              </label>
            </div>

            <label className="block text-xs font-bold text-slate-700">
              DM Handoff Greeting
              <input type="text" value={dmHandoff} onChange={(e) => setDmHandoff(e.target.value)} className="mt-1 h-10 w-full rounded-xl border border-slate-200 px-3 text-xs" />
            </label>

            <label className="block text-xs font-bold text-slate-700">
              Custom AI System Prompt *
              <textarea rows={4} value={systemPrompt} onChange={(e) => setSystemPrompt(e.target.value)} placeholder="Write bespoke store instructions, brand voice, pricing logic..." className="mt-1 w-full rounded-xl border border-slate-200 p-3 text-xs leading-5" />
            </label>

            <div className="grid gap-3 sm:grid-cols-2">
              <label className="block text-xs font-bold text-slate-700">
                Shipping / COD Rules
                <input type="text" value={businessInstructions} onChange={(e) => setBusinessInstructions(e.target.value)} placeholder="Free pan-India shipping, COD available..." className="mt-1 h-10 w-full rounded-xl border border-slate-200 px-3 text-xs" />
              </label>
              <label className="block text-xs font-bold text-slate-700">
                Customer Data Fields
                <input type="text" value={captureFields} onChange={(e) => setCaptureFields(e.target.value)} className="mt-1 h-10 w-full rounded-xl border border-slate-200 px-3 text-xs" />
              </label>
            </div>

            <button
              type="submit"
              disabled={saving}
              className="flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-violet-600 to-indigo-600 py-3 text-xs font-extrabold text-white shadow-md hover:from-violet-700 hover:to-indigo-700 disabled:opacity-50"
            >
              <CheckCircle2 className="h-4 w-4" />
              {saving ? 'Saving Template…' : scope === 'client_custom' ? 'Save & Assign to Client Account' : 'Save Global Official Template'}
            </button>
          </form>
        </div>
      </div>
    </div>
  );
};
