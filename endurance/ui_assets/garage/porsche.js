
function mountPorsche(onUpdate){'use strict';
const root=document.getElementById('p992'), q=s=>root.querySelector(s);
const tabs=['TIRES/AERO','CHASSIS','DAMPERS','NOTES'];
const wheels=['LEFT FRONT','RIGHT FRONT','LEFT REAR','RIGHT REAR'], codes=['lf','rf','lr','rr'];
const manual='https://s100.iracing.com/wp-content/uploads/2023/09/Porsche-911-GT3-R-992-Manual-V3.pdf';
const fields=new Map(), garage=q('#gcontent'), state={tab:0,draft:{},applied:{},library:false};
const esc=v=>String(v).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const datum=(id,label,value,opts=null,scope='')=>{fields.set(id,{id,label,value,opts,scope});return id};
const f=datum;
f('type','Tire type','Dry',['Dry','Wet']);f('frh','Front RH at speed','44 mm');f('aeroRearHeight','Rear RH at speed','45 mm');f('wing','Wing setting','10.7 degrees');
codes.forEach((c,i)=>{const front=i<2,s=wheels[i];
f(c+'p','Starting pressure','159 kPa',null,s);
f(c+'h','Ride height',front?'50.1 mm':'56.3 mm',null,s);
f(c+'gap','Bump rubber gap',front?'15 mm':'20 mm',null,s);
f(c+'sp','Spring rate',front?'280 N/mm':'320 N/mm',null,s);
f(c+'cam','Camber',front?'-4.0 deg':'-2.9 deg',null,s)});
f('farb','ARB setting','6',['较软','6','较硬'],'FRONT');f('toeF','Total toe-in','-3.0 mm',null,'FRONT');f('fuel','Fuel level','100.0 L');
f('mcF','Front master cyl.','21.2 mm');f('mcR','Rear master cyl.','18.8 mm');f('pads','Brake pads','Low friction',['Low friction','Medium friction','High friction']);f('led','Night LED strip color','Purple',['Purple']);
f('bias','Brake pressure bias','52.6%');f('abs','ABS setting','6 (ABS)');f('tc','TC setting','3 (TC)');f('throttle','Throttle shape setting','2');f('dash','Dash display page','Race 2',['Race 2']);
f('rarb','RARB setting','2',['较软','2','较硬'],'REAR');f('toeR','Total toe-in','+3.0 mm',null,'REAR');f('gear','Gear stack','FIA',['Short Stack','FIA','Daytona']);f('faces','Friction Faces','8');f('diff','Diff preload','100 Nm');
const dlabels=['Low Speed Compression damping','High Speed Compression damping','Low Speed Rebound damping','High Speed Rebound damping'];
['front','rear'].forEach((a,i)=>dlabels.forEach((l,j)=>f(a+j,l,[[8,13,6,10],[8,5,12,8]][i][j]+' clicks',null,a.toUpperCase()+' DAMPERS')));
const get=(id,s=state.draft)=>s[id]??0;
const full=id=>{const v=fields.get(id);return [v.scope,v.label].filter(Boolean).join(' · ')};
const display=(id,s=state.draft)=>{const v=fields.get(id),offset=get(id,s);if(v.opts)return v.opts[v.opts.indexOf(v.value)+offset];if(!offset)return v.value;return (offset>0?'↑ ':'↓ ')+v.value};
const describe=(id,s)=>{const v=fields.get(id);if(v.opts||!get(id,s))return display(id,s);return (get(id,s)>0?'高于 ':'低于 ')+v.value};
const headings = {
 'TIRES/AERO':'轮胎与气动','CHASSIS':'底盘','DAMPERS':'减振器','NOTES':'说明',
 'TIRE TYPE':'胎种','LEFT FRONT':'左前轮','RIGHT FRONT':'右前轮','LEFT REAR':'左后轮','RIGHT REAR':'右后轮',
 'AERO BALANCE CALC':'气动平衡计算器','FRONT, BRAKES, LIGHTS':'前轴、刹车与灯光','IN-CAR ADJUSTMENTS':'车内调节',
 'REAR':'后轴','GEARS / DIFFERENTIAL':'齿比与差速器','FRONT DAMPERS':'前减振器','REAR DAMPERS':'后减振器'
};
const optionNames = {'Dry':'干胎','Wet':'雨胎','Low friction':'低摩擦','Medium friction':'中摩擦','High friction':'高摩擦','Purple':'紫色','Race 2':'比赛页 2','Short Stack':'短齿比','FIA':'标准齿比','Daytona':'长齿比'};
const terms = {
 'Tire type':['轮胎类型','干胎适合干地，路面积水时雨胎的排水沟槽有助于保持抓地。'],
 'Starting pressure':['冷胎压','降低起步胎压通常会让轮胎更容易升温，调高则有利于轮胎承受较大载荷。'],
 'Last hot pressure':['上次热胎压','这是上次停车时的胎压，可与同一车轮的冷胎压比较，看看跑起来后升了多少。'],
 'Last temps O M I':['胎温（外／中／内）','从左到右依次读胎面外侧、中间、内侧的上次温度，三处温差能帮你判断轮胎哪一边更热。'],
 'Last temps I M O':['胎温（内／中／外）','从左到右依次读胎面内侧、中间、外侧的上次温度，顺序与左轮相反。'],
 'Tread remaining':['胎面剩余量','三个百分数对应上方胎温的三个位置，数值越低，那一带磨损越多。'],
 'Front RH at speed':['行驶中前车高','输入车辆行驶时测得的前轴高度，查看该工况下的气动平衡，车库里的静态车高保持原值。'],
 'Rear RH at speed':['行驶中后车高','输入车辆行驶时测得的后轴高度，查看该工况下的气动平衡，车库里的静态车高保持原值。'],
 'Wing setting':['尾翼角度','车高相同时，尾翼角度越大，中高速弯抓地越多、平衡越偏推头，直道尾速也会降低。'],
 'Front downforce':['前轴下压力占比','这个百分比越高，气动负荷越偏向车头，中高速弯通常越容易转进去。'],
 'ARB setting':['前防倾杆硬度','前防倾杆调硬，弯中车头通常更容易往弯外推。'],
 'RARB setting':['后防倾杆硬度','后防倾杆调硬，弯中车尾通常更容易向外滑。'],
 'toeF':['前轮总前束','数值越负，两个前轮的前端越向外张开，刚打方向时车头通常反应更快。'],
 'toeR':['后轮总前束','正值越大，两个后轮的前端越向内收，直线更稳，但连续换向可能更迟缓。'],
 'Fuel level':['起步油量','多加油能延长连续行驶时间，也会让起步时的车更重。'],
 'Front master cyl.':['前刹车主缸直径','踏板用力相同时，前主缸直径越大，前刹车管路压力越低，制动力越偏向后轮。'],
 'Rear master cyl.':['后刹车主缸直径','踏板用力相同时，后主缸直径越大，后刹车管路压力越低，制动力越偏向前轮。'],
 'Brake pads':['刹车片配方','摩擦更强的刹车片在同样踩踏力度下制动更强，也更容易触发抱死。'],
 'Night LED strip color':['夜间识别灯颜色','换色便于夜间辨认自己的赛车，车辆操控保持相同。'],
 'Brake pressure bias':['前轮刹车比例','百分比调高会让前轮承担更多制动，同样踩刹车时前轮更容易先到抓地极限。'],
 'ABS setting':['防抱死强度','档位调高时，系统会更积极地防止车轮在重刹时抱死。'],
 'TC setting':['牵引力控制','档位调高时，后轮打滑会触发更强的动力限制，出弯给油时空转更少。'],
 'Throttle shape setting':['油门踏板响应','档位调高后，轻踩时动力来得更缓，踩到踏板中段时动力变化更明显。'],
 'Dash display page':['仪表显示页','切换后，进车时仪表会显示所选页面。'],
 '%F WtDist':['前轴静态配重','这个百分比越高，静止时由前轮支撑的整车重量占比越大。'],
 'Cross weight':['对角配重','这是右前轮和左后轮合计承担的重量占比，50% 表示两条对角线承重相等。'],
 'Center front splitter height':['前分流板中央离地高度','这个读数越低，车头下方的前分流板中央越靠近地面。'],
 'Corner weight':['单轮静态载荷','这个数值表示静止时压在该轮上的力，可用来比较四个轮子的承重。'],
 'Ride height':['静态车高','调低会让这个车角更靠近地面，也会减少压过颠簸时的离地余量。'],
 'Bump rubber gap':['缓冲胶间隙','间隙越小，悬架压缩时越早碰到缓冲胶，随后继续压缩会更费力。'],
 'Spring rate':['弹簧硬度','弹簧越硬，同样的力越难把它压短，车身起伏通常更小。'],
 'Camber':['车轮外倾角','数值越负，轮胎上缘越向车内倾，适度增加负外倾有利于过弯抓地，但会牺牲直线制动抓地。'],
 'Gear stack':['变速箱齿比组','短齿比偏向加速，长齿比留出更高的理论尾速。'],
 'Friction Faces':['差速器摩擦面数','摩擦面越多，后轮差速器锁得越紧，松油时更偏推头，大油门时更偏甩尾。'],
 'Diff preload':['差速器预载','调高时松油入弯的车尾通常更稳，但大油门出弯时更容易甩尾。'],
 'front0':['低速压缩阻尼','调硬后，带刹车入弯时前悬架更抗压缩，车头更容易推向弯外。'],
 'rear0':['低速压缩阻尼','调硬后，给油时后悬架更抗压缩，出弯驱动抓地可能改善。'],
 'High Speed Compression damping':['高速压缩阻尼','这里的高速指减振器动作快，调硬后压上尖锐路肩时悬架更难被迅速压短。'],
 'Low Speed Rebound damping':['低速回弹阻尼','调硬后，刹车或给油引起重心转移时，受力减小的那一端悬架会更慢伸回。'],
 'High Speed Rebound damping':['高速回弹阻尼','调硬后，车轮越过大颠簸或路肩时悬架伸回得更慢。']
};
const termFor=(label,id)=>terms[id]??terms[label];
let tipCount=0;
function fieldLabel(label,id){
 const [zh,hint]=termFor(label,id),key='p992-tip-'+(++tipCount);
 return '<span class="fieldname"><span lang="en">'+esc(label)+'</span><span class="zhline"><span>'+esc(zh)+'</span><button type="button" class="info" aria-label="'+esc(zh)+'说明" aria-describedby="'+key+'">!</button><span class="hint" role="tooltip" id="'+key+'" hidden>'+esc(hint)+'</span></span></span>';
}
const headingLabel=t=>'<span lang="en">'+esc(t)+'</span><span class="zh-heading">'+esc(headings[t])+'</span>';
let activeInfo=null;
function hideInfo(){if(activeInfo){activeInfo.nextElementSibling.hidden=true;activeInfo=null}}
function showInfo(button){if(activeInfo===button)return;hideInfo();activeInfo=button;button.nextElementSibling.hidden=false}
garage.addEventListener('pointerover',e=>{const button=e.target.closest('.info');if(button&&e.pointerType!=='touch')showInfo(button)});
garage.addEventListener('pointerout',e=>{if(activeInfo&&e.target.closest('.zhline')===activeInfo.parentElement&&!activeInfo.parentElement.contains(e.relatedTarget)&&activeInfo!==document.activeElement)hideInfo()});
garage.addEventListener('focusin',e=>{if(e.target.matches('.info'))showInfo(e.target)});
garage.addEventListener('focusout',e=>{if(e.target===activeInfo)hideInfo()});
root.addEventListener('click',e=>{const button=e.target.closest('.info');if(button)showInfo(button);else hideInfo()});
root.addEventListener('keydown',e=>{if(e.key==='Escape')hideInfo()});

const row=id=>{const v=fields.get(id),n=get(id);const tip=esc(full(id)+" · "+termFor(v.label,id)[0]);let ctrl;
if(v.opts){ctrl='<select aria-label="'+tip+'" data-field="'+id+'">'+v.opts.map((o,i)=>'<option value="'+(i-v.opts.indexOf(v.value))+'" '+(display(id)===o?'selected':'')+'>'+esc(draftExact[id]&&display(id)===o&&['farb','rarb'].includes(id)?draftExact[id]+' · '+o:optionNames[o]?o+' · '+optionNames[o]:o)+'</option>').join('')+'</select>'}
else {ctrl='<span class="step"><button data-field="'+id+'" data-dir="-1" aria-label="'+tip+' 减小" '+(n===-1?'disabled':'')+'>−</button><button type="button" class="value exact" data-exact="'+id+'" title="'+esc(describe(id,state.draft))+'">'+esc(draftExact[id]||display(id))+'</button><button data-field="'+id+'" data-dir="1" aria-label="'+tip+' 增大" '+(n===1?'disabled':'')+'>＋</button></span>'}
return '<div class="row '+(n?'changed':'')+'">'+fieldLabel(v.label,id)+ctrl+'</div>'};
const ro=(l,v)=>'<div class="row">'+fieldLabel(l)+'<span class="reading">'+v+'</span></div>';
const group=(t,body)=>'<div class="group"><h3>'+headingLabel(t)+'</h3>'+body+'</div>';
const pair=(a,b)=>'<div class="pair">'+a+b+'</div>';
const rows=ids=>ids.map(row).join('');
const fold=(title,body)=>'<details class="fold"><summary>'+title+'</summary>'+body+'</details>';
const tires=()=>{const parts=codes.map((c,i)=>group(wheels[i], row(c+'p')+ro('Last hot pressure','159 kPa')+ro('Last temps '+(i%2?'I M O':'O M I'),'40C   40C   40C')+ro('Tread remaining','100%  100%  100%')));
const aero=group('AERO BALANCE CALC',rows(['frh','aeroRearHeight','wing'])+ro('Front downforce',get('frh')||get('aeroRearHeight')||get('wing')?'待游戏计算':'37.9%'));
return group('TIRE TYPE',row('type'))+pair(parts[0],parts[1])+pair(parts[2],parts[3])+aero+fold('空气动力目标 · Garage 原文','<p>To maintain aero balance, for every 1 degree of rear wing angle added: lower the Front ride height 2.0mm (0.080&quot;) OR raise the Rear ride height 5.0mm (0.200&quot;).</p><p>Max downforce is achieved at 29-33 mm (1.14&quot;-1.30&quot;) FRH and 43-47 mm (1.69&quot;-1.85&quot;) RRH.</p><p>Min drag is achieved between 23-27 mm (0.91&quot;-1.06&quot;) FRH and 18-22 mm (0.71&quot;-0.87&quot;) RRH.</p>')};
const chassis=()=>{const corners=codes.map((c,i)=>group(wheels[i],ro('Corner weight',[3280,3281,4021,4021][i]+' N')+rows(['h','gap','sp','cam'].map(k=>c+k))));
return '<div class="ref" style="margin:0 0 8px">只读数据 · 截图基准</div>'+pair(group('FRONT, BRAKES, LIGHTS',rows(['farb','toeF','fuel','mcF','mcR','pads','led'])),group('IN-CAR ADJUSTMENTS',rows(['bias','abs','tc','throttle','dash'])+ro('%F WtDist','44.9%')+ro('Cross weight','50.0%')))+ro('Center front splitter height','55.4 mm')+pair(...corners.slice(0,2))+pair(...corners.slice(2))+pair(group('REAR',rows(['rarb','toeR','wing'])),group('GEARS / DIFFERENTIAL',rows(['gear','faces','diff'])))};
const dampers=()=>['front','rear'].map(a=>group(a.toUpperCase()+' DAMPERS',rows(dlabels.map((_,i)=>a+i)))).join('');
const notes=()=>'<div class="notes">'+[
['DRIVER AIDS · 仪表灯','前轮抱死亮紫灯，后轮抱死亮黄灯。灯的位置对应车轮，亮一盏到四盏表示由轻到重。蓝灯表示牵引力控制介入。'],
['NOTES · 基准设定','Baseline 偏稳定，采用最大下压力。Wet 配雨胎；Sprint 为 50% 油量，约 25–30 分钟；Endurance 为满油，适合约一小时及以上。Fixed 接近高下压力短赛设定。北环专用设定采用 70 mm 最低车高。车检失败时，原文建议先核对车高。'],
['赛道与下压力','未列出的赛道从高下压力起步。原文按最高车速给出参考：低于 250 km/h 取高下压力，250–270 km/h 取中等，高于 270 km/h 取低至最低。高速弯、海拔与环境温度也会改变选择。选手可以在游戏 Garage 的 NOTES 和车型手册中核对赛道范围。'],
['Aerodynamic Targets and Adjustments · 空气动力','车高以行驶中的前后动态值为准。尾翼更大，中高速弯更偏推头、下压力与阻力增加。前后车高可用于恢复空气动力平衡。极低车高可能导致触底，抵消低阻力的收益。'],
['Chassis Adjustments · 底盘','前防倾杆加硬偏推头，后防倾杆加硬偏甩尾。两端一起变软时，颠簸抓地更好，转向响应更慢。两端一起变硬时，趋势相反。'],
['Differential Adjustments · 差速器','增加摩擦面，松油时偏推头，大油门时偏甩尾，内轮在颠簸或路肩上较少空转。增加预载有助于松油与入弯时稳定，但也会增加松油时推头与给油时甩尾的倾向。']
].map(([a,b],i)=>'<details '+(i===0?'open':'')+'><summary>'+a+'</summary><p>'+b+'</p></details>').join('')+'<p><a target="_blank" rel="noopener" href="'+manual+'">查看官方车型手册 ↗</a></p></div>';
// Each rule maps an increase in the named control to a qualitative direction.
const axes=[
['fast','中高速弯平衡','推头','甩尾'],['aero','空气动力平衡','偏前','偏后'],['grip','中高速弯抓地力','减少','增加'],['speed','直道尾速','降低','提高'],['mech','机械平衡','推头','甩尾'],['off','松油时的平衡','推头','甩尾'],['on','给油时的平衡','推头','甩尾'],['entry','松油入弯稳定性','降低','提高'],['spin','出弯驱动轮空转','减少','增加'],['rough','颠簸吸收能力','减弱','增强'],['turn','转向响应','迟缓','灵敏'],['brake','制动力分配','偏后','偏前'],['lock','制动抱死倾向','降低','提高'],['acc','齿比加速能力','降低','提高'],['drive','出弯牵引力','减少','增加'],['drag','空气阻力','减少','增加'],['tip','带刹入弯平衡','推头','甩尾'],['lat','轮胎侧向抓地潜力','减少','增加'],['long','轮胎制动抓地潜力','减少','增加'],['slow','低速弯机械平衡','推头','甩尾'],['life','长距离胎耗','较低','较高']];
const rules={
wing:[{fast:-1,aero:1,grip:1,speed:-1,drag:1},'Garage NOTES · 空气动力。假定动态车高和其余设定相同。'],
farb:[{mech:-1},'Garage NOTES · Chassis Adjustments。'],rarb:[{mech:1},'Garage NOTES · Chassis Adjustments。'],
diff:[{off:-1,on:1,entry:1},'Garage NOTES · Differential Adjustments。'],faces:[{off:-1,on:1,spin:-1},'Garage NOTES · Differential Adjustments。空转指颠簸或路肩上的内侧驱动轮。'],
tc:[{spin:-1},'车型手册第 21 页。大油门或低抓地时，更强的干预会抑制轮胎空转。'],abs:[{lock:-1},'车型手册第 21 页。'],
bias:[{brake:1},'车型手册第 21 页。'],mcF:[{brake:-1},'车型手册第 19 页。'],mcR:[{brake:1},'车型手册第 20 页。'],
pads:[{lock:1},'车型手册第 20 页。相同制动输入下比较。'],gear:[{speed:1,acc:-1},'车型手册第 27 页。从短齿比到 Daytona 比较传动比带来的变化。'],
toeF:[{turn:-1},'车型手册第 19 页。前轮从外八向内八调整。'],toeR:[{turn:-1},'车型手册第 26 页。'],
front0:[{tip:-1},'车型手册第 28 页。前轴低速压缩对带刹入弯的影响。'],rear0:[{drive:1},'车型手册第 28 页。后轴低速压缩在出弯给油时的趋势。'],
front1:[{rough:-1},'车型手册第 28 页。这里的高速指减振器在冲击中的运动速度。'],rear1:[{rough:-1},'车型手册第 28 页。这里的高速指减振器在冲击中的运动速度。'],front2:[{on:-1},'车型手册第 28 页。前轴低速回弹增加时，给油阶段可能偏推头。']
};
codes.forEach(c=>rules[c+'cam']=[{lat:-1,long:1},'车型手册第 23、25 页。指被调整车轮在工作区间内的趋势，角度更负时侧向与制动抓地取舍相反。']);
const special={fuel:'实际油量取决于计划圈数和每圈油耗。',frh:'计算器输入只用于比较气动工况。',aeroRearHeight:'计算器输入只用于比较气动工况。',type:'轮胎效果取决于路面干湿与温度。',led:'灯带颜色只影响外观。',dash:'仪表页只影响显示。'};
const changed=()=>Array.from(fields.keys()).filter(k=>get(k)!==get(k,state.applied)||(draftExact[k]??null)!==(appliedExact[k]??null));
// Keep each target tied to a named control; the forward rules supply the sign.
const targetFields={
 fast:['wing'],aero:['wing'],grip:['wing'],speed:['wing'],drag:['wing'],
 mech:['farb'],off:['diff'],on:['diff'],entry:['diff'],spin:['tc'],
 rough:['front1','rear1'],turn:['toeF'],brake:['bias'],lock:['abs'],
 acc:['gear'],drive:['rear0'],tip:['front0'],slow:['lfsp','rfsp']
};
let targetAxis='fast',highlight=[];
let profile='endurance';
const baseSpec=()=>profile==='qualify'?{fuel:-1}:{};
const goalAxes=axes.filter(([id])=>targetFields[id]);

const goalTab=id=>id==='wing'?0:/^(front|rear)[0-3]$/.test(id)?2:1;
const goalName=id=>termFor(fields.get(id).label,id)[0];
const presetLabels={fast:['略偏推头','略偏甩尾'],mech:['略偏推头','略偏甩尾'],off:['略偏推头','略偏甩尾'],on:['略偏推头','略偏甩尾'],tip:['略偏推头','略偏甩尾'],slow:['略偏推头','略偏甩尾'],aero:['稍偏前','稍偏后'],brake:['稍偏后','稍偏前'],turn:['稍慢','稍灵敏']};
function slope(id,axis){return axis==='slow'?-1:rules[id][0][axis]}
// A detent is a complete recipe relative to the reference car, never an interpolation.
let pendingPath=null;
let rangeMode='preview',draftExact={},appliedExact={};
const passedSetups=new Map();
const calculator=id=>id==='frh'||id==='aeroRearHeight';
const contextId=()=>JSON.stringify([profile,q('#techTrack').value.trim(),q('#sessionId').value.trim()]);
const haveContext=()=>Boolean(q('#techTrack').value.trim()&&q('#sessionId').value.trim());
const physicalKey=spec=>JSON.stringify(Array.from(fields.keys()).filter(k=>!calculator(k)&&get(k,spec)).map(k=>[k,get(k,spec)]));
const qualificationKey=spec=>contextId()+physicalKey(spec);
const qualified=spec=>haveContext()?passedSetups.get(qualificationKey(spec)):undefined;
const recipeKeys=(axis=targetAxis)=>axis==='fast'?['wing','farb']:targetFields[axis];
const extent=(axis=targetAxis)=>axis==='fast'?2:1;
const positions=(axis=targetAxis)=>Array.from({length:extent(axis)*2+1},(_,i)=>i-extent(axis));
function recipe(pos,axis=targetAxis){
 const spec=baseSpec();if(!pos)return spec;
 for(const id of targetFields[axis])spec[id]=Math.sign(pos)*slope(id,axis);
 if(axis==='fast'&&Math.abs(pos)===2)spec.farb=-Math.sign(pos);
 return spec;
}
function currentDetent(axis=targetAxis){
 return positions(axis).find(n=>recipeKeys(axis).every(id=>get(id,recipe(n,axis))===get(id)));
}
function contiguousSlot(pos,prev,next,axis=targetAxis){
 if(!prev||!next)return false;
 if(profile==='qualify'&&parseFloat(prev.exact.fuel)!==parseFloat(next.exact.fuel))return false;
 if(axis!=='fast'||Math.abs(pos)!==2)return true;
 const oldWing=parseFloat(prev.exact.wing),newWing=parseFloat(next.exact.wing);
 return Number.isFinite(oldWing)&&Number.isFinite(newWing)&&(pos<0?newWing>=oldWing:newWing<=oldWing);
}
function validSpan(axis=targetAxis){
 if(!qualified(baseSpec()))return null;
 let lo=0,hi=0;
 while(lo>-extent(axis)&&contiguousSlot(lo-1,qualified(recipe(lo,axis)),qualified(recipe(lo-1,axis)),axis))lo--;
 while(hi<extent(axis)&&contiguousSlot(hi+1,qualified(recipe(hi,axis)),qualified(recipe(hi+1,axis)),axis))hi++;
 return [lo,hi];
}
function positionName(pos,axis=targetAxis){
 if(pos===0)return '基准';
 const a=goalAxes.find(a=>a[0]===axis);
 if(axis==='fast')return (Math.abs(pos)===2?'组合偏':'略偏')+(pos<0?'推头':'甩尾');
 return (presetLabels[axis]||[a[2],a[3]])[pos<0?0:1];
}
function describeMember(k,spec,exact){
 if(exact&&exact[k])return exact[k];
 return describe(k,spec);
}
function selectDetent(pos){
 if(q('#raceMode').value==='fixed'||!positions().includes(pos))return;
 const spec=recipe(pos),span=validSpan();
 if(rangeMode==='verified'&&(!span||pos<span[0]||pos>span[1]))return;
 // A verified recipe starts from the entire reference car. Never discard unrelated edits.
 if(rangeMode==='verified'&&outsideRecipe())return;
 const ids=recipeKeys(),next={...state.draft},exact={...draftExact};
 for(const k of ids){
 if(spec[k])next[k]=spec[k];else delete next[k];
 if(get(k)!==get(k,next))delete exact[k];
 }
 const saved=rangeMode==='verified'?qualified(spec):null;
 if(saved){for(const k of fields.keys()){if(saved.exact[k])exact[k]=saved.exact[k];else delete exact[k]}}
 if(physicalKey(next)!==physicalKey(state.draft)||saved||!record){clearProof()}
 state.draft=next;draftExact=exact;
 pendingPath={axis:targetAxis,steps:Array.from({length:Math.abs(pos)+1},(_,i)=>({pos:i*Math.sign(pos),spec:recipe(i*Math.sign(pos))}))};
 if(saved)record=saved;
 highlight=ids;state.tab=goalTab(ids[0]);render();
}
function outsideRecipe(axis=targetAxis){const keys=recipeKeys(axis),base=baseSpec();return [...fields.keys()].some(k=>!calculator(k)&&!keys.includes(k)&&get(k)!==get(k,base))}
const axisRows=new Map();
function createAxes(){
 const makeRow=([id,title,left,right])=>{
 const controls=targetFields[id]?'<input class="trait-range" type="range" step="1" data-trait="'+id+'" aria-label="'+title+'">':'<span class="rail" style="display:block"></span>';
 return '<section class="axis live-axis" data-axis="'+id+'"><div class="axishead"><label>'+title+'</label><small></small></div>'+controls+'<div class="ends"><span>'+left+'</span><span>'+right+'</span></div><details class="axis-info"><summary>'+(targetFields[id]?'关联参数':'读数说明')+'</summary><div class="param-info"></div></details></section>';
 };
 q('#traits').innerHTML=axes.slice(0,4).map(makeRow).join('')+'<details class="more"><summary>全部驾驶特性 · '+axes.length+'</summary>'+axes.slice(4).map(makeRow).join('')+'</details><p class="notice" hidden></p>';
 for(const el of root.querySelectorAll('.live-axis')){
 const id=el.dataset.axis,slider=el.querySelector('.trait-range');
 if(slider){slider.id='trait-'+id;el.querySelector('label').htmlFor=slider.id}
 axisRows.set(id,{el,slider,value:el.querySelector('small'),info:el.querySelector('.param-info')});
 }
}
function drawTarget(){
 for(const b of q('#goalModes').children)b.setAttribute('aria-pressed',String(b.dataset.rangeMode===rangeMode));
 for(const b of q('#baseProfiles').children)b.setAttribute('aria-pressed',String(b.dataset.profile===profile));
 q('#profileHint').textContent=profile==='endurance'?'截图基准 · 100.0 L，耐力赛起点':'工作台建议 · 减少起步油量，按排位圈数核对用量';
 const verified=rangeMode==='verified',fixed=q('#raceMode').value==='fixed';
 for(const [id,{slider,el,info}] of axisRows){
 if(!slider)continue;
 const span=verified?validSpan(id):null,n=currentDetent(id),available=!verified||(span&&!outsideRecipe(id));
 const lo=verified&&available?span[0]:-extent(id),hi=verified&&available?span[1]:extent(id);
 slider.min=lo;slider.max=hi;slider.disabled=!!(fixed||!available||lo===hi);slider.value=n??0;
 const actualPos=Number(slider.value);
 slider.setAttribute('aria-valuetext',available?(n===undefined?'手动组合':positionName(n,id)):'本场尚无可用的连续过检档位');
 slider.style.setProperty('--position',(hi>lo?(actualPos-lo)*100/(hi-lo):50)+'%');
 el.classList.toggle('verified-empty',!available);
 const ids=recipeKeys(id),lines=ids.map(k=>'<div><span>'+esc((fields.get(k).scope?(headings[fields.get(k).scope]||fields.get(k).scope)+' · ':'')+goalName(k))+'</span><b>'+esc(describeMember(k,state.draft,draftExact))+'</b></div>').join('');
 const table=positions(id).map(p=>{const spec=recipe(p,id),r=qualified(spec);return '<div><strong>'+positionName(p,id)+'</strong><span>'+ids.map(k=>esc(goalName(k)+' '+describeMember(k,spec,r?.exact))).join('　')+'</span><small>'+(r?'本场已核对':'待车检')+'</small>'+(r?'<details><summary>游戏车检截图</summary><img loading="lazy" style="max-width:100%" alt="本档车检截图" src="'+r.proof+'"></details>':'')+'</div>'}).join('');
 const source=[...new Set(ids.map(k=>rules[k]?.[1]).filter(Boolean))].join('　');info.innerHTML=lines+(source?'<p>'+esc(source)+'</p>':'')+'<button data-locate="'+id+'" class="axisroute">查看 Garage 参数 ↗</button><details class="slotref"><summary>各格设定与车检</summary>'+table+'</details>';
 }
 q('#rangeHint').textContent=verified?'仅开放从所选基准连续过检的档位':'拖动任一条，预览 Garage 改动';
 updateApply();
}
q('#traits').addEventListener('input',e=>{const slider=e.target.closest('[data-trait]');if(slider&&!slider.disabled){targetAxis=slider.dataset.trait;selectDetent(Number(slider.value))}});
q('#traits').addEventListener('click',e=>{const btn=e.target.closest('[data-locate]');if(btn){targetAxis=btn.dataset.locate;locateTargets()}});
q('#goalModes').addEventListener('click',e=>{const b=e.target.closest('[data-range-mode]');if(!b)return;rangeMode=b.dataset.rangeMode;drawTarget()});
const profileSessions=new Map();
q('#baseProfiles').addEventListener('click',e=>{
 const next=e.target.closest('[data-profile]')?.dataset.profile;
 if(!next||next===profile)return;
 profileSessions.set(profile,{draft:state.draft,applied:state.applied,draftExact,appliedExact,pendingPath,record,rangeMode,targetAxis,tab:state.tab,selectedAssist});
 clearProof();profile=next;
 const saved=profileSessions.get(next);
 state.draft=saved?.draft??baseSpec();state.applied=saved?.applied??{};
 draftExact=saved?.draftExact??{};appliedExact=saved?.appliedExact??{};pendingPath=saved?.pendingPath??null;
 record=saved?.record?.context===contextId()?saved.record:null;
 rangeMode=saved?.rangeMode??'preview';targetAxis=saved?.targetAxis??'fast';selectedAssist=saved?.selectedAssist??-1;
 highlight=saved?[]:(profile==='qualify'?['fuel']:[]);state.tab=saved?.tab??(profile==='qualify'?1:0);render();
});
createAxes();


function updateApply(){
 const btn=q('[data-action=apply]'),needs=changed().some(k=>!calculator(k));
 const pass=!!record&&record.auto&&record.result==='pass'&&record.track===q('#techTrack').value.trim()&&record.context===contextId()&&record.key===physicalKey(state.draft);
 const steps=pendingPath?.steps;
 const gap=steps&&(physicalKey(steps[steps.length-1].spec)!==physicalKey(state.draft)||steps.some(({pos,spec},i)=>!qualified(spec)||(i>0&&!contiguousSlot(pos,qualified(steps[i-1].spec),qualified(spec),pendingPath.axis))));
 btn.disabled=!changed().length||q('#raceMode').value==='fixed'||(needs&&(!pass||gap));
 btn.textContent=needs&&!pass?(record?.result==='pass'?'需识别通过截图':'车检后应用'):needs&&gap?'先核对连续档位':'应用到方案';
}
function markTargets(){
 for(const id of highlight){
 const node=q('#gcontent [data-field="'+id+'"]');
 if(node)node.closest('.row').classList.add('goal-target');
 }
}
function locateTargets(){
 const ids=recipeKeys();highlight=ids;state.tab=goalTab(ids[0]);render();
 const el=q('#gcontent [data-field="'+ids[0]+'"]').closest('.row');
 el.scrollIntoView({block:'center'});el.querySelector('.info').focus({preventScroll:true});
}
function renderTraits(){
 const effects={},unmapped=[];
 for(const id of fields.keys()){const n=Math.sign(get(id));if(!n)continue;
 if(!rules[id]){unmapped.push(full(id)+' · '+(special[id]||'驾驶趋势待核对'));continue}
 const [map,source]=rules[id];for(const [k,d] of Object.entries(map))(effects[k]??=[]).push([n*d,full(id)+' · '+source])}
 const spring=get('lfsp');if(spring&&spring===get('rfsp'))(effects.slow??=[]).push([-spring,'前轴两侧弹簧同向调整 · 车型手册第 22 页。其余设定相同。']);
 const fbar=get('farb'),rbar=get('rarb');if(fbar&&fbar===rbar){for(const [id,s] of [['rough',-1],['turn',1]])(effects[id]??=[]).push([s*fbar,'前后防倾杆同向调整 · Garage NOTES'])}
 for(const [id,,left,right] of axes){
 const evidence=effects[id]||[],signs=new Set(evidence.map(x=>x[0])),sign=signs.size===1?evidence[0][0]:0,row=axisRows.get(id);
 row.value.textContent=signs.size>1?'方向待确认':sign?(sign>0?'→ '+right:'← '+left):'';
 if(!row.slider){row.info.textContent=evidence.length?evidence.map(x=>x[1]).join('　'):'没有足够依据反推这项设定。';row.el.querySelector('.rail').innerHTML=sign?'<i class="arrow '+(sign<0?'neg':'')+'"></i>':''}
 else row.el.querySelector('.axis-info').setAttribute('aria-label','关联参数与依据');
 }
 const notice=q('#traits .notice');notice.hidden=!unmapped.length;notice.textContent=unmapped.join('　');
 const pending=changed();q('#status').innerHTML=pending.length?'<details><summary>'+pending.length+' 项待应用</summary>'+pending.map(k=>'<div>'+esc(full(k))+' · '+esc(describeMember(k,state.applied,appliedExact))+' → '+esc(describeMember(k,state.draft,draftExact))+'</div>').join('')+'</details>':(Object.keys(state.applied).length?'已应用到本页方案':'当前方案 · 截图基准');
 for(const a of ['apply','undo'])q('[data-action='+a+']').disabled=!pending.length;
}
const assists=[
 {sym:'慢弯里，车头往外推',field:'farb',tab:1,dir:-1,move:'前防倾杆调软',reason:'前轮更容易抓住地面，弯中更容易贴住内线。',cost:'刚打方向时，车头反应可能慢一点。',try:'回到同一个慢弯，用相近的入弯速度，看弯中还要不要再补方向。'},
 {sym:'一松油，车尾就滑',field:'diff',tab:1,dir:1,move:'增加差速器预载',reason:'松油入弯时，车尾通常更稳。',cost:'松油时可能更推头，大油门出弯时车尾也可能更活。',try:'在同一个弯、同一位置松油，感受车尾是否还会突然向外摆。'},
 {sym:'出弯踩油，后轮空转',field:'tc',tab:1,dir:1,move:'调高牵引力控制',reason:'后轮打滑时，系统会更积极地收住动力。',cost:'系统介入时，加速感会变弱。',try:'在同一个出弯点逐渐给油，看后轮是否更容易抓住地面。'},
 {sym:'想让直道再快一点',field:'wing',tab:0,dir:-1,move:'减小尾翼角度',reason:'空气阻力会减小，直道尾速有机会提高。',cost:'中高速弯抓地会减少，车尾可能更容易滑。',try:'从同一个弯以相近速度出弯，比较直道末速，也留意下一个高速弯。'}
];
let selectedAssist=-1;
function drawGuide(){
 q('#symptoms').innerHTML=assists.map((a,i)=>'<button type="button" data-sym="'+i+'" aria-pressed="'+(selectedAssist===i)+'">'+a.sym+'</button>').join('');
 const a=assists[selectedAssist];q('#pilotAdvice').innerHTML=a?
 '<strong>'+a.move+'</strong>　'+a.reason+'<p>取舍 · '+a.cost+'</p><button type="button" data-action="findField">定位到 '+termFor(fields.get(a.field).label,a.field)[0]+' ↓</button> '+(q('#raceMode').value==='open'?'<button type="button" data-action="tryAssist" '+(get(a.field)===a.dir?'disabled':'')+'>'+(get(a.field)===a.dir?'已选这个方向':'试这个方向')+'</button>':'')+'<p>试车时 · '+a.try+'</p>':'';
}
function locateField(){
 const a=assists[selectedAssist];if(!a)return;
 state.tab=a.tab;render();
 const control=q('[data-field="'+a.field+'"]');const line=control.closest('.row');
 line.classList.add('target');line.scrollIntoView({block:'center'});(line.querySelector('button.info')||control).focus({preventScroll:true});
}
let evidenceVersion=0,currentFile='',readPass=false,record=null;
const fileBindings=new Map();
const historicalImages=new Set(["2f0f035d6e4880afdcb15334c6fb48a3b14bf1245b9e4b0813ed2eb780ab6311", "243f4cb569a1af457983327667ffd9908b3d46b4d462c083f4af2ec92833ed92", "3f1477b16f298de5031005ff186683ff44960ca64743c3a1ed5272d9afaf0865", "e1711d2fa8eccb287f19421218e4daf80c1c89a21756b6b42f5101dabdbe193d"]);
const techKeys=()=>Array.from(fields.keys()).filter(k=>!['frh','aeroRearHeight'].includes(k)&&get(k));
const setupKey=()=>JSON.stringify(techKeys().map(k=>[k,get(k)]));
function clearProof(clearRecord=true){
 evidenceVersion++;currentFile='';readPass=false;if(clearRecord)record=null;
 q('#techFile').value='';q('#evidence').hidden=true;q('#sameSetup').checked=false;q('#observed').value='';q('#actualValues').innerHTML='';q('#techNotice').textContent='';
 const im=q('#proof');if(im.src.startsWith('blob:'))URL.revokeObjectURL(im.src);im.removeAttribute('src');
}
function drawInspection(){
 const pending=changed().some(k=>!['frh','aeroRearHeight'].includes(k));
 const current=record&&record.context===contextId()&&record.key===setupKey()&&record.track===q('#techTrack').value.trim();
 const badge=q('#techBadge'),lead=q('#techLead');
 badge.textContent=current?((record.auto?'截图识别':'玩家读图')+(record.result==='pass'?' · Passed Tech':' · Failed Tech')):(pending?'试调中 · 待游戏检查':'待游戏检查');
 badge.dataset.state=current?record.result:'pending';
 if(current){lead.textContent=record.track+' · '+(record.result==='pass'?'按相近油量和胎温回到同一个弯，比较刚才的手感。':'先看 Garage 标出的项目；这辆车的 NOTES 建议优先核对静态车高，也可以载入适合本场的官方设定再试。')}
 else if(pending){lead.textContent='在本场 Garage 调好这套组合，等游戏完成车检，再核对整套实际值。'}
 else if(techKeys().length){lead.textContent='本页已保留改动，请在游戏里调到实际档位，再看车检结果。'}
 else{lead.textContent='参考截图中的基准已通过当时的车检。本场结果待核对。'}
 const keys=techKeys();
 q('#techPlan').textContent=keys.length?'待对照 · '+keys.map(k=>termFor(fields.get(k).label,k)[0]+' '+describe(k,state.draft)).join('、'):'待对照 · 保时捷 992 截图基准（100.0 L）';
 q('#techFile').disabled=false;q('#captureGarage').disabled=false;
 if(!current&&keys.some(k=>k==='fuel'||codes.some(c=>k===c+'h'||k===c+'sp')))lead.textContent+=' 油量或悬架变了，先看 Garage 的静态车高和游戏标出的项目。';
 if(current&&record.result==='pass'&&selectedAssist!==-1)lead.textContent=record.track+' · '+assists[selectedAssist].try;
 if(current&&record.values.length) q('#techPlan').textContent+=' ｜ 已核对 '+record.values.join('、');updateApply();
}
function resetForEdit(){clearProof();drawInspection()}
function applyMode(){
 const fixed=q('#raceMode').value==='fixed';
 garage.querySelectorAll('button[data-dir],select[data-field]').forEach(el=>{if(fixed)el.disabled=true});
 q('#fixedHint').hidden=!fixed;if(fixed)q('[data-action=apply]').disabled=true;
}
q('#raceMode').addEventListener('change',()=>{highlight=[];clearProof();render()});
for(const selector of ['#techTrack','#sessionId'])q(selector).addEventListener('input',()=>{clearProof();rangeMode='preview';drawInspection();drawTarget()});
root.addEventListener('click',e=>{
 const btn=e.target.closest('button');if(!btn)return;
 if(btn.dataset.sym!==undefined){const i=Number(btn.dataset.sym);selectedAssist=selectedAssist===i?-1:i;drawGuide()}
 if(btn.dataset.action==='findField')locateField();
 if(btn.dataset.action==='tryAssist'&&selectedAssist!==-1&&q('#raceMode').value==='open'){
 const a=assists[selectedAssist];state.tab=a.tab;set(a.field,a.dir);locateField();
 }
 if(btn.id==='recordTech')saveTech();
});
function saveTech(){
 const track=q('#techTrack').value.trim(), result=q('#observed').value,inputs=Array.from(q('#actualValues').querySelectorAll('input'));
 const notice=q('#techNotice');
 if(result==='wait'){record=null;drawInspection();notice.textContent='请等游戏完成检查，再读取最终结果。';return}
 if(!haveContext()||!currentFile||!q('#sameSetup').checked||!['pass','fail'].includes(result)||inputs.some(i=>!i.value.trim())){
 notice.textContent='请核对场次、赛道、截图上的最终结果及各项实际值，勾选后记录。';return}
 if(!q('#techFile').disabled){
 for(const input of inputs){
 const k=input.dataset.actual,field=fields.get(k),value=input.value.trim();
 if(draftExact[k] && !field.opts && parseFloat(value)!==parseFloat(draftExact[k])){notice.textContent='请先核对草稿中的目标值与游戏实际值。';return}
   if(field.opts&&!['farb','rarb'].includes(k)){
 const expected=display(k);if(value.toLowerCase()!==expected.toLowerCase()&&value!==optionNames[expected]){notice.textContent='请按本页所选档位核对 '+termFor(field.label,k)[0]+'。';return}
 }else{const num=Number(value.match(/^[-+]?\d+(?:\.\d+)?(?=\s|$)/)?.[0]??NaN),base=parseFloat(field.value);
 if(!Number.isFinite(num)||Math.sign(num-base)!==Math.sign(get(k))){notice.textContent='请用页面所示单位填写 '+termFor(field.label,k)[0]+' 的实际数字，并核对调整方向。';return}}
 }
 if(readPass&&result==='fail'){notice.textContent='图片中读到 Passed Tech，请核对所选结果或更换截图。';return}
 const values=inputs.map(i=>i.getAttribute('aria-label')+' '+i.value.trim());
 const binding=JSON.stringify([contextId(),setupKey(),values]);
 if(fileBindings.has(currentFile)&&fileBindings.get(currentFile)!==binding){notice.textContent='这张图已用于另一套设定或赛道，请选本次检查的截图。';return}
 const exact={};
 for(const i of inputs){
 const k=i.dataset.actual,f=fields.get(k);
 if(f.opts&&!['farb','rarb'].includes(k)){exact[k]=display(k);continue}
 const unit=f.value.replace(/^[-+]?\d+(?:\.\d+)?\s*/, '');
 const number=i.value.trim().match(/^[-+]?\d+(?:\.\d+)?/)[0];
 const rest=i.value.trim().slice(number.length).trim();
 if(rest&&rest!==unit){notice.textContent='请使用本页单位 '+(unit||'（无单位）')+' 填写实际值。';return}
 exact[k]=number+(unit?' '+unit:'');
 }
 record={track,context:contextId(),key:setupKey(),result,values,exact,file:currentFile,proof:q('#proof').src,auto:readPass&&result==='pass'};
 fileBindings.set(currentFile,binding);
 if(result==='pass'){draftExact={...exact};if(record.auto)passedSetups.set(qualificationKey(state.draft),record);else passedSetups.delete(qualificationKey(state.draft))}
 else passedSetups.delete(qualificationKey(state.draft));
 render();
 notice.textContent=result==='pass'&&!record.auto?'已记录玩家读图；已过检滑杆需要可识别的英文 Passed Tech 截图。':'已按这张游戏截图记录，本次打开页面期间有效。';drawInspection();
 }
}

// Compare both words on the inspection card with the reference, using its green border only as a location hint.
const cardMasks=[{"x": 53, "y": 6, "yellow": true, "rows": ["00000000000000000000000000000000000000000000000000000000000000000000000000000", "00000000000000000000000000000000000000000000000000000000000000000000000000000", "01111110000000000110000001100000000000000000000000000000000010000000000000000", "01111110000000000110000001100000000000000000000000000000100010000000000000000", "00011001111001110111110001101011001111010110001110011111111010011100101100000", "00011001001011000111110001101101101000011011010011010000100010110110110110000", "00011001111011000110010001101001101111011001011111110000100010110010100110000", "00011001000011000110010001101001100001011001010000110000100010110010100110000", "00011001111011110110010001101001101111011111011110011110111010111110100110000", "00000000000000000000000000000000000000011000000000000000000000000000000000000", "00000000000000000000000000000000000000011000000000000000000000000000000000000", "00000000000000000000000000000000000000000000000000000000000000000000000000000"]}, {"x": 53, "y": 19, "yellow": false, "rows": ["00000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000", "00000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000", "00000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000", "00011111110000000000000000000000000000000000000000000000000000000000110000000011111111111000000000000000000000000110000000000", "00011111111000000000000000000000000000000000000000000000000000000000110000000011111111111000000000000000000000000110000000000", "00011000011100000000000000000000000000000000000000000000000000000000110000000000001100000000000000000000000000000110000000000", "00011000001100000000000000000000000000000000000000000000000000000000110000000000001100000000000000000000000000000110000000000", "00011000000110000111110000001111110000011111100000111111000000111100110000000000001100000000111110000001111110000110011110000", "00011000000110001110111000011100110000111001100001111011100001111111110000000000001100000001110111000011111111000110111111000", "00011000001100001000001000011000010000110000100001100000100001100001110000000000001100000011000001000011000011000111000011000", "00011000111100000000001100011000000000110000000001000000110011000000110000000000001100000010000001100110000000000110000011000", "00011111111000000011111100011111000000111110000011111111110011000000110000000000001100000111111111100110000000000110000011000", "00011111100000001111101100000111110000001111100011111111110011000000110000000000001100000111111111100110000000000110000011000", "00011000000000011000001100000000111000000001110011000000000011000000110000000000001100000010000000000110000000000110000011000", "00011000000000011000001100000000011000000000110001100000000001100001110000000000001100000011000000000011000011000110000011000", "00011000000000011000011100011000011000110000110001110001100001110011110000000000001100000011100011000011100011000110000011000", "00011000000000001111101100011111110000111111100000111111100000111110110000000000001100000001111111000001111110000110000011000", "00011000000000000110001000000111000000001110000000001110000000011000110000000000000100000000011100000000011100000010000001000", "00000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000", "00000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000"]}];
function hasPassedCard(image){
 const w=image.naturalWidth,h=image.naturalHeight;
 if(!w||!h||w*h>18000000)return false;
 const canvas=document.createElement('canvas');canvas.width=w;canvas.height=h;
 const ctx=canvas.getContext('2d',{willReadFrequently:true});ctx.drawImage(image,0,0);
 const data=ctx.getImageData(0,0,w,h).data,green=new Uint8Array(w*h);
 for(let i=0;i<green.length;i++){const j=i*4;green[i]=data[j+1]>110&&data[j+1]>1.6*data[j]&&data[j+1]>1.6*data[j+2]?1:0}
 function match(x,y,scale,mask,ox,oy){
 let both=0,total=0;
 for(let v=0;v<mask.rows.length;v++)for(let u=0;u<mask.rows[v].length;u++){
 const px=Math.round(x+(mask.x+u)*scale)+ox,py=Math.round(y+(mask.y+v)*scale)+oy;
 const ref=mask.rows[v][u]==='1';let lit=false;
 if(px>=0&&px<w&&py>=0&&py<h){const j=4*(py*w+px),r=data[j],g=data[j+1],b=data[j+2];
 lit=mask.yellow?r>135&&g>110&&b<85:r>150&&g>150&&b>150}
 total+=Number(ref)+Number(lit);if(ref&&lit)both++;
 }return total?2*both/total:0}
 for(let i=0;i<green.length;i++){if(!green[i])continue;
 let xl=i%w,xr=xl,yt=Math.floor(i/w),yb=yt;const queue=[i];green[i]=0;
 for(let k=0;k<queue.length;k++){const j=queue[k],x=j%w,y=Math.floor(j/w);
 xl=Math.min(xl,x);xr=Math.max(xr,x);yb=Math.max(yb,y);
 for(const p of [x?j-1:-1,x<w-1?j+1:-1,j-w,j+w,x?j-w-1:-1,x?j+w-1:-1,x<w-1?j-w+1:-1,x<w-1?j+w+1:-1])if(p>=0&&p<green.length&&green[p]){green[p]=0;queue.push(p)}}
 const size=yb-yt+1;
 if(size<26||size>130||Math.abs(xr-xl+1-size)>3)continue;
 for(const scale of [size/48,(xr-xl+1)/48]){
 for(let dy=-1;dy<=1;dy++)for(let dx=-1;dx<=1;dx++)
 if(match(xl,yt,scale,cardMasks[0],dx,dy)>.79&&match(xl,yt,scale,cardMasks[1],dx,dy)>.85)return true;
 }}
 return false;
}
q('#techFile').addEventListener('change',e=>readEvidence(e.target.files[0]));
const captureButton=q('#captureGarage');
const permissionPolicy=document.permissionsPolicy||document.featurePolicy;
const canCapture=!!navigator.mediaDevices?.getDisplayMedia&&(!permissionPolicy?.allowsFeature||permissionPolicy.allowsFeature('display-capture'));
captureButton.hidden=!canCapture;
captureButton.addEventListener('click',async()=>{
 const version=evidenceVersion;let stream;const video=document.createElement('video');video.muted=true;
 try{
 stream=await navigator.mediaDevices.getDisplayMedia({video:{displaySurface:'window'},audio:false});
 if(version!==evidenceVersion)return;
 video.srcObject=stream;await video.play();
 if(version!==evidenceVersion)return;
 const canvas=document.createElement('canvas');canvas.width=video.videoWidth;canvas.height=video.videoHeight;
 canvas.getContext('2d').drawImage(video,0,0);
 const blob=await new Promise(resolve=>canvas.toBlob(resolve,'image/png'));
 if(version===evidenceVersion&&blob)await readEvidence(blob);
 }catch{if(version===evidenceVersion)q('#techNotice').textContent='未取得窗口画面，也可以从本机选择 Garage 截图。'}
 finally{stream?.getTracks().forEach(t=>t.stop());video.srcObject=null}
});
function observationChanged(){
 if(record){record=null;drawInspection();q('#techNotice').textContent='结果已变更，请重新核对后记录。'}
}
q('#evidence').addEventListener('input',observationChanged);
async function readEvidence(file){
 if(!file)return;clearProof();drawInspection();const version=evidenceVersion;
 const active=()=>version===evidenceVersion;
 const notice=q('#techNotice'),image=q('#proof');
 try{
 if(file.size>25000000||!['image/png','image/jpeg','image/webp'].includes(file.type))throw Error('请选择 25 MB 以内的 PNG、JPEG 或 WebP 截图。');
 const bytes=await file.arrayBuffer();
 const digest=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes)),x=>x.toString(16).padStart(2,'0')).join('');
 if(!active())return;
 if(historicalImages.has(digest)){drawInspection();notice.textContent='这是设计基准的旧截图；请使用本场游戏应用设定后的截图。';return}
 const dataURL=await new Promise((resolve,reject)=>{const r=new FileReader();r.onload=()=>resolve(r.result);r.onerror=reject;r.readAsDataURL(file)});
 if(!active())return;
 image.src=dataURL;await image.decode();if(!active())return;
 readPass=hasPassedCard(image);currentFile=digest;record=null;
 q('#observed').value=readPass?'pass':'';
 q('#readout').textContent=readPass?'截图中读到 Passed Tech。请核对它对应的赛道和实际档位。':'请在图上核对 Tech Inspection，并选择看到的结果。';
 const ids=techKeys();q('#actualValues').innerHTML=ids.map(k=>{
 const label=full(k),v=fields.get(k);
 return '<label>'+esc(termFor(v.label,k)[0])+' · '+esc(v.scope)+' 实际值 <input data-actual="'+k+'" aria-label="'+esc(label)+'" placeholder="'+esc(v.opts?display(k):'基准 '+v.value)+'"></label>'}).join('');
 q('#evidence').hidden=false;drawInspection();
 }catch(error){if(active()){clearProof();drawInspection();q('#techNotice').textContent=error.message?.startsWith('请选择')?error.message:'无法读取这张图片，请选择清晰的 Garage 截图。'}}
}
function render(){hideInfo();tipCount=0;q('.tabs').innerHTML=tabs.map((t,i)=>'<button data-tab="'+i+'" aria-current="'+(i===state.tab)+'">'+headingLabel(t)+'</button>').join('');garage.innerHTML=[tires,chassis,dampers,notes][state.tab]();renderTraits();applyMode();drawGuide();drawInspection();drawTarget();markTargets();onUpdate()}
function set(id,n){highlight=[];if(q('#raceMode').value==='fixed')return;if(!calculator(id)){pendingPath=null;rangeMode='preview';delete draftExact[id];clearProof()}if(n)state.draft[id]=n;else delete state.draft[id];render()}
const docs=[];
const library=q('#library');
function drawLibrary(){library.innerHTML='<span class="over">PORSCHE / 992</span><h2>车辆资料</h2><p>2026 S4 · Garage 截图与车型手册</p><ul><li>当前 Garage · 2026-11-29 · 三个设定页与 NOTES</li><li><a target="_blank" rel="noopener" href="'+manual+'">Porsche 911 GT3 R (992) 官方手册 ↗</a>　<span class="ref">历史版本 · 第 16–29 页</span></li>'+docs.map(d=>'<li>'+esc(d)+' · 待核对</li>').join('')+'</ul><div class="libactions"><button data-action="file">上传手册</button><button data-action="url">添加官方链接</button><a href="https://www.iracing.com/resources/user-manuals/" rel="noopener" target="_blank">查找官方手册 ↗</a></div><input type="file" hidden accept="application/pdf,image/*" id="docfile"><form id="urlform" hidden><label>官方资料网址 <input type="url" required placeholder="https://…" id="docurl"></label> <button>添加</button></form>'}
root.addEventListener('click',e=>{const b=e.target.closest('button');if(!b)return;
 if(b.dataset.tab!==undefined){state.tab=Number(b.dataset.tab);render();q('[data-tab="'+state.tab+'"]').focus({preventScroll:true});return}
 if(b.dataset.dir){const id=b.dataset.field,d=Number(b.dataset.dir);set(id,get(id)+d);const next=q('button[data-field="'+id+'"][data-dir="'+d+'"]:not(:disabled)')||q('button[data-field="'+id+'"]:not(:disabled)');next?.focus({preventScroll:true});return}
 switch(b.dataset.action){
 case 'undo':highlight=[];pendingPath=null;draftExact={...appliedExact};if(changed().some(k=>!['frh','aeroRearHeight'].includes(k)))clearProof();state.draft={...state.applied};render();break;
 case 'apply':updateApply();if(q('[data-action=apply]').disabled)break;pendingPath=null;appliedExact={...draftExact};state.applied={...state.draft};render();break;
 case 'library':state.library=!state.library;q('.workspace').hidden=state.library;library.hidden=!state.library;b.textContent=state.library?'返回工作台 ↙':'车辆资料 ↗';q('.pilot').hidden=state.library;if(state.library)drawLibrary();break;
 case 'file':q('#docfile').click();break;
 case 'url':q('#urlform').hidden=false;q('#docurl').focus();break;
 }});
root.addEventListener('change',e=>{if(e.target.matches('select[data-field]')){const id=e.target.dataset.field;set(id,Number(e.target.value));q('select[data-field="'+id+'"]').focus({preventScroll:true})}
 if(e.target.id==='docfile'&&e.target.files[0]){docs.push(e.target.files[0].name);drawLibrary()}});
root.addEventListener('submit',e=>{if(e.target.id!=='urlform')return;e.preventDefault();const inp=q('#docurl');const u=new URL(inp.value);if(u.protocol!=='https:'||!(u.hostname==='iracing.com'||u.hostname.endsWith('.iracing.com'))){inp.setCustomValidity('请输入 iRacing 官方 HTTPS 链接');inp.reportValidity();return}docs.push(u.href);drawLibrary()});
root.addEventListener('input',e=>{if(e.target.id==='docurl')e.target.setCustomValidity('')});

function meta(id){
 const f=fields.get(id);if(!f)return null;
 const wheel=codes.findIndex(c=>id.startsWith(c));
 const tab=(id==='type'||calculator(id)||id==='wing'||(wheel>=0&&id.endsWith('p')))?0:/^(front|rear)[0-3]$/.test(id)?2:1;
 const group=tab===0?(wheel>=0?wheels[wheel]:id==='type'?'TIRE TYPE':'AERO BALANCE CALC'):wheel>=0?wheels[wheel]:/^(bias|abs|tc|throttle|dash)$/.test(id)?'IN-CAR ADJUSTMENTS':/^(gear|faces|diff)$/.test(id)?'GEARS / DIFFERENTIAL':/^(rarb|toeR)$/.test(id)?'REAR':tab===2?f.scope:'FRONT, BRAKES, LIGHTS';
 const [zh,hint]=termFor(f.label,id);
 return {id,tab,group,label:f.label,zh,hint,base:f.value,value:draftExact[id]||display(id),dirty:!!get(id),fixed:q('#raceMode').value==='fixed'};
}
function write(id,num){
 const f=fields.get(id);
 if(!f||f.opts||q('#raceMode').value==='fixed'||!Number.isFinite(num))return;
 const n=Math.sign(num-parseFloat(f.value));
 if(!calculator(id)){clearProof();pendingPath=null;rangeMode='preview'}
 if(n){state.draft[id]=n;draftExact[id]=String(num)+f.value.replace(/^[-+]?\d+(?:\.\d+)?/,'')}
 else{delete state.draft[id];delete draftExact[id]}
 highlight=[id];render();
}
function locate(id){
 const m=meta(id);if(!m)return;
 state.tab=m.tab;highlight=[id];render();
 const group=q('.garage').closest('details');if(group)group.open=true;
 const el=q('#gcontent [data-field="'+id+'"]');if(el){el.closest('.row').scrollIntoView({block:'center'});el.focus({preventScroll:true})}
}
garage.addEventListener('click',e=>{
 const b=e.target.closest('[data-exact]');if(b)root.dispatchEvent(new CustomEvent('car-edit',{bubbles:true,detail:b.dataset.exact}))
});
const garagePanel=q('.garage'),all=document.createElement('details');
all.className='all-fields';const cap=document.createElement('summary');cap.textContent='全部 Garage 参数';all.append(cap);garagePanel.before(all);all.append(garagePanel);
root.addEventListener('click',ev=>{if(ev.target.closest('[data-locate],[data-action=findField]'))all.open=true},true);
render();
function trackContext(track){
 const next=track==='sebring'?'Sebring · International':'';
 if(activeTrack===track)return;
 activeTrack=track;q('#techTrack').value=next;clearProof();rangeMode='preview';render();
}
let activeTrack='general';
return {meta,write,locate,all,trackContext,fields:()=>Array.from(fields.keys()).map(meta),theme:view=>{all.open=view==='game';root.classList.toggle('game-view',view==='game')},scope:()=>profile==='qualify'?'Qualify':'Endurance'};


}
