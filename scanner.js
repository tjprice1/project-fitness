/* Project Fitness barcode scanner: original, dependency-free EAN-13/EAN-8/UPC-A decoder.
   Camera processing stays on-device. No third-party scanner script needed. */
(function(){
'use strict';
const L=['0001101','0011001','0010011','0111101','0100011','0110001','0101111','0111011','0110111','0001011'];
const G=['0100111','0110011','0011011','0100001','0011101','0111001','0000101','0010001','0001001','0010111'];
const R=['1110010','1100110','1101100','1000010','1011100','1001110','1010000','1000100','1001000','1110100'];
const PAR=['LLLLLL','LLGLGG','LLGGLG','LLGGGL','LGLLGG','LGGLLG','LGGGLL','LGLGLG','LGLGGL','LGGLGL'];
function checksum(s){let sum=0;for(let i=s.length-2,w=3;i>=0;i--,w=w===3?1:3)sum+=Number(s[i])*w;return (10-sum%10)%10===Number(s.at(-1));}
function decode(bits){let len=bits.length;if(len===95){if(bits.slice(0,3)!=='101'||bits.slice(45,50)!=='01010'||bits.slice(92)!=='101')return null;let left='',p='',right='';for(let i=0;i<6;i++){let b=bits.slice(3+i*7,10+i*7),a=L.indexOf(b),g=G.indexOf(b);if(a>=0){left+=a;p+='L'}else if(g>=0){left+=g;p+='G'}else return null}for(let i=0;i<6;i++){let d=R.indexOf(bits.slice(50+i*7,57+i*7));if(d<0)return null;right+=d}let lead=PAR.indexOf(p);if(lead<0)return null;let code=String(lead)+left+right;return checksum(code)?code:null}
if(len===67){if(bits.slice(0,3)!=='101'||bits.slice(31,36)!=='01010'||bits.slice(64)!=='101')return null;let s='';for(let i=0;i<4;i++){let d=L.indexOf(bits.slice(3+i*7,10+i*7));if(d<0)return null;s+=d}for(let i=0;i<4;i++){let d=R.indexOf(bits.slice(36+i*7,43+i*7));if(d<0)return null;s+=d}return checksum(s)?s:null}return null}
function sampleRow(data,width,y,threshold){let row=new Uint8Array(width);for(let x=0;x<width;x++){let i=(y*width+x)*4;row[x]=(data[i]*299+data[i+1]*587+data[i+2]*114)<threshold*1000?1:0}return row}
function find(row){let runs=[],start=0,prev=row[0];for(let i=1;i<=row.length;i++){if(i===row.length||row[i]!==prev){runs.push({v:prev,n:i-start});start=i;prev=row[i]}}for(let i=0;i<runs.length;i++){if(runs[i].v!==1)continue;for(let count of [59,43]){if(i+count>runs.length)continue;let seg=runs.slice(i,i+count);if(seg.at(-1).v!==1)continue;let total=seg.reduce((s,r)=>s+r.n,0),modules=count===59?95:67,unit=total/modules;if(unit<1.1||unit>20)continue;let widths=seg.map(r=>Math.max(1,Math.round(r.n/unit)));if(widths.reduce((a,b)=>a+b,0)!==modules)continue;let bits=seg.map((r,j)=>String(r.v).repeat(widths[j])).join('');let out=decode(bits);if(out)return out}}return null}
function scanCanvas(canvas){let ctx=canvas.getContext('2d',{willReadFrequently:true}),w=canvas.width,h=canvas.height;let img=ctx.getImageData(0,0,w,h);for(let frac of [.5,.46,.54,.42,.58,.38,.62]){let y=Math.floor(h*frac);for(let threshold of [90,115,140,165,190]){let row=sampleRow(img.data,w,y,threshold);let found=find(row);if(found)return found}}return null}
window.ProjectFitnessScanner={scanCanvas,decodeBits:decode};
})();
