import {test} from 'node:test';
import assert from 'node:assert/strict';
import {makeTeamAdapter,raceContext,receipt} from '../../registration/team-browser.mjs';
import {runTeamAppointment} from '../../registration/team-appointment.mjs';
import {currentTeamClient} from './current-team-form.fixture.mjs';

const startUtc='2026-11-28T07:00:00.000Z',now=Date.parse(startUtc)-90000;
const url='https://members-ng.iracing.com/web/racing/official/series-list/6777/go-racing';
const job={series:'Test Endurance Cup',track:'Spa - Endurance',car:'Cup Car',startUtc,teamId:'20',
  teamName:'Example Team',ownDriverName:'Example Driver',driverNames:['Example Driver','Second Driver']};

function raw({form=true,registered=false,joined=false,regTeam=job.teamName,regCar=job.car,
              plannedNames=job.driverNames,team='Team (2 - 16)',clock='1:58:30 AM',open='Open Now',
              treeCountdown='1:30',liveCountdown='1:30'}={}){
  const nodes=[];
  function add(type,name='',parent=0,id='',invoke=false,text=''){
    const index=nodes.length;
    nodes.push({index,parent,type:'ControlType.'+type,name,id,invoke,enabled:true,text,value:'',patterns:[]});
    return index;
  }
  const doc=add('Document','',-1);
  add('Text',job.series,doc);
  add('Text',team,doc);
  add('Text','Next Race @ Spa Endurance',doc);
  add('Text','You are eligible to race in this series!',doc);
  const card=add('Group','',doc);
  add('Text','2:00 AM',card);
  add('Text',treeCountdown,card);
  add('Text',open,card);
  add('Text','Race Duration',card);
  add('Button','button',card,'id-race',true,'Register');
  const choice=add('Group','',doc);
  add('Text','Selected Car',choice);
  add('Text',job.car,choice);
  const menu=add('Group','',choice);
  add('Button','',menu,'menu-button-123',true);
  add('Button','',add('Group','',menu),'favorite_cars-14',true);
  add('Text','Available Sessions',doc);
  if(form){
    const dialog=add('Pane','',doc,'team-registration-dialog');
    add('Text','Team Registration',dialog);
    const setup=add('Group','',dialog);
    add('Text','Team Setup',setup);
    add('Button','Selected Team: '+job.teamName,setup,'select-team',true);
    add('Button','Register Team',setup,'register-team',true);
    if(plannedNames.length){
      add('Text',plannedNames.length+' Drivers Selected',setup);
      const roster=add('Table','',setup);
      add('Text','Display Name',roster);
      for(const name of plannedNames)add('Text',name,add('DataItem',name,roster));
    }
    add('Button','Add a Driver',setup,'add-driver',true);
    const section=add('Group','',dialog);
    add('Text','Registered Teams',section);
    if(registered){
      const row=add('Group','',section);
      add('Text',regTeam,row);
      add('Text',regCar,row);
      if(joined){
        add('Text',job.ownDriverName,row);
        add('Text','Registered as Driver',row);
      }else add('Button','Register as Driver',row,'register-driver',true);
    }
  }
  const text=`${clock}\nNext Race @ Spa Endurance\n\ufffc\n2:00 AM\n\ufffc\n${liveCountdown} ${open.trim()}\n\ufffc\nRace Duration 4 hrs`;
  return {ok:true,url,nodes,observedAt:new Date(now).toISOString(),text};
}

test('generic Register is tied to the exact open team race, never a different date or layout',()=>{
  assert.equal(raceContext(raw({form:false}),job,now).register?.id,'id-race');
  for(const [snapshot,plan] of [
    [raw({team:'Single Driver'}),job],
    [raw({clock:'5:14:00 PM'}),job],
    [raw({open:'Closed'}),job],
    [raw(),{...job,track:'Spa Grand Prix'}],
    [raw(),{...job,startUtc:'2026-11-29T07:00:00.000Z'}],
  ])assert.throws(()=>raceContext(snapshot,plan,now));
});

test('uses the live race-card countdown when the accessible control name is stale',()=>{
  const snapshot=raw({form:false,treeCountdown:'27:10',open:' Open Now'});
  assert.equal(raceContext(snapshot,job,now).register?.id,'id-race');
  const stale=raw({form:false,liveCountdown:'27:10'});
  stale.text+='\nAvailable Sessions\n1:30 Open Now';
  assert.throws(()=>raceContext(stale,job,now),/倒计时/);
});

test('accepts a briefly delayed client clock only when it agrees with the exact open race',()=>{
  const plan={...job,registrationKind:'confirmed',registrationOpenUtc:'2026-11-28T06:00:00.000Z'};
  const delayed=raw({form:false,clock:'1:57:15 AM',liveCountdown:'2:45',open:' Open Now'});
  assert.equal(raceContext(delayed,plan,now).register?.id,'id-race');
  assert.throws(()=>raceContext(raw({form:false,clock:'1:57:15 AM',liveCountdown:'3:35'}),plan,now),/倒计时/);
  assert.throws(()=>raceContext(delayed,{...plan,registrationOpenUtc:'2026-11-28T06:58:00.000Z'},now),/倒计时/);
});

test('open race can be proven by a matching live countdown even without the header clock',()=>{
  assert.ok(raceContext(raw({form:false,clock:''}),job,now).register);
  assert.throws(()=>raceContext(raw({form:false,clock:'',liveCountdown:'1:45'}),job,now),/倒计时/);
  assert.throws(()=>raceContext(raw({form:false,clock:'',open:'Closed'}),job,now),/尚未/);
});

test('a 24-hour client clock in another time zone identifies the same UTC race',()=>{
  const snapshot=raw({form:false,clock:'22:58:30'});
  const start=snapshot.nodes.find(n=>n.name==='2:00 AM');
  start.name='23:00';
  assert.ok(raceContext(snapshot,job,now).register);
  start.name='23:01';
  assert.throws(()=>raceContext(snapshot,job,now),/时间/);
});

test('refreshes an idle series page when its clock stopped updating',async()=>{
  const client=currentTeamClient(()=>raw({form:false}),job);
  const refreshed=[];
  let first=true;
  const adapter=makeTeamAdapter(async(op,args)=>{
    if(op==='snapshot'&&first){first=false;return raw({form:false,clock:'1:50:00 AM',liveCountdown:'10:00'});}
    if(['navigate','launch_iracing','search_series','open_series'].includes(op))refreshed.push(op);
    return client.request(op,args);
  },()=>now,async()=>{});
  const action=await adapter.prepare({...job,registrationOpenUtc:'2026-11-28T06:00:00.000Z'},'team',()=>true);
  assert.deepEqual(refreshed,['launch_iracing','navigate','search_series','open_series']);
  assert.equal(action.phase,'team');
  assert.equal(client.actions.at(-1),'verify team');
});

test('the final Register button can submit only after Verify Team in the bound form',async()=>{
  const client=currentTeamClient(()=>raw({form:false}),job,{genericRegister:true,portalTeam:true});
  const adapter=makeTeamAdapter(client.request,()=>now,async()=>{});
  const prepared=await adapter.prepare(job,'team',()=>true);
  assert.equal(prepared.phase,'team');
  assert.equal(prepared.node.name,'Register');
  assert.equal(client.actions.at(-1),'verify team');
  assert.ok(prepared.anchors.some(n=>n.name===job.driverNames[1]));
});

test('the current driver table selects the exact name and Customer ID before verifying the roster',async()=>{
  const plan={...job,roster:['101','202']};
  for(const wrongDriverId of [false,true]){
    const client=currentTeamClient(()=>raw({form:false}),plan,{driverTable:true,wrongDriverId});
    const adapter=makeTeamAdapter(client.request,()=>now,async()=>{});
    if(wrongDriverId){
      await assert.rejects(()=>adapter.prepare(plan,'team',()=>true),/Customer ID/);
      assert.equal(client.actions.at(-1),'open drivers');
    }else{
      const prepared=await adapter.prepare(plan,'team',()=>true);
      assert.deepEqual(client.actions.slice(-3),['open drivers','select driver','verify team']);
      assert.ok(prepared.anchors.some(n=>n.name==='Second Driver'));
    }
  }
});

test('a separate confirmation dialog must match the verified team and roster before submission',async()=>{
  const plan={...job,roster:['101','202']};
  for(const wrongConfirmationTeam of [false,true]){
    const client=currentTeamClient(()=>raw({form:false}),plan,{portalTeam:true,driverTable:true,separateConfirmation:true,wrongConfirmationTeam});
    const adapter=makeTeamAdapter(client.request,()=>now,async()=>{});
    if(wrongConfirmationTeam){
      await assert.rejects(()=>adapter.prepare(plan,'team',()=>true),/最终报名确认页/);
      assert.equal(client.actions.at(-1),'verify team');
    }else{
      const prepared=await adapter.prepare(plan,'team',()=>true);
      assert.equal(prepared.node.id,'123-reg-button');
      assert.ok(prepared.anchors.some(n=>n.name==='Second Driver'));
      assert.equal(await adapter.verify(plan,'team'),false);
      await adapter.submit(plan,'team',prepared);
      assert.equal(client.actions.at(-1),'register team');
      assert.equal(await adapter.verify(plan,'team'),true);
    }
  }
});

test('the modern registered-team row confirms team-only after the final Register',async()=>{
  const plan={...job,car:'Porsche 911 Cup (992.2)',roster:['101','202'],bookingMode:'team_registration'};
  const client=currentTeamClient(()=>raw({form:false}),plan,{portalTeam:true,driverTable:true,separateConfirmation:true,tableReceipt:true});
  const adapter=makeTeamAdapter(client.request,()=>now,async()=>{});
  let state={...plan,id:'team-only',status:'waiting',registrationOpenUtc:new Date(now-1000).toISOString(),
    teamProgress:{team:'waiting',driver:'not_requested'}};
  const store={get:()=>state,recordVerification:()=>{},updateTeam:(id,status,note,teamProgress,steps,teamReceipts)=>{
    state={...state,status,note,teamProgress:{...teamProgress},teamSteps:{...steps},teamReceipts};
  }};
  await runTeamAppointment(store,adapter,state,()=>now);
  assert.equal(state.status,'succeeded');
  assert.deepEqual(state.teamProgress,{team:'confirmed',driver:'not_requested'});
  assert.equal(state.teamSteps.submit,'confirmed');
  assert.equal(client.actions.at(-1),'register team');
  const snapshot=await client.request('snapshot');
  assert.equal(receipt(snapshot,plan,'driver',now),false);
  assert.equal(receipt(snapshot,{...plan,driverNames:['Different Driver']},'team',now),false);
  assert.equal(receipt(snapshot,{...plan,teamName:'Different Team'},'team',now),false);
  const resetForm=structuredClone(snapshot);
  resetForm.nodes.find(n=>n.id==='field-:r2:').value='';
  assert.equal(receipt(resetForm,plan,'team',now),false);
  assert.equal(receipt(resetForm,state,'team',now),true);
  assert.equal(receipt(resetForm,{...state,teamName:'Different Team'},'team',now),false);
  assert.equal(receipt(resetForm,{...state,startUtc:'2026-11-29T07:00:00Z'},'team',now),false);
  const wrongRoster=structuredClone(resetForm);
  for(const node of wrongRoster.nodes)if(node.name?.includes('Second Driver'))node.name=node.name.replace('Second Driver','Different Driver');
  assert.equal(receipt(wrongRoster,state,'team',now),false);
  const wrongSelection=structuredClone(resetForm);
  wrongSelection.nodes.find(n=>n.id==='field-:r2:').value='Another Team';
  assert.equal(receipt(wrongSelection,state,'team',now),false);
  const withdraw=snapshot.nodes.find(n=>n.type==='ControlType.Button'&&n.name==='widthdraw-button');
  withdraw.name='Other Action';
  assert.equal(receipt(snapshot,plan,'team',now),false);
});

test('opted-in declared driver uses only their verified registered-team row and waits for their own receipt',async()=>{
  const plan={...job,car:'Porsche 911 Cup (992.2)',roster:['101','202'],ownDriverId:'101',
    declaration:'required',bookingMode:'team_then_join',teamProgress:{team:'confirmed',driver:'waiting'}};
  const client=currentTeamClient(()=>raw({form:false}),plan,{portalTeam:true,driverTable:true,separateConfirmation:true,tableReceipt:true});
  const adapter=makeTeamAdapter(client.request,()=>now,async()=>{});
  const team=await adapter.prepare(plan,'team',()=>true);
  await adapter.submit(plan,'team',team);
  assert.equal(await adapter.verify(plan,'driver'),false);
  const driver=await adapter.prepare(plan,'driver',()=>true);
  assert.equal(driver.phase,'driver');
  assert.equal(driver.node.id,'123-reg-button');
  assert.equal(await adapter.verify(plan,'driver'),false);
  await adapter.submit(plan,'driver',driver);
  assert.equal(await adapter.verify(plan,'driver'),true);
  assert.deepEqual(client.actions.slice(-2),['register team','join as driver']);
});

test('withdraws the opted-in driver first and confirms the removed team from the same form',async()=>{
  const actionTime=now-180000;
  const plan={...job,car:'Porsche 911 Cup (992.2)',roster:['101','202'],ownDriverId:'101',
    declaration:'required',bookingMode:'team_then_join',teamProgress:{team:'confirmed',driver:'confirmed'}};
  const race=()=>({...raw({form:false,clock:'1:55:30 AM',liveCountdown:'4:30'}),observedAt:new Date(actionTime).toISOString()});
  for(const receiptState of ['loaded','missing','confirmation still open']){
    const missingWithdrawReceipt=receiptState==='missing';
    const client=currentTeamClient(race,plan,{portalTeam:true,driverTable:true,separateConfirmation:true,tableReceipt:true,missingWithdrawReceipt});
    const adapter=makeTeamAdapter(async(op,args)=>{
      const result=await client.request(op,args);
      if(op==='snapshot'&&receiptState==='confirmation still open'&&client.actions.at(-1)==='withdraw team'){
        result.nodes.push({index:result.nodes.length,parent:0,type:'ControlType.Group',id:'withdraw-team-modal-modal-dialog'});
      }
      return result;
    },()=>actionTime,async()=>{});
    await adapter.submit(plan,'team',await adapter.prepare(plan,'team',()=>true));
    await adapter.submit(plan,'driver',await adapter.prepare(plan,'driver',()=>true));
    const actionCount=client.actions.length;
    const staleExit={...plan,teamWithdrawal:{state:'blocked',driverWithdrawn:true}};
    await assert.rejects(()=>adapter.withdraw(staleExit,()=>true,()=>{}),/又显示本人已登记/);
    assert.equal(client.actions.length,actionCount);
    const progress=[];
    const result=adapter.withdraw(plan,()=>true,step=>progress.push(step));
    if(receiptState!=='loaded'){
      await assert.rejects(()=>result,/尚未确认整队退出/);
      await assert.rejects(()=>adapter.withdraw(plan,()=>true,()=>{},'team'),/尚未确认/);
    }else assert.equal(await result,true);
    assert.deepEqual(client.actions.slice(-2),['withdraw driver','withdraw team']);
    assert.deepEqual(progress,['personal_submitting','personal_confirmed','team_submitting']);
  }
});

test('the observed Withdraw dialog confirms the personal exit before opening the team exit',async()=>{
  const actionTime=now-180000;
  const plan={...job,car:'Porsche 911 Cup (992.2)',roster:['101','202'],ownDriverId:'101',
    declaration:'required',bookingMode:'team_then_join',teamProgress:{team:'confirmed',driver:'confirmed'}};
  const race=()=>({...raw({form:false,clock:'1:55:30 AM',liveCountdown:'4:30'}),observedAt:new Date(actionTime).toISOString()});
  for(const safePrompt of [true,false]){
    const personalWithdrawPrompt=safePrompt?'Are you sure you want to leave this session?':'Are you sure you want to leave this team?';
    const client=currentTeamClient(race,plan,{portalTeam:true,driverTable:true,separateConfirmation:true,tableReceipt:true,personalWithdrawPrompt});
    let shifted=false;
    const adapter=makeTeamAdapter((op,args)=>{
      if(op==='team_action'&&args.phase==='prepare'&&args.node.id==='id-race'&&!shifted&&
         client.actions.at(-1)==='confirm personal withdrawal'){
        shifted=true;
        return {invoked:false,reason:'预约窗口在执行前发生变化。'};
      }
      return client.request(op,args);
    },()=>actionTime,async()=>{});
    await adapter.submit(plan,'team',await adapter.prepare(plan,'team',()=>true));
    await adapter.submit(plan,'driver',await adapter.prepare(plan,'driver',()=>true));
    assert.equal(await adapter.verify(plan,'driver'),true);
    const result=adapter.withdraw(plan,()=>true,()=>{});
    if(safePrompt){
      assert.equal(await result,true);
      assert.equal(shifted,true);
      assert.deepEqual(client.actions.slice(-6),['open personal withdrawal confirmation','confirm personal withdrawal',
        'open race','select car','continue','withdraw team']);
    }else{
      await assert.rejects(result,/尚未确认本人已退出/);
      assert.equal(client.actions.at(-1),'open personal withdrawal confirmation');
    }
  }
});

test('a restarted assistant resumes the team exit after the personal exit was recorded',async()=>{
  const actionTime=now-180000;
  const plan={...job,car:'Porsche 911 Cup (992.2)',roster:['101','202'],ownDriverId:'101',
    declaration:'required',bookingMode:'team_then_join',teamProgress:{team:'confirmed',driver:'confirmed'}};
  const race=()=>({...raw({form:false,clock:'1:55:30 AM',liveCountdown:'4:30'}),observedAt:new Date(actionTime).toISOString()});
  const client=currentTeamClient(race,plan,{portalTeam:true,driverTable:true,separateConfirmation:true,tableReceipt:true,
    personalWithdrawPrompt:'Are you sure you want to leave this session?'});
  const adapter=makeTeamAdapter(client.request,()=>actionTime,async()=>{});
  await adapter.submit(plan,'team',await adapter.prepare(plan,'team',()=>true));
  await adapter.submit(plan,'driver',await adapter.prepare(plan,'driver',()=>true));
  let allowed=true;
  await assert.rejects(()=>adapter.withdraw(plan,()=>allowed,phase=>{
    if(phase==='personal_confirmed')allowed=false;
  }),/助手已暂停/);
  const restarted=makeTeamAdapter(client.request,()=>actionTime,async()=>{});
  assert.equal(await restarted.withdraw({...plan,teamWithdrawal:{state:'blocked',driverWithdrawn:true}},()=>true,()=>{}),true);
  assert.equal(client.actions.filter(action=>action==='confirm personal withdrawal').length,1);
  assert.equal(client.actions.at(-1),'withdraw team');
  const observerWithoutAction=makeTeamAdapter(client.request,()=>actionTime,async()=>{});
  await assert.rejects(()=>observerWithoutAction.withdraw(plan,()=>true,()=>{},'team'),/尚未确认/);
  assert.equal(client.actions.filter(action=>action==='withdraw team').length,1);
});

test('registered team and registered driver are separate scoped receipts',()=>{
  assert.equal(receipt(raw({registered:true}),job,'team',now),true);
  assert.equal(receipt(raw({registered:true}),job,'driver',now),false);
  assert.equal(receipt(raw({registered:true,joined:true}),job,'driver',now),true);
  assert.equal(receipt(raw({registered:true,joined:true}),{...job,ownDriverName:'Different Driver'},'driver',now),false);
  assert.equal(receipt(raw({registered:true,regCar:'Different Car'}),job,'team',now),false);
  assert.equal(receipt(raw({registered:true,regTeam:'Different Team'}),job,'team',now),false);
});

test('does not borrow the matching car from another registered team',()=>{
  const snapshot=raw({registered:true,regCar:'Different Car'});
  const {nodes}=snapshot;
  const originalRow=nodes.find(n=>n.name===job.teamName).parent;
  const originalParent=nodes[originalRow].parent;
  const list=nodes.length;
  nodes[originalRow].parent=list;
  nodes.push({index:list,parent:originalParent,type:'ControlType.Group'});
  nodes.push({index:list+1,parent:list,type:'ControlType.Group'});
  nodes.push({index:list+2,parent:list+1,type:'ControlType.Text',name:'Different Team'});
  nodes.push({index:list+3,parent:list+1,type:'ControlType.Text',name:job.car});
  assert.equal(receipt(snapshot,job,'team',now),false);
});

test('the submit payload identifies the exact team button and both roster rows',async()=>{
  const adapter=makeTeamAdapter(async op=>{
    assert.equal(op,'snapshot');
    return raw();
  },()=>now);
  const prepared=await adapter.prepare(job,'team',()=>true);
  assert.equal(prepared.node.name,'Register Team');
  assert.ok(prepared.anchors.some(n=>n.name==='Second Driver'));
  assert.ok(prepared.anchors.some(n=>n.name==='Selected Team: Example Team'));
  const ambiguous=makeTeamAdapter(async()=>raw({plannedNames:[...job.driverNames,'Extra Driver']}),()=>now);
  await assert.rejects(()=>ambiguous.prepare(job,'team',()=>true),/申报码单/);
  const existing=makeTeamAdapter(async()=>raw({registered:true}),()=>now);
  await assert.rejects(()=>existing.prepare(job,'team',()=>true),/已申报车手名单/);
});

test('requires the signed-in profile before preparing a matching driver action',async()=>{
  const profile=(name)=>({...raw(),url:'https://members-ng.iracing.com/web/racing/profile',
    nodes:[name,'SPORTS CAR RACING',name,'Class B','3.00'].map((name,index)=>({index,parent:-1,type:'ControlType.Text',name}))});
  function request(name){
    return async(op,args)=>{
      if(op==='navigate'&&args.target==='Profile')return profile(name);
      return raw({registered:true});
    };
  }
  const adapter=makeTeamAdapter(request(job.ownDriverName),()=>now);
  const prepared=await adapter.prepare(job,'driver',()=>true);
  assert.equal(prepared.node.name,'Register as Driver');
  const other=makeTeamAdapter(request('Other Account'),()=>now);
  await assert.rejects(()=>other.prepare(job,'driver',()=>true),/本人身份/);
});

test('current client completes the appointment through the car picker, bound form and team receipt',async()=>{
  const client=currentTeamClient(()=>raw({form:false}),job);
  const adapter=makeTeamAdapter(client.request,()=>now,async()=>{});
  let state={...job,id:'current',status:'waiting',bookingMode:'team_then_join',
    registrationOpenUtc:new Date(now-1000).toISOString(),teamProgress:{team:'waiting',driver:'waiting'}};
  const transitions=[];
  const store={get:()=>state,recordVerification:()=>{},updateTeam:(id,status,note,teamProgress,steps)=>{
    state={...state,status,note,teamProgress:{...teamProgress},teamSteps:{...steps}};
    transitions.push(state);
  }};
  await runTeamAppointment(store,adapter,state,()=>now);
  assert.deepEqual(client.actions,['open race','select car','continue','open teams','select team','open drivers','select driver','verify team','register team']);
  assert.equal(state.teamProgress.team,'confirmed');
  assert.equal(state.teamProgress.driver,'waiting');
  for(const key of ['car','team','roster','verify','submit']){
    assert.ok(transitions.some(s=>s.teamSteps[key]==='checking'),key+' never started');
    assert.equal(state.teamSteps[key],'confirmed',key);
  }
  await runTeamAppointment(store,adapter,state,()=>now);
  assert.equal(state.status,'succeeded');
  assert.equal(client.actions.at(-1),'join as driver');
});

test('rejects a current form tied to another race, ambiguous team or extra declared driver',async()=>{
  for(const [options,why] of [[{wrongSession:true},/窗口.*场次/],[{wrongSeries:true},/窗口.*场次/],[{duplicateTeam:true},/唯一/],[{extraDriver:true},/申报码单/]]){
    const client=currentTeamClient(()=>raw({form:false}),job,options);
    const adapter=makeTeamAdapter(client.request,()=>now,async()=>{});
    await assert.rejects(()=>adapter.prepare(job,'team',()=>true),why);
    assert.equal(client.actions.includes('verify team'),false);
    assert.equal(client.actions.includes('register team'),false);
  }
});

test('a missing team receipt preserves prior steps and never repeats registration or joins',async()=>{
  const client=currentTeamClient(()=>raw({form:false}),job,{noReceipt:true});
  const adapter=makeTeamAdapter(client.request,()=>now,async()=>{});
  let state={...job,id:'current-no-receipt',status:'waiting',bookingMode:'team_then_join',
    registrationOpenUtc:new Date(now-1000).toISOString(),teamProgress:{team:'waiting',driver:'waiting'}};
  const store={get:()=>state,recordVerification:()=>{},updateTeam:(id,status,note,teamProgress,steps)=>{
    state={...state,status,note,teamProgress:{...teamProgress},teamSteps:{...steps}};
  }};
  await runTeamAppointment(store,adapter,state,()=>now);
  await runTeamAppointment(store,adapter,state,()=>now);
  assert.equal(state.status,'uncertain');
  assert.deepEqual(state.teamSteps,{car:'confirmed',team:'confirmed',roster:'confirmed',verify:'confirmed',submit:'unconfirmed'});
  assert.equal(client.actions.filter(action=>action==='register team').length,1);
  assert.equal(client.actions.includes('join as driver'),false);
});
