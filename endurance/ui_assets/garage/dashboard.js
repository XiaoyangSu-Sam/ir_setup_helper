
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
function renderSetup(){
 const s=setups[state.car];
 const readouts=[
  ['油量',s.fuel,'L'],['前轴重量占比',s.frontWeight,'%'],['交叉配重',s.cross,'%'],
  ['ABS / 牵引力控制',s.abs+' / '+s.tc,''],['气动计算车高 · 前 / 后',s.atSpeed.join(' / '),'mm']
 ];
 q('#sw-register').innerHTML=readouts.map(([label,value,unit])=>
  '<div><span class="read-label">'+label+'</span><b>'+value+' <small>'+unit+'</small></b></div>').join('');
 renderWheels();
}
function renderWheels(){
 const s=setups[state.car];
 const chassis=[['静态车高','mm',s.height],['车轮载荷','N',s.weight],['弹簧刚度','N/mm',s.spring],['缓冲胶间隙','mm',s.gap],['外倾角','°',s.camber]];
 const allWheels=value=>Array(4).fill(value);
 const tires=[['冷胎压','kPa',allWheels(cars[state.car].pressure)],['上次热胎压','kPa',allWheels(s.hot)],['上次胎温 · 外侧','°C',allWheels(s.temp)],['上次胎温 · 中间','°C',allWheels(s.temp)],['上次胎温 · 内侧','°C',allWheels(s.temp)],['胎面剩余 · 内中外相同','%',allWheels(s.tread)]];
 q('#sw-wheelrows').innerHTML=(wheelMode==='chassis'?chassis:tires).map(([label,unit,values])=>
  '<tr><th scope="row">'+label+' <small>'+unit+'</small></th>'+values.map(v=>'<td>'+v+'</td>').join('')+'</tr>').join('');
 root.querySelectorAll('[data-mode]').forEach(button=>button.setAttribute('aria-pressed',String(button.dataset.mode===wheelMode)));
}
q('.wheel-switch').addEventListener('click',event=>{
 const button=event.target.closest('[data-mode]');
 if(button){wheelMode=button.dataset.mode;paintDashboard()}
});

const files=new Map();
function metric(code,zh,value,unit){return '<div class="metric"><label>'+code+'</label><div class="zh">'+zh+'</div><div class="num">'+value+' <small>'+unit+'</small></div></div>'}
function contextKey(){return state.car+'/'+state.track}
function documents(){
 const c=cars[state.car];q('#sw-filectx').textContent=c.name+' · '+(state.track==='general'?'General':'Sebring');
 q('#sw-manual').href=c.manual;const names=files.get(contextKey())||[];
 q('#sw-filelist').textContent=names.length?names.join('　/　'):'已收录官方车型手册';q('#sw-upload').value='';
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
}
function summary(){
 const c=cars[state.car];q('#sw-make').textContent=c.make;q('#sw-title').innerHTML=c.model;
 q('#sw-left').innerHTML=metric('COLD PRESSURE','冷胎压 · 四轮',c.pressure,'kPa')+metric('BRAKE BIAS','前轮刹车比例',c.bias,'%');
 q('#sw-right').innerHTML=metric('REAR WING','尾翼角度',c.wing,'°')+metric('FRONT DOWNFORCE','前轴下压力占比',c.front,'%');
 q('#sw-portrait').src=state.car==='porsche'?'911-GT3-R-992.webp':'296-GT3.webp';
 q('#sw-portrait').alt=c.name+' 前侧视透明线稿';
 renderSetup();
 q('#sw-origin').textContent=c.origin;q('#sw-context').textContent=state.track==='general'?'GENERAL · 通用':'SEBRING · INTERNATIONAL';
 q('#sw-season').textContent=garageSteps.notice(state.car);
 activateCar();documents();renderGuides();
}
q('#sw-car').addEventListener('change',e=>{state.car=e.target.value;summary()});
q('#sw-track').addEventListener('change',e=>{state.track=e.target.value;summary()});
q('#sw-docs').addEventListener('click',e=>{const panel=q('#sw-files');panel.hidden=!panel.hidden;e.currentTarget.setAttribute('aria-expanded',String(!panel.hidden))});
q('#sw-upload').addEventListener('change',e=>{const f=e.target.files[0];if(f){const key=contextKey(),items=files.get(key)||[];if(!items.includes(f.name))items.push(f.name);files.set(key,items);documents()}});

const recentField=new Map();
const editors=new Map(), wheelCodes=['lf','rf','lr','rr'];
let view='car',activeId='';
const tabsEN=['TIRES/AERO','CHASSIS','DAMPERS','NOTES'];
const current=()=>editors.get(state.car);
const docLinks=q('#sw-links');
docLinks.addEventListener('submit',e=>{
 e.preventDefault();const box=docLinks.querySelector('input');let u;
 try{u=new URL(box.value)}catch{return}
 if(u.protocol!=='https:'||!(u.hostname==='iracing.com'||u.hostname.endsWith('.iracing.com'))){box.setCustomValidity('请输入 iRacing 官方 HTTPS 链接');box.reportValidity();return}
 const key=contextKey(),values=files.get(key)||[];if(!values.includes(u.href))values.push(u.href);files.set(key,values);box.value='';documents()
});
docLinks.querySelector('input').oninput=e=>e.target.setCustomValidity('');
function activateCar(){
 const p=q('#p992'),f=q('#f296');
 p.hidden=state.car!=='porsche';f.hidden=state.car!=='ferrari';
 if(!current()){
  const car=state.car,update=()=>{if(state.car===car&&editors.has(car))paintDashboard()};
  editors.set(car,car==='porsche'?mountPorsche(update):mountFerrari(f,update));
 }
 current().trackContext?.(state.track);showView(view);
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
function editButton(id,label,value){
 const b=document.createElement('button');b.type='button';b.dataset.openField=id;b.className='value-edit';b.textContent=value;b.setAttribute('aria-label',label+'，'+value+'，调整');return b;
}
function paintDashboard(){
 const api=current();if(!api)return;
 const m=id=>api.meta(id),c=cars[state.car],s=setups[state.car];
 renderWheels();
 const all=wheelCodes.map(k=>compact(m(k+'p'),'pressure'));
 const pressure=all.every(v=>v===all[0])?all[0]:'分轮';
 q('#sw-left').innerHTML=metric('COLD PRESSURE',pressure==='分轮'?'冷胎压 · 见四轮':'冷胎压 · 四轮',pressure,pressure==='分轮'?'':'kPa')+metric('BRAKE BIAS','前轮刹车比例',compact(m('bias')),'%');
 const aeroChanged=['wing','frh','aeroRearHeight'].some(k=>m(k)?.dirty);
 q('#sw-right').innerHTML=metric('REAR WING','尾翼角度',compact(m('wing')),'°')+metric('FRONT DOWNFORCE','前轴下压力占比',aeroChanged?'待计算':c.front,aeroChanged?'':'%');
 function makeAction(el,id){const b=editButton(id,m(id).zh,el.textContent.trim());b.innerHTML=el.innerHTML;el.replaceChildren(b)}
 makeAction(q('#sw-left .metric:first-child .num'),'lfp');makeAction(q('#sw-left .metric:last-child .num'),'bias');makeAction(q('#sw-right .num'),'wing');
 const registers=q('#sw-register').children;
 registers[0].querySelector('b').textContent=compact(m('fuel'))+' L';makeAction(registers[0].querySelector('b'),'fuel');
 registers[3].querySelector('b').replaceChildren(editButton('abs','ABS',compact(m('abs'))),' / ',editButton('tc','牵引力控制',compact(m('tc'))));
 registers[4].querySelector('b').replaceChildren(editButton('frh','行驶中前车高',compact(m('frh'))),' / ',editButton('aeroRearHeight','行驶中后车高',compact(m('aeroRearHeight'))),' mm');
 const suffixes=wheelMode==='chassis'?['h',null,'sp','gap','cam']:['p'];
 for(const [i,suffix] of suffixes.entries()){if(!suffix)continue;const tr=q('#sw-wheelrows').rows[i];
  let related;
  wheelCodes.forEach((code,j)=>{const id=code+suffix,v=m(id);if(!v)return;
   const cell=tr.cells[j+1],change=garageSteps.fieldChange(state.car,id);
   const value=v.value.replace(/\s*(N\/mm|mm|deg|kPa)$/,'');cell.replaceChildren(editButton(id,['左前','右前','左后','右后'][j]+v.zh,value));
   if(change){cell.dataset.changeLevel=change.level;related=change}
  });
  if(related){tr.cells[0].dataset.changeLevel=related.level;tr.cells[0].insertAdjacentHTML('beforeend',garageSteps.changeBadge(state.car,related))}
 }
 q('#sw-origin').textContent=c.origin+(api.fields().some(v=>v.dirty)?' · 已试调':'');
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
function openEdit(id){
 if(!current().meta(id))return;
 const dialog=q('#edit-popup');activeId=id;recentField.set(state.car,id);
 paintEdit(id);
 if(!dialog.open)dialog.showModal();
 (dialog.querySelector('[data-dir]:enabled')||q('#go-game')).focus();
}
root.addEventListener('click',e=>{
 const btn=e.target.closest('button');if(!btn)return;
 if(btn.hasAttribute('data-view')){showView(btn.dataset.view);if(view==='game'&&recentField.has(state.car))current().locate(recentField.get(state.car))}
 if(btn.hasAttribute('data-open-field'))openEdit(btn.dataset.openField);
});
q('#edit-steps').addEventListener('click',e=>{
 const button=e.target.closest('[data-dir]');if(!button||button.disabled)return;
 const dir=button.dataset.dir;
 if(!current().step(activeId,Number(dir)))return;
 paintEdit(activeId);
 (q('#edit-steps [data-dir="'+dir+'"]:enabled')||q('#edit-steps button:enabled')||q('#go-game')).focus();
});
q('#go-game').onclick=()=>{q('#edit-popup').close();showView('game');current().locate(activeId)};
q('#export-list').onclick=()=>{
 const api=current(),rows=api.fields().filter(m=>!m.reading).map(m=>[tabsEN[m.tab],m.group,m.label,m.zh,m.base,m.value,m.dirty?'已调整':'基准'].join('\t'));
 const heading=[cars[state.car].name,api.scope(),q('#sw-track').selectedOptions[0].textContent].join(' · ');
 const blob=new Blob(['\ufeff'+heading+'\r\nGarage 页\t分组\t游戏原名\t中文\t基准值\t草稿值\t状态\r\n'+rows.join('\r\n')],{type:'text/plain;charset=utf-8'});
 const a=document.createElement('a'),url=URL.createObjectURL(blob);a.href=url;a.download=cars[state.car].name+'-设定对照.txt';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
};


garageSteps.ready.then(summary);
})();
