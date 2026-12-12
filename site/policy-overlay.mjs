// Optional, independent right axis shared by all chronological charts.
export const policyId='policy:target-midpoint';
export const policyLabel='米国政策金利（目標レンジ中央）';
const states=new Map(),marketStates=new Map(),pending=new Map();
let requestData=null;
export const treasuryChoices=[
 ...[1,2,5,7,10,30].map(n=>({id:`ust:yield:${n}`,label:`米国債${n}年金利`,unit:'%',formula:`DGS${n}`})),
 ...[[1,2],[2,5],[5,10],[10,30],[2,10],[5,30]].map(([a,b])=>({id:`ust:spread:${a}-${b}`,label:`カーブ ${a}–${b}年`,unit:'bp',formula:`(${b}年 − ${a}年) × 100`})),
 ...[[2,5,10],[5,10,30]].map(([a,b,c])=>({id:`ust:fly:${a}-${b}-${c}`,label:`バタフライ ${a}–${b}–${c}年`,unit:'bp',formula:`(2 × ${b}年 − ${a}年 − ${c}年) × 100`}))
];
export function setupPolicyOverlay(request){requestData=request;pending.clear()}
export function invalidatePolicyOverlay(){pending.clear()}
async function load(id){
 if(!requestData)throw Error('保存データへの接続がありません');
 if(!pending.has(id))pending.set(id,requestData('/api/explorer/series?id='+encodeURIComponent(id)).then(s=>{if(!s.observations?.some(r=>Number.isFinite(r.value)))throw Error('この版には保存データがありません');return s}).catch(e=>{pending.delete(id);throw e}));
 return pending.get(id);
}
export function periodEnd(date,frequency='D'){
 const d=date.length===7?date+'-01':date;
 if(!/^\d{4}-\d{2}-\d{2}$/.test(d))return null;
 const [y,m]=d.split('-').map(Number);
 if(frequency==='M')return new Date(Date.UTC(y,m,0)).toISOString().slice(0,10);
 if(frequency==='Q')return new Date(Date.UTC(y,Math.ceil(m/3)*3,0)).toISOString().slice(0,10);
 if(frequency==='A')return `${y}-12-31`;
 return d;
}
export function policyPoints(observations,timeline){
 const anchors=timeline.points.map(p=>({x:p.x,date:periodEnd(p.date,timeline.frequency)})).filter(p=>p.date).sort((a,b)=>a.date.localeCompare(b.date));
 if(!anchors.length)return [];
 const start=anchors[0].date,end=anchors.at(-1).date;
 let j=0;
 return observations.filter(r=>r.date>=start&&r.date<=end).map(r=>{
  while(j<anchors.length-2&&r.date>anchors[j+1].date)j++;
  const a=anchors[j],b=anchors[j+1]||a,span=Date.parse(b.date)-Date.parse(a.date);
  return {...r,x:a.x+(span?(Date.parse(r.date)-Date.parse(a.date))/span:0)*(b.x-a.x)};
 });
}
const format=v=>Number.isFinite(v)?Number(v.toFixed(6)).toString():'—';
function node(tag,attrs,text){const n=document.createElementNS('http://www.w3.org/2000/svg',tag);for(const [k,v] of Object.entries(attrs))n.setAttribute(k,v);if(text!==undefined)n.textContent=text;return n}
export function overlayPath(rows,y,step=false){
 let path='',previous=null;
 for(const r of rows){
  if(!Number.isFinite(r.value)){previous=null;continue}
  const gap=previous?(Date.parse(r.date)-Date.parse(previous.date))/86400000:Infinity;
  path+=previous&&gap<=(step?1:5)?(step?`H${r.x}V${y(r.value)} `:`L${r.x},${y(r.value)} `):`M${r.x},${y(r.value)} `;
  previous=r;
 }
 return path;
}
export function mountPolicyOverlay(svg,{key,timeline,left,right,top,bottom,panel}){
 svg._policyCleanup?.();if(!timeline?.points?.length)return;
 let alive=true,drawn=[],group=null,generation=0;
 const base=svg.getAttribute('viewBox'),[vx,vy,w,h]=base.split(/\s+/).map(Number);
 const selected=new Set(marketStates.get(key)||[]);
 const palette=['#923c92','#ce681f','#2563b0','#00877b','#ad4169','#6553aa','#7e7025','#00758a'];
 const bar=document.createElement('div');bar.className='policy-overlay-controls';bar.style.cssText='display:flex;gap:10px;align-items:center;flex-wrap:wrap;margin:8px 0;font-size:13px';
 const label=document.createElement('label'),checkbox=document.createElement('input');checkbox.type='checkbox';checkbox.checked=states.get(key)||false;label.append(checkbox,' 政策金利を重ねる（レンジ中央・右軸％）');bar.append(label);
 const picker=document.createElement('select');picker.setAttribute('aria-label','追加する米国債金利・カーブ');
 for(const title of ['金利','カーブ','バタフライ']){const optgroup=document.createElement('optgroup');optgroup.label=title;for(const c of treasuryChoices.filter(c=>title==='金利'?c.unit==='%':c.label.startsWith(title))){const option=document.createElement('option');option.value=c.id;option.textContent=c.label+'（'+c.unit+'）';optgroup.append(option)}picker.append(optgroup)}
 const add=document.createElement('button');add.type='button';add.className='text-button';add.textContent='国債・カーブを追加';bar.append(picker,add);
 const chips=document.createElement('span');chips.style.cssText='display:flex;gap:8px;flex-wrap:wrap';bar.append(chips);
 const readout=document.createElement('span');readout.setAttribute('role','status');readout.style.flexBasis='100%';bar.append(readout);
 const details=document.createElement('details'),summary=document.createElement('summary');summary.textContent='金利の計算方法・出典';details.append(summary);
 const note=document.createElement('p');note.textContent='政策金利＝目標レンジの上下限平均。国債＝FRB H.15の名目固定年限利回り。金利は右軸％、カーブ・バタフライは別の右軸bp（1bp＝0.01％ポイント）です。左の指標の前月比・前年比には変換しません。同日の値だけで計算し、欠損は補完しません。月次は月末、四半期は期末、年次は年末に位置を合わせます。国債は観測日の折れ線、政策金利は階段表示。30年金利の2002〜2006年の公表中断は空欄。バタフライは単純な金利差でDV01中立ではありません。';details.append(note);
 for(const c of treasuryChoices){const p=document.createElement('p');p.style.margin='3px 0';p.textContent=c.label+'：'+c.formula+' '+c.unit;details.append(p)}
 for(const code of ['DFEDTARL','DFEDTARU','DGS1','DGS2','DGS5','DGS7','DGS10','DGS30']){const a=document.createElement('a');a.href='https://fred.stlouisfed.org/series/'+code;a.textContent='FRB / FRED '+code;a.target='_blank';a.rel='noopener noreferrer';details.append(a,' ')}
 bar.append(details);panel.before(bar);
 function renderChips(){chips.replaceChildren();for(const id of selected){const c=treasuryChoices.find(c=>c.id===id),b=document.createElement('button');b.type='button';b.className='text-button';b.textContent=c.label+' ×';b.setAttribute('aria-label',c.label+'を外す');b.onclick=()=>{selected.delete(id);marketStates.set(key,[...selected]);renderChips();draw()};chips.append(b)}}
 function clear(){group?.remove();group=null;drawn=[];svg.setAttribute('viewBox',base);delete svg.policyOverlayContext;delete svg.rateOverlayContexts}
 function nearest(e){if(!drawn.length)return;const matrix=svg.getScreenCTM();if(!matrix)return;const p=new DOMPoint(e.clientX,e.clientY).matrixTransform(matrix.inverse());if(p.x<left||p.x>right)return;
  readout.textContent=drawn.map(s=>{let a=0,b=s.rows.length-1;if(b<0)return '';while(a<b){const m=(a+b)>>1;if(s.rows[m].x<p.x)a=m+1;else b=m}if(a&&Math.abs(s.rows[a-1].x-p.x)<Math.abs(s.rows[a].x-p.x))a--;const r=s.rows[a];return `${s.label} ${r.date}: ${format(r.value)} ${s.unit}`}).join(' ／ ');
 }
 async function draw(){
  const ticket=++generation;clear();const choices=[...(checkbox.checked?[{id:policyId,label:policyLabel,unit:'%',formula:'(DFEDTARL＋DFEDTARU)÷2'}]:[]),...[...selected].map(id=>treasuryChoices.find(c=>c.id===id))];
  if(!choices.length){readout.textContent='';return}readout.textContent='金利の保存データを読み込み中…';
  const result=await Promise.allSettled(choices.map(c=>load(c.id)));if(!alive||ticket!==generation||!svg.isConnected)return;
  const errors=[];
  result.forEach((r,i)=>{const c=choices[i];if(r.status==='rejected'){errors.push(c.label+'：'+r.reason.message);return}const rows=policyPoints(r.value.observations||[],timeline);if(!rows.some(r=>Number.isFinite(r.value))){errors.push(c.label+'：この期間は未収録');return}drawn.push({...c,rows,color:palette[i%palette.length],source:r.value.attribution||r.value.source,failed:r.value.status==='fetch_failed'})});
  if(!drawn.length){readout.textContent=errors.join(' ／ ');return}
  const units=['%','bp'].filter(u=>drawn.some(s=>s.unit===u));svg.setAttribute('viewBox',`${vx} ${vy} ${w+units.length*84} ${h}`);group=node('g',{'data-policy-overlay':'true'});
  for(const [j,unit] of units.entries()){
   const members=drawn.filter(s=>s.unit===unit),values=members.flatMap(s=>s.rows.filter(r=>Number.isFinite(r.value)).map(r=>r.value));let min=0,max=-Infinity;for(const value of values){min=Math.min(min,value);max=Math.max(max,value)}const pad=(max-min)*.06||1;min-=pad;max+=pad;const y=v=>top+(max-v)/(max-min)*(bottom-top),x=right+8+j*84;
   group.append(node('text',{x,y:top-10,fill:'#34495e','font-size':11},unit==='%'?'金利 %':'金利差 bp'));
   for(let i=0;i<=4;i++){const v=min+(max-min)*i/4;group.append(node('text',{x,y:y(v)+4,fill:'#34495e','font-size':11},Number(v.toFixed(unit==='%'?2:1)).toString()))}
   for(const s of members){group.append(node('path',{d:overlayPath(s.rows,y,s.id===policyId),stroke:s.color,'stroke-width':2.2,fill:'none','pointer-events':'none'}));const valid=s.rows.filter(r=>Number.isFinite(r.value));if(valid.length===1)group.append(node('circle',{cx:valid[0].x,cy:y(valid[0].value),r:3,fill:s.color}));}
  }
  svg.append(group);svg.rateOverlayContexts=drawn.map(s=>({label:s.label+' · 右軸 '+s.unit,color:s.color,source:s.source+' 計算: '+s.formula,observations:s.rows}));
  readout.replaceChildren();for(const s of drawn){const last=s.rows.filter(r=>Number.isFinite(r.value)).at(-1),span=document.createElement('span');span.style.color=s.color;span.textContent=`${s.label} ${last.date}: ${format(last.value)} ${s.unit}${s.failed?'（更新失敗・保存値）':''} ／ `;readout.append(span)}if(errors.length)readout.append(errors.join(' ／ '));
 }
 add.onclick=()=>{selected.add(picker.value);marketStates.set(key,[...selected]);renderChips();draw()};checkbox.onchange=()=>{states.set(key,checkbox.checked);draw()};svg.addEventListener('pointermove',nearest);svg.addEventListener('click',nearest);
 svg._policyCleanup=()=>{alive=false;bar.remove();group?.remove();svg.removeEventListener('pointermove',nearest);svg.removeEventListener('click',nearest);delete svg.policyOverlayContext;delete svg.rateOverlayContexts};
 renderChips();draw();
}
