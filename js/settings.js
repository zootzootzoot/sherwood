// Local presentation and navigation only. Character orders stay with the save.
{
const G = window.WI, U = G.ui, stage = G.stage, root = document.documentElement;
const storage = 'sherwood.settings', reduced = matchMedia('(prefers-reduced-motion: reduce)');
const audio = !!(window.AudioContext || window.webkitAudioContext);
const defaults = {master:100, ui:100, effects:100, ambience:100, music:100, resolution:0,
  motion:false, numbers:true, contrast:false, compactMenu:false, hints:true, shortcuts:true,
  keys:U.tabs.map(t => t[2]).join('')};
const prefs = {...defaults};
let local = true;
U.acts.sound = enabled => {
  stage.sound = enabled;
  Sound.mute(!enabled);
  if (enabled) { Sound.start(); Sound.preview('effects'); }
  try { localStorage.setItem('sherwood.sound', enabled ? '1' : ''); } catch { local = false; }
};
if (audio) {
  // A missing preference is a first visit. Older saves use an empty string for mute.
  stage.sound = true;
  try { const saved = localStorage.getItem('sherwood.sound'); stage.sound = saved === null || saved === '1'; } catch (x) {}
  Sound.mute(!stage.sound);
  const unlock = () => { if (stage.sound && !document.hidden) Sound.start(); };
  // A touch may only grant audio permission on click. Retry after interruptions too.
  for (const event of ['pointerdown', 'click', 'keydown']) addEventListener(event, unlock, true);
  document.addEventListener('visibilitychange', () => Sound.sleep(document.hidden));
}

try {
  const saved = JSON.parse(localStorage.getItem(storage));
  for (const [k, v] of Object.entries(defaults)) {
    const value = saved?.[k];
    if (typeof value !== typeof v) continue;
    if (k === 'keys' && (!/^[A-Z]{6}$/.test(value) || new Set(value).size !== U.tabs.length)) continue;
    if (k === 'resolution' && ![0,.75,1.5,2.5].includes(value)) continue;
    if (typeof v === 'number' && !(value >= 0 && value <= 100)) continue;
    prefs[k] = value;
  }
} catch (error) { local = error instanceof SyntaxError; }

function apply() {
  const {master, ui, effects, ambience, music} = prefs;
  Sound.mix({master, ui, effects, ambience, music});
  stage.calm = reduced.matches || prefs.motion;
  root.classList.toggle('quietMotion', stage.calm);
  root.classList.toggle('hideNumbers', !prefs.numbers);
  root.classList.toggle('clearText', prefs.contrast);
  if(root.classList.contains('compactMenu')!==prefs.compactMenu){
    root.classList.toggle('compactMenu',prefs.compactMenu);
    U.desktop?.layout();
  }
  root.classList.toggle('hideHints', !prefs.hints || !prefs.shortcuts);
  U.shortcuts = prefs.shortcuts;
  U.tabs.forEach((t,i) => t[2] = prefs.keys[i]);
  if (stage.resolution !== prefs.resolution) {
    stage.resolution = prefs.resolution;
    if (stage.on) stage.resize();
  }
}
apply();
reduced.addEventListener('change', () => { apply(); if (box.open) render(); });

const gear = '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><path d="M3 6h4m4 0h10M3 12h10m4 0h4M3 18h4m4 0h10"/><circle cx="9" cy="6" r="2"/><circle cx="15" cy="12" r="2"/><circle cx="9" cy="18" r="2"/></svg>';
U.settingsButton = `<button type="button" class="settingsOpen" data-a="settings" aria-label="Settings" aria-haspopup="dialog">${gear}<span>Settings</span></button>`;
const box = document.createElement('dialog');
box.id = 'settings';
box.setAttribute('aria-labelledby','settingsTitle');
document.body.append(box);
const pages = ['Audio','Display','Controls'];
let page = 'Audio';
const toggle = (key, label, detail='', checked=prefs[key], disabled=false) =>
  `<label class="option"><span>${label}${detail ? `<small>${detail}</small>` : ''}</span><input type="checkbox" name="${key}" ${checked?'checked':''} ${disabled?'disabled':''}></label>`;
const play = '<svg viewBox="0 0 16 16" width="16" height="16" aria-hidden="true"><path d="M3 1l11 7L3 15z" fill="currentColor"/></svg>';
function mixer() {
  if (!audio) return '<p>Audio is unavailable in this browser.</p>';
  return toggle('sound', 'Game sound', 'Turn off all audio and keep your volume levels.', stage.sound) +
    [['master','Master volume'],['effects','Sound effects'],['ui','Interface'],['ambience','Ambience'],['music','Music']].map(([k,label]) =>
      `<div class="volume"><label><span>${label}</span><output>${prefs[k]}%</output>
      <input type="range" min="0" max="100" name="${k}" aria-label="${label}" value="${prefs[k]}"></label>
      <button type="button" data-listen="${k}" title="Preview ${label}" aria-label="Preview ${label}">${play}</button></div>`).join('') +
    '<small id="audioHint" aria-live="polite"></small>';
}
function display() {
  return (stage.on ? `<label class="option"><span>3D resolution<small>Auto adjusts to keep motion smooth.</small></span>
    <select name="resolution" aria-label="3D resolution">${['Auto','Low','Medium','High'].map((label,i)=>{
      const v=[0,.75,1.5,2.5][i];
      return `<option value="${v}" ${prefs.resolution===v?'selected':''}>${label}</option>`;
    }).join('')}</select></label>` : '<small>3D rendering is unavailable on this device.</small>') +
    toggle('compactMenu','Compact desktop menu','Show icon badges at the top instead of labeled buttons at the bottom.') +
    toggle('motion','Reduce motion',reduced.matches?'Enabled by your device.':'Limit camera shake, flashes and animations.',stage.calm,reduced.matches) +
    toggle('contrast','Higher contrast','Brighten secondary text and panel borders.') +
    (stage.on ? toggle('numbers','Floating numbers','Show damage, healing and XP over the scene.') : '') +
    toggle('hints','Shortcut hints','Show keys on the desktop navigation bar.',prefs.hints,!prefs.shortcuts);
}
function controls() {
  return toggle('shortcuts','Navigation shortcuts','Choose a letter to reassign it. Shared keys swap places.') +
    `<div class="bindings">${U.tabs.map(([,label,key],i)=>`<label>${label}<select aria-label="${label} key" name="key${i}" ${prefs.shortcuts?'':'disabled'}>
      ${[...'ABCDEFGHIJKLMNOPQRSTUVWXYZ'].map(k=>`<option ${k===key?'selected':''}>${k}</option>`).join('')}</select></label>`).join('')}</div>
    <p class="option">Open settings <kbd>,</kbd></p><p class="option">Close window <kbd>Esc</kbd></p>
    <small>Shortcuts stay off while you type or fight.</small>`;
}
function previewState() {
  const hint = box.querySelector('#audioHint');
  if (hint) hint.textContent = !stage.sound ? 'Game sound is off. Turn it on to hear previews.' :
    !prefs.master ? 'Master volume is at zero.' :
    !prefs.effects && !prefs.music && !prefs.ambience && !prefs.ui ? 'All channels are at zero.' :
    Sound.state() !== 'running' ? 'Audio paused. Press ▶ to try again, or check site sound permissions.' :
    prefs.music && Sound.title() ? 'Now playing · '+Sound.title() : 'Use ▶ to test a channel.';
  for (const button of box.querySelectorAll('[data-listen]')) {
    const key = button.dataset.listen;
    button.disabled = !stage.sound || !prefs.master || !prefs[key] || (key==='master' && !prefs.effects);
  }
}
document.addEventListener('soundtrackchange', () => { if (box.open) previewState(); });
function render() {
  box.innerHTML = `<header>${gear}<h2 id="settingsTitle">Settings</h2><button data-done aria-label="Close settings">×</button></header>
    <div class="categories" role="group" aria-label="Settings category">${pages.map(p=>`<button data-page="${p}" aria-pressed="${p===page}">${p}</button>`).join('')}</div>
    <section aria-label="${page}">${page==='Audio'?mixer():page==='Display'?display():controls()}</section>
    <footer><small role="status">${local?'Changes save in this browser.':'Changes last for this session.'}</small>
    <button data-reset>Reset ${page.toLowerCase()}</button><button data-done>Done</button></footer>`;
  previewState();
}
function save() {
  apply();
  try { localStorage.setItem(storage,JSON.stringify(prefs)); }
  catch { local = false; box.querySelector('[role=status]').textContent = 'Changes last for this session.'; }
}
U.acts.settings = () => {
  if (U.fighting || box.open) return;
  Sound.ui('tap');
  render();
  box.showModal();
  box.querySelector('[aria-pressed=true]').focus();
};
box.onkeydown = e => e.stopPropagation();
box.oninput = e => {
  const field = e.target, key = field.name;
  if (key==='sound') U.acts.sound(field.checked);
  else if (key.startsWith('key')) {
    const keys = [...prefs.keys], i = Number(key.slice(3)), other = keys.indexOf(field.value);
    if (other>=0) {
      keys[other] = keys[i];
      box.querySelector(`[name=key${other}]`).value = keys[i];
    }
    keys[i] = field.value;
    prefs.keys = keys.join('');
  } else prefs[key] = field.type==='checkbox' ? field.checked : Number(field.value);
  if (field.type==='range') field.previousElementSibling.value = field.value+'%';
  if (key==='shortcuts') for (const select of box.querySelectorAll('select')) select.disabled = !prefs.shortcuts;
  save();
  previewState();
};
box.onclick = e => {
  const button = e.target.closest('button');
  if (!button) {
    if (e.target===box) {
      const r = box.getBoundingClientRect();
      if (e.clientX<r.left || e.clientX>r.right || e.clientY<r.top || e.clientY>r.bottom) box.close();
    }
    return;
  }
  const action = button.dataset;
  if ('done' in action) return box.close();
  if (action.listen) {
    Sound.start();
    Sound.preview(action.listen==='master'?'effects':action.listen);
    setTimeout(previewState, 150);
    return;
  }
  if (action.page) { page = action.page; Sound.ui('page'); }
  if ('reset' in action) {
    const keys = {Audio:['master','effects','ui','ambience','music'],Display:['resolution','motion','contrast','compactMenu','numbers','hints'],Controls:['keys','shortcuts']};
    for (const key of keys[page]) prefs[key] = defaults[key];
    if (page==='Audio' && audio) U.acts.sound(true);
    save();
  }
  render();
  box.querySelector('[aria-pressed=true]').focus();
};
box.onclose = () => { Sound.ui('close'); U.paint(1); };
}
