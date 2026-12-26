'use strict';
// Small XLSX reader: reads local Excel workbook ZIP entries, shared strings, and sheet XML.
// No remote libraries, no uploads. Uses browser native DecompressionStream.
async function ffXlsxRows(file){
 const bytes=new Uint8Array(await file.arrayBuffer());
 if(bytes.length>12*1024*1024)throw Error('Excel file exceeds 12 MB');
 const dv=new DataView(bytes.buffer);const decoder=new TextDecoder();
 function u16(i){return dv.getUint16(i,true)}function u32(i){return dv.getUint32(i,true)}
 let eocd=-1;for(let i=bytes.length-22;i>=Math.max(0,bytes.length-65557);i--)if(u32(i)===0x06054b50){eocd=i;break}
 if(eocd<0)throw Error('Not a valid .xlsx ZIP workbook');
 const count=u16(eocd+10),start=u32(eocd+16);let cursor=start,entries=new Map();
 for(let i=0;i<count;i++){
  if(u32(cursor)!==0x02014b50)throw Error('Invalid Excel ZIP directory');
  let method=u16(cursor+10),compressed=u32(cursor+20),nameLen=u16(cursor+28),extra=u16(cursor+30),comment=u16(cursor+32),offset=u32(cursor+42);
  let name=decoder.decode(bytes.subarray(cursor+46,cursor+46+nameLen));entries.set(name,{method,compressed,offset});cursor+=46+nameLen+extra+comment;
 }
 async function read(name){let ent=entries.get(name);if(!ent)throw Error('Missing workbook component: '+name);let pos=ent.offset;if(u32(pos)!==0x04034b50)throw Error('Invalid ZIP entry');let begin=pos+30+u16(pos+26)+u16(pos+28);let compressed=bytes.subarray(begin,begin+ent.compressed);if(ent.method===0)return decoder.decode(compressed);if(ent.method!==8)throw Error('Unsupported XLSX compression');if(typeof DecompressionStream==='undefined')throw Error('This Safari version cannot decompress XLSX. Update iOS or export CSV.');let stream=new Blob([compressed]).stream().pipeThrough(new DecompressionStream('deflate-raw'));return await new Response(stream).text()}
 function xml(s){let doc=new DOMParser().parseFromString(s,'application/xml');if(doc.querySelector('parsererror'))throw Error('Invalid Excel XML');return doc}
 const strings=[];if(entries.has('xl/sharedStrings.xml')){let doc=xml(await read('xl/sharedStrings.xml'));for(let si of doc.getElementsByTagName('si'))strings.push(Array.from(si.getElementsByTagName('t')).map(t=>t.textContent).join(''))}
 const workbook=xml(await read('xl/workbook.xml'));
 const dateStyleIndexes=new Set();if(entries.has('xl/styles.xml')){let styles=xml(await read('xl/styles.xml'));let formats={};for(let f of styles.getElementsByTagName('numFmt'))formats[f.getAttribute('numFmtId')]=f.getAttribute('formatCode')||'';let xfs=styles.getElementsByTagName('cellXfs')[0];if(xfs)Array.from(xfs.children).forEach((xf,i)=>{let id=Number(xf.getAttribute('numFmtId'));if([14,15,16,17,22,27,30,36,45,46,47,50,57].includes(id)||/[dy]/i.test((formats[id]||'').replace(/"[^"]*"/g,'')))dateStyleIndexes.add(i)})}
 let sheetFiles=[...entries.keys()].filter(k=>/^xl\/worksheets\/sheet\d+\.xml$/.test(k)).sort((a,b)=>Number(a.match(/sheet(\d+)/)[1])-Number(b.match(/sheet(\d+)/)[1]));if(!sheetFiles.length)throw Error('No Excel worksheets found');
 function columnIndex(ref){let letters=(ref.match(/^[A-Z]+/i)||[''])[0].toUpperCase(),n=0;for(let c of letters)n=n*26+c.charCodeAt(0)-64;return n-1}
 function serialDate(n){let epoch=new Date(Date.UTC(1899,11,30)+Math.round(n)*86400000);return epoch.toISOString().slice(0,10)}
 let output=[];
 for(let filename of sheetFiles){let doc=xml(await read(filename));let rows=[];for(let row of doc.getElementsByTagName('row')){let values=[];for(let cell of row.getElementsByTagName('c')){let index=columnIndex(cell.getAttribute('r')||'A');let type=cell.getAttribute('t'),v=cell.getElementsByTagName('v')[0]?.textContent||'';if(type==='s')v=strings[Number(v)]||'';else if(type==='inlineStr')v=Array.from(cell.getElementsByTagName('t')).map(t=>t.textContent).join('');else if(type!=='str'&&v!==''&&dateStyleIndexes.has(Number(cell.getAttribute('s'))))v=serialDate(Number(v));values[index]=v}if(values.some(x=>x!==undefined&&String(x).trim()))rows.push(values);if(rows.length>25000)throw Error('Too many Excel rows')}
 let headerIndex=rows.findIndex(row=>row.some(x=>/^(date|time|datetime|measurement date|record date|weight|weight\s*\(kg\)|body weight)$/i.test(String(x||'').trim())));if(headerIndex<0)continue;
 let headers=rows[headerIndex].map(x=>String(x||'').trim());for(let row of rows.slice(headerIndex+1)){let obj={};headers.forEach((h,i)=>{if(h)obj[h]=row[i]??''});output.push(obj)}
 }
 if(!output.length)throw Error('No recognised date/weight table found in workbook');return output;
}
