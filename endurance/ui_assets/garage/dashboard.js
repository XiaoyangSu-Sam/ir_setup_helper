
(()=>{'use strict';
const root=document.getElementById('gt-swatch'),q=s=>root.querySelector(s);
const cars={
 porsche:{make:'PORSCHE',model:'911 GT3 R <em>(992)</em>',name:'Porsche 911 GT3 R (992)',origin:'Garage 截图 · 中下压力耐力设定',pressure:'159',bias:'52.6',wing:'10.7',front:'37.9',manual:'https://s100.iracing.com/wp-content/uploads/2024/09/Porsche-911-GT3-R-992_V2.pdf'},
 ferrari:{make:'FERRARI',model:'296 <em>GT3</em>',name:'Ferrari 296 GT3',origin:'Garage 导出样本 · 纽北耐力设定',pressure:'159',bias:'51.1',wing:'3.0',front:'40.3',manual:'https://s100.iracing.com/wp-content/uploads/2024/06/Ferrari-296-GT3-V4.pdf'}
};
const state={car:'porsche',track:'general',sector:0,turn:3};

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
const path=(d,attrs='')=>'<path d="'+d+'" '+attrs+'/>';
function metric(code,zh,value,unit){return '<div class="metric"><label>'+code+'</label><div class="zh">'+zh+'</div><div class="num">'+value+' <small>'+unit+'</small></div></div>'}
function contextKey(){return state.car+'/'+state.track}
function documents(){
 const c=cars[state.car];q('#sw-filectx').textContent=c.name+' · '+(state.track==='general'?'General':'Sebring');
 q('#sw-manual').href=c.manual;const names=files.get(contextKey())||[];
 q('#sw-filelist').textContent=names.length?names.join('　/　'):'已收录官方车型手册';q('#sw-upload').value='';
}
function summary(){
 const c=cars[state.car];q('#sw-make').textContent=c.make;q('#sw-title').innerHTML=c.model;
 q('#sw-left').innerHTML=metric('COLD PRESSURE','冷胎压 · 四轮',c.pressure,'kPa')+metric('BRAKE BIAS','前轮刹车比例',c.bias,'%');
 q('#sw-right').innerHTML=metric('REAR WING','尾翼角度',c.wing,'°')+metric('FRONT DOWNFORCE','前轴下压力占比',c.front,'%');
 q('#sw-portrait').src=state.car==='porsche'?'911-GT3-R-992.webp':'296-GT3.webp';
 q('#sw-portrait').alt=c.name+' 前侧视透明线稿';
 renderSetup();
 q('#sw-origin').textContent=c.origin;q('#sw-context').textContent=state.track==='general'?'GENERAL · 通用':'SEBRING · 圈速对照';
 activateCar();documents();q('#sw-timing').hidden=state.track==='general';if(state.track!=='general')timing();
}
// Geographic outline redrawn from the Sebring facility map. Sector boundaries and lap observations are illustrative.
const sections=[
 'M460 560 H642 Q688 560 699 534 Q714 508 700 466 Q681 407 682 368 L682 311 Q682 295 669 296 Q641 297 629 280 Q619 262 599 268 Q585 270 576 291',
 'M576 291 Q567 304 555 336 Q539 374 495 395 Q465 418 414 419 H257 Q235 419 244 398 Q253 385 257 371 Q267 329 299 303 Q312 293 345 281 Q377 271 397 254 Q416 237 442 204 L490 147 Q506 124 517 140 Q548 190 583 182 Q609 180 630 162 Q642 151 655 151',
 'M655 151 L703 151 Q729 148 729 188 L726 373 Q722 397 735 424 Q752 469 795 512 Q824 541 808 571 Q793 604 795 632 Q805 673 768 678 H338 Q309 677 286 655 Q257 626 280 586 Q295 561 324 560 H460'
];
const points=[[698,535,724,546],[685,417,657,419],[679,299,703,290],[629,280,647,262],[593,270,580,244],[550,348,525,335],[246,414,218,430],[290,311,261,300],[392,259,374,241],[509,135,509,111],[568,182,562,207],[632,162,631,136],[719,159,748,144],[728,389,752,378],[812,550,836,548],[791,662,817,678],[274,616,248,635]];
const sectorOf=i=>i<5?0:i<12?1:2;
// Times below are synthetic cumulative timestamps at corner exits, measured from the start line.
const datasets={
 porsche:{ref:[9200,16720,26000,29120,33930,40120,46510,52100,59290,66310,71340,75640,82460,90220,98430,104650,116840],delta:[80,185,500,410,350,260,410,130,55,-50,-115,-180,-80,90,270,200,410],refLap:121200,lapDelta:380,km:[149,196,116,121,104,163,78,181,202,99,142,171,109,196,122,106,125]},
 ferrari:{ref:[9330,16840,26270,29420,34180,40460,46920,52480,59610,66790,71820,76120,83020,90900,99000,105300,117480],delta:[-40,90,230,185,150,190,300,215,70,-20,-80,-150,-110,30,200,150,250],refLap:121860,lapDelta:210,km:[147,193,117,123,103,162,79,180,201,101,142,170,107,197,124,104,126]}
};
const velocities=[-1,2,-3,-1,1,0,-3,2,1,3,2,1,-2,-1,-2,0,1];
const t=ms=>(ms/1000).toFixed(3),lap=ms=>Math.floor(ms/60000)+':'+t(ms%60000).padStart(6,'0'),sign=ms=>(ms>0?'+':ms<0?'−':'')+t(Math.abs(ms)),tone=ms=>ms>0?'slower':ms<0?'faster':'';
const cell=(label,val,cl='')=>'<div><small>'+label+'</small><b class="tt '+cl+'">'+val+'</b></div>';
function map(){
 const lines=sections.map((d,i)=>path(d,'fill="none" stroke="'+(i===state.sector?'#c9afe6':'#859b9a')+'" stroke-width="9" stroke-linecap="round"')+path(d,'fill="none" stroke="#101819" stroke-width="4"')).join('');
 const marks=points.map(([x,y,tx,ty],i)=>{const selected=i+1===state.turn,txt='T'+String(i+1).padStart(2,'0');
 return '<g class="mapturn" role="button" aria-label="'+txt+'" tabindex="0" data-turn="'+(i+1)+'"><title>'+txt+' · '+t(datasets[state.car].ref[i])+' s</title><path d="M'+x+' '+y+' L'+tx+' '+ty+'" stroke="#77908c" stroke-width="1.5"/><circle cx="'+x+'" cy="'+y+'" r="'+(selected?7:3)+'" fill="'+(selected?'#efd592':'#84beb4')+'"/><rect x="'+(tx-18)+'" y="'+(ty-11)+'" width="36" height="22" rx="2" fill="'+(selected?'#e8cf8d':'#16282a')+'"/><text x="'+tx+'" y="'+(ty+6)+'" text-anchor="middle" font-size="18" fill="'+(selected?'#151a18':'#a2dfd8')+'">'+txt+'</text>'+(sectorOf(i)===state.sector?'<text x="'+tx+'" y="'+(ty+25)+'" text-anchor="middle" font-size="15" fill="'+(datasets[state.car].delta[i]>0?'#f0d394':'#7ae1d1')+'">'+sign(datasets[state.car].delta[i])+'</text>':'')+'</g>'}).join('');
 q('#sw-map').innerHTML='<g transform="translate(-190,-74)" font-family="SwRaj,Bahnschrift,sans-serif" font-weight="600">'+lines+marks+'<path d="M460 550v20" stroke="white" stroke-width="3"/><text x="455" y="588" fill="#c5d2cf" font-size="17">S/F →</text>'+[[610,367],[383,207],[750,491]].map(([x,y],i)=>'<text x="'+x+'" y="'+y+'" fill="'+(i===state.sector?'#dac1f4':'#a0b1aa')+'" font-size="20">S'+(i+1)+'</text>').join('')+'</g>';
}
function timing(){
 const d=datasets[state.car],s=state.sector,i=state.turn-1;
 const ends=[d.ref[4],d.ref[11],d.refLap],diff=[d.delta[4],d.delta[11],d.lapDelta];
 const standard=ends[s]-(ends[s-1]||0),gap=diff[s]-(diff[s-1]||0);
 q('#sw-totals').innerHTML=cell('标准圈',lap(d.refLap))+cell('我的圈',lap(d.refLap+d.lapDelta))+cell('整圈 Δ',sign(d.lapDelta),tone(d.lapDelta));
 q('#sw-sectors').innerHTML=[0,1,2].map(v=>'<button type="button" data-sector="'+v+'" aria-pressed="'+(v===s)+'">SECTOR '+(v+1)+'</button>').join('');
 q('#sw-sectimes').innerHTML=cell('标准分段',t(standard))+cell('我的分段',t(standard+gap))+cell('分段 Δ',sign(gap),tone(gap));
 q('#sw-corner').innerHTML='<strong>T'+String(i+1).padStart(2,'0')+'</strong>　弯中最低速度　'+d.km[i]+' → '+(d.km[i]+velocities[i])+' km/h<br><small>上一计时点至本弯　'+t(d.ref[i]-(d.ref[i-1]||0))+' → '+t(d.ref[i]+d.delta[i]-(d.ref[i-1]||0)-(d.delta[i-1]||0))+' s</small>';
 q('#sw-turns').innerHTML='<table><thead><tr><th>弯号</th><th>标准通过 / s</th><th>我的通过 / s</th><th>累计 Δ / s</th></tr></thead><tbody>'+d.ref.map((r,j)=>sectorOf(j)!==s?'':'<tr class="'+(j===i?'selected':'')+'"><td><button data-turn="'+(j+1)+'">T'+String(j+1).padStart(2,'0')+'</button></td><td>'+t(r)+'</td><td>'+t(r+d.delta[j])+'</td><td class="'+tone(d.delta[j])+'">'+sign(d.delta[j])+'</td></tr>').join('')+'</tbody></table>';
 map();
}
function selectTurn(turn){state.turn=turn;state.sector=sectorOf(turn-1);timing()}
root.addEventListener('click',e=>{
 const hit=e.target.closest('[data-turn],[data-sector]');if(!hit)return;
 if(hit.hasAttribute('data-turn'))selectTurn(Number(hit.dataset.turn));
 else{state.sector=Number(hit.dataset.sector);state.turn=[3,7,15][state.sector];timing()}
 const s=hit.hasAttribute('data-turn')?(hit.matches('g')?'#sw-map':'#sw-turns')+' [data-turn="'+state.turn+'"]':'#sw-sectors [data-sector="'+state.sector+'"]';q(s)?.focus({preventScroll:true});
});
q('#sw-map').addEventListener('keydown',e=>{const g=e.target.closest('[data-turn]');if(g&&(e.key==='Enter'||e.key===' ')){e.preventDefault();g.dispatchEvent(new MouseEvent('click',{bubbles:true}))}});
q('#sw-car').addEventListener('change',e=>{state.car=e.target.value;state.sector=0;state.turn=3;summary()});
q('#sw-track').addEventListener('change',e=>{state.track=e.target.value;state.sector=0;state.turn=3;summary()});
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
  wheelCodes.forEach((code,j)=>{const id=code+suffix,v=m(id);if(!v)return;
   const value=v.value.replace(/\s*(N\/mm|mm|deg|kPa)$/,'');tr.cells[j+1].replaceChildren(editButton(id,['左前','右前','左后','右后'][j]+v.zh,value))})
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


summary();
})();
