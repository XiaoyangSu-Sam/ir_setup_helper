import {test} from 'node:test';
import assert from 'node:assert/strict';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {makeTeamAppointment, runTeamAppointment,teamCheckFrom} from '../../registration/team-appointment.mjs';
const runtime=process.env.IR_REGISTRATION_TEST_RUNTIME;
const {Scheduler}=runtime?await import(pathToFileURL(resolve(runtime,'scheduler.mjs'))):{};
const {Store}=runtime?await import(pathToFileURL(resolve(runtime,'store.mjs'))):{};

const startUtc='2026-11-28T07:00:00.000Z';
const registrationOpenUtc='2026-11-28T06:00:00.000Z';
const plan={kind:'team_then_join',series:'Endurance Cup',teamId:'20',teamName:'Example Team',car:'Cup Car',startUtc,
  declaration:'required',roster:['31','32'],ownDriverId:'31',missing:[],revision:7};
const event={name:plan.series,track:'Spa - Endurance',teamRace:true,cars:['Cup Car'],minDrivers:2,maxDrivers:16,
  declaration:'required',slotDetails:[{startUtc,registrationOpenUtc,registrationKind:'confirmed'}]};
const directory={teamId:'20',teamName:plan.teamName,members:[{id:'31',name:'Example Driver'},{id:'32',name:'Second Driver'}]};
const earlier=Date.parse(registrationOpenUtc)-1000, within=earlier+2000;
const build=(changes={})=>makeTeamAppointment({...plan,...changes},event,directory,earlier);

function fixture(overrides={},kind='team_then_join'){
  let state={...build({kind}),id:'job',status:'waiting'};
  const calls=[], receipts={team:false,driver:false};
  const store={get:()=>state,updateTeam:(id,status,note,progress,steps,receipts)=>state={...state,status,note,teamProgress:progress,teamSteps:steps,teamReceipts:receipts},closeUnverified:()=>{},recordVerification:()=>{}};
  const adapter={
    prepare:async(j,phase)=>{calls.push('prepare:'+phase);return receipts[phase]?{confirmed:true}:{action:true};},
    submit:async(j,phase)=>{calls.push('submit:'+phase);receipts[phase]=true;return {invoked:true};},
    verify:async(j,phase)=>{calls.push('verify:'+phase);return receipts[phase];},
    ...overrides
  };
  return {store,adapter,calls,get job(){return state;}};
}

test('appointment freezes the official slot and checks roster, ownership identity and rules',()=>{
  const j=build();
  assert.equal(j.registrationOpenUtc,registrationOpenUtc);
  assert.equal(j.ownDriverName,'Example Driver');
  assert.deepEqual(j.driverNames,['Example Driver','Second Driver']);
  assert.throws(()=>build({roster:['31']}));
  assert.throws(()=>build({ownDriverId:'33'}));
  assert.throws(()=>build({startUtc:'2026-11-28T08:00:00.000Z'}));
});

test('waits for the published window then confirms both phases in order',async()=>{
  const f=fixture();
  await runTeamAppointment(f.store,f.adapter,f.job,()=>earlier);
  await runTeamAppointment(f.store,f.adapter,f.job,()=>earlier,()=>false,true);
  assert.deepEqual(f.calls,[]);
  await runTeamAppointment(f.store,f.adapter,f.job,()=>within);
  assert.equal(f.job.status,'waiting');
  assert.equal(f.job.teamProgress.team,'confirmed');
  await runTeamAppointment(f.store,f.adapter,f.job,()=>within);
  assert.equal(f.job.status,'succeeded');
  assert.equal(f.job.teamProgress.driver,'confirmed');
  assert.deepEqual(f.calls,['prepare:team','submit:team','verify:team','prepare:driver','submit:driver','verify:driver']);
});

test('an unconfirmed opening starts probing one hour early and waits for the client',async()=>{
  const f=fixture({prepare:async()=>{throw Object.assign(Error('客户端尚未开放'),{code:'TEAM_WINDOW_WAIT'});}});
  const job={...f.job,registrationKind:'unknown',registrationOpenUtc:null};
  assert.equal(teamCheckFrom(job),Date.parse(registrationOpenUtc));
  assert.equal(await runTeamAppointment(f.store,f.adapter,job,()=>earlier),undefined);
  assert.equal(await runTeamAppointment(f.store,f.adapter,job,()=>within),'window_pending');
  assert.equal(f.job.status,'waiting');
  assert.equal(f.job.note,'客户端尚未开放');
});

test('checks again when the scheduled window arrives before the client opens registration',async()=>{
  let checks=0;
  const f=fixture({prepare:async()=>{
    if(++checks===1){
      assert.match(f.job.note,/正在核对/);
      throw Error('iRacing 报名窗口尚未开放');
    }
    return {action:true};
  }},'team_registration');
  await runTeamAppointment(f.store,f.adapter,f.job,()=>earlier);
  assert.equal(checks,0);
  await runTeamAppointment(f.store,f.adapter,f.job,()=>within);
  assert.equal(f.job.status,'blocked');
  assert.deepEqual(f.calls,[]);
  await runTeamAppointment(f.store,f.adapter,f.job,()=>within+10000);
  assert.equal(f.job.status,'succeeded');
  assert.deepEqual(f.calls,['submit:team','verify:team']);
});

test('an unknown result permits only verification and retains the confirmed team phase',async()=>{
  const f=fixture({submit:async(job,phase)=>{
    assert.equal(f.job.status,'submitting');
    if(phase==='driver')throw Error('connection lost');
    return {invoked:true};
  },verify:async(job,phase)=>phase==='team'});
  await runTeamAppointment(f.store,f.adapter,f.job,()=>within);
  await runTeamAppointment(f.store,f.adapter,f.job,()=>within);
  assert.equal(f.job.status,'uncertain');
  assert.deepEqual(f.job.teamProgress,{team:'confirmed',driver:'unconfirmed'});
  await runTeamAppointment(f.store,f.adapter,f.job,()=>within);
  assert.equal(f.job.status,'uncertain');
  assert.deepEqual(f.calls,['prepare:team','prepare:driver']);
});

test('join-only submits only the driver identity and team-only never joins',async()=>{
  for(const [kind,phase] of [['join_team','driver'],['team_registration','team']]){
    const f=fixture({},kind);
    await runTeamAppointment(f.store,f.adapter,f.job,()=>within);
    assert.deepEqual(f.calls,['prepare:'+phase,'submit:'+phase,'verify:'+phase]);
    assert.equal(f.job.status,'succeeded');
  }
});

test('a late receipt cannot override an ended review',async()=>{
  let verifies=0;
  const f=fixture({verify:async()=>{
    if(++verifies===1)return false;
    f.store.updateTeam(f.job.id,'reviewed','reviewed',f.job.teamProgress);
    return true;
  }});
  await runTeamAppointment(f.store,f.adapter,f.job,()=>within);
  assert.equal(f.job.status,'uncertain');
  await runTeamAppointment(f.store,f.adapter,f.job,()=>within);
  assert.equal(f.job.status,'reviewed');
  assert.equal(f.job.teamProgress.driver,'waiting');
});

test('pre-submit failure or cancellation cannot click',async()=>{
  const f=fixture({prepare:async()=>{throw Error('wrong slot');}});
  await runTeamAppointment(f.store,f.adapter,f.job,()=>within);
  assert.equal(f.job.status,'blocked');
  assert.equal(f.job.teamProgress.team,'waiting');
  const g=fixture({prepare:async()=>{
    g.store.updateTeam(g.job.id,'cancelled','cancelled',g.job.teamProgress);
    return {action:true};
  }});
  await runTeamAppointment(g.store,g.adapter,g.job,()=>within);
  assert.equal(g.job.status,'cancelled');
  assert.deepEqual(g.calls,[]);
});

function schedulerFixture(overrides){
  const f=fixture(overrides);
  const store={...f.store,isPaused:()=>false,rules:()=>[],active:()=>[{...f.job,registrationKind:'unknown',registrationOpenUtc:null}]};
  return {...f,scheduler:new Scheduler(store,null,()=>earlier,f.adapter)};
}

test('a requested immediate check waits for the running operation then confirms both team phases',{skip:!Scheduler},async()=>{
  const f=schedulerFixture();
  await f.scheduler.tick();
  assert.deepEqual(f.calls,[]);
  f.scheduler.running=true;
  await f.scheduler.tick('job');
  assert.deepEqual(f.calls,[]);
  f.scheduler.running=false;
  await f.scheduler.tick();
  await f.scheduler.tick();
  await f.scheduler.tick('job');
  assert.deepEqual(f.calls,['prepare:team','submit:team','verify:team','prepare:driver','submit:driver','verify:driver']);
});

test('cancelling a queued immediate check prevents a late registration',{skip:!Scheduler},async()=>{
  const f=schedulerFixture();
  f.scheduler.running=true;
  await f.scheduler.tick('job');
  f.store.updateTeam('job','cancelled','cancelled',f.job.teamProgress);
  f.scheduler.running=false;
  await f.scheduler.tick();
  assert.deepEqual(f.calls,[]);
  assert.equal(f.store.get().status,'cancelled');
});

test('an immediate check waits for a team receipt before registering the driver',{skip:!Scheduler},async()=>{
  let receipts=0;
  const f=schedulerFixture({verify:async(job,phase)=>phase==='driver'||++receipts>1});
  await f.scheduler.tick('job');
  assert.equal(f.store.get().status,'uncertain');
  await f.scheduler.tick();
  assert.equal(f.store.get().teamProgress.team,'confirmed');
  await f.scheduler.tick();
  assert.equal(f.store.get().teamProgress.driver,'confirmed');
  assert.deepEqual(f.calls,['prepare:team','submit:team','prepare:driver','submit:driver']);
});

test('an immediate check of a closed window keeps the booking scheduled and does not submit',{skip:!Scheduler},async()=>{
  let probes=0;
  const f=schedulerFixture({prepare:async()=>{
    probes++;
    throw Object.assign(Error('客户端尚未开放'),{code:'TEAM_WINDOW_WAIT'});
  }});
  await f.scheduler.tick('job');
  await f.scheduler.tick();
  assert.equal(probes,1);
  assert.equal(f.store.get().status,'waiting');
  assert.deepEqual(f.calls,[]);
});

test('a retried request cannot revive a cancelled appointment',{skip:!Store},()=>{
  const store=new Store(':memory:');
  try{
    const appointment=build({kind:'team_registration'});
    const first=store.addTeam(appointment);
    store.cancel(first.id,appointment.revision+1);
    assert.equal(store.addTeam(appointment).status,'cancelled');
    assert.equal(store.addTeam({...appointment,revision:appointment.revision+1}).status,'cancelled');
    assert.equal(store.active().length,0);
    const retry=store.addTeam({...appointment,revision:appointment.revision+2});
    assert.equal(retry.status,'waiting');
    assert.equal(retry.id,first.id);
  }finally{store.close();}
});

test('a cancelled run cannot submit after a fresh appointment replaces the same record',{skip:!Store},async()=>{
  const store=new Store(':memory:');
  try{
    const appointment=build({kind:'team_registration'});
    const first=store.addTeam(appointment);
    let submits=0;
    const adapter={
      prepare:async()=>{
        store.cancel(first.id);
        store.addTeam({...appointment,revision:appointment.revision+1});
        return {action:true};
      },
      submit:async()=>{submits++;},verify:async()=>true,
    };
    await runTeamAppointment(store,adapter,first,()=>within);
    assert.equal(submits,0);
    assert.equal(store.get(first.id).status,'waiting');
    assert.equal(store.get(first.id).revision,appointment.revision+1);
  }finally{store.close();}
});

test('a closed unverified appointment preserves its history and does not block the next appointment',{skip:!Store},async()=>{
  const store=new Store(':memory:');
  try{
    const appointment=build({kind:'team_registration'});
    const old=store.addTeam({...appointment,key:'previous',startUtc:'2026-11-28T05:30:00Z'});
    store.updateTeam(old.id,'uncertain','Original waiting receipt',{...old.teamProgress,team:'unconfirmed'});
    const future=store.addTeam(appointment);
    const calls=[];
    const adapter={prepare:async job=>{calls.push(job.id);return {};},submit:async()=>({invoked:true}),verify:async()=>true};
    await new Scheduler(store,null,()=>within,adapter).tick();
    assert.equal(store.get(old.id).status,'closed_unverified');
    assert.equal(store.get(old.id).teamProgress.team,'unconfirmed');
    assert.equal(store.historyDetail(old.id).events.some(event=>event.note==='Original waiting receipt'),true);
    assert.deepEqual(calls,[future.id]);
    assert.equal(store.get(future.id).status,'succeeded');
    assert.equal(store.history({status:'closed_unverified'}).total,1);
  }finally{store.close();}
});

test('manual observation records the stage without marking success or changing the other stage',{skip:!Store},()=>{
  const store=new Store(':memory:');
  try{
    const job=store.addTeam(build());
    store.updateTeam(job.id,'uncertain','No machine receipt',{team:'unconfirmed',driver:'waiting'});
    store.closeUnverified(Date.parse(startUtc));
    const saved=store.recordTeamObservation(job.id,'team');
    assert.equal(saved.status,'closed_unverified');
    assert.deepEqual(saved.teamProgress,{team:'unconfirmed',driver:'waiting'});
    assert.equal(saved.teamObservations.team.source,'user_reported');
    assert.equal(saved.teamObservations.driver,undefined);
    assert.equal(store.historyDetail(job.id).events.some(event=>event.status==='team_observation'),true);
  }finally{store.close();}
});

test('manual recheck reads the receipt once and never submits the appointment',{skip:!Store},async()=>{
  const store=new Store(':memory:');
  try{
    const job=store.addTeam(build());
    store.updateTeam(job.id,'uncertain','No machine receipt',{team:'unconfirmed',driver:'waiting'});
    let reads=0;
    const adapter={verify:async()=>{reads++;return true;}};
    const current=await new Scheduler(store,null,()=>within,adapter).checkTeamReceipt(job.id);
    assert.equal(current.teamProgress.team,'confirmed');
    assert.equal(current.teamProgress.driver,'waiting');
    assert.equal(current.verification.phase,'team');
    assert.equal(reads,1);
  }finally{store.close();}
});

test('retains separate machine acknowledgement and verification timestamps',async()=>{
  const f=fixture();
  await runTeamAppointment(f.store,f.adapter,f.job,()=>within);
  assert.ok(f.job.teamReceipts.team.acknowledgedAt);
  assert.equal(f.job.teamReceipts.team.source,'iracing_client');
  assert.equal(f.job.teamReceipts.driver,undefined);
  await runTeamAppointment(f.store,f.adapter,f.job,()=>within+1000);
  assert.equal(f.job.teamReceipts.team.confirmedAt,new Date(within).toISOString());
  assert.equal(f.job.teamReceipts.driver.confirmedAt,new Date(within+1000).toISOString());
});
