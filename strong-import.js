'use strict';
// Strong CSV import. All parsing and storage happen on this device.
let strongFileText=null,strongPending=null,strongReadToken=0,strongChoice='',strongMetric='weight',strongRange='all';
const strongNorm=s=>String(s??'').trim().toLowerCase().replace(/[_-]+/g,' ').replace(/\s+/g,' ');
function strongCSV(text){
  text=String(text).replace(/^\uFEFF/,'');
  const first=text.split(/\r?\n/,1)[0],delim=[';',',','\t'].sort((a,b)=>first.split(b).length-first.split(a).length)[0];
  let rows=[],row=[],field='',quoted=false;
  for(let i=0;i<text.length;i++){let c=text[i];
    if(quoted){if(c==='"'){if(text[i+1]==='"'){field+='"';i++}else quoted=false}else field+=c;continue}
    if(c==='"'&&field===''){quoted=true;continue}
    if(c===delim){row.push(field);field='';continue}
    if(c==='\r'||c==='\n'){if(c==='\r'&&text[i+1]==='\n')i++;row.push(field);if(row.some(v=>v.trim()))rows.push(row);field='';row=[];continue}
    field+=c;
  }
  if(quoted)throw Error('Unclosed quotation mark in CSV.');
  row.push(field);if(row.some(v=>v.trim()))rows.push(row);
  if(rows.length>50001)throw Error('Maximum 50,000 set rows per file.');
  return rows;
}
function strongDate(raw){
  const s=String(raw??'').trim();
  let m=s.match(/^(\d{4})-(\d{1,2})-(\d{1,2})(?:[ T](\d{1,2}):(\d{2})(?::(\d{2}))?\s*(AM|PM)?)?(?:Z|[+-]\d{2}:?\d{2})?$/i);
  if(!m){let uk=s.match(/^(\d{1,2})[/.](\d{1,2})[/.](\d{4})(?:[, ]+(\d{1,2}):(\d{2})(?::(\d{2}))?\s*(AM|PM)?)?$/i);if(uk)m=[uk[0],uk[3],uk[2],uk[1],uk[4],uk[5],uk[6],uk[7]]}
  if(!m)return null;
  let [y,mo,d,h,mi,sec]=m.slice(1,7).map(x=>Number(x||0));if(m[7]){if(h<1||h>12)return null;h=h%12+(m[7].toUpperCase()==='PM'?12:0)}
  if(y<1900||y>2200||h>23||mi>59||sec>59)return null;
  const pad=n=>String(n).padStart(2,'0'),date=y+'-'+pad(mo)+'-'+pad(d),time=pad(h)+':'+pad(mi)+':'+pad(sec);
  const check=new Date(date+'T'+time+'Z');if(!Number.isFinite(+check)||check.toISOString().slice(0,10)!==date)return null;
  return {date,stamp:date+' '+time,started:new Date(date+'T'+time).getTime()};
}
function strongNumber(s){s=String(s??'').trim();if(!s)return null;let v=Number(s.replace(',','.'));return Number.isFinite(v)?v:null}
function strongParse(text,unit){
  const rows=strongCSV(text);if(rows.length<2)throw Error('No workout rows found.');
  const headers=rows.shift().map(strongNorm),col=(...names)=>headers.findIndex(h=>names.includes(h));
  const ix={date:col('date','workout date','start time'),name:col('workout name','workout'),exercise:col('exercise name','exercise'),order:col('set order','set number','set'),weight:headers.findIndex(h=>/^weight(?:\s*\(?\s*(?:kg|lbs?|kilograms?|pounds?)\s*\)?)?$/.test(h)),reps:col('reps','repetitions'),distance:col('distance','distance (km)','distance (mi)'),seconds:col('seconds','duration (seconds)'),rpe:col('rpe'),type:col('set type','type'),notes:col('notes','set notes'),workoutNotes:col('workout notes'),duration:col('duration','workout duration')};
  if(['date','name','exercise','weight','reps'].some(k=>ix[k]<0))throw Error('Expected Strong CSV columns: Date, Workout Name, Exercise Name, Weight and Reps.');
  const wh=headers[ix.weight],detected=/\b(?:lbs?|pounds?)\b/.test(wh)?'lb':/\b(?:kg|kilograms?)\b/.test(wh)?'kg':'';
  if(!detected&&!['kg','lb'].includes(unit))return {needsUnit:true,detected:'',rows:rows.length};
  unit=detected||unit;let groups=new Map(),bad=0,sets=0;
  for(let row of rows){
    const get=k=>String(row[ix[k]]??'').trim(),date=strongDate(get('date')),name=get('name'),exercise=get('exercise'),weight=strongNumber(get('weight')),reps=strongNumber(get('reps')),distance=strongNumber(get('distance')),seconds=strongNumber(get('seconds'));
    if(row.length!==headers.length||!date||!name||!exercise||[weight,reps,distance,seconds].every(v=>v===null)||reps<0||distance<0||seconds<0||['weight','reps','distance','seconds'].some(k=>get(k)!==''&&strongNumber(get(k))===null)){bad++;continue}
    const key=JSON.stringify([date.stamp,name]);
    if(!groups.has(key))groups.set(key,{name,date:date.date,started:date.started,source:'strong',strongSessionKey:key,strongTimestamp:date.stamp,strongWeightUnit:unit,duration:get('duration'),notes:get('workoutNotes'),exercises:[],byName:new Map()});
    const w=groups.get(key);if(!w.notes&&get('workoutNotes'))w.notes=get('workoutNotes');
    if(!w.byName.has(exercise)){let x={name:exercise,sets:[]};w.byName.set(exercise,x);w.exercises.push(x)}
    const order=get('order'),type=get('type'),warmup=/^(?:w|warm[ -]?up)$/i.test(order)||/warm[ -]?up/i.test(type);
    const s={weight:weight===null?'':Number((unit==='lb'?weight*0.45359237:weight).toFixed(5)),reps:reps===null?'':reps,done:true,sourceOrder:order,setType:type,warmup};
    if(distance!==null)s.distance=distance;if(seconds!==null)s.seconds=seconds;if(get('notes'))s.notes=get('notes');const rpe=strongNumber(get('rpe'));if(rpe!==null)s.rpe=rpe;
    w.byName.get(exercise).sets.push(s);sets++;
  }
  let workouts=[...groups.values()].map(({byName,...w})=>w).sort(strongWorkoutSort);
  return {workouts,bad,sets,unit,detected};
}
function strongWorkoutSort(a,b){return String(a.date).localeCompare(String(b.date))||(Number(a.started)||0)-(Number(b.started)||0)}
function strongNew(result){const known=new Set(db.workouts.filter(w=>w.strongSessionKey).map(w=>w.strongSessionKey));return result.workouts.filter(w=>!known.has(w.strongSessionKey))}
function strongImportUI(){strongFileText=null;strongPending=null;strongReadToken++;return `<div class="card"><h3>Import Strong workouts</h3><p class="muted">Export your workout data from Strong as a CSV, then select the file here. Your data stays on this device.</p><label for="strongUnit">Weight unit used in your Strong export</label><select id="strongUnit" onchange="strongPreview()"><option value="">Select kg or lb</option><option value="kg">Kilograms (kg)</option><option value="lb">Pounds (lb)</option></select><label for="strongFile">Strong workout CSV</label><input id="strongFile" type="file" accept=".csv,text/csv,text/plain" onchange="strongChoose(this)"><div id="strongPreview" class="mt" role="status"><small>No file selected.</small></div></div>`}
async function strongChoose(input){const token=++strongReadToken;strongFileText=null;strongPending=null;const out=el('strongPreview'),file=input.files?.[0];if(!file){if(out)out.textContent='No file selected.';return}try{if(file.size>12*1024*1024)throw Error('Maximum CSV size is 12 MB.');out.textContent='Reading CSV…';let data=await file.text();if(token!==strongReadToken||el('strongFile')!==input)return;strongFileText=data;strongPreview()}catch(e){if(token===strongReadToken&&out)out.textContent='Could not read file: '+e.message}}
function strongPreview(){let out=el('strongPreview');if(!out||strongFileText===null)return;strongPending=null;try{const result=strongParse(strongFileText,val('strongUnit'));if(result.needsUnit){out.textContent='CSV recognised. Select the weight unit used in Strong above to preview.';return}
  strongPending=result;const fresh=strongNew(result),dupes=result.workouts.length-fresh.length;
  out.innerHTML=`<strong>${fresh.length} new workouts · ${dupes} previously imported</strong><p class="muted">${result.sets} set rows · ${result.bad} invalid rows skipped · ${result.unit==='lb'?'lb converted to kg':'kg'}${result.detected?' (detected from header)':''}. Existing workouts are never replaced.</p>${fresh.slice(-3).reverse().map(w=>`<div class="entry"><strong>${esc(w.name)}</strong><br><small>${esc(w.date)} · ${w.exercises.length} exercises · ${w.exercises.reduce((n,x)=>n+x.sets.length,0)} sets</small></div>`).join('')}<button class="w100 mt" onclick="strongCommit()" ${fresh.length?'':'disabled'}>Import ${fresh.length} workouts</button><p class="muted">Repeat exports skip previously imported Strong sessions, even if those sessions were edited in Strong. Separately logged workouts are not merged automatically.</p>`;
}catch(e){out.textContent='Import preview failed: '+e.message}}
function strongCommit(){if(!strongPending)return;const fresh=strongNew(strongPending);if(!fresh.length)return;const previous=db.workouts;
  db.workouts=previous.concat(fresh.map(w=>({...w,id:uid(),exercises:w.exercises.map(x=>({...x,id:uid()}))}))).sort(strongWorkoutSort);
  try{localStorage.setItem(KEY,JSON.stringify(db))}catch(e){db.workouts=previous;alert('Not enough local storage. No workouts imported. Export a backup first.');return}
  strongPending=null;strongFileText=null;strongReadToken++;alert(`Imported ${fresh.length} workout sessions. Existing records are unchanged.`);go('progress');el('strongPerformance')?.scrollIntoView?.({block:'start'});
}
const strongLabels={weight:'Heaviest set (kg)',e1rm:'Estimated 1RM (kg)',volume:'Volume (kg × reps)',reps:'Total reps'};
function strongExerciseNames(){const names=new Set();for(let w of db.workouts)for(let x of w.exercises)if(x.sets.some(s=>s.done))names.add(x.name);return [...names].sort((a,b)=>a.localeCompare(b))}
function strongPoints(name,metric,range='all'){
  let pts=[];const now=new Date(),cut=range==='all'?'':iso(new Date(now.getFullYear(),now.getMonth()-Number(range),now.getDate()));
  for(let w of db.workouts.slice().sort(strongWorkoutSort)){
    if(cut&&w.date<cut)continue;const sets=w.exercises.filter(x=>x.name===name).flatMap(x=>x.sets).filter(s=>s.done&&!s.warmup&&Number(s.reps)>0);
    if(!sets.length)continue;const weighted=sets.filter(s=>s.weight!==''&&s.weight!==null&&s.weight!==undefined&&Number.isFinite(Number(s.weight))&&Number(s.weight)>0);
    let y;
    if(metric==='reps')y=sets.reduce((a,s)=>a+Number(s.reps),0);
    if(metric==='weight'&&weighted.length)y=Math.max(...weighted.map(s=>Number(s.weight)));
    if(metric==='volume'&&weighted.length)y=weighted.reduce((a,s)=>a+Number(s.weight)*Number(s.reps),0);
    if(metric==='e1rm'){const eligible=weighted.filter(s=>Number(s.reps)<=10);if(eligible.length)y=Math.max(...eligible.map(s=>Number(s.weight)*(Number(s.reps)===1?1:1+Number(s.reps)/30)))}
    if(Number.isFinite(y))pts.push({x:w.date,y,name:w.name});
  }return pts;
}
function strongChart(pts,metric){
  if(!pts.length)return '<div class="empty">No qualifying sets for this metric and date range.</div>';
  let values=pts.map(p=>p.y),lo=Math.min(...values),hi=Math.max(...values);if(lo===hi){lo=Math.max(0,lo-Math.max(1,lo*.05));hi+=Math.max(1,hi*.05)}
  const first=Date.parse(pts[0].x),last=Date.parse(pts.at(-1).x),coord=p=>[52+(last===first?151:302*(Date.parse(p.x)-first)/(last-first)),20+110*(hi-p.y)/(hi-lo)];
  const ticks=[0,.5,1].map(f=>`<line x1="52" x2="354" y1="${20+110*f}" y2="${20+110*f}" stroke="#40516a"/><text x="46" y="${24+110*f}" text-anchor="end" font-size="10" fill="#aebbd0">${fmt(hi-f*(hi-lo))}</text>`).join('');
  return `<svg class="chart" viewBox="0 0 370 164" role="img" aria-label="${esc(strongLabels[metric])} over time">${ticks}<polyline points="${pts.map(p=>coord(p).join(',')).join(' ')}" fill="none" stroke="#39cda0" stroke-width="2.5" stroke-linejoin="round"/>${pts.map(p=>{const [x,y]=coord(p);return `<circle cx="${x}" cy="${y}" r="3" fill="#39cda0"><title>${esc(p.x)}: ${fmt(p.y)}</title></circle>`}).join('')}<text x="52" y="153" font-size="10" fill="#aebbd0">${esc(pts[0].x)}</text>${last!==first?`<text x="354" y="153" text-anchor="end" font-size="10" fill="#aebbd0">${esc(pts.at(-1).x)}</text>`:''}</svg>`;
}
function strongPerformanceUI(){const names=strongExerciseNames();if(!names.includes(strongChoice))strongChoice=names.find(n=>/bench press.*barbell/i.test(n))||names.find(n=>/bench press/i.test(n))||names[0]||'';
  return `<div class="card" id="strongPerformance" style="scroll-margin-top:90px"><h3>Gym performance</h3><p class="muted">${db.workouts.length} logged sessions · ${db.workouts.filter(w=>w.source==='strong').length} imported from Strong</p><button class="secondary mb" onclick="go('train')">Import Strong CSV in Train</button>${names.length?`<label for="strongExercise">Exercise</label><select id="strongExercise" onchange="strongChoice=this.value;strongDraw()">${names.map(n=>`<option value="${esc(n)}" ${n===strongChoice?'selected':''}>${esc(n)}</option>`).join('')}</select><div class="grid"><div><label for="strongMetric">Metric</label><select id="strongMetric" onchange="strongMetric=this.value;strongDraw()">${Object.entries(strongLabels).map(([k,v])=>`<option value="${k}" ${k===strongMetric?'selected':''}>${v}</option>`).join('')}</select></div><div><label for="strongRange">Period</label><select id="strongRange" onchange="strongRange=this.value;strongDraw()">${[['all','All time'],['12','Last 12 months'],['6','Last 6 months'],['3','Last 3 months'],['1','Last month']].map(([k,v])=>`<option value="${k}" ${k===strongRange?'selected':''}>${v}</option>`).join('')}</select></div></div><div id="strongChart" class="mt">${strongPerformanceDetails()}</div>`:'<div class="empty">Import Strong or log a workout to see your performance.</div>'}</div>`;
}
function strongPerformanceDetails(){let pts=strongPoints(strongChoice,strongMetric,strongRange);if(!pts.length)return strongChart(pts,strongMetric);let latest=pts.at(-1),best=pts.reduce((a,b)=>b.y>a.y?b:a),change=latest.y-pts[0].y,unit=strongMetric==='reps'?' reps':strongMetric==='volume'?' kg·reps':' kg';return `<div class="grid"><div><small>Latest</small><div class="stat">${fmt(latest.y)}<small>${unit}</small></div></div><div><small>Best in period</small><div class="stat">${fmt(best.y)}<small>${unit}</small></div></div></div><p class="muted">${pts.length} qualifying sessions · ${change>=0?'+':''}${fmt(change)}${unit} since first session in period</p>${strongChart(pts,strongMetric)}<small>${strongMetric==='e1rm'?'Epley estimate from completed sets of 1–10 reps; not a tested max.':strongMetric==='volume'?'Sum of weight × reps for positive-weight sets.':'One value per workout; recognised warm-up sets excluded.'} Exercise names are kept as logged. Weight metrics exclude bodyweight and negative assistance values.</small><h3 class="mt">Recent sessions</h3>${pts.slice(-5).reverse().map(p=>`<div class="entry between"><div>${esc(p.x)}<br><small>${esc(p.name)}</small></div><strong>${fmt(p.y)}${unit}</strong></div>`).join('')}`}
function strongDraw(){const node=el('strongChart');if(node)node.innerHTML=strongPerformanceDetails()}
function strongSetLabel(s){if(!s.done)return '';const reps=Number(s.reps);if(reps>0)return `${s.weight===''||s.weight===null||Number(s.weight)===0?'':fmt(Number(s.weight))+'kg × '}${esc(s.reps)} reps${s.warmup?' (warm-up)':''}`;return [Number(s.seconds)>0?fmt(Number(s.seconds))+'s':'',Number(s.distance)>0?fmt(Number(s.distance))+' distance units':''].filter(Boolean).join(' · ')||'Completed set'}

const strongPreviousProgress=progress;
progress=function(){return '<h2>Gym progress</h2>'+strongPerformanceUI()+strongPreviousProgress()};
