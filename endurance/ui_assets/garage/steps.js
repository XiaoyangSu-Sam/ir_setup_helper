// Only list ordered Garage choices supported by the cited evidence.
const garageSteps = (() => {
 const porsche = 'https://s100.iracing.com/wp-content/uploads/2024/01/Porsche-911-GT3-R-992-V2.pdf';
 const porsche2024 = 'https://s100.iracing.com/wp-content/uploads/2024/09/Porsche-911-GT3-R-992_V2.pdf';
 const ferrari = 'https://s100.iracing.com/wp-content/uploads/2024/06/Ferrari-296-GT3-V4.pdf';
 const dial = (first,last,suffix='') => Array.from({length:last-first+1},(_,i)=>(first+i)+suffix);
 const choice = (manual,page,values,dry=false) => ({values,dry,url:manual+'#page='+page,note:'iRacing 官方手册 · 第 '+page+' 页'+(dry?' · 干胎试调范围':'')});
 const tires = ['Dry','Wet'];
 const pads = ['Low friction','Medium friction','High friction'];
 const cars = {
  porsche: {
   type:{values:tires,url:'https://support.iracing.com/support/solutions/articles/31000172614-rain-enabled-content',note:'iRacing 官方雨地支持清单'},
   abs:choice(porsche,21,dial(1,6,' (ABS)'),true),
   throttle:choice(porsche2024,17,dial(1,3)),
   pads:choice(porsche2024,16,pads),
   gear:choice(porsche2024,20,['Short Stack','FIA','Daytona'])
  },
  ferrari: {
   type:choice(ferrari,12,tires),
   abs:choice(ferrari,15,dial(2,7,' (ABS)'),true),
   // The 2026 GT3 update made TC limits tire-dependent. These two neighboring
   // dry choices are corroborated by Garage snapshots from build 2026.10.01.01.
   tc:{...choice(ferrari,15,['4 (TC)','5 (TC)'],true),note:'iRacing 官方手册 · 干胎 4／5 档有 2026 S4 Garage 记录'},
   throttle:choice(ferrari,15,dial(1,10,' (PED)')),
   pads:choice(ferrari,14,pads)
  }
 };
 const noStep = '这个参数的相邻 Garage 档位待核实。当前值可查看。';
 function lookup(car,id,base) {
  const rule=cars[car][id];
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
 function status(car,id,base,offset,{dry=true,fixed=false}={}) {
  const rule=lookup(car,id,base),current=value(car,id,base,offset);
  const [lo,hi]=bounds(car,id,base,dry);
  const editable=!fixed&&!!rule&&(!rule.dry||dry);
  return {
   current, prev:editable&&offset>lo?value(car,id,base,offset-1):null,
   next:editable&&offset<hi?value(car,id,base,offset+1):null,
   note:fixed?'固定调教 · 只读':!rule?noStep:rule.dry&&!dry?'这个参数目前只开放已核对的干胎试调档位。':rule.note,
   url:rule?.url
  };
 }
 const esc=v=>String(v).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
 function button(mark,target,dir,label,id) {
  const title=target?label+' → '+target:label+' · 无可用档位';
  return '<button type="button" data-field="'+esc(id)+'" data-dir="'+dir+'" aria-label="'+esc(title)+'" title="'+esc(title)+'" '+(target?'':'disabled')+'>'+mark+'</button>';
 }
 function controls(id,label,step) {
  return '<span class="step" data-step-field="'+esc(id)+'" title="'+esc(step.note)+'">'+
   button('−',step.prev,-1,label+' 上一档',id)+'<output class="value">'+esc(step.current)+'</output>'+
   button('＋',step.next,1,label+' 下一档',id)+'</span>';
 }
 return {value,bounds,status,controls,noStep};
})();
