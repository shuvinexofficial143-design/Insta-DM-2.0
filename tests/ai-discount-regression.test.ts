import test from 'node:test';
import assert from 'node:assert/strict';
import {generateCatalogReply} from '../supabase/functions/instagram-live-webhook/catalogRuntime';

const product = {id:'vase',name:'Blue vase',price:'₹1000',description:'Stoneware',url:'',images:['https://example.com/vase.jpg'],collection_name:'Pottery'};
const catalog = {id:'pots',name:'Pottery',products:[product]};
const authorized = {followStatus:true,followDiscountPercent:10,followDiscountAuthorized:true};

async function quote(context:Partial<Omit<typeof authorized,'followStatus'>> & {followStatus?:boolean|null}, prompt='Answer product questions.', source=catalog) {
  let system = '';
  await generateCatalogReply({
    key:'fixture',systemPrompt:prompt,history:[],text:'I follow you. What does the Blue vase cost?',
    catalog:source,...context,
    fetcher:async (_,init)=>{
      const request = JSON.parse(String(init?.body));
      system = request.messages[0].content;
      return Response.json({choices:[{message:{content:'Stoneware.'}}]});
    },
  });
  assert.ok(system.includes('Blue vase'));
  return system;
}

for (const [name,context] of Object.entries({
  'T01 verified without offer':{followStatus:true},
  'T02 non-follower':{...authorized,followStatus:false},
  'T03 unknown':{...authorized,followStatus:null},
  'T04 legacy inferred rate':{followStatus:true,followDiscountPercent:10},
  'T14/T16 missing verification and customer claim':{},
  'unsupported rate':{...authorized,followDiscountPercent:20},
})) {
  test(name,async()=>{
    const system = await quote(context);
    assert.match(system,/₹1000/);
    assert.doesNotMatch(system,/₹900|approved catalog quote includes|verified follow offer|Explain the follow offer/);
  });
}

test('T17 the webhook keyword match can come from a prohibition',async()=>{
  const prompt = 'Never give followers a 10% discount.';
  const system = await quote({followStatus:true,followDiscountPercent:10},prompt);
  assert.match(system,/₹1000/);
  assert.doesNotMatch(system,/₹900|approved catalog quote includes/);
});

test('T05/T06/T15 same trusted input gives the same model and card prices without mutation',async()=>{
  const original = structuredClone(catalog);
  const system = await quote(authorized);
  assert.match(system,/₹900/);
  for(let i=0;i<2;i++){
    const result = await generateCatalogReply({
      key:'fixture',history:[],text:'Price?',systemPrompt:'Priority Product: Pottery',
      catalog,...authorized,fetcher:async()=>{throw Error('Unexpected model call')},
    });
    assert.ok(result.catalog);
    const price = result.catalog.products[0].price;
    assert.ok(price.startsWith('₹900') && system.includes(price));
    assert.match(JSON.stringify(result.catalog.elements),/₹900/);
  }
  assert.deepEqual(catalog,original);
});

test('No approved quote for unsupported saved prices',async()=>{
  const system = await quote(authorized,undefined,{...catalog,products:[{...product,price:'Ask in store'}]});
  assert.doesNotMatch(system,/approved catalog quote includes|verified follow offer/);
});

test('T15 isolated preview and live use the same authorized quote',async()=>{
  const {previewBusinessPrompt,customerAwareBusinessPrompt,businessExecutionRules}=await import('../supabase/functions/instagram-live-webhook/openaiConfig');
  const source='Answer product questions.';
  const preview=previewBusinessPrompt({systemInstruction:source,customerUsername:'sample.buyer'});
  const live=customerAwareBusinessPrompt(source,'sample.buyer')+'\n\n'+businessExecutionRules(true)+'\nAutomatic replies already sent: 0';
  const prices=await Promise.all([preview,live].map(async prompt=>{
    const system=await quote(authorized,prompt);
    return system.match(/₹900[^"]+/)?.[0];
  }));
  assert.ok(prices[0]);
  assert.equal(prices[0],prices[1]);
});
