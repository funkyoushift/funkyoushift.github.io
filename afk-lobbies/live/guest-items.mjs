'use strict';
// Item serial framing adapted from bl3-cli-saveedit 1.18.0, datalib.py.
// The implementation below is modified for the browser, Worker and desktop visit checks.
//
// Copyright (c) 2020-2021 CJ Kucera (cj@apocalyptech.com)
//
// This software is provided 'as-is', without any express or implied warranty.
// In no event will the authors be held liable for any damages arising from
// the use of this software.
//
// Permission is granted to anyone to use this software for any purpose,
// including commercial applications, and to alter it and redistribute it
// freely, subject to the following restrictions:
//
// 1. The origin of this software must not be misrepresented; you must not
//    claim that you wrote the original software. If you use this software in a
//    product, an acknowledgment in the product documentation would be
//    appreciated but is not required.
//
// 2. Altered source versions must be plainly marked as such, and must not be
//    misrepresented as being the original software.
//
// 3. This notice may not be removed or altered from any source distribution.
// Check the serial header and checksum. This does not establish roll legitimacy.
function crc32(bytes){
  let crc=-1;
  for(const b of bytes){
    crc^=b;
    for(let i=0;i<8;i++)crc=(crc>>>1)^((crc&1)?0xedb88320:0);
  }
  return ~crc>>>0;
}
const pickups=new Set([15,16,17,781,782,783,786,787,1592,1595,19,20,21,22,23,24,25,26,724,1590,1593,1594,1639,1640,1716,1717,969]);
function inventoryIndex(value) {
  if(typeof value!=='string') return;
  let code=value.trim();
  if(/^BL3\(/i.test(code)&&code.endsWith(')')) code=code.slice(4,-1).trim();
  if(!code||code.length>8192||!/^[A-Za-z0-9+/]+={0,2}$/.test(code)) return;
  const raw=Uint8Array.from(atob(code),c=>c.charCodeAt(0));
  if(raw.length<12||![3,4].includes(raw[0])) return;
  const seed=new DataView(raw.buffer).getInt32(1);
  let framed=raw.subarray(5);
  if(seed){
    let state=BigInt((seed>>5)>>>0);
    const decoded=new Uint8Array(framed.length);
    for(let i=0;i<framed.length;i++){
      state=state*0x10a860c1n%0xfffffffbn;
      decoded[i]=framed[i]^Number(state&255n);
    }
    const split=decoded.length-(seed&31)%decoded.length;
    framed=new Uint8Array([...decoded.subarray(split),...decoded.subarray(0,split)]);
  }
  const data=framed.subarray(2);
  const sum=crc32([...raw.subarray(0,5),255,255,...data]);
  if(((framed[0]<<8)|framed[1])!==((sum^(sum>>>16))&65535))return;
  const v=data[1]&127;
  if(data[0]!==128||v<1||v>62)return;
  const offset=15+(v>=53?12:v>=25?11:v>=15?10:9);
  const width=v>=37?11:v>=22?10:v>=21?9:v>=17?8:7;
  if(data.length*8<offset+width+(v>=43?6:5)+7)return;
  return ((data[offset>>3]|data[(offset>>3)+1]<<8|data[(offset>>3)+2]<<16)>>>(offset%8))&((1<<width)-1);
}


export function normalizeGear(value) {
  const match=typeof value==='string' && /^BL3\(([A-Za-z0-9+/]{1,512}={0,2})\)$/i.exec(value.trim());
  if(!match || match[1].length>512 || match[1].length%4===1) throw Error('Paste a complete BL3(...) item code.');
  const code='BL3('+btoa(atob(match[1]))+')';
  const id=inventoryIndex(code);
  if(!Number.isInteger(id) || id<1) throw Error('Invalid BL3 item header or checksum.');
  if(pickups.has(id)) throw Error('This pickup cannot be sent as backpack gear.');
  return code;
}
export const BL3_MAX_GEAR = 2_000;
export function checkGear(items,limit){
  if(!Number.isSafeInteger(limit)||limit<1||limit>BL3_MAX_GEAR)throw Error('This host does not accept custom items.');
  if(!Array.isArray(items)||!items.length||items.length>limit)throw Error('Choose 1 to '+limit+' items.');
  const gear=items.map(normalizeGear);
  if(new Set(gear).size!==gear.length)throw Error('Each item can only be selected once.');
  return gear;
}
