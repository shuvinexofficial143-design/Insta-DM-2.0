import {businessPrompt} from '../supabase/functions/instagram-live-webhook/openaiConfig.js';
import { typedFetch as httpFetch } from '../src/server/typedFetch.js';
import { guestStoreHeaders } from '../src/server/guestStoreAuth.js';
import { SUPABASE_URL, authenticatedWorkspace, UpstreamError, authenticatedUser } from '../src/server/supabaseConfig.js';
import {getAdminSupportSession} from '../src/server/adminSupport.js';
import {runAdminOperation, AdminOperationError} from '../src/server/adminOperations.js';
import {isConfiguredAdmin, synchronizeAdminPolicy} from '../src/server/adminPolicy.js';

const GUEST_COOKIE = 'autoreply_guest_workspace';

function getCookie(req: any, name: string): string {
  const raw = String(req?.headers?.cookie || '');
  for (const part of raw.split(';')) {
    const idx = part.indexOf('=');
    if (idx < 0) continue;
    if (part.slice(0, idx).trim() !== name) continue;
    const value = part.slice(idx + 1).trim();
    try {
      return decodeURIComponent(value);
    } catch {
      return value;
    }
  }
  return '';
}

function isWorkspaceId(value: string): boolean {
  return /^guest_[a-f0-9-]{16,}$/i.test(value) ||
    /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(value);
}

async function callStore(body: Record<string, unknown>, authorization: string, timeoutMs = 18000) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const response = await httpFetch(
      `${SUPABASE_URL}/functions/v1/instagram-account-store`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', ...guestStoreHeaders(), ...(authorization ? {Authorization:authorization} : {}) },
        body: JSON.stringify(body),
        signal: controller.signal,
      }
    );
    const payload = await response.json().catch(() => null);
    return { response, payload };
  } finally {
    clearTimeout(timer);
  }
}

export default async function handler(req: any, res: any) {
  try {
    const authenticatedUid = (await authenticatedWorkspace(req))?.id || "";
    if (req.headers?.authorization && !authenticatedUid) return res.status(401).json({ ok: false, error: "Your login session expired. Please sign in again." });
    const workspaceId = authenticatedUid || getCookie(req, GUEST_COOKIE);

    if (!isWorkspaceId(workspaceId)) {
      return res.status(401).json({
        ok: false,
        error: 'Your workspace session is unavailable. Sign in again and retry.',
      });
    }

    // The real customer's Automation page keeps its normal API. Support writes
    // use the existing audited administrator RPC, never customer credentials.
    const support=await getAdminSupportSession(req);
    if(support){
      const actor=await authenticatedUser(req);
      if(!actor)return res.status(401).json({ok:false,error:'Admin sign-in required.'});
      const operate=(action:string,body:any={})=>runAdminOperation({
        ...req,query:{action,workspaceId},body:{workspaceId,...body}
      },actor);
      if(req.method==='GET'){
        const data=await operate('admin-workspace');
        return res.status(200).json({ok:true,automations:data.automations||[]});
      }
      if(req.method==='POST'){
        const automation=req.body?.automation;
        if(!automation || JSON.stringify(automation).length>100000)return res.status(400).json({ok:false,error:'Invalid automation.'});
        await operate('admin-automation-save',{automation,overrideLimit:false});
        return res.status(200).json({ok:true,automation});
      }
      if(req.method==='PATCH'){
        const automationId=String(req.body?.automationId||''),status=String(req.body?.status||'');
        await operate('admin-automation-status',{automationId,status});
        return res.status(200).json({ok:true,automationId,status});
      }
      if(req.method==='DELETE'){
        const automationId=String(req.query?.id||req.body?.automationId||'');
        await operate('admin-automation-delete',{automationId});
        return res.status(200).json({ok:true,automationId});
      }
      return res.status(405).json({ok:false,error:'Method Not Allowed'});
    }

    if (req.method === 'GET') {
      const actionName = String(req.query?.action || '');
      if (actionName === 'templates') {
        const { response, payload } = await callStore({
          action: 'list_templates',
          workspaceId,
        }, String(req.headers?.authorization || ''));

        if (!response.ok || !payload?.ok) {
          return res.status(response.status >= 400 ? response.status : 500).json({
            ok: false,
            error: payload?.error || 'Templates could not be loaded.',
          });
        }
        res.setHeader('Cache-Control', 'private, no-store');
        return res.status(200).json({
          ok: true,
          templates: Array.isArray(payload?.templates) ? payload.templates : [],
        });
      }

      const { response, payload } = await callStore({
        action: 'list_automations',
        workspaceId,
      }, String(req.headers?.authorization || ''));

      if (!response.ok || !payload?.ok) {
        return res.status(response.status >= 400 ? response.status : 500).json({
          ok: false,
          error: payload?.error || 'Automations could not be loaded.',
        });
      }

      res.setHeader('Cache-Control', 'private, no-store');
      return res.status(200).json({
        ok: true,
        automations: Array.isArray(payload?.automations) ? payload.automations : [],
      });
    }

    if (req.method === 'PATCH') {
      const automationId=String(req.body?.automationId || ''), status=String(req.body?.status || '');
      if (!/^auto_[a-zA-Z0-9_-]{4,}$/.test(automationId) || !['active','paused'].includes(status))
        return res.status(400).json({ok:false,error:'Invalid automation status change.'});
      const {response,payload}=await callStore({action:'set_automation_status',workspaceId,automationId,status},String(req.headers?.authorization || ''));
      return res.status(response.status).json(payload || {ok:false,error:'Could not save automation status.'});
    }

    if (req.method === 'POST') {
      const actionName = String(req.query?.action || req.body?.action || '');
      if (actionName === 'create-template' || actionName === 'update-template') {
        const tpl = req.body?.template || req.body;
        if (!tpl || typeof tpl !== 'object') {
          return res.status(400).json({ ok: false, error: 'Template data is required.' });
        }
        const sysPrompt = tpl?.ai_config?.system_prompt;
        if (sysPrompt) {
          try { businessPrompt(sysPrompt); } catch (error: any) { return res.status(400).json({ ok: false, error: error.message }); }
        }
        const { response, payload } = await callStore({
          action: 'save_template',
          workspaceId,
          template: tpl,
        }, String(req.headers?.authorization || ''));
        return res.status(response.status >= 400 ? response.status : 200).json(payload || { ok: false, error: 'Template could not be saved.' });
      }

      if (actionName === 'clone-template') {
        const { response, payload } = await callStore({
          action: 'clone_template',
          workspaceId,
          templateId: req.body?.templateId,
          catalogId: req.body?.catalogId,
          name: req.body?.name,
          postScope: req.body?.postScope,
          selectedMedia: req.body?.selectedMedia,
          activate: req.body?.activate,
        }, String(req.headers?.authorization || ''));
        return res.status(response.status >= 400 ? response.status : 200).json(payload || { ok: false, error: 'Template could not be activated.' });
      }

      if (actionName === 'assign-client-template') {
        const actor = await authenticatedUser(req);
        if (!actor) return res.status(401).json({ ok: false, error: 'Admin sign-in required.' });
        if (!isConfiguredAdmin(actor)) return res.status(403).json({ ok: false, error: 'Administrator access required.' });
        await synchronizeAdminPolicy();
        try {
          const assigned = await runAdminOperation({
            ...req,
            query: { action: 'admin-assign-template' },
            body: req.body,
          }, actor);
          return res.status(200).json(assigned);
        } catch (err: any) {
          const status = err instanceof AdminOperationError ? err.status : 400;
          return res.status(status).json({ ok: false, error: err?.message || 'Could not assign template.' });
        }
      }

      const automation = req.body?.automation;
      if (!automation || typeof automation !== 'object') {
        return res.status(400).json({ ok: false, error: 'Automation data is required.' });
      }
      for(const action of automation.actions||[]){if(action.type==='ai_chatbot'){try{businessPrompt(action.ai_system_instruction);}catch(error:any){return res.status(400).json({ok:false,error:error.message});}}}
      // Reject malformed automation data before saving.
      // The Edge store still enforces the authoritative plan limits.
      const automationId = String(automation.id || '');
      const automationName = String(automation.name || '').trim();
      if (!/^auto_[a-zA-Z0-9_-]{4,}$/.test(automationId) ||
          !automationName ||
          !String(automation.trigger_type || '').trim() ||
          !Array.isArray(automation.actions)) {
        return res.status(400).json({ ok: false, error: 'Automation data is incomplete.' });
      }
      if (JSON.stringify(automation).length > 100000) {
        return res.status(413).json({ ok: false, error: 'Automation is too large.' });
      }

      // Sheets integration is optional; saving an AI automation must not provision a sheet.

      const { response, payload } = await callStore({
        action: 'save_automation',
        workspaceId,
        automation,
      }, String(req.headers?.authorization || ''));

      if (!response.ok || !payload?.ok) {
        return res.status(response.status >= 400 ? response.status : 500).json({
          ok: false,
          code: payload?.code || '',
          error: payload?.error || 'Automation could not be saved.',
        });
      }

      return res.status(200).json({
        ok: true,
        automation: payload?.automation || automation,
        pausedAutomationIds: Array.isArray(payload?.pausedAutomationIds)
          ? payload.pausedAutomationIds
          : [],
      });
    }

    if (req.method === 'DELETE') {
      const actionName = String(req.query?.action || req.body?.action || '');
      if (actionName === 'delete-template') {
        const templateId = String(req.query?.id || req.body?.templateId || '').trim();
        if (!templateId) {
          return res.status(400).json({ ok: false, error: 'Template id is required.' });
        }
        const { response, payload } = await callStore({
          action: 'delete_template',
          workspaceId,
          templateId,
        }, String(req.headers?.authorization || ''));
        return res.status(response.status >= 400 ? response.status : 200).json(payload || { ok: false, error: 'Template could not be deleted.' });
      }

      const automationId = String(req.query?.id || req.body?.automationId || '').trim();
      if (!automationId) {
        return res.status(400).json({ ok: false, error: 'Automation id is required.' });
      }

      const { response, payload } = await callStore({
        action: 'delete_automation',
        workspaceId,
        automationId,
      }, String(req.headers?.authorization || ''));

      if (!response.ok || !payload?.ok) {
        return res.status(response.status >= 400 ? response.status : 500).json({
          ok: false,
          error: payload?.error || 'Automation could not be deleted.',
        });
      }

      return res.status(200).json({ ok: true, automationId });
    }

    res.setHeader('Allow', 'GET, POST, PATCH, DELETE');
    return res.status(405).json({ ok: false, error: 'Method Not Allowed' });
  } catch (err: any) {
    console.error('[AUTOMATIONS_API_FATAL]', err);
    return res.status(err instanceof UpstreamError ? 503 : err?.status || 500).json({
      ok: false,
      error:
        err?.name === 'AbortError'
          ? 'Automation request timed out. Please try again.'
          : err?.message || 'Automation request failed.',
    });
  }
}
