import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import test from 'node:test';
import {normalizeListing,preferences} from '../afk-lobbies/live/protocol.mjs';

const text=await readFile(new URL('../codes/data/codes.json',import.meta.url),'utf8');
const codes=[...new Set(text.match(/BL3\([A-Za-z0-9+/=]+\)/g))].slice(0,500);
const host=(gearLimit,value=2000)=>normalizeListing('bl3',{
  hostName:'Test host',openSlots:3,lootType:'unverified',gearLimit,
  offers:[{id:'loot',value}],optional:['loot'],adjustable:['loot'],
});

test('BL3 custom selections respect the advertised amount and preserve old host limits',()=>{
  assert.equal(host(2000).gearLimit,2000);
  assert.equal(host(20).gearLimit,20);
  assert.throws(()=>host(21,20));
  assert.throws(()=>host(2001,10000));
  assert.throws(()=>preferences(host(20),[],{},undefined,codes.slice(0,21)));
  assert.throws(()=>preferences(host(2000),[],{},undefined,[codes[0],codes[0]]));
  assert.throws(()=>preferences(host(2000),[],{loot:10},undefined,codes));
  assert.deepEqual(preferences(host(2000),[],{},undefined,codes).gear,codes);
});

test('pasting a large BL3 catalog keeps distinct codes, editable rows and host caps',async t=>{
  class Element {
    children=[];
    value='';
    classList={add(){},toggle(){}};
    constructor(tag){this.tag=tag}
    append(...items){for(const item of items){item.parent=this;this.children.push(item)}}
    remove(){this.parent.children.splice(this.parent.children.indexOf(this),1)}
    setAttribute(){}
    focus(){}
    find(tag){return this.tag===tag?this:this.children.map(child=>child.find(tag)).find(Boolean)}
    button(label){return this.children.find(item=>item.textContent===label)}
  }
  const originalLocation=globalThis.location,originalDocument=globalThis.document;
  t.after(()=>{globalThis.location=originalLocation;globalThis.document=originalDocument});
  globalThis.location={search:'?game=bl3'};
  globalThis.document={createElement:tag=>new Element(tag),querySelector:()=>null};
  const {visitGear}=await import('../afk-lobbies/live/gear-picker.mjs');
  let box;
  const choice={offer:{id:'loot'},line:new Element('div'),include:new Element('input'),text:new Element('span')};
  choice.line.after=element=>{box=element};
  choice.include.checked=true;
  const cart=visitGear(host(2000),[choice],null,()=>true);
  const paste=box.find('textarea'),list=box.find('ol');
  assert.equal(codes.length,500);
  paste.value=[...codes,codes[0]].join('\n');
  assert.ok(paste.value.length>12000 && paste.maxLength>=2000*518);
  paste.parent.button('Add codes').onclick();
  assert.deepEqual(cart.selection(),codes);
  const first=list.children[0];
  list.children.at(-1).button('Remove').onclick();
  assert.equal(list.children[0],first);
  assert.deepEqual(cart.selection(),codes.slice(0,-1));
  cart.reset();
  assert.equal(list.children.length,0);
  const legacy=visitGear(host(20),[choice],null,()=>true);
  const small=box.find('textarea');
  small.value=codes.slice(0,21).join('\n');
  small.parent.button('Add codes').onclick();
  assert.throws(()=>legacy.selection(),/unsubmitted/);
  assert.equal(box.find('ol').children.length,0);
  small.value=codes.slice(0,20).join('\n');
  small.parent.button('Add codes').onclick();
  assert.deepEqual(legacy.selection(),codes.slice(0,20));
});
