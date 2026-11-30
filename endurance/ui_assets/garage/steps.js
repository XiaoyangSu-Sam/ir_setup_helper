// The installed workbench only exposes choices from the matching season profile.
const garageSteps = (() => {
 let cars = {};
 let finish;
 const ready = new Promise(resolve=>{finish=resolve});
 function configure(profile){
  cars=profile??{};
  finish();
 }
 if(window.parent===window)configure();
 const notice=car=>cars[car]?.notice??'赛季资料未加载，档位只读';
 const notesStatus=car=>cars[car]?.notes_status??'此预览未载入当季 NOTES 资料。';
 const noStep = '这个参数的相邻 Garage 档位待核实。当前值可查看。';
 function lookup(car,id,base) {
  const rule=cars[car]?.rules?.[id];
  const index=rule?.values.indexOf(base)??-1;
  return index<0?null:{...rule,index};
 }
 function value(car,id,base,offset) {
  const rule=lookup(car,id,base);
  return rule?.values[rule.index+offset]??base;
 }
 function bounds(car,id,base,dry) {
  const rule=lookup(car,id,base);
  return !rule||rule.dry&&!dry?[0,0]:[-rule.index,rule.values.length-1-rule.index];
 }
 function status(car,id,base,offset,{dry=true,fixed=false,locked=false}={}) {
  const rule=lookup(car,id,base),current=value(car,id,base,offset);
  const [lo,hi]=bounds(car,id,base,dry);
  const editable=!fixed&&!locked&&!!rule&&(!rule.dry||dry);
  return {
   current, prev:editable&&offset>lo?value(car,id,base,offset-1):null,
   next:editable&&offset<hi?value(car,id,base,offset+1):null,
   note:fixed?'固定调教 · 只读':base==='—'?'基准文件未提供可匹配的值。':locked?'该基准版本尚未核实，先查看原值。':!rule?(cars[car]?.blocked||cars[car]?.pending?.[id]||noStep):rule.dry&&!dry?'这个参数目前只开放已核对的干胎试调档位。':rule.note,
   values:editable?rule.values:[],
   url:rule?.url
  };
 }
 const esc=v=>String(v).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
 const season=car=>cars[car]?.season??'';
 const changes=car=>cars[car]?.changes??[];
 const fieldChange=(car,id)=>changes(car).find(change=>change.fields.includes(id));
 const tech=car=>cars[car]?.tech??[];
 function source(entry){
  return '<p>'+esc(entry.text)+' <a href="'+esc(entry.url)+'" target="_blank" rel="noopener">'+
   (entry.build?'官方公告 '+esc(entry.build):'查看官方资料')+' ↗</a></p>';
 }
 function changeBadge(car,change,scope=change.title){
  return '<details class="season-field" data-change-level="'+esc(change.level)+'">'+
   '<summary aria-label="'+esc(scope+' · '+season(car)+' · '+change.label)+'">! '+esc(season(car)+' · '+change.label)+'</summary>'+
   '<div class="season-field-note"><strong>'+esc(change.title)+'</strong>'+source(change)+'</div></details>';
 }
 function baselineValue(source,field){
  const normalize=value=>String(value).toLowerCase().replace(/[^a-z0-9]/g,'')
   .replace(/^incardials$/,'incaradjustments').replace(/^tractioncontrolsetting$/,'tcsetting');
  const section=normalize(field.group), label=normalize(field.label);
  const values=new Set();
  for(const row of source.rows){
   if(normalize(row.section)===section&&normalize(row.label)===label)values.add(row.value);
  }
  if(values.size)return values.size===1?[...values][0]:'—';
  for(const [path,value] of Object.entries(source.settings)){
   const parts=path.split('.');
   if(normalize(parts.at(-2))===section&&normalize(parts.at(-1))===label)values.add(value);
  }
  return values.size===1?[...values][0]:'—';
 }
 function button(mark,target,dir,label,id) {
  const title=target?label+' → '+target:label+' · 无可用档位';
  return '<button type="button" data-field="'+esc(id)+'" data-dir="'+dir+'" aria-label="'+esc(title)+'" title="'+esc(title)+'" '+(target?'':'disabled')+'>'+mark+'</button>';
 }
 function controls(id,label,step) {
  return '<span class="step" data-step-field="'+esc(id)+'" title="'+esc(step.note)+'">'+
   button('−',step.prev,-1,label+' 上一档',id)+'<output class="value">'+esc(step.current)+'</output>'+
   button('＋',step.next,1,label+' 下一档',id)+'</span>';
 }
 return {ready,configure,notice,notesStatus,value,bounds,status,controls,noStep,season,changes,fieldChange,tech,source,changeBadge,esc,baselineValue};
})();
