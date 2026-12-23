import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import {defaultView,viewOptions} from '../afk-lobbies/loot-catalog.js';

test('real catalog defaults modded items to uploaded artwork and legit items to game views',async()=>{
  const {items}=JSON.parse(await fs.readFile(new URL('../afk-lobbies/catalog.json',import.meta.url),'utf8'));
  const modded=items.filter(item=>item.listing==='Modded');
  const legit=items.filter(item=>item.listing==='Legit' && viewOptions(item).game);
  assert(modded.length>0 && legit.length>0);
  for (const item of modded) {
    const options=viewOptions(item);
    if (options.original || options.tackle) assert(['original','tackle'].includes(defaultView(item,options)),item.name);
  }
  for (const item of legit) assert.equal(defaultView(item),'game',item.name);
  const tackle={listing:'Modded',card:{source:'Tacklebox',url:'https://godroll.the-tacklebox.fish/api/images/11111111-1111-4111-8111-111111111111'}};
  assert.equal(defaultView(tackle),'tackle');
});
