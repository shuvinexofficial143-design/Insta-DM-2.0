import React, { useEffect, useState } from 'react';
import { CheckCircle2, Instagram, Layers, RefreshCw, Rocket, Sparkles, AlertTriangle } from 'lucide-react';
import type { AutomationTemplate } from '../../types';
import { useApp } from '../../context/AppContext';
import { auth } from '../../lib/supabase';
import { PENDING_TEMPLATE_ACTIVATE_KEY, cloneTemplateToRealInstagram } from '../../lib/templates';
import { CatalogPicker } from '../Catalog/CatalogPicker';

interface MediaOption {
  id: string;
  content_type?: string;
  media_type?: string;
  permalink?: string;
  thumbnail_url?: string;
  media_url?: string;
  caption?: string;
}

interface Props {
  template: AutomationTemplate;
  onActivated: (automationName: string) => void;
}

export const TemplateActivatePanel: React.FC<Props> = ({ template, onActivated }) => {
  const { workspaceId, instagramAccount, startInstagramConnection, refreshAutomations, setActiveTab } = useApp();
  const [customName, setCustomName] = useState(template.title);
  const [postScope, setPostScope] = useState<'all_posts' | 'specific_post'>('all_posts');
  const [mediaList, setMediaList] = useState<MediaOption[]>([]);
  const [mediaLoading, setMediaLoading] = useState(false);
  const [selectedMediaId, setSelectedMediaId] = useState('');
  const [catalogId, setCatalogId] = useState('');
  const [activateImmediately, setActivateImmediately] = useState(true);
  const [activating, setActivating] = useState(false);
  const [error, setError] = useState('');
  const [successInfo, setSuccessInfo] = useState<{ name: string; pausedCount: number } | null>(null);

  const isConnected = instagramAccount?.status === 'connected';

  useEffect(() => {
    setCustomName(template.title);
    setSuccessInfo(null);
    setError('');
  }, [template.id, template.title]);

  const loadRealPosts = async () => {
    if (!isConnected) return;
    setMediaLoading(true);
    setError('');
    try {
      const token = await auth.currentUser?.getIdToken().catch(() => '');
      const kind = template.trigger_type === 'story_reply' ? 'story' : 'comment';
      const res = await fetch(`/api/instagram/media?kind=${kind}`, {
        method: 'GET',
        credentials: 'same-origin',
        headers: {
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
          'X-Autoreply-Workspace': workspaceId,
        },
        signal: AbortSignal.timeout(15000),
      });
      const data = await res.json().catch(() => null);
      if (res.ok && data?.ok && Array.isArray(data.items)) {
        setMediaList(data.items);
        if (data.items[0] && !selectedMediaId) setSelectedMediaId(data.items[0].id);
      } else {
        setError(data?.error || 'Could not load Instagram posts right now.');
      }
    } catch (err: any) {
      setError(err?.message || 'Instagram posts could not be fetched.');
    } finally {
      setMediaLoading(false);
    }
  };

  useEffect(() => {
    if (postScope === 'specific_post' && isConnected && mediaList.length === 0) {
      void loadRealPosts();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [postScope, isConnected]);

  const handleConnectFirst = () => {
    try {
      sessionStorage.setItem(PENDING_TEMPLATE_ACTIVATE_KEY, template.id);
    } catch {
      // ignore storage failure
    }
    startInstagramConnection('connect');
  };

  const handleActivate = async () => {
    setActivating(true);
    setError('');
    try {
      const chosenMedia = postScope === 'specific_post'
        ? mediaList.find((m) => m.id === selectedMediaId) || null
        : null;
      if (postScope === 'specific_post' && !chosenMedia) {
        throw new Error('Select a specific Instagram post/reel or switch to Apply to All Posts.');
      }
      const res = await cloneTemplateToRealInstagram(
        {
          templateId: template.id,
          catalogId: catalogId || null,
          name: customName.trim() || template.title,
          postScope,
          selectedMedia: chosenMedia,
          activate: activateImmediately,
        },
        workspaceId,
      );
      try {
        sessionStorage.removeItem(PENDING_TEMPLATE_ACTIVATE_KEY);
      } catch {
        // ignore
      }
      await refreshAutomations().catch(() => undefined);
      const finalName = res.automation?.name || customName || template.title;
      setSuccessInfo({
        name: finalName,
        pausedCount: Array.isArray(res.pausedAutomationIds) ? res.pausedAutomationIds.length : 0,
      });
      onActivated(finalName);
    } catch (err: any) {
      setError(err?.message || 'Template activation failed.');
    } finally {
      setActivating(false);
    }
  };

  if (successInfo) {
    return (
      <div className="mx-auto max-w-2xl rounded-3xl border border-emerald-200 bg-white p-8 text-center shadow-lg space-y-4">
        <div className="mx-auto grid h-16 w-16 place-items-center rounded-2xl bg-emerald-100 text-emerald-700">
          <CheckCircle2 className="h-9 w-9" />
        </div>
        <h2 className="text-2xl font-extrabold text-slate-900">Automation Live on Instagram! 🎉</h2>
        <p className="text-sm text-slate-600">
          <strong>{successInfo.name}</strong> has been cloned from your verified template into{' '}
          {instagramAccount?.username ? <strong>@{instagramAccount.username}</strong> : 'your workspace'}.
        </p>
        {successInfo.pausedCount > 0 && (
          <p className="rounded-xl bg-amber-50 px-4 py-2 text-xs font-semibold text-amber-800 border border-amber-200">
            Note: {successInfo.pausedCount} existing automation was paused to respect your current plan&apos;s active rule limit.
          </p>
        )}
        <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
          <button
            type="button"
            onClick={() => setActiveTab('automations')}
            className="inline-flex h-11 items-center gap-2 rounded-xl bg-violet-600 px-6 text-sm font-bold text-white shadow-md hover:bg-violet-700"
          >
            Open in Automations →
          </button>
          <button
            type="button"
            onClick={() => setSuccessInfo(null)}
            className="inline-flex h-11 items-center rounded-xl border border-slate-200 px-5 text-sm font-bold text-slate-700 hover:bg-slate-50"
          >
            Activate Another Rule
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-3xl space-y-5">
      {error && (
        <div role="alert" className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm font-semibold text-rose-700">
          {error}
        </div>
      )}

      {/* Pre-flight Step 1: Instagram Connection Check */}
      <section className={`rounded-2xl border p-5 shadow-xs ${isConnected ? 'border-emerald-200 bg-emerald-50/40' : 'border-amber-200 bg-amber-50/60'}`}>
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-start gap-3">
            <span className={`grid h-10 w-10 shrink-0 place-items-center rounded-xl ${isConnected ? 'bg-emerald-600 text-white' : 'bg-amber-500 text-white'}`}>
              {isConnected ? <Instagram className="h-5 w-5" /> : <AlertTriangle className="h-5 w-5" />}
            </span>
            <div>
              <h3 className="text-sm font-bold text-slate-900">
                1. Instagram Business Connection{' '}
                {isConnected ? `(@${instagramAccount?.username})` : '(Not Connected Yet)'}
              </h3>
              <p className="mt-0.5 text-xs text-slate-600">
                {isConnected
                  ? 'Your official Meta Instagram channel is active and ready for live DMs & comments.'
                  : 'Connect your Instagram account to publish this template live. Your selected template will stay saved while you connect.'}
              </p>
            </div>
          </div>
          {!isConnected && (
            <button
              type="button"
              onClick={handleConnectFirst}
              className="shrink-0 rounded-xl bg-slate-900 px-4 py-2.5 text-xs font-bold text-white hover:bg-slate-800"
            >
              Connect Instagram Now
            </button>
          )}
        </div>
      </section>

      {/* Pre-flight Step 2: Naming & Post Scope */}
      <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs space-y-4">
        <div className="flex items-center gap-2.5">
          <span className="grid h-9 w-9 place-items-center rounded-xl bg-violet-100 text-violet-700">
            <Layers className="h-4 w-4" />
          </span>
          <div>
            <h3 className="text-sm font-bold text-slate-900">2. Rule Name &amp; Real Post Targeting</h3>
            <p className="text-xs text-slate-500">Choose whether this runs across your account or targets a single Reel/Post.</p>
          </div>
        </div>

        <label className="block text-xs font-semibold text-slate-700">
          Automation Name in Your Dashboard
          <input
            type="text"
            value={customName}
            onChange={(e) => setCustomName(e.target.value)}
            maxLength={110}
            className="mt-1.5 h-11 w-full rounded-xl border border-slate-200 px-3.5 text-sm font-medium text-slate-900"
          />
        </label>

        <div className="grid gap-3 sm:grid-cols-2">
          <button
            type="button"
            onClick={() => setPostScope('all_posts')}
            className={`rounded-xl border p-3.5 text-left transition ${postScope === 'all_posts' ? 'border-violet-600 bg-violet-50/70 ring-1 ring-violet-600' : 'border-slate-200 bg-white'}`}
          >
            <p className="text-xs font-extrabold text-slate-900">Apply to All Posts / Reels &amp; DMs</p>
            <p className="mt-1 text-[11px] text-slate-600">Recommended for 24/7 storewide D2C AI Sales &amp; keywords.</p>
          </button>

          <button
            type="button"
            onClick={() => setPostScope('specific_post')}
            className={`rounded-xl border p-3.5 text-left transition ${postScope === 'specific_post' ? 'border-violet-600 bg-violet-50/70 ring-1 ring-violet-600' : 'border-slate-200 bg-white'}`}
          >
            <p className="text-xs font-extrabold text-slate-900">Pick a Specific Real Post / Reel</p>
            <p className="mt-1 text-[11px] text-slate-600">Bind this automation strictly to one live Instagram post or story.</p>
          </button>
        </div>

        {postScope === 'specific_post' && (
          <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 space-y-3">
            {!isConnected ? (
              <p className="text-xs font-medium text-amber-800">Connect your Instagram account above to pick a live post or reel.</p>
            ) : mediaLoading ? (
              <p className="flex items-center gap-2 text-xs text-slate-600"><RefreshCw className="h-3.5 w-3.5 animate-spin" /> Loading your Instagram posts…</p>
            ) : mediaList.length === 0 ? (
              <p className="text-xs text-slate-500">No recent posts found. <button type="button" onClick={() => void loadRealPosts()} className="underline font-bold">Retry</button></p>
            ) : (
              <div className="grid max-h-56 gap-2 overflow-y-auto sm:grid-cols-2">
                {mediaList.map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setSelectedMediaId(item.id)}
                    className={`flex items-center gap-2.5 rounded-xl border p-2 text-left transition ${selectedMediaId === item.id ? 'border-violet-600 bg-violet-50' : 'border-slate-200 bg-white'}`}
                  >
                    {(item.thumbnail_url || item.media_url) && (
                      <img src={item.thumbnail_url || item.media_url} alt="" className="h-11 w-11 shrink-0 rounded-lg object-cover" />
                    )}
                    <div className="min-w-0">
                      <p className="text-[11px] font-bold text-slate-900 truncate">{item.caption || `${item.content_type} ${item.id}`}</p>
                      <p className="text-[10px] text-slate-500">{item.content_type}</p>
                    </div>
                  </button>
                ))}
              </div>
            )}
          </div>
        )}
      </section>

      {/* Pre-flight Step 3: Catalog & Data Capture Summary */}
      <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs space-y-3">
        <div className="flex items-center gap-2.5">
          <span className="grid h-9 w-9 place-items-center rounded-xl bg-indigo-100 text-indigo-700">
            <Sparkles className="h-4 w-4" />
          </span>
          <div>
            <h3 className="text-sm font-bold text-slate-900">3. Link Product Catalog &amp; Launch Mode</h3>
            <p className="text-xs text-slate-500">
              Data capture: {template.data_capture_config?.enabled ? (template.data_capture_config.fields || []).join(', ') : 'Optional'}.
            </p>
          </div>
        </div>

        <CatalogPicker value={catalogId} onChange={setCatalogId} ai={template.trigger_type === 'dm_ai_conversation'} />

        <label className="flex cursor-pointer items-center gap-2.5 rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 text-xs font-semibold text-slate-800">
          <input type="checkbox" checked={activateImmediately} onChange={(e) => setActivateImmediately(e.target.checked)} className="rounded text-violet-600" />
          Turn automation ON immediately after activation (uncheck to save as Paused)
        </label>
      </section>

      <button
        type="button"
        disabled={activating || !customName.trim()}
        onClick={() => void handleActivate()}
        className="flex w-full items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-violet-600 to-indigo-600 py-4 text-sm font-extrabold text-white shadow-lg shadow-violet-200 hover:from-violet-700 hover:to-indigo-700 disabled:opacity-50"
      >
        <Rocket className="h-4 w-4" />
        {activating ? 'Activating on Instagram…' : 'Activate Live Now'}
      </button>
    </div>
  );
};
