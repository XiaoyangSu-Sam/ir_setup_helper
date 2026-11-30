
(()=>{'use strict';
const root=document.getElementById('gt-swatch'),q=s=>root.querySelector(s);
const cars={
 porsche:{make:'PORSCHE',model:'911 GT3 R <em>(992)</em>',name:'Porsche 911 GT3 R (992)',origin:'Garage 截图 · 中下压力耐力设定',pressure:'159',bias:'52.6',wing:'10.7',front:'37.9',manual:'https://s100.iracing.com/wp-content/uploads/2024/09/Porsche-911-GT3-R-992_V2.pdf'},
 ferrari:{make:'FERRARI',model:'296 <em>GT3</em>',name:'Ferrari 296 GT3',origin:'Garage 导出样本 · 纽北耐力设定',pressure:'159',bias:'51.1',wing:'3.0',front:'40.3',manual:'https://s100.iracing.com/wp-content/uploads/2024/06/Ferrari-296-GT3-V4.pdf'}
};
const state={car:'porsche',track:'general'};

const setups={
 porsche:{fuel:'100.0',frontWeight:'44.9',cross:'50.0',abs:6,tc:3,atSpeed:[44,45],hot:159,temp:40,tread:100,
   height:[50.1,50.1,56.3,56.3],weight:[3280,3281,4021,4021],spring:[280,280,320,320],gap:[15,15,20,20],camber:['−4.0','−4.0','−2.9','−2.9']},
 ferrari:{fuel:'104.0',frontWeight:'46.6',cross:'50.0',abs:5,tc:4,atSpeed:[66,62],hot:159,temp:39,tread:100,
   height:[70.1,70.2,70.1,70.1],weight:[3426,3427,3935,3933],spring:[230,230,210,210],gap:[15,15,40,40],camber:['−4.0','−4.0','−3.3','−3.3']}
};
let wheelMode='chassis';
function renderWheels(){
 const s=setups[state.car];
 const chassis=[['静态车高','mm',s.height],['车轮载荷','N',s.weight],['弹簧刚度','N/mm',s.spring],['缓冲胶间隙','mm',s.gap],['外倾角','°',s.camber]];
 const allWheels=value=>Array(4).fill(value);
 const tires=[['冷胎压','kPa',allWheels(cars[state.car].pressure)],['上次热胎压','kPa',allWheels(s.hot)],['上次胎温 · 外侧','°C',allWheels(s.temp)],['上次胎温 · 中间','°C',allWheels(s.temp)],['上次胎温 · 内侧','°C',allWheels(s.temp)],['胎面剩余 · 内中外相同','%',allWheels(s.tread)]];
 q('#sw-wheelrows').innerHTML=(wheelMode==='chassis'?chassis:tires).map(([label,unit,values])=>
  '<tr><th scope="row">'+label+' <small>'+unit+'</small></th>'+values.map(v=>'<td>'+(activeBaseline()?'—':v)+'</td>').join('')+'</tr>').join('');
 root.querySelectorAll('[data-mode]').forEach(button=>button.setAttribute('aria-pressed',String(button.dataset.mode===wheelMode)));
}
q('.wheel-switch').addEventListener('click',event=>{
 const button=event.target.closest('[data-mode]');
 if(button){wheelMode=button.dataset.mode;paintDashboard()}
});

const trackName=()=>q('#sw-track').selectedOptions[0]?.textContent || '通用';
const sampleName=()=>cars[state.car].origin;
const baseline=()=>window.workbenchContext?.baseline;
const activeBaseline=()=>{const item=baseline();return item?.workbench_car===state.car&&item.context===state.track?item:null};
window.workbenchBaselineName=()=>activeBaseline()?.name||sampleName();
function documents(){
 const c=cars[state.car];q('#sw-filectx').textContent=c.name+' · '+trackName();
 q('#sw-manual').href=c.manual;
}
function renderGuides(){
 const car=state.car,changes=garageSteps.changes(car),tech=garageSteps.tech(car),esc=garageSteps.esc;
 q('#garage-changes').hidden=!changes.length;
 q('#garage-changes-title').textContent=garageSteps.season(car)+' · 本赛季改动';
 q('#garage-changes-content').innerHTML=changes.map(item=>
  '<section data-change-level="'+esc(item.level)+'"><strong>'+esc(item.title)+'</strong> · '+esc(item.label)+garageSteps.source(item)+'</section>'
 ).join('');
 q('#garage-tech').hidden=!tech.length;
 q('#garage-tech-content').innerHTML=tech.map(item=>'<section><strong>'+esc(item.title)+'</strong>'+garageSteps.source(item)+'</section>').join('');
 const imported=activeBaseline(), original=q('#garage-file-fields');
 original.hidden=!imported;
 original.querySelector('dl').innerHTML=!imported?'':(imported.rows.length?
  imported.rows.map(({section,label,value})=>'<dt>'+esc([section,label].filter(Boolean).join(' › '))+'</dt><dd>'+esc(value)+'</dd>'):
  Object.entries(imported.settings).map(([path,value])=>'<dt>'+esc(path)+'</dt><dd>'+esc(value)+'</dd>')
 ).join('');
}
function summary(){
 const c=cars[state.car];q('#sw-make').textContent=c.make;q('#sw-title').innerHTML=c.model;
 q('#sw-portrait').src=state.car==='porsche'?'911-GT3-R-992.webp':'296-GT3.webp';
 q('#sw-portrait').alt=c.name+' 前侧视透明线稿';
 q('#sw-context').textContent=trackName();
 q('#sw-season').textContent=garageSteps.notice(state.car);
 activateCar();documents();renderGuides();
}
q('#sw-car').addEventListener('change',e=>{state.car=e.target.value;summary()});
q('#sw-track').addEventListener('change',e=>{state.track=e.target.value;summary()});
q('#sw-docs').addEventListener('click',e=>{const panel=q('#sw-files');panel.hidden=!panel.hidden;e.currentTarget.setAttribute('aria-expanded',String(!panel.hidden))});

const editors=new Map(), wheelCodes=['lf','rf','lr','rr'];
let view='car',activeId='';
const tabsEN=['TIRES/AERO','CHASSIS','DAMPERS','NOTES'];
const current=()=>editors.get(state.car);
function activateCar(){
 const p=q('#p992'),f=q('#f296');
 p.hidden=state.car!=='porsche';f.hidden=state.car!=='ferrari';
 if(!current()){
  const car=state.car,update=()=>{if(state.car===car&&editors.has(car))paintDashboard()};
  editors.set(car,car==='porsche'?mountPorsche(update):mountFerrari(f,update));
 }
 current().loadBaseline(activeBaseline());
 current().trackContext?.(state.track==='general'?'':trackName());showView(view);
}
function showView(next){
 view=next;root.dataset.view=view;
 root.querySelectorAll('[data-view]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.view===view)));
 current().theme(view);paintDashboard();
}
function compact(m,unit){
 if(!m)return '—';
 let v=m.value.replace(/degrees|deg|kPa|mm|N\/mm|Nm|\(ABS\)|\(TC\)|%| L$/gi,'').trim();
 if(unit==='pressure'&&m.value.includes('kPa'))v=m.value.replace('kPa','').trim();
 return v;
}
let wheelChannel='p';
const channels={p:['冷胎压','kPa'],h:['静态车高','mm'],cam:['外倾角','°']};
function paintDashboard(){
 const api=current();if(!api)return;
 const m=id=>api.meta(id),c=cars[state.car],s=setups[state.car];
 renderWheels();

 const file=activeBaseline();
 const changedAero=['wing','frh','aeroRearHeight'].some(k=>m(k)?.dirty);
 q('#sw-left').innerHTML='<h2 class="cluster-title">'+channels[wheelChannel][0]+' <small>'+channels[wheelChannel][1]+'</small></h2><div class="pressure-list">'+wheelCodes.map((k,i)=>{
 const id=k+wheelChannel;return '<div class="pressure-row" data-wheel="'+id+'"><span>'+['左前','右前','左后','右后'][i]+' <small>'+k.toUpperCase()+'</small></span>'+inlineStep(id,compact(m(id)).replace(' deg',''),['左前','右前','左后','右后'][i]+channels[wheelChannel][0])+'<i class="line-port"></i></div>'
 }).join('')+'</div>';
 q('#sw-right').innerHTML='<div class="wing-read"><span>尾翼角度</span>'+inlineStep('wing',compact(m('wing'))+'°','尾翼角度')+'</div>';
 const reg=(title,body)=>'<div><span class="read-label">'+title+'</span><b>'+body+'</b></div>';
 q('#sw-register').innerHTML=reg('前轮刹车比例',inlineStep('bias',compact(m('bias'))+'%','前轮刹车比例'))+reg('ABS · 防抱死',inlineStep('abs',compact(m('abs')),'ABS'))+reg('TC · 牵引力控制',inlineStep('tc',compact(m('tc')),'TC'))+reg('油量',inlineStep('fuel',compact(m('fuel'))+' L','油量'));
 q('#sw-register').insertAdjacentHTML('beforeend',reg('气动计算前车高',inlineStep('frh',compact(m('frh'))+' mm','气动计算前车高'))+reg('气动计算后车高',inlineStep('aeroRearHeight',compact(m('aeroRearHeight'))+' mm','气动计算后车高'))+reg('前轴下压力',changedAero?'待游戏计算':file?'—':c.front+'%')+reg('前轴静态配重',file?'—':s.frontWeight+'%')+reg('交叉配重',file?'—':s.cross+'%')+reg('前分流板中央高度 · 基准',file?'—':state.car==='porsche'?'55.4 mm':'70.2 mm'));
 paintGroups();
 const suffixes=wheelMode==='chassis'?['h',null,'sp','gap','cam']:['p'];
 for(const [i,suffix] of suffixes.entries()){if(!suffix)continue;const tr=q('#sw-wheelrows').rows[i];
  let related;
  wheelCodes.forEach((code,j)=>{const id=code+suffix,v=m(id);if(!v)return;
   const cell=tr.cells[j+1],change=garageSteps.fieldChange(state.car,id);
   const value=v.value.replace(/\s*(N\/mm|mm|deg|kPa)$/,'');cell.innerHTML=inlineStep(id,value,['左前','右前','左后','右后'][j]+v.zh);
   if(change){cell.dataset.changeLevel=change.level;related=change}
  });
  if(related){tr.cells[0].dataset.changeLevel=related.level;tr.cells[0].insertAdjacentHTML('beforeend',garageSteps.changeBadge(state.car,related))}
 }
 requestAnimationFrame(drawLeaders);
 paintDraft();
 q('#sw-origin').textContent=window.workbenchBaselineName();
}
function paintDraft(){
 const fields=current().fields().filter(field=>field.dirty),esc=garageSteps.esc;
 const jump=q('#open-draft-list');
 jump.hidden=!fields.length;
 jump.textContent='本次改动 · '+fields.length;
 q('#draft-status').textContent=fields.length?'已改 '+fields.length+' 项 · 草稿待本场 Garage 检查':'当前使用基准。';
 q('#draft-list').innerHTML=fields.map(field=>'<li><div><strong>'+esc(field.zh||field.label)+'</strong><small>'+
  esc(tabsEN[field.tab]+' › '+field.group+' › '+field.label)+'</small></div><b>'+esc(field.base)+' <span>→</span> '+esc(field.value)+
  '</b><button type="button" data-locate-garage="'+esc(field.id)+'">定位到 Garage</button></li>').join('');
}
function paintEdit(id){
 const m=current().meta(id);if(!m)return;
 q('#edit-path').textContent=[tabsEN[m.tab],m.group,m.label].join('  ›  ');
 q('#edit-name').textContent=m.zh||m.label;q('#edit-tip').textContent=m.hint||'';
 q('#edit-steps').innerHTML=garageSteps.controls(id,m.zh||m.label,m.steps);
 q('#edit-base').textContent='基准 '+m.base+(m.dirty?' · 草稿已更新，待游戏车检':'');
 const evidence=q('#edit-evidence');evidence.textContent=m.steps.note;
 if(m.steps.url){
  const link=document.createElement('a');link.href=m.steps.url;link.target='_blank';link.rel='noopener';link.textContent='查阅依据 ↗';
  evidence.append(' · ',link);
 }
 const change=garageSteps.fieldChange(state.car,id);
 q('#edit-season').innerHTML=change?garageSteps.changeBadge(state.car,change):'';
}

let selectedWheel='lfp',trigger=null;
function inlineStep(id,value,label){
 const steps=current().meta(id).steps,esc=garageSteps.esc;
 const button=(dir,text,available)=>'<button type="button" data-jog="'+dir+'" data-id="'+id+'" aria-label="'+esc(label+(dir<0?' 减一档':' 加一档'))+'" '+(available?'':'disabled')+'>'+text+'</button>';
 return '<span class="jog">'+button(-1,'−',steps.prev)+'<button type="button" class="jog-value" data-open-field="'+id+'" aria-label="'+esc(label+' '+value)+'">'+esc(value)+'</button>'+button(1,'+',steps.next)+'</span>';
}
const diagram=q('.schematic'),image=q('#sw-portrait');
q('#wheel-channel').onchange=e=>{wheelChannel=e.target.value;selectedWheel=selectedWheel.slice(0,2)+wheelChannel;paintDashboard()};
function paintGroups(){
 const fields=current().fields().filter(v=>!v.reading);
 const groups=[
  ['刹车脚感', /^(Front master cyl\.|Rear master cyl\.|Brake pads)$/],
  ['转向与弯中平衡', /ARB|toe-in/i],
  ['出弯与直道', /Gear stack|Friction Faces|Diff preload|Throttle shape/i],
  ['颠簸与路肩', /damping/i]
 ];
 const esc=garageSteps.esc;
 const expanded=new Set([...q('#other-fields').querySelectorAll('details[open]')].map(group=>group.dataset.task));
 q('#other-fields').innerHTML=groups.map(([title,labels])=>{
  const items=fields.filter(field=>labels.test(field.label));
  return items.length?'<details data-task="'+esc(title)+'"'+(expanded.has(title)?' open':'')+'><summary>'+esc(title)+'</summary>'+items.map(v=>'<div class="catalog-row"><span>'+esc(v.zh||v.label)+
    '<small>'+esc(v.group)+'</small></span>'+inlineStep(v.id,v.value,v.zh||v.label)+'</div>').join('')+'</details>':'';
 }).join('');
}
window.workbenchSetup=()=>({car:state.car,profile:current().scope(),baseline:window.workbenchBaselineName(),fields:current().fields().map(({id,tab,group,label,zh,base,value,dirty,reading})=>({id,tab,group,label,zh,base,value,dirty,reading}))});
function drawLeaders(){
 if(!diagram.offsetWidth||!image.offsetWidth||!current())return;
 const box=diagram.getBoundingClientRect(),img=image.getBoundingClientRect(),svg=q('.leaders');
 const anchors=state.car==='porsche'?[[.47,.785],[.104,.71],[.855,.68],[.67,.59]]:[[.45,.79],[.11,.72],[.867,.665],[.69,.56]];
 svg.setAttribute('viewBox','0 0 '+box.width+' '+box.height);
 svg.innerHTML=wheelCodes.map((c,i)=>{
  const id=c+wheelChannel,row=q('[data-wheel="'+id+'"]'),port=row.querySelector('.line-port').getBoundingClientRect();
  row.classList.toggle('selected',id===selectedWheel);
  const x=port.right-box.left,y=port.top+port.height/2-box.top,tx=img.left-box.left+anchors[i][0]*img.width,ty=img.top-box.top+anchors[i][1]*img.height,bend=Math.min(tx-7,x+10+4*i);
  return '<g class="'+(id===selectedWheel?'hot ':'')+(i%2?'far':'')+'"><path d="M'+x+' '+y+' H'+bend+' L'+(tx-11)+' '+ty+' H'+tx+'"/><circle cx="'+tx+'" cy="'+ty+'" r="3"/></g>'
 }).join('');
}
new ResizeObserver(drawLeaders).observe(diagram);image.addEventListener('load',drawLeaders);
function selectWheel(id){if(wheelCodes.some(c=>c+wheelChannel===id)){selectedWheel=id;drawLeaders()}}
function openEdit(id,btn,event){
 if(!current().meta(id))return;
 const d=q('#edit-popup');activeId=id;trigger=btn;selectWheel(id);paintEdit(id);
 if(!d.open)d.showModal();
 const r=btn.getBoundingClientRect(),pointer=event.detail>0;
 const x=pointer?event.clientX:r.left,y=pointer?event.clientY:r.bottom;
 const rect=d.getBoundingClientRect();
 d.style.left=Math.max(6,Math.min(innerWidth-rect.width-6,x+6))+'px';
 d.style.top=Math.max(6,Math.min(innerHeight-rect.height-6,y+rect.height+8<innerHeight?y+8:y-rect.height-6))+'px';
 (d.querySelector('[data-dir]:enabled')||q('#go-game')).focus({preventScroll:true});
}
q('#edit-popup').addEventListener('close',()=>{if(trigger?.isConnected)trigger.focus({preventScroll:true})});
q('#edit-popup').addEventListener('click',e=>{if(e.target===q('#edit-popup')){const r=e.target.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)e.target.close()}});
root.addEventListener('click',e=>{
 const btn=e.target.closest('button');if(!btn)return;
 if(btn.dataset.locateGarage){showView('game');current().locate(btn.dataset.locateGarage)}
 if(view==='car'&&btn.closest('#p992')&&(btn.hasAttribute('data-locate')||btn.dataset.action==='findField'))showView('game');
 if(btn.hasAttribute('data-view')){showView(btn.dataset.view);document.querySelector('#layout').scrollTop=0}
 if(btn.hasAttribute('data-open-field'))openEdit(btn.dataset.openField,btn,e);
 if(btn.hasAttribute('data-jog')){
 const id=btn.dataset.id,jog=btn.dataset.jog,scope=btn.closest('td')?'#sw-wheelrows':btn.closest('.pressure-row')?'#sw-left':btn.closest('#sw-right')?'#sw-right':btn.closest('.catalog')?'#other-fields':'#sw-register';
 if(current().step(id,Number(jog))){selectWheel(id);q(scope+' [data-id="'+id+'"][data-jog="'+jog+'"]:enabled')?.focus({preventScroll:true})}
 }
});


q('#edit-steps').addEventListener('click',e=>{
 const button=e.target.closest('[data-dir]');if(!button||button.disabled)return;
 const dir=button.dataset.dir;
 if(!current().step(activeId,Number(dir)))return;
 paintEdit(activeId);
 (q('#edit-steps [data-dir="'+dir+'"]:enabled')||q('#edit-steps button:enabled')||q('#go-game')).focus();
});
q('#go-game').onclick=()=>{q('#edit-popup').close();showView('game');current().locate(activeId)};
q('#open-draft-list').onclick=()=>q('.draft-summary').scrollIntoView({block:'center',inline:'nearest'});
q('#export-list').onclick=()=>{
 const api=current(),rows=api.fields().filter(m=>!m.reading).map(m=>[tabsEN[m.tab],m.group,m.label,m.zh,m.base,m.value,m.dirty?'已调整':'基准'].join('\t'));
 const heading=[cars[state.car].name,api.scope(),q('#sw-track').selectedOptions[0].textContent].join(' · ');
 const blob=new Blob(['\ufeff'+heading+'\r\nGarage 页\t分组\t游戏原名\t中文\t基准值\t草稿值\t状态\r\n'+rows.join('\r\n')],{type:'text/plain;charset=utf-8'});
 const a=document.createElement('a'),url=URL.createObjectURL(blob);a.href=url;a.download=cars[state.car].name+'-设定对照.txt';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
};


function loadContext(){
 const select=q('#sw-track');
 select.replaceChildren(new Option('通用预览','general'),...(window.workbenchContext?.tracks??[]).map(({value,label})=>new Option(label,value)));
 if([...select.options].some(option=>option.value===state.track))select.value=state.track;
 state.track=select.value;
 summary();
}
document.addEventListener('workbench-context',loadContext);
garageSteps.ready.then(loadContext);
})();
