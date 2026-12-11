import React, { useState, useEffect, useRef } from 'react';
import {
  Bot,
  Camera,
  CheckCircle2,
  Database,
  Heart,
  Image as ImageIcon,
  Instagram,
  MessageCircle,
  MessageSquare,
  Pencil,
  RefreshCw,
  Rocket,
  Send,
  ShoppingBag,
  Sparkles,
  Upload,
} from 'lucide-react';
import type { AutomationTemplate, SandboxPostItem, SandboxSimulationResult } from '../../types';
import { runInstagramSandbox } from '../../lib/templates';
import { useCatalogs } from '../../lib/catalogs';
import { useApp } from '../../context/AppContext';
import { DemoProductVisual, DEMO_VISION_SAMPLES, buildSampleProductPng } from './DemoProductArtwork';

interface Props {
  templates: AutomationTemplate[];
  selectedTemplate: AutomationTemplate;
  onSelectTemplate: (tpl: AutomationTemplate) => void;
  onActivateTemplate: (tpl: AutomationTemplate) => void;
}

type PhoneTab = 'posts' | 'dm' | 'story';

interface FakeCommentItem {
  id: string;
  username: string;
  text: string;
  reply?: string | null;
  matched?: boolean;
  matchedKeyword?: string | null;
}

interface FakeDmMessage {
  id: string;
  sender: 'customer' | 'ai';
  text: string;
  images?: string[];
  catalog?: SandboxSimulationResult['catalog'];
  simulatedFallback?: boolean;
  fallbackNotice?: string;
  badge?: string;
}

const DEFAULT_SANDBOX_POSTS: SandboxPostItem[] = [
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
];

function fileToResizedDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Image could not be read.'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('Invalid image file.'));
      img.onload = () => {
        const maxSide = 720;
        const ratio = Math.min(1, maxSide / Math.max(img.width, img.height));
        const canvas = document.createElement('canvas');
        canvas.width = Math.max(1, Math.round(img.width * ratio));
        canvas.height = Math.max(1, Math.round(img.height * ratio));
        const ctx = canvas.getContext('2d');
        if (!ctx) return resolve(String(reader.result || ''));
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        resolve(canvas.toDataURL('image/jpeg', 0.85));
      };
      img.src = String(reader.result || '');
    };
    reader.readAsDataURL(file);
  });
}

export const FakeInstagramSandbox: React.FC<Props> = ({
  templates,
  selectedTemplate,
  onSelectTemplate,
  onActivateTemplate,
}) => {
  const { workspaceId } = useApp();
  const { catalogs } = useCatalogs(workspaceId, true);

  const [phoneTab, setPhoneTab] = useState<PhoneTab>(
    selectedTemplate.trigger_type === 'comment'
      ? 'posts'
      : selectedTemplate.trigger_type === 'story_reply'
        ? 'story'
        : 'dm',
  );
  const [selectedPostIndex, setSelectedPostIndex] = useState(0);
  const [commentsByPost, setCommentsByPost] = useState<Record<string, FakeCommentItem[]>>({});
  const [commentInput, setCommentInput] = useState('');
  const [storyInput, setStoryInput] = useState('');
  const [dmInput, setDmInput] = useState('');
  const [dmMessages, setDmMessages] = useState<FakeDmMessage[]>([]);
  const [unreadDmCount, setUnreadDmCount] = useState(0);
  const [capturedFacts, setCapturedFacts] = useState<Record<string, string>>({});
  const [sending, setSending] = useState(false);
  const [error, setError] = useState('');
  const [dmToast, setDmToast] = useState('');
  const [lastDiagnostic, setLastDiagnostic] = useState<{
    mode: string;
    matchedKeyword?: string | null;
    simulatedFallback?: boolean;
    fallbackNotice?: string;
    catalogName?: string;
  } | null>(null);

  // Live Prompt Tweak + Catalog Choice inside Inspector
  const [promptEditOpen, setPromptEditOpen] = useState(false);
  const [livePrompt, setLivePrompt] = useState(selectedTemplate.ai_config?.system_prompt || '');
  const [liveKeywords, setLiveKeywords] = useState((selectedTemplate.trigger_config?.keywords || []).join(', '));
  const [selectedCatalogId, setSelectedCatalogId] = useState('sandbox_demo_catalog');
  const [boughtItemName, setBoughtItemName] = useState('');

  const fileInputRef = useRef<HTMLInputElement>(null);
  const dmBottomRef = useRef<HTMLDivElement>(null);

  const sandboxPosts: SandboxPostItem[] = selectedTemplate.sandbox_preview_data?.posts?.length
    ? selectedTemplate.sandbox_preview_data.posts
    : DEFAULT_SANDBOX_POSTS;
  const currentPost = sandboxPosts[Math.min(selectedPostIndex, sandboxPosts.length - 1)] || DEFAULT_SANDBOX_POSTS[0];
  const igHandle = selectedTemplate.sandbox_preview_data?.ig_handle || 'your_d2c_brand';
  const storeName = selectedTemplate.sandbox_preview_data?.store_name || 'Your D2C Boutique';

  const effectiveTemplate = React.useMemo<AutomationTemplate>(() => ({
    ...selectedTemplate,
    trigger_config: {
      ...selectedTemplate.trigger_config,
      keywords: liveKeywords
        .split(',')
        .map((k) => k.trim())
        .filter(Boolean),
    },
    ai_config: {
      ...selectedTemplate.ai_config,
      system_prompt: livePrompt,
    },
  }), [selectedTemplate, livePrompt, liveKeywords]);

  const resetChat = (nextTpl: AutomationTemplate = selectedTemplate) => {
    setCommentsByPost({});
    setCommentInput('');
    setStoryInput('');
    setDmInput('');
    setUnreadDmCount(0);
    setCapturedFacts({});
    setError('');
    setDmToast('');
    setBoughtItemName('');
    setLastDiagnostic(null);
    setDmMessages([
      {
        id: 'welcome_ai',
        sender: 'ai',
        text: nextTpl.trigger_config?.dm_handoff_text
          || nextTpl.ai_config?.fallback_message
          || 'Namaste! Welcome to our Instagram store ✨ Ask about price, sizes, COD, or send a product photo to test Vision AI!',
        badge: 'Store Greeting',
      },
    ]);
  };

  useEffect(() => {
    setLivePrompt(selectedTemplate.ai_config?.system_prompt || '');
    setLiveKeywords((selectedTemplate.trigger_config?.keywords || []).join(', '));
    setSelectedPostIndex(0);
    setPhoneTab(
      selectedTemplate.trigger_type === 'comment'
        ? 'posts'
        : selectedTemplate.trigger_type === 'story_reply'
          ? 'story'
          : 'dm',
    );
    resetChat(selectedTemplate);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedTemplate.id]);

  useEffect(() => {
    dmBottomRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  }, [dmMessages.length, phoneTab]);

  const chatHistoryPayload = () =>
    dmMessages.map((m) => ({
      role: (m.sender === 'ai' ? 'assistant' : 'user') as 'user' | 'assistant',
      content: m.text,
    }));

  const submitComment = async (textOverride?: string) => {
    const raw = (textOverride ?? commentInput).trim();
    if (!raw || sending) return;
    setSending(true);
    setError('');
    setDmToast('');
    if (!textOverride) setCommentInput('');

    try {
      const res = await runInstagramSandbox(
        {
          eventType: 'comment',
          text: raw,
          history: chatHistoryPayload(),
          template: effectiveTemplate,
          postId: currentPost.id,
          postTitle: currentPost.title,
          postCaption: currentPost.caption,
          postPrice: currentPost.price,
          catalogId: selectedCatalogId,
          customerUsername: 'ananya_shopper',
        },
        workspaceId,
      );

      const newComment: FakeCommentItem = {
        id: `c_${Date.now()}`,
        username: 'ananya_shopper',
        text: raw,
        reply: res.matched ? res.publicCommentReply : null,
        matched: Boolean(res.matched),
        matchedKeyword: res.matchedKeyword,
      };
      setCommentsByPost((prev) => ({
        ...prev,
        [currentPost.id]: [...(prev[currentPost.id] || []), newComment],
      }));
      if (res.scannedFacts) setCapturedFacts((prev) => ({ ...prev, ...res.scannedFacts }));

      setLastDiagnostic({
        mode: res.matched ? 'Comment-to-DM Triggered' : 'Comment Ignored (No Match)',
        matchedKeyword: res.matchedKeyword,
        simulatedFallback: res.simulatedFallback,
        fallbackNotice: res.fallbackNotice,
        catalogName: res.catalog?.name,
      });

      if (res.matched && res.dmReply) {
        setUnreadDmCount((n) => n + 1);
        setDmToast(`Public reply posted + Auto-DM delivered!`);
        setDmMessages((prev) => [
          ...prev,
          { id: `ev_${Date.now()}`, sender: 'customer', text: `[Commented on "${currentPost.title}"]: ${raw}` },
          {
            id: `ai_${Date.now() + 1}`,
            sender: 'ai',
            text: res.dmReply || '',
            catalog: res.catalog || null,
            simulatedFallback: res.simulatedFallback,
            fallbackNotice: res.fallbackNotice,
            badge: `Comment Match: ${res.matchedKeyword || 'Auto'}`,
          },
        ]);
      }
    } catch (err: any) {
      setError(err?.message || 'Comment simulation failed.');
    } finally {
      setSending(false);
    }
  };

  const submitStoryReply = async (textOverride?: string) => {
    const raw = (textOverride ?? storyInput).trim();
    if (!raw || sending) return;
    setSending(true);
    setError('');
    setDmToast('');
    if (!textOverride) setStoryInput('');

    try {
      const res = await runInstagramSandbox(
        {
          eventType: 'story_reply',
          text: raw,
          history: chatHistoryPayload(),
          template: effectiveTemplate,
          catalogId: selectedCatalogId,
          customerUsername: 'rohit_buyer',
        },
        workspaceId,
      );
      if (res.scannedFacts) setCapturedFacts((prev) => ({ ...prev, ...res.scannedFacts }));
      setLastDiagnostic({
        mode: res.matched ? 'Story Auto-DM Triggered' : 'Story Reply Ignored',
        matchedKeyword: res.matchedKeyword,
        simulatedFallback: res.simulatedFallback,
        fallbackNotice: res.fallbackNotice,
        catalogName: res.catalog?.name,
      });

      if (res.matched && res.dmReply) {
        setUnreadDmCount((n) => n + 1);
        setDmToast('Story reply matched! Opening DM Inbox reply…');
        setDmMessages((prev) => [
          ...prev,
          { id: `st_c_${Date.now()}`, sender: 'customer', text: `[Replied to your Story]: ${raw}` },
          {
            id: `st_a_${Date.now() + 1}`,
            sender: 'ai',
            text: res.dmReply || '',
            catalog: res.catalog || null,
            simulatedFallback: res.simulatedFallback,
            fallbackNotice: res.fallbackNotice,
            badge: `Story Match: ${res.matchedKeyword || 'Reply'}`,
          },
        ]);
        setPhoneTab('dm');
        setUnreadDmCount(0);
      }
    } catch (err: any) {
      setError(err?.message || 'Story simulation failed.');
    } finally {
      setSending(false);
    }
  };

  const submitDm = async (textOverride?: string, imagesOverride?: string[]) => {
    const raw = (textOverride ?? dmInput).trim();
    const images = imagesOverride || [];
    if ((!raw && !images.length) || sending) return;

    const queryText = raw || 'Look at this photo — price & sizes please?';
    setSending(true);
    setError('');
    if (!textOverride) setDmInput('');

    const customerMsgId = `u_${Date.now()}`;
    setDmMessages((prev) => [
      ...prev,
      { id: customerMsgId, sender: 'customer', text: queryText, images },
    ]);

    try {
      const res = await runInstagramSandbox(
        {
          eventType: 'dm',
          text: queryText,
          images,
          history: chatHistoryPayload(),
          template: effectiveTemplate,
          postTitle: currentPost.title,
          catalogId: selectedCatalogId,
          useWorkspaceCatalog: selectedCatalogId !== 'sandbox_demo_catalog',
          captureFields: selectedTemplate.data_capture_config?.fields,
          customerUsername: 'priya_d2c',
        },
        workspaceId,
      );

      if (res.scannedFacts) {
        setCapturedFacts((prev) => ({ ...prev, ...res.scannedFacts }));
      }
      setLastDiagnostic({
        mode: images.length ? 'Vision AI + Catalog Reply' : 'AI DM Conversation',
        matchedKeyword: null,
        simulatedFallback: res.simulatedFallback,
        fallbackNotice: res.fallbackNotice,
        catalogName: res.catalog?.name,
      });

      setDmMessages((prev) => [
        ...prev,
        {
          id: `a_${Date.now()}`,
          sender: 'ai',
          text: res.reply || res.dmReply || 'How can I help with your order today?',
          catalog: res.catalog || null,
          simulatedFallback: res.simulatedFallback,
          fallbackNotice: res.fallbackNotice,
          badge: images.length ? 'Vision AI Match' : undefined,
        },
      ]);
    } catch (err: any) {
      setError(err?.message || 'DM simulation failed.');
    } finally {
      setSending(false);
    }
  };

  const handleSamplePhoto = (sampleId: string) => {
    const sample = DEMO_VISION_SAMPLES.find((s) => s.id === sampleId) || DEMO_VISION_SAMPLES[0];
    const pngDataUrl = buildSampleProductPng(sample.id, sample.title, sample.price);
    setPhoneTab('dm');
    setUnreadDmCount(0);
    void submitDm(`Bhaiya yeh ${sample.title} available hai kya? Price aur sizes batao`, pngDataUrl ? [pngDataUrl] : []);
  };

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    try {
      const dataUrl = await fileToResizedDataUrl(file);
      setPhoneTab('dm');
      setUnreadDmCount(0);
      void submitDm('Do you have this exact design in stock? Share price & size.', [dataUrl]);
    } catch (err: any) {
      setError(err?.message || 'Could not process selected photo.');
    }
  };

  const configuredFields = selectedTemplate.data_capture_config?.fields?.length
    ? selectedTemplate.data_capture_config.fields
    : ['Name', 'Phone', 'Product', 'Size/Variant', 'Address', 'Pincode'];

  const activeComments = commentsByPost[currentPost.id] || [];

  return (
    <div className="grid gap-6 xl:grid-cols-12 items-start">
      {/* LEFT: REALISTIC INSTAGRAM PHONE SIMULATOR */}
      <div className="xl:col-span-7 flex flex-col items-center">
        <div className="w-full max-w-[420px] overflow-hidden rounded-[38px] border-[8px] border-slate-900 bg-white shadow-2xl shadow-violet-200/60">
          {/* Phone Notch + Status Header */}
          <div className="flex items-center justify-between bg-slate-900 px-6 py-2 text-[11px] font-bold text-white">
            <span>9:41</span>
            <span className="inline-flex items-center gap-1 rounded-full bg-white/15 px-2.5 py-0.5 text-[10px]">
              <Instagram className="h-3 w-3 text-pink-400" /> Fake Insta Sandbox
            </span>
            <span>5G • 94%</span>
          </div>

          {/* Instagram Store Header */}
          <div className="flex items-center justify-between border-b border-slate-100 px-4 py-3 bg-white">
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-gradient-to-tr from-amber-400 via-pink-500 to-violet-600 p-0.5">
                <div className="grid h-full w-full place-items-center rounded-full bg-white text-xs font-black text-violet-700">
                  {igHandle.slice(0, 2).toUpperCase()}
                </div>
              </div>
              <div className="min-w-0">
                <p className="truncate text-xs font-extrabold text-slate-900">@{igHandle}</p>
                <p className="truncate text-[10px] font-semibold text-emerald-600">● {storeName} · AI Active</p>
              </div>
            </div>

            {/* In-Phone View Switcher */}
            <div className="flex items-center gap-1 rounded-full bg-slate-100 p-1">
              <button
                type="button"
                onClick={() => setPhoneTab('posts')}
                className={`rounded-full px-2.5 py-1 text-[11px] font-bold transition ${phoneTab === 'posts' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600'}`}
              >
                Posts
              </button>
              <button
                type="button"
                onClick={() => { setPhoneTab('dm'); setUnreadDmCount(0); setDmToast(''); }}
                className={`relative rounded-full px-2.5 py-1 text-[11px] font-bold transition ${phoneTab === 'dm' ? 'bg-violet-600 text-white shadow-xs' : 'text-slate-600'}`}
              >
                DM
                {unreadDmCount > 0 && phoneTab !== 'dm' && (
                  <span className="ml-1 inline-flex h-4 min-w-4 items-center justify-center rounded-full bg-rose-500 px-1 text-[9px] font-black text-white">
                    {unreadDmCount}
                  </span>
                )}
              </button>
              <button
                type="button"
                onClick={() => setPhoneTab('story')}
                className={`rounded-full px-2.5 py-1 text-[11px] font-bold transition ${phoneTab === 'story' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600'}`}
              >
                Story
              </button>
            </div>
          </div>

          {dmToast && (
            <button
              type="button"
              onClick={() => { setPhoneTab('dm'); setUnreadDmCount(0); setDmToast(''); }}
              className="flex w-full items-center justify-between bg-emerald-600 px-4 py-2 text-left text-xs font-bold text-white hover:bg-emerald-700"
            >
              <span className="flex items-center gap-1.5">
                <CheckCircle2 className="h-3.5 w-3.5" /> {dmToast}
              </span>
              <span className="underline">View DM →</span>
            </button>
          )}

          {error && (
            <div role="alert" className="bg-rose-50 px-4 py-2 text-xs font-semibold text-rose-700 border-b border-rose-100">
              {error}
            </div>
          )}

          {/* VIEW 1: FEED POSTS & COMMENTS */}
          {phoneTab === 'posts' && (
            <div className="flex h-[515px] flex-col bg-white">
              {/* Post picker strip */}
              <div className="flex gap-1.5 overflow-x-auto border-b border-slate-100 bg-slate-50 px-3 py-2">
                {sandboxPosts.map((p, idx) => (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => setSelectedPostIndex(idx)}
                    className={`shrink-0 rounded-lg px-2.5 py-1.5 text-[11px] font-bold transition ${idx === selectedPostIndex ? 'bg-violet-600 text-white' : 'bg-white text-slate-700 border border-slate-200'}`}
                  >
                    {p.title.slice(0, 20)}
                  </button>
                ))}
              </div>

              <div className="flex-1 overflow-y-auto">
                <DemoProductVisual hint={currentPost.image_hint} title={currentPost.title} className="h-44 w-full" />
                <div className="border-b border-slate-100 p-3.5">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-3 text-slate-700">
                      <Heart className="h-4 w-4 text-rose-500 fill-rose-500" />
                      <MessageCircle className="h-4 w-4" />
                      <Send className="h-4 w-4" />
                    </div>
                    {currentPost.price && (
                      <span className="rounded-full bg-violet-50 px-2.5 py-0.5 text-xs font-extrabold text-violet-700">
                        {currentPost.price}
                      </span>
                    )}
                  </div>
                  <p className="mt-2 text-xs leading-5 text-slate-800">
                    <strong className="mr-1">@{igHandle}</strong>
                    {currentPost.caption}
                  </p>
                </div>

                {/* Live Comment Thread */}
                <div className="space-y-2.5 p-3.5">
                  <p className="text-[10px] font-extrabold uppercase tracking-wider text-slate-400">
                    Comments ({activeComments.length})
                  </p>
                  {activeComments.length === 0 && (
                    <p className="rounded-xl bg-slate-50 p-3 text-xs text-slate-500">
                      Post a comment below (like <strong>&ldquo;Price?&rdquo;</strong> or <strong>&ldquo;Link&rdquo;</strong>) to see how ReplyCart auto-replies publicly &amp; sends an instant DM!
                    </p>
                  )}
                  {activeComments.map((c) => (
                    <div key={c.id} className="space-y-1.5">
                      <div className="flex items-start gap-2 text-xs">
                        <span className="font-bold text-slate-900">@{c.username}</span>
                        <span className="text-slate-700">{c.text}</span>
                      </div>
                      {c.matched && c.reply ? (
                        <div className="ml-5 rounded-xl border border-violet-100 bg-violet-50/70 px-3 py-2 text-xs text-slate-800">
                          <span className="font-extrabold text-violet-700">@{igHandle}</span> {c.reply}
                        </div>
                      ) : (
                        <p className="ml-5 text-[11px] font-medium text-amber-700">
                          No keyword match for this comment (keywords: {liveKeywords || 'Any'}).
                        </p>
                      )}
                    </div>
                  ))}
                </div>
              </div>

              {/* Quick comments + comment box */}
              <div className="border-t border-slate-100 bg-slate-50 p-3 space-y-2">
                <div className="flex flex-wrap gap-1.5">
                  {[currentPost.default_comment || 'Price please?', 'Link', 'PP', 'Details'].map((chip) => (
                    <button
                      key={chip}
                      type="button"
                      disabled={sending}
                      onClick={() => void submitComment(chip)}
                      className="rounded-full border border-violet-200 bg-white px-2.5 py-1 text-[11px] font-bold text-violet-700 hover:bg-violet-50 disabled:opacity-50"
                    >
                      {chip}
                    </button>
                  ))}
                </div>
                <form
                  onSubmit={(e) => { e.preventDefault(); void submitComment(); }}
                  className="flex items-center gap-2"
                >
                  <input
                    type="text"
                    value={commentInput}
                    onChange={(e) => setCommentInput(e.target.value)}
                    placeholder="Write a fake post comment…"
                    className="h-9 flex-1 rounded-full border border-slate-200 bg-white px-3.5 text-xs focus:border-violet-500 focus:outline-none"
                  />
                  <button
                    type="submit"
                    disabled={sending || !commentInput.trim()}
                    className="grid h-9 w-9 place-items-center rounded-full bg-violet-600 text-white disabled:opacity-40"
                    aria-label="Post fake comment"
                  >
                    <Send className="h-3.5 w-3.5" />
                  </button>
                </form>
              </div>
            </div>
          )}

          {/* VIEW 2: DM INBOX (AI CHAT + VISION + PRODUCT CARDS) */}
          {phoneTab === 'dm' && (
            <div className="flex h-[515px] flex-col bg-[#F8FAFC]">
              <div className="flex-1 overflow-y-auto space-y-3 p-3.5">
                {dmMessages.map((msg) => (
                  <div key={msg.id} className={`flex flex-col ${msg.sender === 'customer' ? 'items-end' : 'items-start'}`}>
                    {msg.badge && (
                      <span className="mb-1 inline-flex items-center gap-1 rounded-full bg-violet-100 px-2 py-0.5 text-[10px] font-bold text-violet-700">
                        <Sparkles className="h-2.5 w-2.5" /> {msg.badge}
                      </span>
                    )}
                    <div
                      className={`max-w-[85%] rounded-2xl px-3.5 py-2.5 text-xs leading-5 shadow-xs ${
                        msg.sender === 'customer'
                          ? 'rounded-br-sm bg-gradient-to-r from-violet-600 to-indigo-600 text-white'
                          : 'rounded-bl-sm border border-slate-200 bg-white text-slate-800'
                      }`}
                    >
                      {msg.images && msg.images.length > 0 && (
                        <div className="mb-2 overflow-hidden rounded-xl border border-white/20">
                          <img src={msg.images[0]} alt="Customer query upload" className="h-32 w-full object-cover" />
                        </div>
                      )}
                      <p className="whitespace-pre-wrap">{msg.text}</p>

                      {msg.simulatedFallback && (
                        <p className="mt-1.5 inline-flex items-center gap-1 rounded-md bg-amber-50 px-2 py-0.5 text-[10px] font-semibold text-amber-800 border border-amber-200">
                          {msg.fallbackNotice || 'Simulated Preview — add OpenAI key for live GPT replies'}
                        </p>
                      )}
                    </div>

                    {/* Product Card Attachment */}
                    {msg.catalog?.elements && msg.catalog.elements.length > 0 && (
                      <div className="mt-2 w-[85%] overflow-hidden rounded-2xl border border-violet-200 bg-white shadow-sm">
                        <DemoProductVisual
                          hint={currentPost.image_hint}
                          imageUrl={msg.catalog.elements[0].image_url}
                          title={msg.catalog.elements[0].title}
                          className="h-28 w-full"
                        />
                        <div className="p-3">
                          <p className="text-xs font-extrabold text-slate-900">{msg.catalog.elements[0].title}</p>
                          <p className="mt-0.5 text-[11px] font-medium text-slate-500">{msg.catalog.elements[0].subtitle}</p>
                          <button
                            type="button"
                            onClick={() => {
                              setBoughtItemName(msg.catalog?.elements?.[0]?.title || 'Order');
                              void submitDm(`I want to book ${msg.catalog?.elements?.[0]?.title}. Tell me next step.`);
                            }}
                            className="mt-2.5 flex w-full items-center justify-center gap-1.5 rounded-xl bg-violet-600 py-2 text-xs font-bold text-white hover:bg-violet-700"
                          >
                            <ShoppingBag className="h-3.5 w-3.5" />
                            {boughtItemName === msg.catalog.elements[0].title ? 'Order Requested ✓' : 'Buy Now / Ask Size'}
                          </button>
                        </div>
                      </div>
                    )}
                  </div>
                ))}
                {sending && (
                  <div className="flex items-center gap-2 text-xs font-semibold text-violet-600">
                    <RefreshCw className="h-3.5 w-3.5 animate-spin" /> AI stylist is typing…
                  </div>
                )}
                <div ref={dmBottomRef} />
              </div>

              {/* Vision Sample Photos + Quick Prompts + Composer */}
              <div className="border-t border-slate-200 bg-white p-2.5 space-y-2">
                <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5">
                  <span className="shrink-0 text-[10px] font-bold uppercase text-slate-400">Vision:</span>
                  {DEMO_VISION_SAMPLES.map((sample) => (
                    <button
                      key={sample.id}
                      type="button"
                      disabled={sending}
                      onClick={() => handleSamplePhoto(sample.id)}
                      className="inline-flex shrink-0 items-center gap-1 rounded-lg border border-indigo-200 bg-indigo-50 px-2 py-1 text-[10px] font-bold text-indigo-700 hover:bg-indigo-100 disabled:opacity-50"
                    >
                      <Camera className="h-3 w-3" /> {sample.label}
                    </button>
                  ))}
                  <button
                    type="button"
                    disabled={sending}
                    onClick={() => fileInputRef.current?.click()}
                    className="inline-flex shrink-0 items-center gap-1 rounded-lg border border-slate-200 bg-slate-50 px-2 py-1 text-[10px] font-bold text-slate-700 hover:bg-slate-100"
                  >
                    <Upload className="h-3 w-3" /> Upload
                  </button>
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
                    className="hidden"
                    onChange={(e) => void handleFileUpload(e)}
                  />
                </div>

                <div className="flex gap-1.5 overflow-x-auto pb-0.5">
                  {[
                    'Kitne ka hai?',
                    'COD milega?',
                    'Name Priya Sharma, 9876543210, size M, 400001 Andheri West Mumbai',
                  ].map((q) => (
                    <button
                      key={q}
                      type="button"
                      disabled={sending}
                      onClick={() => void submitDm(q)}
                      className="shrink-0 rounded-full border border-slate-200 bg-slate-50 px-2.5 py-1 text-[10px] font-semibold text-slate-700 hover:border-violet-300 hover:text-violet-700"
                    >
                      {q.length > 26 ? `${q.slice(0, 26)}…` : q}
                    </button>
                  ))}
                </div>

                <form
                  onSubmit={(e) => { e.preventDefault(); void submitDm(); }}
                  className="flex items-center gap-2"
                >
                  <input
                    type="text"
                    value={dmInput}
                    onChange={(e) => setDmInput(e.target.value)}
                    placeholder="Type customer DM (Hindi, Hinglish, English)…"
                    className="h-9 flex-1 rounded-full border border-slate-200 bg-slate-50 px-3.5 text-xs focus:border-violet-500 focus:bg-white focus:outline-none"
                  />
                  <button
                    type="submit"
                    disabled={sending || !dmInput.trim()}
                    className="grid h-9 w-9 place-items-center rounded-full bg-violet-600 text-white disabled:opacity-40"
                    aria-label="Send fake DM"
                  >
                    <Send className="h-3.5 w-3.5" />
                  </button>
                </form>
              </div>
            </div>
          )}

          {/* VIEW 3: STORY REPLY PREVIEW */}
          {phoneTab === 'story' && (
            <div className="relative flex h-[515px] flex-col justify-between bg-gradient-to-b from-purple-900 via-violet-800 to-fuchsia-900 p-4 text-white">
              <div className="space-y-2">
                <div className="flex gap-1">
                  <div className="h-1 flex-1 rounded-full bg-white" />
                  <div className="h-1 flex-1 rounded-full bg-white/35" />
                </div>
                <p className="text-xs font-bold">@{igHandle} · Story</p>
              </div>

              <div className="mx-auto max-w-[280px] rounded-3xl border border-white/25 bg-black/35 p-5 text-center backdrop-blur-xs space-y-3">
                <span className="inline-flex items-center gap-1 rounded-full bg-amber-400 px-3 py-1 text-[10px] font-black uppercase text-slate-950">
                  <Sparkles className="h-3 w-3" /> Story Lead Magnet
                </span>
                <p className="text-base font-extrabold leading-6">
                  {selectedTemplate.sandbox_preview_data?.story_caption
                    || 'Flash Sale Live! Reply "VIP" or "PRICE" to get an instant DM offer & catalog link.'}
                </p>
              </div>

              <div className="space-y-2.5">
                <div className="flex flex-wrap gap-1.5">
                  {['VIP', 'Price?', 'Send offer!'].map((st) => (
                    <button
                      key={st}
                      type="button"
                      disabled={sending}
                      onClick={() => void submitStoryReply(st)}
                      className="rounded-full bg-white/20 px-3 py-1 text-xs font-bold text-white hover:bg-white/30"
                    >
                      {st}
                    </button>
                  ))}
                </div>
                <form
                  onSubmit={(e) => { e.preventDefault(); void submitStoryReply(); }}
                  className="flex items-center gap-2"
                >
                  <input
                    type="text"
                    value={storyInput}
                    onChange={(e) => setStoryInput(e.target.value)}
                    placeholder="Send message to story…"
                    className="h-10 flex-1 rounded-full border border-white/30 bg-white/10 px-4 text-xs text-white placeholder:text-white/70 focus:outline-none"
                  />
                  <button
                    type="submit"
                    disabled={sending || !storyInput.trim()}
                    className="grid h-10 w-10 place-items-center rounded-full bg-white text-violet-700 disabled:opacity-40"
                    aria-label="Send story reply"
                  >
                    <Send className="h-4 w-4" />
                  </button>
                </form>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* RIGHT: LIVE AI BRAIN INSPECTOR & CONTROLS */}
      <div className="xl:col-span-5 space-y-4">
        <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs space-y-4">
          <div className="flex items-center justify-between gap-2">
            <div>
              <p className="text-[11px] font-extrabold uppercase tracking-wider text-violet-600">Live AI Brain Inspector</p>
              <h3 className="text-base font-bold text-slate-900">Active Sandbox Brain</h3>
            </div>
            <button
              type="button"
              onClick={() => resetChat()}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-bold text-slate-700 hover:bg-slate-100"
            >
              <RefreshCw className="h-3.5 w-3.5" /> Reset Fake Chat
            </button>
          </div>

          <div className="grid gap-3">
            <label className="block text-xs font-semibold text-slate-700">
              Switch Template to Test
              <select
                value={selectedTemplate.id}
                onChange={(e) => {
                  const found = templates.find((t) => t.id === e.target.value);
                  if (found) onSelectTemplate(found);
                }}
                className="mt-1 h-10 w-full rounded-xl border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-900"
              >
                {templates.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.scope === 'client_custom' ? '★ [Built For You] ' : t.scope === 'workspace' ? '[My Template] ' : ''}
                    {t.title}
                  </option>
                ))}
              </select>
            </label>

            <label className="block text-xs font-semibold text-slate-700">
              Catalog Data Source
              <select
                value={selectedCatalogId}
                onChange={(e) => setSelectedCatalogId(e.target.value)}
                className="mt-1 h-10 w-full rounded-xl border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-900"
              >
                <option value="sandbox_demo_catalog">ReplyCart Demo Indian D2C Catalog (Default)</option>
                {catalogs.filter((c) => c.active !== false).map((c) => (
                  <option key={c.id} value={c.id}>My Store Catalog: {c.name}</option>
                ))}
              </select>
            </label>
          </div>

          {/* Expandable Live Prompt Editor */}
          <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-3">
            <button
              type="button"
              onClick={() => setPromptEditOpen((v) => !v)}
              className="flex w-full items-center justify-between text-xs font-bold text-slate-800"
            >
              <span className="flex items-center gap-1.5">
                <Pencil className="h-3.5 w-3.5 text-violet-600" /> Quick Edit AI Prompt &amp; Keywords
              </span>
              <span className="text-violet-600">{promptEditOpen ? 'Hide' : 'Tweak'}</span>
            </button>
            {promptEditOpen && (
              <div className="mt-3 space-y-2.5">
                <textarea
                  rows={3}
                  value={livePrompt}
                  onChange={(e) => setLivePrompt(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 bg-white p-2.5 text-xs text-slate-800"
                  placeholder="Edit AI instructions live and send a message in Fake Insta..."
                />
                <input
                  type="text"
                  value={liveKeywords}
                  onChange={(e) => setLiveKeywords(e.target.value)}
                  className="h-9 w-full rounded-xl border border-slate-200 bg-white px-3 text-xs text-slate-800"
                  placeholder="Comma-separated trigger keywords: PRICE, LINK, PP"
                />
              </div>
            )}
          </div>

          {lastDiagnostic && (
            <div className="flex flex-wrap gap-2 text-[11px] font-semibold">
              <span className="rounded-lg bg-violet-50 px-2.5 py-1 text-violet-800 border border-violet-100">
                <Bot className="mr-1 inline h-3 w-3" /> {lastDiagnostic.mode}
              </span>
              {lastDiagnostic.matchedKeyword && (
                <span className="rounded-lg bg-emerald-50 px-2.5 py-1 text-emerald-800 border border-emerald-200">
                  Match: {lastDiagnostic.matchedKeyword}
                </span>
              )}
              {lastDiagnostic.catalogName && (
                <span className="rounded-lg bg-indigo-50 px-2.5 py-1 text-indigo-800 border border-indigo-200">
                  <ImageIcon className="mr-1 inline h-3 w-3" /> {lastDiagnostic.catalogName}
                </span>
              )}
            </div>
          )}
        </section>

        {/* Live Captured Customer Data (Google Sheets Sync Preview) */}
        <section className="rounded-2xl border border-indigo-200 bg-white p-5 shadow-xs space-y-3">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <span className="grid h-8 w-8 place-items-center rounded-lg bg-indigo-600 text-white">
                <Database className="h-4 w-4" />
              </span>
              <div>
                <h4 className="text-sm font-bold text-slate-900">Captured Customer Data</h4>
                <p className="text-[11px] text-slate-500">Auto-extracted in real time for Google Sheets</p>
              </div>
            </div>
            <span className="rounded-full bg-emerald-50 px-2.5 py-0.5 text-[10px] font-bold text-emerald-700 border border-emerald-200">
              Live Sync Preview
            </span>
          </div>

          <div className="divide-y divide-slate-100 rounded-xl border border-slate-200 overflow-hidden text-xs">
            {configuredFields.map((label) => {
              const lower = label.toLowerCase();
              const val = capturedFacts[lower]
                || (lower.includes('name') && capturedFacts.name)
                || (lower.includes('phone') && capturedFacts.phone)
                || (lower.includes('product') && capturedFacts.product)
                || (lower.includes('size') && capturedFacts.size)
                || (lower.includes('pin') && capturedFacts.pincode)
                || (lower.includes('addr') && capturedFacts.address)
                || '';
              return (
                <div key={label} className="flex items-center justify-between gap-3 px-3 py-2 bg-white">
                  <span className="font-semibold text-slate-600">{label}</span>
                  {val ? (
                    <span className="rounded-md bg-emerald-50 px-2 py-0.5 font-bold text-emerald-800">{val}</span>
                  ) : (
                    <span className="text-slate-400 italic">Waiting in chat…</span>
                  )}
                </div>
              );
            })}
          </div>
          <p className="text-[11px] text-slate-500 flex items-center gap-1.5">
            <MessageSquare className="h-3.5 w-3.5 text-violet-500" />
            Tip: Click the buyer details test pill in Fake DM to watch every field fill automatically.
          </p>
        </section>

        <button
          type="button"
          onClick={() => onActivateTemplate(effectiveTemplate)}
          className="flex w-full items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-violet-600 to-indigo-600 px-5 py-4 text-sm font-extrabold text-white shadow-lg shadow-violet-200 hover:from-violet-700 hover:to-indigo-700 transition"
        >
          <Rocket className="h-4 w-4" /> Activate This on My Real Instagram →
        </button>
      </div>
    </div>
  );
};
