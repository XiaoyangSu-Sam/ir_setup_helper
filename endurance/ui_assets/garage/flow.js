(() => {
 const $ = selector => document.querySelector(selector);
 const names = ['确认游戏环境','准备车型资料','选择赛前基准','车辆工作台','弯道与参考圈','试跑验证','设定归档'];
 const completed = new Set();
 let page = 0;
 const trackName = () => $('#sw-track').selectedOptions[0]?.textContent || '选择赛道';
 const selection = () => ({page, car: $('#sw-car').value, track: $('#sw-track').value});

 function notify(action) {
  const selectionData = selection();
  if (action === 'trial') selectionData.draft = window.workbenchSetup();
  window.publishWorkbench?.({...selectionData, action});
 }

 function sync() {
  $('#model').value = $('#sw-car').value;
  $('#track').replaceChildren(...Array.from($('#sw-track').options, option => option.cloneNode(true)));
  $('#track').value = $('#sw-track').value;
  $('#manual-source').href = $('#sw-manual').href;
  $('#baseline').textContent = window.workbenchBaselineName();
  $('#ref-context').textContent = trackName();
  $('#final-car').textContent = $('#sw-car').selectedOptions[0].textContent;
  $('#final-context').textContent = trackName();
  const changed = window.workbenchSetup().fields.filter(field => field.dirty);
  $('#save-garage-trial').disabled = changed.length === 0;
 }

 function go(i, publish = true) {
  page = i;
  document.body.classList.toggle('garage-page', i === 3);
  const rail = $('#stages');
  rail.replaceChildren(...names.map((name, n) => {
   const button = document.createElement('button');
   button.type = 'button';
   if (n === i) button.setAttribute('aria-current', 'step');
   const index = document.createElement('b');
   index.textContent = completed.has(n) ? '✓' : String(n + 1);
   const label = document.createElement('span');
   label.textContent = name;
   button.append(index, label);
   button.onclick = () => go(n);
   return button;
  }));
  document.querySelectorAll('[data-page]').forEach(el => {el.hidden = Number(el.dataset.page) !== i});
  $('#crumb').textContent = names[i];
  $('#progress-text').textContent = '步骤 ' + (i + 1) + ' / ' + names.length;
  $('#next').textContent = i < names.length - 1 ? '下一步 · ' + names[i + 1] : '返回车辆工作台';
  $('#rail').classList.remove('open');
  $('#mobile-menu').setAttribute('aria-expanded', 'false');
  $('#layout').scrollTop = 0;
  sync();
  if (publish) notify();
  window.fitWorkbench?.();
 }

 $('#next').onclick = () => {completed.add(page);go(page < names.length - 1 ? page + 1 : 3)};
 $('#mobile-menu').onclick = () => $('#mobile-menu').setAttribute('aria-expanded', String($('#rail').classList.toggle('open')));
 $('#manage-docs').onclick = () => go(1);
 $('#get-list').onclick = () => $('#export-list').click();
 $('#save-garage-trial').onclick = () => notify('trial');
 for (const [mirror, source] of [['#model','#sw-car'],['#track','#sw-track']]) {
  $(mirror).onchange = () => {
   $(source).value = $(mirror).value;
   $(source).dispatchEvent(new Event('change',{bubbles:true}));
  };
 }
 for (const source of ['#sw-car','#sw-track']) $(source).addEventListener('change', () => {sync();notify()});
 document.addEventListener('workbench-context', () => {
  for (const label of document.querySelectorAll('[data-season]')) label.textContent = window.workbenchContext.season || '';
  sync();
 });
 garageSteps.ready.then(() => {
  for (const label of document.querySelectorAll('[data-season]')) label.textContent = window.workbenchContext?.season || '';
  go(window.workbenchContext?.start_page ?? 0, false);
 });
})();
