import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import {
  evaluateCommentTrigger,
  evaluateStoryTrigger,
  extractSandboxFactsDeterministic,
  generateSimulatedSandboxReply,
  simulateSandboxInteraction,
  buildSandboxRuntimeCatalog,
} from '../src/server/sandboxSimulator.js';
import { adminOperationMethods } from '../src/server/adminOperations.js';

const root = path.resolve(import.meta.dirname, '..');

function collectApiFunctions(dir: string): string[] {
  const results: string[] = [];
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      results.push(...collectApiFunctions(full));
    } else if (entry.isFile() && /\.(ts|js|mjs)$/.test(entry.name) && !entry.name.startsWith('_')) {
      results.push(full);
    }
  }
  return results;
}

let checks = 0;

// 1. Vercel Hobby 12-function cap verification
{
  const apiFiles = collectApiFunctions(path.join(root, 'api'));
  assert.ok(apiFiles.length <= 12, `Expected <= 12 serverless functions under api/, found ${apiFiles.length}: ${apiFiles.join(', ')}`);
  checks++;
}

// 2. Migration schema, scopes, 5 seeded templates, and clone RPC delegation check
{
  const sql = readFileSync(path.join(root, 'supabase/migrations/20261212000000_autoreply_templates.sql'), 'utf8');
  assert.ok(sql.includes('create table if not exists public.autoreply_templates'));
  for (const scope of ["'system'", "'client_custom'", "'workspace'"]) {
    assert.ok(sql.includes(scope), `Migration must include scope ${scope}`);
  }
  for (const seedId of ['tpl_d2c_sales_agent', 'tpl_comment_to_dm', 'tpl_cod_collector', 'tpl_custom_gifts', 'tpl_story_lead_magnet']) {
    assert.ok(sql.includes(seedId), `Migration must seed system template ${seedId}`);
  }
  assert.ok(sql.includes('create or replace function public.autoreply_clone_template_to_automation'));
  assert.ok(sql.includes('public.autoreply_save_automation(p_user_id, v_payload)'));
  checks++;
}

// 3. Admin template operation methods & automations API admin gate check
{
  for (const op of ['admin-templates', 'admin-save-template', 'admin-assign-template', 'admin-delete-template']) {
    assert.ok(op in adminOperationMethods, `Missing admin operation method ${op}`);
  }
  const autoApi = readFileSync(path.join(root, 'api/automations.ts'), 'utf8');
  assert.ok(autoApi.includes("actionName === 'assign-client-template'"));
  assert.ok(autoApi.includes('isConfiguredAdmin(actor)'));
  checks++;
}

// 4. Sandbox comment trigger matching (matched & ignored)
{
  const commentTpl = {
    id: 'tpl_comment_to_dm',
    trigger_type: 'comment',
    trigger_config: {
      all_or_keywords: 'keywords',
      keywords: ['PRICE', 'LINK', 'PP'],
      smart_matching: true,
      public_comment_replies: ['Sent you a DM with the product link!'],
      dm_handoff_text: 'Hey! Grab flat 10% OFF via UPI code INSTA10!',
    },
  };

  const matchRes = evaluateCommentTrigger(commentTpl, 'PP please bro');
  assert.equal(matchRes.matched, true);
  assert.equal(matchRes.matchedKeyword, 'PP');
  assert.equal(matchRes.publicCommentReply, 'Sent you a DM with the product link!');

  const missRes = evaluateCommentTrigger(commentTpl, 'Nice reel fire emoji');
  assert.equal(missRes.matched, false);
  checks++;
}

// 5. Sandbox Story reply trigger evaluation
{
  const storyTpl = {
    id: 'tpl_story_leads',
    trigger_type: 'story_reply',
    trigger_config: {
      all_or_keywords: 'keywords',
      keywords: ['VIP', 'OFFER'],
      smart_matching: false,
      dm_handoff_text: 'Use code STORY15 for 15% off today!',
    },
  };
  const okStory = evaluateStoryTrigger(storyTpl, 'VIP code');
  assert.equal(okStory.matched, true);
  assert.ok(okStory.dmHandoffText.includes('STORY15'));

  const skipStory = evaluateStoryTrigger(storyTpl, 'Hello');
  assert.equal(skipStory.matched, false);
  checks++;
}

// 6. Simulated DM + Vision + Facts extraction fallback when OPENAI_API_KEY is missing
{
  const sim = await simulateSandboxInteraction({
    openAiKey: '',
    eventType: 'dm',
    text: 'Mera naam Ananya Verma hai, phone 9876543210, size M, pincode 400001 book karna hai',
    history: [],
    template: {
      id: 'tpl_cod_collector',
      trigger_type: 'dm_ai_conversation',
      ai_config: {
        system_prompt: 'Collect COD order details in Hinglish.',
        business_instructions: 'COD available pan-India',
        catalog_matching: true,
      },
      data_capture_config: {
        enabled: true,
        fields: ['Name', 'Phone', 'Size/Variant', 'Pincode'],
      },
    },
  });

  assert.equal(sim.ok, true);
  assert.equal(sim.simulatedFallback, true);
  assert.ok(sim.fallbackNotice?.includes('Simulated Preview'));
  assert.equal(sim.scannedFacts?.phone, '9876543210');
  assert.equal(sim.scannedFacts?.pincode, '400001');
  assert.equal(sim.scannedFacts?.size, 'M');
  assert.ok(typeof sim.reply === 'string' && sim.reply.length > 10);
  checks++;
}

// 7. Simulated Vision image query fallback without OpenAI key (no 500 throw)
{
  const catalog = buildSandboxRuntimeCatalog(null, null);
  const visionSim = generateSimulatedSandboxReply({
    text: 'Yeh kurti milegi kya?',
    images: ['data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg=='],
    template: { id: 'tpl_d2c_sales_agent' },
    catalog,
    capturedFacts: extractSandboxFactsDeterministic('Yeh kurti milegi?', [], ['Name', 'Phone'], catalog),
    configuredFields: ['Name', 'Phone'],
    language: 'Hinglish',
    tone: 'Sales Expert',
  });
  assert.ok(visionSim.matchedProduct?.name.includes('Kurti'));
  assert.ok(visionSim.reply.includes('Kurti'));
  checks++;
}

console.log(`Template & Fake Instagram Sandbox checks passed (${checks})`);
