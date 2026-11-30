const ferrariExport=[
 [
  "TIRE TYPE",
  [
   [
    "Tire type",
    "Dry"
   ]
  ]
 ],
 [
  "LEFT FRONT",
  [
   [
    "Starting pressure",
    "159 kPa"
   ],
   [
    "Last hot pressure",
    "159 kPa"
   ],
   [
    "Last temps O M I",
    "39C / 39C / 39C"
   ],
   [
    "Tread remaining",
    "100% / 100% / 100%"
   ]
  ]
 ],
 [
  "LEFT REAR",
  [
   [
    "Starting pressure",
    "159 kPa"
   ],
   [
    "Last hot pressure",
    "159 kPa"
   ],
   [
    "Last temps O M I",
    "39C / 39C / 39C"
   ],
   [
    "Tread remaining",
    "100% / 100% / 100%"
   ]
  ]
 ],
 [
  "RIGHT FRONT",
  [
   [
    "Starting pressure",
    "159 kPa"
   ],
   [
    "Last hot pressure",
    "159 kPa"
   ],
   [
    "Last temps I M O",
    "39C / 39C / 39C"
   ],
   [
    "Tread remaining",
    "100% / 100% / 100%"
   ]
  ]
 ],
 [
  "RIGHT REAR",
  [
   [
    "Starting pressure",
    "159 kPa"
   ],
   [
    "Last hot pressure",
    "159 kPa"
   ],
   [
    "Last temps I M O",
    "39C / 39C / 39C"
   ],
   [
    "Tread remaining",
    "100% / 100% / 100%"
   ]
  ]
 ],
 [
  "AERO BALANCE CALC",
  [
   [
    "Front RH at speed",
    "66 mm"
   ],
   [
    "Rear RH at speed",
    "62 mm"
   ],
   [
    "Rear Wing Angle",
    "3 degrees"
   ],
   [
    "% Front downforce",
    "40.3%"
   ]
  ]
 ],
 [
  "FRONT, BRAKES, LIGHTS",
  [
   [
    "ARB blades",
    "45 degrees"
   ],
   [
    "ARB options",
    "Large"
   ],
   [
    "Total toe-in",
    "-3.0 mm"
   ],
   [
    "Front master cyl.",
    "17.8 mm"
   ],
   [
    "Rear master cyl.",
    "19.1 mm"
   ],
   [
    "Brake pads",
    "Medium friction"
   ],
   [
    "Endurance lights",
    "Not Fitted"
   ],
   [
    "Night LED strip color",
    "OFF"
   ],
   [
    "Center front splitter height",
    "70.2 mm"
   ]
  ]
 ],
 [
  "LEFT FRONT",
  [
   [
    "Corner weight",
    "3426 N"
   ],
   [
    "Ride height",
    "70.1 mm"
   ],
   [
    "Bump rubber gap",
    "15 mm"
   ],
   [
    "Spring rate",
    "230 N/mm"
   ],
   [
    "Camber",
    "-4.0 deg"
   ]
  ]
 ],
 [
  "LEFT REAR",
  [
   [
    "Corner weight",
    "3935 N"
   ],
   [
    "Ride height",
    "70.1 mm"
   ],
   [
    "Bump rubber gap",
    "40 mm"
   ],
   [
    "Spring rate",
    "210 N/mm"
   ],
   [
    "Camber",
    "-3.3 deg"
   ],
   [
    "Toe-in",
    "+1.5 mm"
   ]
  ]
 ],
 [
  "REAR",
  [
   [
    "Fuel level",
    "104.0 L"
   ],
   [
    "ARB blades",
    "15 degrees"
   ],
   [
    "ARB options",
    "Large"
   ],
   [
    "Rear Wing Angle",
    "3 degrees"
   ]
  ]
 ],
 [
  "IN-CAR ADJUSTMENTS",
  [
   [
    "Brake pressure bias",
    "51.1%"
   ],
   [
    "ABS setting",
    "5 (ABS)"
   ],
   [
    "TC setting",
    "4 (TC)"
   ],
   [
    "Throttle shape setting",
    "1 (PED)"
   ],
   [
    "Dash display page",
    "Race"
   ],
   [
    "%F WtDist",
    "46.6%"
   ],
   [
    "Cross weight",
    "50.0%"
   ]
  ]
 ],
 [
  "RIGHT FRONT",
  [
   [
    "Corner weight",
    "3427 N"
   ],
   [
    "Ride height",
    "70.2 mm"
   ],
   [
    "Bump rubber gap",
    "15 mm"
   ],
   [
    "Spring rate",
    "230 N/mm"
   ],
   [
    "Camber",
    "-4.0 deg"
   ]
  ]
 ],
 [
  "RIGHT REAR",
  [
   [
    "Corner weight",
    "3933 N"
   ],
   [
    "Ride height",
    "70.1 mm"
   ],
   [
    "Bump rubber gap",
    "40 mm"
   ],
   [
    "Spring rate",
    "210 N/mm"
   ],
   [
    "Camber",
    "-3.3 deg"
   ],
   [
    "Toe-in",
    "+1.5 mm"
   ]
  ]
 ],
 [
  "GEARS / DIFFERENTIAL",
  [
   [
    "Gear stack",
    "FIA"
   ],
   [
    "Friction Faces",
    "8"
   ],
   [
    "Diff preload",
    "100 Nm"
   ]
  ]
 ]
];

function mountFerrari(root,onUpdate){
 const labels={'Starting pressure':'冷胎压','Tire type':'胎种','Last hot pressure':'上次热胎压','Tread remaining':'胎面剩余','Front RH at speed':'行驶中前车高','Rear RH at speed':'行驶中后车高','Rear Wing Angle':'尾翼角度','% Front downforce':'前轴下压力占比','ARB blades':'防倾杆叶片角度','ARB options':'防倾杆规格','Total toe-in':'总前束','Front master cyl.':'前刹车主缸','Rear master cyl.':'后刹车主缸','Brake pads':'刹车片','Endurance lights':'耐力赛车灯','Night LED strip color':'夜间灯带颜色','Center front splitter height':'前分流板高度','Corner weight':'单轮载荷','Ride height':'静态车高','Bump rubber gap':'缓冲胶间隙','Spring rate':'弹簧刚度','Camber':'外倾角','Toe-in':'前束','Fuel level':'油量','Brake pressure bias':'前轮刹车比例','ABS setting':'防抱死强度','TC setting':'牵引力控制','Throttle shape setting':'油门响应','Dash display page':'仪表页','%F WtDist':'前轴配重','Cross weight':'交叉配重','Gear stack':'齿比组','Friction Faces':'差速器摩擦面','Diff preload':'差速器预载'};
 const common={'Tire type':'type','Brake pads':'pads','Throttle shape setting':'throttle','Fuel level':'fuel','Brake pressure bias':'bias','Rear Wing Angle':'wing','Front RH at speed':'frh','Rear RH at speed':'aeroRearHeight','ABS setting':'abs','TC setting':'tc'};
 const wheelNames={'LEFT FRONT':'lf','RIGHT FRONT':'rf','LEFT REAR':'lr','RIGHT REAR':'rr'},wheelIds={'Starting pressure':'p','Ride height':'h','Bump rubber gap':'gap','Spring rate':'sp','Camber':'cam'};
 const hints={wing:'尾翼角度增加时，通常中高速弯更偏推头，直道尾速降低。',bias:'数值调高，前轮承担的制动比例增加。',lfp:'调整左前轮起步时的充气压力。'};
 const groups=[],map=new Map(),draft=new Map();let tab=0,section=0,imported=null;
 for(const [group,rows] of ferrariExport){
  if(group==='FRONT, BRAKES, LIGHTS')section=1;
  const entries=rows.map(([label,base],i)=>{
   const id=common[label]||(wheelNames[group]&&wheelIds[label]?wheelNames[group]+wheelIds[label]:group+'-'+section+'-'+i);
   const knownReadOnly=/^Last |^Tread remaining|^%|^Corner weight|^Cross weight|^Center front splitter/.test(label);
   const f={id,tab:section,group,label,base,sample:base,zh:labels[label]||(label.startsWith('Last temps')?'上次胎温':''),hint:hints[id]||'',reading:knownReadOnly};
   if(!map.has(id))map.set(id,f);return f;
  });groups.push({group,tab:section,entries});
 }
 const offset=id=>draft.get(id)??0;
 const dry=()=>garageSteps.value('ferrari','type',map.get('type').base,offset('type'))==='Dry';
 const meta=id=>{
  const f=map.get(id);if(!f)return null;
  const steps=garageSteps.status('ferrari',id,f.base,offset(id),{dry:dry(),locked:imported&&!imported.matched});
  return {...f,value:steps.current,steps,dirty:draft.has(id)};
 };
 root.innerHTML='<details class="all-fields"><summary>全部 Garage 参数</summary><nav class="f-tabs"></nav><div class="f-groups"></div></details><section class="f-traits"><h2>驾驶特性</h2><div class="f-bars"></div><button type="button" data-reset>撤销试调</button></section>';
 const all=root.querySelector('details'),nav=root.querySelector('nav'),grid=root.querySelector('.f-groups');
 function render(){
  nav.replaceChildren();['TIRES/AERO · 轮胎与气动','CHASSIS · 底盘','DAMPERS · 减振器'].forEach((name,i)=>{const b=document.createElement('button');b.textContent=name;b.setAttribute('aria-pressed',String(i===tab));b.onclick=()=>{tab=i;render()};nav.append(b)});
  grid.replaceChildren();
  if(tab===2){const p=document.createElement('p');p.textContent='这份 296 GT3 设定导出中没有减振器数值。';grid.append(p)}
  const cornerOrder=['LEFT FRONT','RIGHT FRONT','LEFT REAR','RIGHT REAR'];
  const order=tab===0?['TIRE TYPE',...cornerOrder,'AERO BALANCE CALC']:['FRONT, BRAKES, LIGHTS','IN-CAR ADJUSTMENTS',...cornerOrder,'REAR','GEARS / DIFFERENTIAL'];
  for(const {group,entries} of groups.filter(g=>g.tab===tab).sort((a,b)=>order.indexOf(a.group)-order.indexOf(b.group))){
   const section=document.createElement('section'),h=document.createElement('h3');h.textContent=group;section.append(h);
   for(const f of entries){const row=document.createElement('div'),label=document.createElement('div'),v=document.createElement('span');row.className='f-row';label.textContent=f.label+' · '+f.zh;v.textContent=meta(f.id).value;
    const change=garageSteps.fieldChange('ferrari',f.id);
    if(change){row.dataset.changeLevel=change.level;label.insertAdjacentHTML('beforeend',garageSteps.changeBadge('ferrari',change,f.zh))}
    if(f.label==='% Front downforce'){if(['wing','frh','aeroRearHeight'].some(k=>draft.has(k)))v.textContent='待游戏计算'}
    if(!f.reading){v.innerHTML=garageSteps.controls(f.id,f.zh||f.label,meta(f.id).steps);v.classList.toggle('modified',draft.has(f.id))}
    row.append(label,v);section.append(row)
   }grid.append(section)
  }
  const bars=root.querySelector('.f-bars');
  bars.innerHTML='<p>干胎试调采用已经核对的档位，草稿待游戏车检。</p>';
  for(const [id,name] of [['abs','防抱死强度'],['tc','出弯牵引力控制']]){
   const {base,steps}=meta(id),[lo,hi]=imported&&!imported.matched?[0,0]:garageSteps.bounds('ferrari',id,base,dry());
   const row=document.createElement('label');
   row.className='f-axis';
   row.innerHTML='<strong>'+name+'</strong><input type="range" step="1" aria-label="'+name+'"><span></span>';
   const slider=row.querySelector('input');
   slider.min=lo;slider.max=hi;slider.value=offset(id);slider.disabled=lo===hi;
   slider.setAttribute('aria-valuetext',steps.current);
   row.querySelector('span').textContent=steps.current;
   slider.addEventListener('change',()=>{
    setOffset(id,Number(slider.value));
    bars.querySelector('[aria-label="'+name+'"]').focus({preventScroll:true});
   });
   bars.append(row);
   if(slider.disabled){
    const note=document.createElement('small');
    note.textContent=steps.note;
    bars.append(note);
   }
  }
  const unavailable=document.createElement('p');
  unavailable.textContent='高速平衡、尾翼和刹车比的相邻 Garage 档位待核实。';
  bars.append(unavailable);
  const tc=meta('tc').steps;
  if(tc.next){
   const guide=document.createElement('p');
   guide.textContent='如果在同一个慢弯反复出现踩油空转，可以试牵引力控制 '+tc.current+' → '+tc.next+'。先在 Garage 车检，再用相近的入弯速度、油量和给油方式复测。留意方向修正和出弯速度。';
   bars.append(guide);
  }
  root.querySelector('[data-reset]').disabled=!draft.size;onUpdate();
 }
 function setOffset(id,n){
  const f=map.get(id);if(!f||f.reading||!Number.isInteger(n))return false;
  const [lo,hi]=garageSteps.bounds('ferrari',id,f.base,dry());
  if(n<lo||n>hi)return false;
  if(n)draft.set(id,n);else draft.delete(id);
  render();
  return true;
 }
 function step(id,dir){
  const m=meta(id);
  return !!m&&[-1,1].includes(dir)&&!!m.steps[dir<0?'prev':'next']&&setOffset(id,offset(id)+dir);
 }
 grid.addEventListener('click',e=>{
  const b=e.target.closest('button[data-dir]');
  if(!b||!step(b.dataset.field,Number(b.dataset.dir)))return;
  const selector='[data-field="'+CSS.escape(b.dataset.field)+'"]';
  (grid.querySelector(selector+'[data-dir="'+b.dataset.dir+'"]:enabled')||grid.querySelector(selector+':enabled'))?.focus({preventScroll:true});
 });
 function locate(id){
  const f=map.get(id);if(!f)return;
  tab=f.tab;all.open=true;render();
  const el=grid.querySelector('[data-step-field="'+CSS.escape(id)+'"]');
  if(el){el.scrollIntoView({block:'center'});el.querySelector('button:enabled')?.focus({preventScroll:true})}
 }
 root.querySelector('[data-reset]').onclick=()=>{draft.clear();render()};render();
 function loadBaseline(source){
  if((source?.key??null)===(imported?.key??null))return;
  imported=source;draft.clear();
  for(const f of map.values())f.base=source?garageSteps.baselineValue(source,f):f.sample;
  render();
 }
 return {meta,step,locate,all,loadBaseline,fields:()=>[...map.keys()].map(meta),scope:()=>'Endurance',theme:view=>{all.open=view==='game'}};
}
