import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { transformSync } from 'esbuild';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';

// Exercise the actual load effect and both request handlers without loading
// browser-only modules, opening a workspace or contacting a live endpoint.
const source = readFileSync('src/components/Automations/AutomationBuilder.tsx', 'utf8');
const boundary = source.indexOf('return <div id="automation-builder-dialog"');
assert.ok(boundary > 0);
const { code } = transformSync(source.slice(0, boundary) + `
  capture({aiPrompt,tone,language,handoff,fallback,setAiPrompt,setTone,setLanguage,
    setHandoff,setFallback,setTestInput,setType,setName,save,testAI});
  return null;
};`, { loader: 'tsx', format: 'cjs', supported: { 'dynamic-import': false } });

const prompt = 'You are a clothing store assistant.';
const suffix = (language = 'Hindi') =>
  `\nTone: Professional. Language: ${language}. Human handoff: disabled.`;

function builder(instruction?: string, fallback = 'Try again') {
  const editingAutomation = instruction === undefined ? null : {
    id: 'existing', name: 'Shop', trigger_type: 'dm_ai_conversation', trigger_config: {},
    actions: [{ type: 'ai_chatbot', ai_system_instruction: instruction },
      { type: 'send_dm', message_text: fallback }],
  };
  const writes: any[] = [], requests: any[] = [];
  const app = {
    workspaceId: 'test-workspace', isBuilderOpen: true, editingAutomation,
    automations: editingAutomation ? [editingAutomation] : [],
    setIsBuilderOpen() {}, createAutomation: (data: any) => writes.push(data),
    updateAutomation: (id: string, data: any) => writes.push(data),
  };
  let form: any;
  const modules: Record<string, any> = {
    react: { ...React, useEffect(effect: () => void) {
      // Run mount effects once during the server renderer's initial render.
      const mounted = React.useRef(false);
      if (!mounted.current) { mounted.current = true; effect(); }
    }},
    '../../context/AppContext': { useApp: () => app },
    '../../lib/catalogs': { useCatalogs: () => ({}) },
    '../../lib/supabase': { auth: { currentUser: { getIdToken: () => 'mock' } } },
    '../../../supabase/functions/instagram-live-webhook/openaiConfig': { MAX_BUSINESS_PROMPT_CHARS: 180000 },
  };
  const out: any = {};
  const fetch = async (url: string, init: RequestInit) => {
    requests.push({ url, ...init, body: JSON.parse(String(init.body)) });
    return { ok: true, json: async () => ({ ok: true, reply: 'OK' }) };
  };
  const load = new Function('require','module','capture','fetch','sessionStorage','document',code);
  load((id: string) => modules[id] ?? {}, out, (state: any) => { form = state; }, fetch,
    { getItem: () => null }, { getElementById: () => null, addEventListener() {} });

  // Keep React's state across edits by replaying the edit sequence on render.
  const edits: any[] = [];
  function render(edit?: any) {
    if (edit) edits.push(edit);
    function Harness() {
      const index = React.useRef(-1);
      out.exports.AutomationBuilder();
      if (index.current >= 0 && index.current < edits.length) {
        for (const [key, value] of Object.entries(edits[index.current])) form[key](value);
      }
      index.current++;
      return null;
    }
    renderToStaticMarkup(<Harness />);
    return form;
  }
  return {
    render, writes, requests,
    async save() {
      await render().save('paused');
      const [ai, dm] = writes.at(-1).actions;
      return { instruction: ai.ai_system_instruction, fallback: dm.message_text };
    },
    async preview() {
      await render({ setTestInput: 'Hello' }).testAI();
      return requests.at(-1).body.systemInstruction;
    },
  };
}

const settings = { setTone: 'Professional', setLanguage: 'Hindi', setHandoff: false };
test('D3-T01–04,09 create, reopen, change language and resave five times', async () => {
  const b = builder();
  b.render({ setType: 'dm_ai_conversation', setName: 'Shop', setAiPrompt: prompt, ...settings });
  const first = await b.save();
  assert.equal(first.instruction, prompt + suffix());
  const reopened = builder(first.instruction);
  const { aiPrompt, tone, language, handoff } = reopened.render();
  assert.deepEqual([aiPrompt,tone,language,handoff], [prompt,'Professional','Hindi',false]);
  reopened.render({ setLanguage: 'English' });
  let result = await reopened.save();
  for (let i = 0; i < 5; i++) {
    assert.equal(result.instruction, prompt + suffix('English'));
    result = await builder(result.instruction).save();
  }
  assert.equal(result.instruction, prompt + suffix('English'));
});

test('D3-T05 untouched generic prompt', async () => {
  const b = builder();
  b.render({ setType: 'dm_ai_conversation', setName: 'Shop' });
  assert.equal((await b.save()).instruction, 'You are a helpful Instagram assistant. Answer naturally, briefly and only about the business.\nTone: Friendly. Language: Auto detect. Human handoff: enabled.');
});

test('D3-T06–08 multilingual legacy text, pricing, buttons and fallback', async () => {
  const text = '  नमस्ते! Buy now ₹499.\n' + suffix() + '\nButton: Order karo\nTone: Professional. Language: Hindi. Human handoff: ask first.  ';
  const b = builder(text);
  assert.equal(b.render().aiPrompt, text);
  b.render(settings);
  const saved = await b.save();
  assert.equal(saved.instruction, text + suffix());
  const edit = builder(saved.instruction);
  edit.render({ setFallback: 'Team will call' });
  assert.deepEqual(await edit.save(), { ...saved, fallback: 'Team will call' });
});

test('Legacy repeated settings collapse to the last selection', async () => {
  const b = builder(prompt + suffix('English') + suffix());
  assert.equal(b.render().aiPrompt, prompt);
  assert.equal((await b.save()).instruction, prompt + suffix());
});

test('D3-T10–16 preview reflects unsaved changes and matches save without writing', async () => {
  const b = builder(prompt);
  b.render(settings);
  for (let i = 0; i < 5; i++) assert.equal(await b.preview(), prompt + suffix());
  assert.equal(b.render().aiPrompt, prompt);
  b.render({ setLanguage: 'English' });
  const preview = await b.preview();
  assert.equal(preview, prompt + suffix('English'));
  assert.equal(b.writes.length, 0);
  const req = b.requests.at(-1);
  assert.equal(req.url, '/api/openai/chat');
  assert.equal(req.credentials, 'same-origin');
  assert.equal(req.headers['X-Autoreply-Workspace'], 'test-workspace');
  assert.equal(req.headers.Authorization, 'Bearer mock');
  assert.equal((await b.save()).instruction, preview);
});

test('Replace pasted settings, preserve literal lines and round-trip all supported options', async () => {
  for (const tone of ['Friendly', 'Professional', 'Sales Expert', 'Customer Support']) {
    for (const language of ['Auto detect', 'English', 'Hindi', 'Hinglish']) {
      for (const handoff of [true, false]) {
        const b = builder(prompt);
        b.render({ setAiPrompt: prompt + suffix(), setTone: tone, setLanguage: language, setHandoff: handoff });
        const { instruction } = await b.save();
        const saved = builder(instruction).render();
        assert.deepEqual([saved.aiPrompt, saved.tone, saved.language, saved.handoff], [prompt, tone, language, handoff]);
      }
    }
  }
  for (const literal of [suffix(), prompt + suffix() + '\n', prompt + suffix() + ' Ask for Mina.']) {
    const b = builder(literal);
    assert.equal(b.render().aiPrompt, literal);
    assert.equal(builder((await b.save()).instruction).render().aiPrompt, literal);
  }
});
