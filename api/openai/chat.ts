import {DM_AI_MODEL,resolveOpenAiModel,chatModelParams,customerAwareBusinessPrompt,previewBusinessPrompt} from '../../supabase/functions/instagram-live-webhook/openaiConfig.js';
import {scanCustomerFacts} from '../../supabase/functions/instagram-live-webhook/customerFacts.js';
import { createClient } from '@supabase/supabase-js';
import { authenticatedWorkspace, SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY } from '../../src/server/supabaseConfig.js';
import { loadCatalog, loadWorkspaceCatalogs, generateCatalogReply, safeImageUrl, catalogMessage } from '../../supabase/functions/instagram-live-webhook/catalogRuntime.js';
import { typedFetch as httpFetch } from '../../src/server/typedFetch.js';
import { enforceRateLimit, resolveAiIdentity } from '../_auth.js';
import { simulateSandboxInteraction } from '../../src/server/sandboxSimulator.js';
const OPENAI_API_KEY = String(process.env.OPENAI_API_KEY || '').trim();
const getOpenAiModel = () => resolveOpenAiModel();
function cleanHistory(value: any): Array<{ role: 'user' | 'assistant'; content: string }> {
  if (!Array.isArray(value)) return [];

  return value
    .slice(-20)
    .map((item: any) => {
      const role =
        item?.role === 'assistant' || item?.sender === 'ai' || item?.sender === 'assistant'
          ? 'assistant'
          : 'user';
      const content = String(item?.content ?? item?.text ?? '').trim().slice(0, 4000);
      return content ? { role, content } : null;
    })
    .filter(Boolean) as Array<{ role: 'user' | 'assistant'; content: string }>;
}

function maxTokensForLength(length: unknown): number {
  const normalized = String(length || '').toLowerCase();
  if (normalized === 'long') return 320;
  if (normalized === 'medium') return 180;
  return 90;
}

export default async function handler(req: any, res: any) {
  const isHealthCheck = req.method === 'GET' && String(req.query?.check || '') === '1';
  if (req.method !== 'POST' && !isHealthCheck) {
    res.setHeader('Allow', 'GET, POST');
    return res.status(405).json({ ok: false, error: 'Method Not Allowed' });
  }

  const identity = await resolveAiIdentity(req, true);
  if (!identity) {
    return res.status(401).json({
      ok: false,
      error: 'Authentication or a valid connected Instagram workspace is required.',
    });
  }

  const rate = enforceRateLimit(identity.key + ':openai-chat', isHealthCheck ? 20 : 30, 60_000);
  if (!rate.allowed) {
    res.setHeader('Retry-After', String(rate.retryAfter));
    return res.status(429).json({ ok: false, error: 'Too many AI requests. Please try again shortly.' });
  }

  if (isHealthCheck) {
    return res.status(200).json({
      ok: true,
      model: getOpenAiModel(),
      endpoint: '/api/openai/chat',
    });
  }

  if (req.body?.previewMode === 'instagram_sandbox') {
    const sandboxDaily = enforceRateLimit(identity.key + ':sandbox-daily', 30, 86_400_000);
    if (!sandboxDaily.allowed) {
      res.setHeader('Retry-After', String(sandboxDaily.retryAfter));
      return res.status(429).json({
        ok: false,
        error: 'Daily sandbox preview limit (30/day) reached. Upgrade or resume tomorrow.',
      });
    }

    const eventType = String(req.body?.eventType || 'dm');
    if (!['comment', 'story_reply', 'dm'].includes(eventType)) {
      return res.status(400).json({ ok: false, error: 'Unsupported sandbox event type.' });
    }

    const image = String(req.body?.image || '');
    const images = Array.isArray(req.body?.images) ? req.body.images.map(String) : (image ? [image] : []);
    if (images.length > 5 || images.some((url: string) => !safeImageUrl(url, true))) {
      return res.status(400).json({ ok: false, error: 'Choose up to five secure JPG, PNG or WebP images.' });
    }

    const input = String(req.body?.text || '').trim().slice(0, 6000);
    if (!input && !images.length) {
      return res.status(400).json({ ok: false, error: 'Enter a message, comment, or product photo to test.' });
    }

    let workspaceCatalog = null;
    let catalogWarning = '';
    try {
      const workspace = await authenticatedWorkspace(req).catch(() => null);
      if (workspace?.id && req.headers?.authorization) {
        const client = createClient(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY, {
          global: { headers: { Authorization: String(req.headers.authorization) } },
          auth: { persistSession: false, autoRefreshToken: false },
        });
        const catalogId = String(req.body?.catalogId || '').trim();
        if (catalogId && catalogId !== 'sandbox_demo_catalog') {
          try {
            workspaceCatalog = await loadCatalog(client, workspace.id, catalogId);
          } catch (err: any) {
            catalogWarning = err?.message || 'Selected catalog could not be loaded; using demo catalog.';
          }
        } else if (req.body?.useWorkspaceCatalog === true) {
          workspaceCatalog = await loadWorkspaceCatalogs(client, workspace.id).catch(() => null);
        }
      }
    } catch {
      // Guest or missing Supabase token falls back cleanly to demo catalog
    }

    const sandboxResult = await simulateSandboxInteraction({
      openAiKey: OPENAI_API_KEY,
      eventType: eventType as 'comment' | 'story_reply' | 'dm',
      text: input,
      images,
      history: cleanHistory(req.body?.history),
      postId: String(req.body?.postId || ''),
      postTitle: String(req.body?.postTitle || ''),
      postCaption: String(req.body?.postCaption || ''),
      postPrice: String(req.body?.postPrice || ''),
      template: req.body?.template && typeof req.body.template === 'object' ? req.body.template : undefined,
      systemInstruction: req.body?.systemInstruction ? String(req.body.systemInstruction) : undefined,
      businessInstructions: req.body?.businessInstructions ? String(req.body.businessInstructions) : undefined,
      tone: req.body?.tone ? String(req.body.tone) : undefined,
      language: req.body?.language ? String(req.body.language) : undefined,
      assistantName: req.body?.assistantName ? String(req.body.assistantName) : undefined,
      customerUsername: req.body?.customerUsername ? String(req.body.customerUsername) : undefined,
      captureFields: Array.isArray(req.body?.captureFields) ? req.body.captureFields.map(String) : undefined,
      workspaceCatalog,
      catalogWarning,
      fetcher: httpFetch,
    });

    return res.status(200).json(sandboxResult);
  }

  if (!OPENAI_API_KEY) {
    return res.status(503).json({
      ok: false,
      error: 'OPENAI_API_KEY is not configured in Vercel.',
      code: 'OPENAI_KEY_MISSING',
    });
  }

  if(req.body?.previewMode==='catalog') {
    try {
      const workspace=await authenticatedWorkspace(req);
      if(!workspace)return res.status(401).json({ok:false,error:'Sign in before testing product replies.'});
      const image=String(req.body?.image||'');
      const images=Array.isArray(req.body?.images)?req.body.images.map(String):(image?[image]:[]);
      if(images.length>5||images.some((url:string)=>!safeImageUrl(url,true)))return res.status(400).json({ok:false,error:'Choose up to five secure JPG, PNG or WebP images.'});
      if(image&&!safeImageUrl(image,true))return res.status(400).json({ok:false,error:'Choose a JPG, PNG or WebP image up to 2 MB.'});
      const input=String(req.body?.text||'').trim().slice(0,6000);
      if(!input&&!images.length)return res.status(400).json({ok:false,error:'Enter a message or choose a product image.'});
      const client=createClient(SUPABASE_URL,SUPABASE_PUBLISHABLE_KEY,{global:{headers:{Authorization:String(req.headers.authorization)}},auth:{persistSession:false,autoRefreshToken:false}});
      let catalog=null,warning='';
      if(req.body?.catalogId){try{catalog=await loadCatalog(client,workspace.id,String(req.body.catalogId));}catch(error:any){warning=error?.message||'Catalog could not be loaded.';}}
      const previewHistory=cleanHistory(req.body.history);
      const sources=[...previewHistory.filter(m=>m.role==='user').map((m,i)=>({id:'preview-'+i,text:m.content,timestamp:new Date(i).toISOString()})),{id:'preview-current',text:input,timestamp:new Date().toISOString()}];
      const scanned=await scanCustomerFacts({key:OPENAI_API_KEY,sources,history:previewHistory,fetcher:httpFetch});
      const systemPrompt=previewBusinessPrompt({
        systemInstruction:req.body.systemInstruction,
        businessInstructions:req.body.businessInstructions,
        customerUsername:req.body.customerUsername || req.body.senderUsername,
        tone:req.body.tone, language:req.body.language, assistantName:req.body.assistantName,
      });
      const result=await generateCatalogReply({
        customerFacts:scanned,key:OPENAI_API_KEY,model:getOpenAiModel(),systemPrompt,
        history:previewHistory,text:input,images,postId:String(req.body?.postId||'').slice(0,200),
        catalog,catalogWarning:warning,timeoutMs:12000,maxTokens:250,fetcher:httpFetch,
        followStatus:null, // Preview request fields cannot establish Instagram verification.
      });
      return res.status(200).json({ok:true,previewOnly:true,reply:result.handoff?'A human handoff would be requested.':result.text,catalog:result.catalog?{id:result.catalog.id,name:result.catalog.name,elements:result.catalog.elements,page:result.catalog.page,pages:result.catalog.pages,delivery_style:result.catalog.delivery_style,message_text:catalogMessage(result.catalog)}:null,warning:result.warning||warning,handoff:Boolean(result.handoff)});
    }catch(error:any){return res.status(error.status||503).json({ok:false,error:'AI preview could not be completed. Please retry.'});}
  }

  const input = String(req.body?.text || '').trim();
  if (!input) {
    return res.status(400).json({ ok: false, error: 'Message text is required.' });
  }

  let systemInstruction: string;
  try {systemInstruction = customerAwareBusinessPrompt(
    req.body?.systemInstruction ||
      'You are a helpful Instagram DM assistant. Reply naturally, briefly, and only about the business.',
    req.body?.customerUsername || req.body?.senderUsername || ''
  );}catch(error:any){return res.status(400).json({ok:false,error:error.message});}

  const language = String(req.body?.language || 'Auto Detect');
  const personality = String(req.body?.personality || 'Friendly');
  const assistantName = String(req.body?.assistantName || 'Sales Assistant');

  const systemContent = [
    systemInstruction,
    `Assistant name: ${assistantName}.`,
    `Tone/personality: ${personality}.`,
    language !== 'Auto Detect'
      ? `Reply in ${language} unless the user explicitly asks for another language.`
      : 'Automatically reply in the language used by the customer.',
    'This is an Instagram DM conversation. Keep the answer concise, natural, helpful, and suitable for chat.',
  ].join('\n');

  const history = cleanHistory(req.body?.history);
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 20000);

  try {
    const openaiResponse = await httpFetch('https://api.openai.com/v1/chat/completions', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${OPENAI_API_KEY}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        ...chatModelParams(maxTokensForLength(req.body?.maxReplyLength), getOpenAiModel()),
        messages: [
          { role: 'system', content: systemContent },
          ...history,
          { role: 'user', content: input.slice(0, 6000) },
        ],
      }),
      signal: controller.signal,
    });

    const payload = await openaiResponse.json().catch(() => null);

    if (!openaiResponse.ok) {
      console.error('[OPENAI_CHAT_ERROR]', openaiResponse.status, payload?.error || payload);
      return res.status(openaiResponse.status).json({
        ok: false,
        error: payload?.error?.message || 'OpenAI request failed.',
        code: payload?.error?.code || 'OPENAI_REQUEST_FAILED',
      });
    }

    const reply = String(payload?.choices?.[0]?.message?.content || '').trim();
    if (!reply) {
      return res.status(502).json({
        ok: false,
        error: `${getOpenAiModel()} returned an empty response.`,
      });
    }

    return res.status(200).json({
      ok: true,
      model: payload?.model || getOpenAiModel(),
      reply,
      usage: payload?.usage
        ? {
            prompt_tokens: payload.usage.prompt_tokens,
            completion_tokens: payload.usage.completion_tokens,
            total_tokens: payload.usage.total_tokens,
          }
        : undefined,
    });
  } catch (err: any) {
    console.error('[OPENAI_CHAT_FATAL]', err);
    return res.status(500).json({
      ok: false,
      error:
        err?.name === 'AbortError'
          ? 'OpenAI request timed out. Please try again.'
          : err?.message || 'OpenAI request failed.',
    });
  } finally {
    clearTimeout(timeout);
  }
}
