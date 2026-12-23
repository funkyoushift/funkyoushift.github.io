const test=require('node:test');
const assert=require('node:assert/strict');
const crypto=require('node:crypto');
const guest=require('../afk-lobbies/guest-builds.js');
const digest=value=>crypto.createHash('sha256').update(JSON.stringify(value)).digest('hex');
const folder={version:1,title:'Fixture',creator:'Tester',description:'',folders:[],
  items:[{name:'Item',folder:'',serial:'@Uabc'},{name:'Item',folder:'',serial:'@Uabc'}]};
const row={id:'01234567-1234-4123-8123-123456789abc',status:'approved',digest:digest(folder),
  title:'Fixture',creator:'Tester',item_count:2,oversized_count:0,build:{hunter:'Vex',name:'Fixture',authors:['Tester']}};
const fetchData=data=>async()=>({ok:true,json:async()=>({ok:true,...data})});
test('legacy entries require exact reviewed digest and approved state',()=>{
  const legacy=new Map([[row.digest,{hunter:'Vex'}]]);
  assert.equal(guest.reference({...row,build:undefined},legacy).hunter,'Vex');
  assert.equal(guest.reference({...row,build:undefined,digest:'a'.repeat(64)},legacy),null);
  assert.equal(guest.reference({...row,status:'pending'},legacy),null);
  assert.equal(guest.reference({...row,build:{hunter:'Rafa'}},legacy),null);
});
test('host compatibility and advertised code lengths',()=>{
  const host={offers:[{id:'loot'}],limits:{serials:'unlimited',serial_chars:8192},builds:{Vex:{mode:'fixed'}}};
  assert.equal(guest.compatible(host,'Rafa'),true);
  assert.equal(guest.compatible(host,'Vex'),true);
  assert.equal(guest.compatible({...host,limits:{}},'Rafa'),false);
  assert.equal(guest.charLimit({}),1024);
  assert.equal(guest.charLimit({limits:{serial_chars:9000}}),9000);
  assert.equal(guest.charLimit({limits:{serial_chars:200000}}),131068);
  assert.equal(guest.charLimit({limits:{serial_chars:2048}}),2048);
});
test('list pagination and resolve preserve code case, order and duplicates',async()=>{
  const calls=[];
  const fetcher=async url=>{
    calls.push(url);
    const data=url.includes('/folders/') ? {...row,folder} :
      url.includes('offset=0') ? {folders:[row],next:100} : {folders:[],next:null};
    return {ok:true,json:async()=>({ok:true,...data})};
  };
  const refs=await guest.list(new Map(),fetcher);
  assert.equal(calls.length,2);
  assert.deepEqual(await guest.resolve(refs[0],new Map(),fetcher,crypto.webcrypto.subtle),['@Uabc','@Uabc']);
});
test('changed, withdrawn and tampered folders fail closed',async()=>{
  const ref=guest.reference(row,new Map());
  for (const bad of [{...row,status:'withdrawn',folder},{...row,digest:'a'.repeat(64),folder},
    {...row,folder:{...folder,items:folder.items.map(x=>({...x,serial:'@Uchanged'}))}}])
    await assert.rejects(guest.resolve(ref,new Map(),fetchData(bad),crypto.webcrypto.subtle));
});
