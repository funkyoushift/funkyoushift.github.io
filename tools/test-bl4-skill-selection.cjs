const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
const html=fs.readFileSync(require('node:path').join(__dirname,'../afk-lobbies/index.html'),'utf8');
function section(start,end) { return html.slice(html.indexOf(start),html.indexOf(end,html.indexOf(start))); }
function setup({supported=true, mode='host', lang='en'}={}) {
  const nodes=Object.fromEntries(['pageLanguage','buildSkills','skillRequest','skillTitle','skillEffect','skillLabel','visitPreview'].map(id=>[id,{}]));
  nodes.pageLanguage.value=lang;
  const row={lobbyId:'a',offers:[{id:'loot'}],limits:{build_skills:supported,loot:10},builds:{Vex:{mode:'random',count:1}}};
  const hunter={value:mode==='host'?'':'Vex'};
  const choice={value:mode==='host'?'':'save',selectedOptions:mode==='host'?[]:[{build:{source:'community',hunter:'Vex',scope:'full',count:2}}]};
  const ctx={nodes,byId:id=>nodes[id],current:row,hunter,choice,fields:new Map(),hunters:['Vex'],
    lobbyText:(en,de)=>nodes.pageLanguage.value==='de'?de:en,
    inspectCodes:()=>({}),checkCodes:()=>({codes:[]})};
  vm.createContext(ctx);
  vm.runInContext(section('function eligible(', '// The preferences script')+
    section('function applySkillsLabel()', 'const progression=')+
    section('function skippingLoot()', 'const codeBudget=')+
    section('function previewVisit()', "byId('pickFields').addEventListener")+
    section('function preferences(', 'function message('),ctx);
  return ctx;
}
function plain(x){return JSON.parse(JSON.stringify(x));}
test('host default, explicit gear only, and repeat updates preserve payload',()=>{
  const c=setup();
  assert.equal(c.updateBuildSkills(),'host'); assert.equal(c.nodes.buildSkills.checked,true);
  c.hunter.value='Vex'; c.choice.value='host'; c.choice.selectedOptions=[{build:{source:'host'}}];
  c.updateBuildSkills();
  assert.deepEqual(plain(c.preferences()),{});
  c.previewVisit(); assert.match(c.nodes.visitPreview.textContent,/Host build skills.*may respec/);
  c.nodes.buildSkills.checked=false;
  assert.deepEqual(plain(c.preferences()),{build_skills:false});
  c.previewVisit(); assert.match(c.nodes.visitPreview.textContent,/Gear only/);
  c.updateBuildSkills(); assert.equal(c.nodes.buildSkills.checked,false);
  c.nodes.buildSkills.checked=true; assert.deepEqual(plain(c.preferences()),{});
  c.skipBuildSkills(); assert.deepEqual(plain(c.preferences()),{build_skills:false});
});
test('verified save defaults to gear only and can opt in, in English and German',()=>{
  for(const lang of ['en','de']) {
    const c=setup({mode:'save',lang}); assert.equal(c.updateBuildSkills(),'save');
    assert.equal(c.nodes.buildSkills.checked,false);
    assert.match(c.nodes.skillLabel.textContent,lang==='en'?/Apply build skills \(may respec\)/:/Build-Skills anwenden/);
    assert.deepEqual(plain(c.preferences(['@Uabc'])),{serials:['@Uabc'],loot:1});
    c.previewVisit(); assert.match(c.nodes.visitPreview.textContent,lang==='en'?/Gear only/:/Nur Ausrüstung/);
    c.nodes.buildSkills.checked=true;
    assert.deepEqual(plain(c.preferences(['@Uabc'])),{serials:['@Uabc'],loot:1,build_skills:true});
    c.previewVisit(); assert.match(c.nodes.visitPreview.textContent,lang==='en'?/Saved skills requested.*respec/:/Gespeicherte Skills angefordert/);
    assert.deepEqual(plain(c.preferences()),{});
  }
});
test('host without capability hides option and never adds skills',()=>{
  const c=setup({supported:false,mode:'save'}); assert.equal(c.updateBuildSkills(),'');
  assert.equal(c.nodes.skillRequest.hidden,true); assert.equal(c.nodes.buildSkills.disabled,true);
  assert.deepEqual(plain(c.preferences(['@Uabc'])),{serials:['@Uabc'],loot:1});
});
