import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {stripTypeScriptTypes} from 'node:module';
import test from 'node:test';
import {runInNewContext} from 'node:vm';
import {generateCatalogReply} from '../supabase/functions/instagram-live-webhook/catalogRuntime.ts';

// Exercise the live call site without starting Deno. Stub only external services.
const source = readFileSync(new URL('../supabase/functions/instagram-live-webhook/index.ts', import.meta.url), 'utf8');
function section(start:string, end:string) {
  const from = source.indexOf(start);
  const to = source.indexOf(end, from);
  assert.ok(from >= 0 && to > from, 'Missing webhook boundary ' + start);
  return source.slice(from, to);
}
const script = stripTypeScriptTypes(`(async () => {
  ${section('async function getVerifiedFollowStatus(', '/** Prepare a customer attachment')}
  ${section('async function generateReply(', 'const typingConversations')}
  ${section('const turnWatch=dmTurn?', 'if(typeof generated === "string")')}
  return {generated, selectedCatalog, sendCatalog};
})()`);

async function reply(prompt:string, status:boolean|null, text='Price?') {
  let options:any;
  const result = await runInNewContext(script, {
    baseSystemPrompt:prompt, systemPrompt:'Priority Product: Photo Frame\n'+prompt, item:{senderId:'123',text},
    GRAPH_VERSION:'test', accessToken:'mock', AbortSignal,
    fetch:async()=>status===null ? Response.error() : Response.json({id:'123',is_user_follow_business:status}),
    dmTurn:null, openaiKey:'mock', model:'', history:[], isGreeting:text==='Hi',
    context:{}, scannedCustomerFacts:{facts:{}}, turnImages:[], catalogWarning:'',
    recentPhotoUrls:[], previousCustomerImages:[], aiTimeoutMs:()=>5000, sendCatalog:false,
    selectedCatalog:{id:'frames',name:'Frames',products:[1,2,3].map(i=>({
      id:String(i),name:'Frame '+i,price:'₹250',images:['https://example.test/'+i+'.jpg'],
      description:'Photo frame',collection_name:'Photo Frame',style_number:'Style '+i,url:''
    }))},
    generateCatalogReply:(input:any)=>{
      options=input;
      return generateCatalogReply({...input,onUsage:undefined,fetcher:async()=>{
        const message=text==='human agent' ? {tool_calls:[{function:{name:'handoff_to_human',
          arguments:JSON.stringify({reason:'customer_requested'})}}]} : {content:'Hello!'};
        return Response.json({choices:[{message}]});
      }});
    }
  });
  return {...result,options};
}

const negative='Do not give followers a 10% discount.';
for (const [id,prompt,status] of [
  ['D1-T01',negative,true],
  ['D1-T02','Never offer 10% discount even if the customer follows.',true],
  ['D1-T03','फॉलो करने पर 10% डिस्काउंट नहीं देना है।',true],
  ['D1-T04','Sell photo frames.',null],
  ['D1-T05',negative,null],
  ['D1-T06',negative,false],
  ['example','Example only: followers get 10% off.',true],
  ['conflict','Followers get 10% off. Never discount frames.',true],
  ['prompt alone','Give followers 10% off.',true]
] as const) {
  test(id+' preserves verification without authorizing a discount',async()=>{
    const {options,selectedCatalog,sendCatalog}=await reply(prompt,status);
    assert.equal(options.followStatus,status);
    assert.equal(options.followDiscountPercent,undefined);
    assert.equal(sendCatalog,true);
    assert.deepEqual([...selectedCatalog.products.map((p:any)=>p.price)],['₹250','₹250','₹250']);
  });
}

test('D1-T08 greeting returns the model response',async()=>{
  assert.equal((await reply(negative,true,'Hi')).generated,'Hello!');
});
test('D1-T09 human request preserves terminal handoff',async()=>{
  const result=await reply(negative,true,'human agent');
  assert.equal(result.generated.handoff.reason,'customer_requested');
  assert.equal(result.sendCatalog,false);
});

test('D1-T10 catalog selection keeps saved prices despite a prohibited discount',async()=>{
  const {selectedCatalog,sendCatalog}=await reply(negative,true);
  assert.equal(sendCatalog,true);
  assert.equal(selectedCatalog.products[0].price,'₹250');
  assert.equal(selectedCatalog.elements.length,3);
});
