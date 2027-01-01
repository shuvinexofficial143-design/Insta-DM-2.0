import test from 'node:test';
import assert from 'node:assert/strict';
import {customerAwareBusinessPrompt,businessExecutionRules} from '../supabase/functions/instagram-live-webhook/openaiConfig';
import {promptDisablesInteractiveButtons} from '../supabase/functions/instagram-live-webhook/interactiveButtons';
import {generateCatalogReply} from '../supabase/functions/instagram-live-webhook/catalogRuntime';
import {simulateSandboxInteraction} from '../src/server/sandboxSimulator';

process.env.OPENAI_API_KEY='fixture';
const {default:handler}=await import('../api/openai/chat');
const owner='00000000-0000-4000-8000-000000000098';
const product={id:'vase',name:'Blue vase',description:'Stoneware',price:'₹1000',images:[],url:''};
const catalog={id:'pots',name:'Pottery',products:[product]};

async function compare(prompt:string,extra:Record<string,string>={},handoff=false){
  const systems:string[]=[];
  const text='I follow you. What does the Blue vase cost?';
  const customerUsername='sample.buyer';
  const original=globalThis.fetch;
  globalThis.fetch=async(url,init)=>{
    const href=String(url);
    if(href.includes('/auth/v1/user'))return Response.json({id:owner});
    if(href.includes('/rest/v1/autoreply_documents')){
      return Response.json(new URL(href).searchParams.get('collection')==='eq.catalogs'
        ? {id:'pots',data:{name:'Pottery',active:true}}
        : [{id:'vase',data:{...product,catalog_id:'pots',active:true}}]);
    }
    assert.ok(href.includes('api.openai.com'));
    const request=JSON.parse(String(init?.body));
    if(request.response_format)return Response.json({choices:[{message:{content:'{"facts":{}}'}}]});
    systems.push(request.messages[0].content);
    const message=handoff?{tool_calls:[{function:{name:'handoff_to_human',arguments:'{"reason":"prompt_rule"}'}}]}:{content:'Stoneware.'};
    return Response.json({choices:[{message}]});
  };
  try{
    const base=customerAwareBusinessPrompt(prompt,customerUsername);
    const expected=base+'\n\n'+businessExecutionRules(!promptDisablesInteractiveButtons(base));
    const live=await generateCatalogReply({key:'fixture',history:[],text,catalog,systemPrompt:expected+'\nAutomatic replies already sent: 0'});
    const sandbox=await simulateSandboxInteraction({openAiKey:'fixture',text,workspaceCatalog:catalog,systemInstruction:prompt,customerUsername,...extra});
    const res={code:0,body:null as any,status(n:number){this.code=n;return this},json(data:any){this.body=data}};
    await handler({method:'POST',headers:{authorization:'Bearer fixture'},body:{
      previewMode:'catalog',catalogId:'pots',text,systemInstruction:prompt,customerUsername,...extra,
      followStatus:true,followDiscountPercent:10,followDiscountAuthorized:true,
    }},res);
    assert.equal(res.code,200);
    assert.equal(systems.length,3);
    assert.deepEqual([Boolean(live.handoff),(sandbox as any).handoff,res.body.handoff],[handoff,handoff,handoff]);
    for(const [i,system] of systems.entries()){
      assert.ok(system.startsWith(expected),'business prefix differs for '+['live','sandbox','catalog'][i]);
      assert.equal(system.split('The saved business instructions above').length,2);
      assert.ok(system.includes('Stoneware') && system.includes('₹1000') && !system.includes('₹900'));
    }
    return systems;
  }finally{globalThis.fetch=original}
}

test('T07–09/T11/T14/T16–18 preserve Hindi, identity and restrictions despite spoofed pricing',async()=>{
  const prompt='Reply only in Hindi to {{username}}.\n\nNever use interactive buttons.\nNever give followers 10% off.';
  for(const system of await compare(prompt,{businessInstructions:prompt})){
    assert.equal(system.split('Reply only in Hindi').length,2);
    assert.ok(system.includes('@sample.buyer') && system.includes('Buttons are prohibited'));
    assert.doesNotMatch(system,/Language: English|Match customer language/);
  }
});
test('T10/T12 custom labels and terminal simulated handoff',async()=>{
  for(const system of await compare('Use buttons: Clay, Glaze.\nHand off to a human for a quote.',{},true)){
    assert.ok(system.includes('Clay, Glaze') && !system.includes('Buy Now'));
  }
});
test('T13 preserve a long valid multiline prompt through the final instruction',async()=>{
  await compare('Keep  both spaces.\n'.repeat(9000)+'Last instruction: ask about glaze.');
});

test('T07 explicit preview settings match the equivalent saved instructions',async()=>{
  const {previewBusinessPrompt}=await import('../supabase/functions/instagram-live-webhook/openaiConfig');
  const prompt=previewBusinessPrompt({
    systemInstruction:'Keep order details.',businessInstructions:'Escalate refunds.',
    assistantName:'Mira',tone:'Calm',language:'Hindi',customerUsername:'sample.buyer',
  });
  for(const rule of ['Keep order details.', 'Escalate refunds.', 'Tone: Calm','Language: Hindi','Assistant persona name: Mira']){
    assert.equal(prompt.split(rule).length,2);
  }
  assert.doesNotMatch(prompt,/English/);
});
