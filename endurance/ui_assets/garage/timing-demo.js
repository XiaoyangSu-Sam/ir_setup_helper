(() => {
'use strict';
const root=document.getElementById('gt-swatch'),q=s=>root.querySelector(s);
const state={car:'porsche',sector:0,turn:3};
const path=(d,attrs='')=>'<path d="'+d+'" '+attrs+'/>';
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
q('#demo-car').addEventListener('change',e=>{state.car=e.target.value;timing()});
timing();
})();
