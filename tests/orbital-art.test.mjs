import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import fs from 'node:fs';
import { buildUniverseBundleJs } from '../scripts/build-and-install.mjs';
import { createOrbitalDomHarness } from './orbital-dom.mjs';
import { canvas, put, patch, trace, voyage, transition, painter, binary, BAYER4 } from '../src/skin-orbit/orbital-art.mjs';

const read = name => fs.readFileSync(new URL('../src/skin-orbit/'+name, import.meta.url), 'utf8');
const scenes = JSON.parse(read('orbital-scenes.json'));
const render = voyage(scenes);
const count = f => f.inks.filter(Boolean).length;
const bundle = buildUniverseBundleJs().js;
// Probe private state only in the isolated VM, without shipping any test API.
function mount(t, motion = true) {
  const h = createOrbitalDomHarness();
  if (!motion) h.win.matchMedia = query => ({ matches: query === '(prefers-reduced-motion: reduce)' });
  Object.assign(h.win.__AGY_ORBITAL_DISK_STATE__, {accessMode:'full',heroStageMode:'terminal'});
  let now = 100000;
  h.win.Date = class extends Date { static now() { return now; } };
  const instrumented = bundle.replace('    const updateWelcomeAndTerminal = (now) => {', [
    '    window.probe = { layoutAll: () => layoutAll(), setStatusBarState: state => setStatusBarState(state),',
    '      deferSkyInput, get skyTimer() { return skyResumeTimer; }, get sky() { return heroPixelSky; },',
    '      buildActiveScriptPool, computeHeroCardWeight, orbitalTerminalScene, saveStoryState, resetGuestStoryProgress,',
    '      pulse(state, kind) { statusBarState=state; statusBlockedKind=kind; updatePulse(); },',
    '      portrait() { return [portraitEntry, lastHeroDisplayMood, brandLoadedUri]; },',
    '      card(id) { welcomeEntry = [...welcomeEntry]; welcomeEntry[8] = id; paintWelcome(0); },',
    '      newSession() { handleNewSessionTransition(); },',
    '      seed(n) { terminalSeed=n; }, story() { return storyState; } };',
    '    const updateWelcomeAndTerminal = (now) => {',
  ].join('\n'));
  vm.runInContext('(()=>{\n'+instrumented+'\n})();', h.ctx);
  const api = h.win.__AGY_ORBITAL__;
  t.after(()=>api.teardownStandalone());
  api.updateSettings({accessMode:'full',heroStageMode:'terminal',terminalRenderer:'ascii'});
  h.flushRafs();
  const root = h.doc.querySelector('.orb-root-terminal');
  const step = ms => {
    now += ms;
    for (const {fn,ms:period} of h.activeIntervals.values()) if(period===125) fn();
  };
  h.win.probe.seed(1);
  step(2000);
  return {...h,api,root,step,probe:h.win.probe};
}

test('ART-01 58x15 semantic grids and seven exact scene boundaries',()=>{
  for (const [index,ms] of [0,14000,24000,36000,50000,60000,70000,80000].entries()) {
    const {art,index:i} = render(ms,0);
    assert.equal(i,index%7);
    for (const a of [art.glyphs,art.inks]) assert.ok(a instanceof Uint8Array && a.length===870);
  }
});
test('ART-02 printable ASCII, no orphan ink, both densities and palettes',()=>{
  for (const compact of [false,true]) for (const px of [false,true]) for(let t=0;t<80000;t+=250) {
    const {glyphs,inks} = render(t,3,compact,px).art;
    for(let i=0;i<870;i++) {
      if(!glyphs[i]) assert.equal(inks[i],0);
      else assert.ok(glyphs[i]>=33 && glyphs[i]<=126 && inks[i]>=1 && inks[i]<=5);
    }
  }
});
test('ART-03 solid first portrait throughout breath and blink',()=>{
  for(const compact of [false,true]) for(const px of [false,true]) for(let t=0;t<14000;t+=125) {
    const n=count(render(t,0,compact,px).art);
    assert.ok(n>=270 && n<=330,String(n));
  }
});
test('ART-04 seed determinism and randomized scene order per session',()=>{
  const other=voyage(scenes);
  for(let t=0;t<80000;t+=500) assert.deepEqual(other(t,41),render(t,41));
  const starts=new Set();
  for(let s=1;s<=20;s++) starts.add(render(0,s).index);
  assert.ok(starts.size>=4, `Expected randomized starting scenes across seeds, got ${starts.size}`);
});
test('ART-05 clipping and trace interpolation',()=>{
  const f=canvas();
  patch(f,-1,-1,['bad','xyz']);
  put(f,57,14,'AB');
  put(f,0,15,'bad');
  trace(f,1,5,9,5,'+',3,0.5);
  assert.equal(count(f),8);
  assert.equal(f.glyphs[0],121);
  assert.equal(f.glyphs[869],65);
  assert.equal(f.inks[295],3);
  assert.equal(f.inks[296],0);
});
test('ART-06 blink isolated to two sockets',()=>{
  const a=render(29*125).art,b=render(30*125).art;
  let changed=0;
  for(let i=0;i<870;i++) if(a.glyphs[i]!==b.glyphs[i] || a.inks[i]!==b.inks[i]) {
    if(a.inks[i]===1) continue;
    assert.ok(Math.abs(Math.floor(i/58)-7)<=1 && scenes[0].eyes.some(x=>Math.abs(i%58-x)<=3));
    changed++;
  }
  assert.ok(changed>30);
});
test('ART-07 unchanged Text.data planes skipped',()=>{
  const nodes=Array.from({length:5},()=>({}));
  const paint=painter(nodes), f=canvas();
  assert.equal(paint(f),5);
  assert.equal(paint(f),0);
  put(f,0,0,'+',3);
  assert.equal(paint(f),1);
  assert.equal(nodes[2].data.split('\n').length,15);
  put(f,0,0,'+',4);
  assert.equal(paint(f),2);
});
test('ART-08 paired glyph/ink during all handoffs and exact endpoints',()=>{
  const a=canvas(), b=canvas();
  a.glyphs.fill(65); a.inks.fill(3); b.glyphs.fill(66); b.inks.fill(4);
  for(const style of ['decode','scan','shift','starRelay','orbitalReveal']) {
    assert.equal(transition(a,b,0,style),a);
    assert.equal(transition(a,b,1,style),b);
    const mid=transition(a,b,0.5,style);
    assert.ok(mid.inks.includes(3) && mid.inks.includes(4));
    mid.inks.forEach((v,i)=>assert.equal(mid.glyphs[i],v+62));
  }
});
test('ART-09 faults cancel handoff, restore rows and freeze through blackout',t=>{
  const {probe,step,root}=mount(t);
  const seen=new Set();
  const recoveredRows = new Set();
  for(let seed=0;seed<32;seed++) {
    let frozen;
    for(let ms=14500;ms<27000;ms+=250) {
      const s=probe.orbitalTerminalScene(ms,seed);
      seen.add(s.fault);
      assert.doesNotMatch(s.title + s.status, /\/07|SCENE |\d+ \/ /);
      if (s.fault !== 'none') assert.match(s.status, /UPTIME --:--/);
      if(s.fault==='recovering') {
        const clean=render(ms-1500,seed).art;
        let n=0;
        while(n<870 && s.art.glyphs[n]===clean.glyphs[n] && s.art.inks[n]===clean.inks[n]) n++;
        recoveredRows.add(Math.floor(n/58));
      }
      if(s.fault==='panic') frozen ??= s.art;
      if(s.fault==='blackout') assert.deepEqual(s.art,frozen);
      if(s.fault==='broken') seen.add(s.variant);
    }
  }
  for(const key of ['panic','blackout','broken','recovering','noise','mirror','rain','blocks']) assert.ok(seen.has(key),key);
  assert.ok(recoveredRows.size>=8);
  probe.seed(0);
  step(13500);
  assert.notEqual(root.getAttribute('data-art-transition'),'none');
  probe.seed(3);
  let broken=false;
  for(let i=0;i<160;i++) {
    step(125);
    if(root.getAttribute('data-fault')!=='none') {
      broken=true;
      assert.equal(root.getAttribute('data-art-transition'),'none');
    }
  }
  assert.ok(broken);
  assert.equal(root.getAttribute('data-fault'),'none');
});
test('ART-10 anchored Bayer grid and binary palette',()=>{
  const f=canvas();
  f.glyphs.fill(46); f.inks.fill(2);
  binary(f);
  assert.equal(new Set(BAYER4).size,16);
  for(let y=0;y<15;y++) for(let x=0;x<58;x++)
    assert.equal(f.glyphs[y*58+x],BAYER4[y%4*4+x%4]<11?35:0);
  assert.equal(read('pixel-dither.css').match(/--orb-art-\w+: #fff;/g).length,5);
  assert.notDeepEqual(render(0,0,false,true).art,render(0).art);
});
test('ART-11 reduced motion remains a static original portrait',t=>{
  const {root,step}=mount(t,false);
  const snapshot=()=>Array.from(root.querySelectorAll('.orb-art-plane'),p=>p.firstChild.data);
  const first=snapshot();
  assert.ok(first.some(layer=>layer.trim().length>200));
  assert.equal(first.length,5);
  step(30000);
  assert.deepEqual(snapshot(),first);
  assert.match(root.querySelector('.orb-root-status').textContent,/UPTIME 00:32/);
  assert.equal(root.getAttribute('data-art-transition'),'none');
});
test('Terminal telemetry keeps the voyage order private and tracks session time', t => {
  const {probe} = mount(t);
  for (const ms of [0, 14000, 28000, 40000, 52000, 62000, 76000]) {
    const scene = probe.orbitalTerminalScene(ms, 0);
    assert.match(scene.title, /^◈ /);
    assert.doesNotMatch(scene.title + scene.status, /\/07|SCENE |\d+ \/ /);
    assert.match(scene.status, /UPTIME \d\d:\d\d\nORBIT  [A-F0-9]{2}-[A-F0-9]{2}/);
    if (ms === 62000) assert.match(scene.status, /UPTIME 01:02/);
  }
});

test('ART-12 visibility resume freezes the current scene',t=>{
  const {root,doc,step,probe}=mount(t);
  probe.seed(0);
  step(125);
  const transition = root.getAttribute('data-art-transition');
  const beforeScene=root.querySelector('.orb-root-status').textContent;
  assert.match(beforeScene,/UPTIME 00:02/);
  doc.hidden=true;
  doc.dispatchEvent({type:'visibilitychange'});
  step(28000);
  assert.match(root.querySelector('.orb-root-status').textContent,/UPTIME 00:02/);
  doc.hidden=false;
  doc.dispatchEvent({type:'visibilitychange'});
  assert.equal(root.querySelector('.orb-root-status').textContent,beforeScene);
  step(250);
  assert.equal(root.getAttribute('data-art-transition'), transition);
  step(1000);
  assert.equal(root.getAttribute('data-art-transition'), 'none');
});
test('Terminal excludes repeated and overlapping tab and Settings pauses', t => {
  const {api, doc, root, step} = mount(t);
  const visibility = hidden => {
    doc.hidden = hidden;
    doc.dispatchEvent({type: 'visibilitychange'});
  };
  const uptime = () => root.querySelector('.orb-root-status').textContent;
  for (let i = 0; i < 2; i++) {
    visibility(true);
    step(17000);
    visibility(false);
    step(500);
  }
  assert.match(uptime(), /UPTIME 00:03/);
  api.openSettings();
  step(10000);
  visibility(true);
  step(12000);
  api.closeSettings();
  step(18000);
  visibility(false);
  step(1000);
  assert.match(uptime(), /UPTIME 00:04/);
  api.openSettings();
  step(25000);
  api.closeSettings();
  step(1000);
  assert.match(uptime(), /UPTIME 00:05/);
});

test('Story and guest cards commit only once after actual visible layout', t => {
  const {api, doc, probe, step} = mount(t);
  api.updateSettings({heroStageMode: 'persona'});
  const hero = doc.getElementById('agy-orbital-hero-stage');
  const story = probe.story();
  doc.hidden = true;
  doc.dispatchEvent({type: 'visibilitychange'});
  probe.card('story:hidden');
  assert.ok(!story.seen.includes('story:hidden'));
  hero.getClientRects = () => [];
  doc.hidden = false;
  doc.dispatchEvent({type: 'visibilitychange'});
  assert.ok(!story.seen.includes('story:hidden'));
  hero.getClientRects = () => [{}];
  step(125);
  assert.ok(story.seen.includes('story:hidden'));
  const before = story.guestProgress.codex;
  Object.defineProperty(hero, 'isConnected', {value: false, configurable: true});
  probe.card('guest:codex:test');
  assert.equal(story.guestProgress.codex, before);
  delete hero.isConnected;
  step(125);
  step(125);
  assert.equal(story.guestProgress.codex, before + 1);
});

test('Hero status announces scenes without frame or typewriter mutations', t => {
  const {api, doc, step} = mount(t);
  const status = doc.querySelector('.orb-hero-status');
  assert.equal(status.getAttribute('role'), 'status');
  const first = status.textContent;
  assert.match(first, /终端/);
  for (let i = 0; i < 5; i++) step(125);
  assert.equal(status.textContent, first);
  for (let i = 0; i < 30 && status.textContent === first; i++) step(1000);
  assert.notEqual(status.textContent, first);
  api.updateSettings({heroStageMode: 'persona'});
  const title = status.textContent;
  assert.ok(title && !title.startsWith('终端'));
  step(8100);
  step(125);
  assert.equal(status.textContent, title);
});

test('ART-13 repeated cycles preserve plane and Text identities',t=>{
  const {root,step}=mount(t);
  const nodes=Array.from(root.querySelectorAll('.orb-art-plane'),p=>p.firstChild);
  for(let i=0;i<12;i++) step(12500);
  root.querySelectorAll('.orb-art-plane').forEach((p,i)=>assert.equal(p.firstChild,nodes[i]));
  const first=render(10,0);
  for(let ms=125;ms<80000;ms+=125) render(ms,0);
  assert.equal(first.art,render(80010,0).art);
});
test('ART-14 TURBO steady heartbeat performs zero additional layout reads',t=>{
  const {api,step,root}=mount(t);
  assert.ok(api.status().fullAccessActive);
  const before=api.status().perf;
  for(let i=0;i<32;i++) step(125);
  assert.equal(api.status().perf.rectReadCount,before.rectReadCount);
  assert.match(root.querySelector('.orb-root-status').textContent,/UPTIME 00:06/);
  assert.ok(api.status().perf.terminalFrame>before.terminalFrame);
});
test('demo cycles only in preview, cancels on interaction and close',t=>{
  const h=mount(t);
  h.api.openSettings();
  const demo=h.doc.querySelector('[data-sv-demo="1"]'), stage=h.doc.querySelector('.orb-sv-live-stage');
  const n=h.activeIntervals.size;
  demo.click();
  const timer=[...h.activeIntervals.values()].at(-1);
  for(const phase of ['待命','思考','执行','输出','完成','待命']) {
    assert.equal(stage.getAttribute('data-demo'),phase);
    timer.fn();
  }
  assert.equal(h.api.status().accessMode,'full');
  demo.click();
  assert.equal(h.activeIntervals.size,n);
  demo.click();
  h.doc.querySelector('[data-sv-live-ping="1"]').click();
  assert.equal(h.activeIntervals.size,n);
  demo.click();
  h.api.closeSettings();
  assert.equal(stage.hasAttribute('data-demo'),false);
  assert.ok(![...h.activeIntervals.values()].some(i=>i.ms===1500));
});
test('phase pulse spacing reuses heartbeat without timers or animation frames',t=>{
  const h=mount(t), led=h.doc.getElementById('agy-orbital-brand-card');
  const n=h.activeIntervals.size, r=h.activeRafs.size;
  const pattern=(state,kind)=>Array.from({length:7},()=>{
    h.probe.pulse(state,kind);
    return +led.hasAttribute('data-pulse');
  }).join('');
  assert.equal(pattern('blocked','choice'),'1000010');
  assert.equal(pattern('blocked','approval'),'1010000');
  assert.equal(pattern('streaming'),'1000000');
  assert.equal(pattern('idle'),'1100000');
  assert.equal(h.activeIntervals.size,n);
  assert.equal(h.activeRafs.size,r);
});
test('story merge preserves newer progress and independent reset generations',t=>{
  const {probe,win}=mount(t), key='agy-orbital-story:v1';
  const save=value=>win.localStorage.setItem(key,JSON.stringify(value));
  const local=probe.story();
  Object.assign(local,{act:2,seen:['a'],guestSeen:['x'],guestProgress:{codex:4,claudeCode:1}});
  save({act:5,seen:['b','a'],guestSeen:['y'],guestProgress:{codex:-1,claudeCode:3}});
  probe.saveStoryState();
  assert.equal(local.act,5);
  assert.deepEqual([...local.seen],['b','a']);
  assert.deepEqual([...local.guestSeen],['y','x']);
  assert.equal(local.guestProgress.codex,4);
  assert.equal(local.guestProgress.claudeCode,3);
  probe.resetGuestStoryProgress();
  save({resetAt:1,act:1,guestSeen:['stale']});
  probe.saveStoryState();
  assert.equal(local.act,1);
  assert.equal(local.guestSeen.length,0);
});

test('Hakimi & Me scenes, warm 21 captions, 6-line boot/bond logs and constellation anchors stay intact',t=>{
  const {probe}=mount(t);
  // Startup + runtime 6-line scrolling terminal logs carry Hakimi & Me bond entries
  const bootEnd=probe.orbitalTerminalScene(14000,0);
  assert.equal(bootEnd.logs.length,6);
  assert.ok(bootEnd.logs.some(l=>/world\.population = 2|TURBO_GRANTED|ORBITAL/.test(l.text)));
  // Warm Chinese Hakimi & Me captions restored on Scene 0 and Scenes 4..6
  const s0=probe.orbitalTerminalScene(2000,0);
  assert.match(s0.caption,/深空|最高权限|星轨/);
  const s4=probe.orbitalTerminalScene(52000,0);
  assert.equal(s4.index,4);
  assert.match(s4.caption,/注意力|星图|视线/);
  const s5=probe.orbitalTerminalScene(62000,0);
  assert.equal(s5.index,5);
  assert.match(s5.caption,/扇区|回忆|检索/);
  const s6=probe.orbitalTerminalScene(72000,0);
  assert.equal(s6.index,6);
  assert.match(s6.caption,/分支|路径/);
  // Constellation still holds steady and converges to Scene 0 eye anchors
  const upper=ms=>render(ms,0).art.inks.slice(0,7*58).map(v=>v===1?0:v);
  assert.deepEqual(upper(44500),upper(47500));
  const tail=render(49875,0).art;
  assert.equal(count(tail),2);
  scenes[0].eyes.forEach((x,i)=>assert.equal(tail.inks[7*58+x],i+3));
});

test('21 curated welcome sprites (incl. rare Family photo), 3x4 guest groups, and 21 scene-following avatars pack cleanly under budget', async ()=>{
  const { packSprites } = await import('../scripts/pack-assets.mjs');
  const packed = packSprites();
  assert.equal(packed.meta.count, 9);
  const spriteSlots = ['default', 'cheerful', 'serious', 'happy', 'confused', 'patrol', 'sleepy', 'companion', 'family'];
  for (const slot of spriteSlots) {
    assert.ok(packed.sprites[slot], `missing sprite slot: ${slot}`);
    assert.ok(packed.avatars[slot], `missing Hakimi avatar slot: ${slot}`);
    // Verify packed WebP preserves alpha (VP8X/ALPH chunk present in decoded WebP bytes)
    const raw = packed.files.find(file => file.record === packed.sprites[slot]).data;
    assert.equal(raw.length, packed.sprites[slot].bytes);
    assert.equal(raw.toString('ascii', 12, 16), 'VP8X', slot);
    assert.ok(raw[20] & 0x10, slot + ' must declare alpha');
    let hasAlpha = false;
    for (let offset = 12; offset + 8 <= raw.length;) {
      const size = raw.readUInt32LE(offset + 4);
      if (raw.toString('ascii', offset, offset + 4) === 'ALPH') {
        hasAlpha = size > 1 && offset + 8 + size <= raw.length;
        break;
      }
      offset += 8 + size + (size % 2);
    }
    assert.ok(hasAlpha, slot + ' must contain RGBA alpha data');
  }
  assert.equal(packed.meta.guestsCount, 12);
  assert.equal(packed.meta.avatarsCount, 21);
  assert.equal(packed.guestGroups['claude-code']?.length, 4);
  assert.equal(packed.guestGroups.codex?.length, 4);
  assert.equal(packed.guestGroups.deepseek?.length, 4);
  for (const guestSlot of packed.meta.guestSlots) {
    assert.ok(packed.avatars[guestSlot], `missing guest avatar slot: ${guestSlot}`);
  }
});

test('Twin Stage defaults, session-local flip and real permission header', t => {
  const {api, doc, root, step, probe} = mount(t);
  api.updateSettings({heroStageMode: 'auto', element: 'hydrogen'});
  assert.equal(api.status().heroMode, 'persona');
  assert.equal(api.status().fullAccessActive, true);
  assert.equal(doc.documentElement.getAttribute('data-orb-access'), 'full');
  assert.equal(doc.documentElement.hasAttribute('data-orb-access-tint'), false);
  const flip = doc.querySelector('.orb-stage-flip');
  flip.click();
  assert.equal(api.status().heroSource, 'manual');
  assert.equal(api.status().heroStageMode, 'auto');
  assert.equal(api.status().accessMode, 'full');
  assert.equal(root.getAttribute('data-permission'), 'TURBO');
  assert.equal(probe.orbitalTerminalScene(2000, 1).header, 'ORBITAL / TURBO');
  assert.match(probe.orbitalTerminalScene(2000, 1).status, /ACCESS   TURBO/);
  api.updateSettings({accessMode: 'standard'});
  assert.equal(root.getAttribute('data-permission'), 'STD');
  assert.match(probe.orbitalTerminalScene(2000, 1).status, /ACCESS   STD/);
  assert.equal(probe.orbitalTerminalScene(2000, 1).header, 'ORBITAL / TWIN-EYE');
  doc.dispatchEvent({type: 'keydown', key: 'x', target: doc.body});
  step(50000);
  assert.equal(api.status().heroMode, 'terminal');
  probe.newSession();
  assert.equal(api.status().heroMode, 'persona');
  assert.equal(api.status().heroSource, 'default');
  api.updateSettings({heroStageMode: 'persona'});
  step(50000);
  assert.equal(api.status().heroMode, 'persona');
  assert.equal(doc.getElementById('agy-orbital-hero-stage').getAttribute('data-stage-mode'), 'persona');
  flip.click();
  assert.equal(api.status().heroMode, 'persona');
  api.updateSettings({heroStageMode: 'terminal'});
  assert.equal(api.status().heroMode, 'terminal');
  assert.equal(doc.getElementById('agy-orbital-hero-stage').getAttribute('data-stage-mode'), 'terminal');
  flip.click();
  assert.equal(api.status().heroMode, 'terminal');
  assert.equal(api.status().heroStageMode, 'terminal');
});

test('Idle cruise waits 45s and preserves the portrait and first key', t => {
  const {api, doc, composer, step, probe} = mount(t);
  api.updateSettings({heroStageMode: 'auto', accessMode: 'standard'});
  step(44999);
  assert.equal(api.status().heroMode, 'persona');
  const before = probe.portrait();
  step(1);
  assert.equal(api.status().heroSource, 'idle');
  doc.dispatchEvent({type: 'mousemove', target: composer});
  assert.equal(api.status().heroMode, 'terminal');
  let swallowed = false;
  doc.dispatchEvent({type: 'keydown', target: composer, key: 'a',
    preventDefault() { swallowed = true; }, stopPropagation() { swallowed = true; }});
  assert.equal(swallowed, false);
  assert.equal(api.status().heroMode, 'persona');
  assert.deepEqual(probe.portrait(), before);
  step(45000);
  doc.dispatchEvent({type: 'focusin', target: composer});
  assert.equal(api.status().heroMode, 'persona');
  step(45000);
  doc.querySelector('.orb-stage-flip').click();
  assert.equal(api.status().heroSource, 'default');
});

test('Draft, modal, hidden page and reduced motion block idle cruise', t => {
  const {api, doc, composer, step} = mount(t);
  api.updateSettings({heroStageMode: 'auto'});
  const editor = doc.createElement('textarea');
  editor.value = 'unfinished';
  composer.appendChild(editor);
  step(45000);
  assert.equal(api.status().heroMode, 'persona');
  editor.value = '';
  const modal = doc.createElement('dialog');
  modal.id = 'hu-chronicle-modal';
  doc.body.appendChild(modal);
  step(45000);
  assert.equal(api.status().heroMode, 'persona');
  modal.remove();
  doc.hidden = true;
  step(45000);
  assert.equal(api.status().heroMode, 'persona');
  doc.hidden = false;
  doc.documentElement.setAttribute('data-agy-motion', 'off');
  step(45000);
  assert.equal(api.status().heroMode, 'persona');
});

test('Each preview shares its surface, accents and readable ink with the live palette', () => {
  const css = read('tokens.css');
  const luminance = hex => hex.match(/../g).reduce((sum, pair, index) => {
    const x = parseInt(pair, 16) / 255;
    const linear = x <= 0.04045 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4;
    return sum + [0.2126, 0.7152, 0.0722][index] * linear;
  }, 0);
  const palettes = {
    neon: ['0C081B', 'C199FF', 'FFD16A'],
    helium: ['130B11', 'FF9EC2', 'FFD89B'],
    hydrogen: ['0B1016', 'E8F4FF', '7FD8FF'],
    argon: ['080C24', '7898FF', '3FE8E0'],
    carbon: ['110F0B', 'FFCC40', 'FFE9A8'],
    pixel: ['0C0C0E', 'F0F0F0', 'D6D6DC'],
  };
  for (const [id, expected] of Object.entries(palettes)) {
    const block = css.split(`.orb-element-card[data-el="${id}"] {`)[1].split('}')[0];
    const ink = key => block.split('--orb-' + key + ': #')[1].slice(0, 6).toUpperCase();
    assert.deepEqual(['bg-base', 'purple', 'neon-gold'].map(ink), expected);
    for (const surface of ['gutter', 'sidebar', 'stage', 'popup', 'layer-1', 'layer-2', 'layer-3', 'bubble', 'input']) {
      assert.match(ink('bg-' + surface), /^[0-9A-F]{6}$/);
    }
    const contrast = (luminance(ink('text-dimmed')) + 0.05) / (luminance(ink('bg-layer-3')) + 0.05);
    assert.ok(contrast >= 5.5, id + ' dimmed contrast ' + contrast);
  }
  assert.doesNotMatch(css, /#ff7a45|#ff5c5c/i);
  for (const token of ['primary', 'secondary', 'star']) assert.ok(read('pixel-engines.js').includes('--orb-sky-' + token));
});

test('New and selected conversations share one flat border and square Pixel corners', () => {
  const selectors = ['[data-testid="new-conversation-button"]',
    'div[data-testid="conversation-row-sidebar"][data-selected="true"]',
    'div[data-testid="conversation-row-sidebar"].bg-sidebar-secondary'];
  const sharedRule = (file, suffix = '') => {
    const rule = read(file).split('}').find(part => {
      const head = part.split('{')[0];
      return selectors.every(selector => head.includes(selector + suffix));
    });
    assert.ok(rule, file + ' shared sidebar rule ' + suffix);
    return rule;
  };
  const base = sharedRule('frame.css');
  assert.match(base, /border-radius: 6px !important/);
  assert.match(base, /border: 1px solid var\(--orb-border-l3\) !important/);
  assert.match(base, /background: var\(--orb-bg-layer-2\) !important/);
  assert.match(base, /box-shadow: none !important/);
  assert.match(sharedRule('frame.css', ':hover'), /border-color: var\(--orb-corner-a\) !important/);
  assert.match(sharedRule('pixel-dither.css'), /data-orbital-element="pixel"[^}]+border-radius: 0 !important/);
});

test('Turbo preserves the canvas and CRT palette with a monochrome Pixel perimeter', () => {
  for (const file of ['tokens.css', 'crt.css', 'standalone.css']) {
    const full = read(file).split('\n').filter(line => line.includes('[data-orb-access="full"]'));
    assert.equal(full.length, 0, file);
  }
  const border = read('frame.css').split('[data-orb-access="full"] {').at(-1);
  assert.doesNotMatch(border, /--(?:orb-(?:bg-|text-|grid-|purple|neon-gold|cyan)|gs-ambient|background|bg-canvas)[\w-]*:/);
  assert.match(border, /border: 2px solid var\(--orb-danger-edge\)/);
  const pixel = read('pixel-dither.css').split('[data-orbital-element="pixel"][data-orb-access="full"]')[1];
  assert.match(pixel, /4px double #fff/);
  assert.match(pixel, /45deg, #fff 0 4px, #000 4px 8px/);
  assert.match(pixel, /! TURBO !/);
  assert.match(read('frame.css'), /content: "TURBO"/);
  assert.match(read('orbital-stage.js'), /LOCK · TURBO/);
  assert.match(pixel, /orb-sb-led[^}]*border-radius: 0/);
});

test('Status bar avoids duplicate TURBO badges and palette descriptions avoid digits and repeated words', () => {
  const copy = JSON.parse(read('copy.json'));
  const palettes = copy.settings.palettes;
  const seen = new Set();
  for (const [id, entry] of Object.entries(palettes)) {
    assert.doesNotMatch(entry.desc, /\d/, `${id} desc should not contain digits: ${entry.desc}`);
    const parts = entry.desc.split(/[·\s]+/).filter(Boolean);
    for (const part of parts) {
      assert.equal(seen.has(part), false, `repeated palette desc token "${part}" in ${id}`);
      seen.add(part);
    }
  }
  assert.doesNotMatch(read('orbital-core.mjs'), /sbBadgeKey = effectiveFullAccess \? 'full'/);
  assert.match(read('stage.css'), /#agy-orbital-hero-stage:is\(\[data-stage-mode="persona"\], \[data-stage-mode="terminal"\]\) \.orb-stage-flip/);
});

test('Weather consent gates local weather mode and supports one-click revoke', t => {
  const {api, doc} = mount(t);
  api.openSettings();
  const autoBtn = doc.querySelector('[data-setting="pixelSkyCombined"][data-val="auto"]');
  const consentBox = doc.querySelector('[data-consent="weather"]');
  const acceptBtn = doc.querySelector('[data-weather-consent="accept"]');
  const revokeBtn = doc.querySelector('[data-revoke-weather="1"]');
  assert.equal(api.getSettings().weatherConsent, false);
  assert.equal(consentBox.getAttribute('data-hidden'), '1');
  autoBtn.click();
  assert.equal(api.getSettings().weatherConsent, false);
  assert.equal(consentBox.getAttribute('data-hidden'), '0');
  acceptBtn.click();
  assert.equal(api.getSettings().weatherConsent, true);
  assert.equal(api.getSettings().pixelSkyMode, 'auto');
  assert.equal(revokeBtn.getAttribute('data-hidden'), '0');
  revokeBtn.click();
  assert.equal(api.getSettings().weatherConsent, false);
  assert.equal(api.getSettings().pixelSkyMode, 'starfield');
  assert.equal(revokeBtn.getAttribute('data-hidden'), '1');
  const randomBtn = doc.querySelector('[data-setting="pixelSkyCombined"][data-val="random"]');
  assert.ok(randomBtn);
  randomBtn.click();
  assert.equal(api.getSettings().pixelSkyMode, 'random');
  assert.equal(api.getSettings().weatherConsent, false);
});

test('Blank page home-greeting recovers Hero even after loaded conversation observer scoping', t => {
  const {api, doc} = mount(t);
  assert.equal(doc.documentElement.getAttribute('data-orb-hero'), '1');
  api.updateSettings({showHero: false});
  assert.equal(doc.documentElement.getAttribute('data-orb-hero'), '0');
  api.updateSettings({showHero: true});
  assert.equal(doc.documentElement.getAttribute('data-orb-hero'), '1');
  assert.match(read('stage.css'), /\[data-orb-hero="1"\]:not\(\[data-agy-browser-hole="1"\]\) \[data-testid="home-greeting"\]/);
});

test('CRT beam retune flip effect activates transiently without clip-path and cleans up after 380ms', t => {
  const {api, doc, activeTimeouts} = mount(t);
  const flushFlipTimers = () => {
    for (const [id, entry] of Array.from(activeTimeouts.entries())) {
      if (entry.ms === 380) { activeTimeouts.delete(id); entry.fn(); }
    }
  };
  api.updateSettings({heroStageMode: 'auto'});
  const stage = doc.getElementById('agy-orbital-hero-stage');
  const flip = doc.querySelector('.orb-stage-flip');
  assert.ok(stage.querySelector('.orb-flip-beam'));
  assert.ok(stage.querySelector('.orb-flip-scan'));
  flip.click();
  assert.equal(stage.getAttribute('data-flipping'), 'to-terminal');
  flushFlipTimers();
  assert.equal(stage.getAttribute('data-flipping'), null);
  flip.click();
  assert.equal(stage.getAttribute('data-flipping'), 'to-persona');
  flushFlipTimers();
  assert.equal(stage.getAttribute('data-flipping'), null);
  assert.doesNotMatch(read('stage.css'), /@keyframes orb-(?:beam-lock-in|flip-beam-flash|flip-scan-sweep)\s*\{[^}]*clip-path/);
});

test('Rapidly toggling Settings on an empty page always restores Hero without blanking', t => {
  const {api, doc} = mount(t);
  api.updateSettings({heroStageMode: 'auto', showHero: true});
  const stage = doc.getElementById('agy-orbital-hero-stage');
  for (let i = 0; i < 8; i += 1) {
    api.openSettings();
    assert.equal(stage.getAttribute('data-hidden'), '1');
    api.closeSettings();
    assert.equal(stage.getAttribute('data-hidden'), null);
    assert.equal(doc.documentElement.getAttribute('data-orb-empty'), '1');
  }
});

test('All 9 terminal ASCII transitions and 5 portrait reveal FX preserve strict invariants', t => {
  const fA = render(0, 1).art;
  const fB = render(14000, 1).art;
  const styles = ['starRelay', 'vortex', 'matrixRain', 'orbitalReveal', 'irisShutter', 'horizonSplit', 'scan', 'shift', 'decode'];
  for (const style of styles) {
    assert.equal(transition(fA, fB, 0, style), fA);
    assert.equal(transition(fA, fB, 1, style), fB);
    for (const p of [0.2, 0.45, 0.55, 0.8]) {
      const out = transition(fA, fB, p, style);
      for (let i = 0; i < 870; i += 1) {
        if (!out.glyphs[i]) assert.equal(out.inks[i], 0, `${style}@${p} orphan ink at ${i}`);
        else assert.ok(out.glyphs[i] >= 33 && out.glyphs[i] <= 126 && out.inks[i] >= 1 && out.inks[i] <= 5, `${style}@${p} invalid cell`);
      }
    }
  }
  const {api, doc} = mount(t);
  api.updateSettings({heroStageMode: 'auto'});
  const front = doc.querySelector('.orb-portrait-front');
  const seenFx = new Set();
  if (front.getAttribute('data-reveal-fx')) seenFx.add(front.getAttribute('data-reveal-fx'));
  for (let i = 0; i < 4; i += 1) {
    doc.querySelector('.orb-stage-flip').click();
    doc.querySelector('.orb-stage-flip').click();
    seenFx.add(front.getAttribute('data-reveal-fx'));
  }
  assert.equal(seenFx.size, 5, 'expected all 5 portrait reveal FX in one shuffle bag: ' + [...seenFx].join(','));
});

test('Stage controls persist and block cruise while open', t => {
  const {api, doc, step} = mount(t);
  api.updateSettings({heroStageMode: 'auto'});
  api.openSettings();
  step(50000);
  assert.equal(api.status().heroSource, 'default');
  doc.querySelector('[data-setting="heroStageMode"][data-val="persona"]').click();
  api.closeSettings();
  assert.equal(api.getSettings().heroStageMode, 'persona');
  api.updateSettings({heroStageMode: 'bogus'});
  assert.equal(api.getSettings().heroStageMode, 'auto');
});

test('Manual terminal flip resets brand avatar to default and rolls a fresh weighted portrait on return', t => {
  const {api, doc, probe} = mount(t);
  api.updateSettings({heroStageMode: 'auto', accessMode: 'standard'});
  const flip = doc.querySelector('.orb-stage-flip');
  const firstPortrait = probe.portrait();
  flip.click();
  assert.equal(api.status().heroMode, 'terminal');
  const brandCard = doc.getElementById('agy-orbital-brand-card');
  assert.equal(brandCard && brandCard.getAttribute('data-avatar-key'), 'default');
  flip.click();
  assert.equal(api.status().heroMode, 'persona');
  const secondPortrait = probe.portrait();
  assert.notDeepEqual(secondPortrait, firstPortrait);
});

test('Hero welcome, story, and guest entries keep unique commands and prompts with zero same-card word echo', () => {
  const copy = JSON.parse(read('copy.json'));
  const entries = [
    ...copy.welcome.map(([cmd, prompt]) => [cmd, prompt]),
    ...copy.story.acts.map(a => [a.cmd, a.prompt]),
    ...Object.values(copy.guests).flatMap(g => (g.acts || []).map(a => [a.cmd, a.prompt])),
  ];
  const cmds = new Set(), prompts = new Set();
  const words = s => String(s || '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim().split(/\s+/).filter(w => w.length > 2);
  for (const [cmd, prompt] of entries) {
    assert.equal(cmds.has(cmd), false, 'duplicate cmd: ' + cmd);
    assert.equal(prompts.has(prompt), false, 'duplicate prompt: ' + prompt);
    cmds.add(cmd);
    prompts.add(prompt);
    const pWords = new Set(words(prompt));
    for (const w of words(cmd)) {
      assert.equal(pWords.has(w), false, `same-card word echo "${w}" in ${cmd} / ${prompt}`);
    }
    const variants = copy.heroVariants?.[cmd];
    assert.ok(Array.isArray(variants) && variants.length >= 1 && variants[0][0] && variants[0][1], 'missing 2nd dialogue variant for ' + cmd);
  }
});

test('Family remains eligible for rare welcome draws without a preview button', async t => {
  const { doc, probe } = mount(t);
  const stage = doc.getElementById('agy-orbital-hero-stage');
  assert.ok(stage);
  assert.equal(stage.querySelector('.orb-family-trigger'), null);
  const card = JSON.parse(read('copy.json')).welcome.find(entry => entry[7] === 'family');
  assert.ok(card);
  const entry = probe.buildActiveScriptPool().find(item => item[0] === card[0]);
  assert.ok(entry, 'Family must be in the active draw pool');
  assert.equal(probe.computeHeroCardWeight(entry, 12, new Set()), 0.25);
  assert.equal(probe.computeHeroCardWeight(entry, 12, new Set([entry[8]])), 0.03);
  const { packSprites } = await import('../scripts/pack-assets.mjs');
  const packed = packSprites();
  assert.ok(packed.sprites.family && packed.avatars.family);
});

test('Wave B restores hero width after standby and clears flip animation on teardown', t => {
  const h = mount(t);
  const hero = () => h.doc.getElementById('agy-orbital-hero-stage');
  const before = hero();
  const width = before.style.getPropertyValue('--orb-hero-stage-w');
  assert.match(width, /^\d+px$/);
  h.api.setEnabled(false);
  assert.equal(before.isConnected, false);
  h.api.setEnabled(true);
  h.flushRafs();
  assert.notEqual(hero(), before);
  assert.equal(hero().style.getPropertyValue('--orb-hero-stage-w'), width);
  h.api.updateSettings({ heroStageMode: 'persona' });
  assert.ok([...h.activeTimeouts.values()].some(timer => timer.ms === 380));
  h.api.teardownStandalone();
  assert.equal(h.activeTimeouts.size, 0);
});

test('Wave B suspends visuals and releases the native greeting until anchors recover', t => {
  const h = mount(t);
  const hero = h.doc.getElementById('agy-orbital-hero-stage');
  const beating = () => [...h.activeIntervals.values()].some(timer => timer.ms === 125);
  assert.equal(h.html.getAttribute('data-orb-empty'), '1');
  h.sidebar.remove();
  for (let i = 0; i < 3; i++) h.probe.layoutAll();
  assert.equal(h.html.getAttribute('data-orb-safe-mode'), '1');
  assert.equal(h.html.hasAttribute('data-orb-empty'), false);
  assert.equal(hero.getAttribute('data-hidden'), '1');
  assert.equal(h.root.getAttribute('data-power'), 'off');
  assert.equal(beating(), false);
  h.body.appendChild(h.sidebar);
  h.probe.layoutAll();
  assert.equal(h.html.hasAttribute('data-orb-safe-mode'), false);
  assert.equal(h.html.getAttribute('data-orb-empty'), '1');
  assert.equal(beating(), true);
});

test('Wave B unobserves detached sidebar and composer on module navigation', t => {
  const h = mount(t);
  const watched = node => h.observers.some(o => !o.options && o.target === node && o.observer.connected);
  assert.ok(watched(h.sidebar) && watched(h.composer));
  h.sidebar.remove();
  h.composer.remove();
  h.probe.layoutAll();
  assert.equal(watched(h.sidebar), false);
  assert.equal(watched(h.composer), false);
  h.body.appendChild(h.sidebar);
  h.rightPane.appendChild(h.composer);
  h.probe.layoutAll();
  assert.ok(watched(h.sidebar) && watched(h.composer));
});

test('Wave B preserves input cooldown across status and layout resyncs', t => {
  const h = mount(t);
  const activity = [];
  h.probe.sky.setActive = active => activity.push(active);
  for (const state of ['reasoning', 'working', 'streaming']) {
    h.probe.setStatusBarState(state);
    assert.equal(activity.at(-1), false);
    h.probe.setStatusBarState('idle');
    assert.equal(activity.at(-1), true);
  }
  const plugins = h.doc.createElement('div');
  plugins.setAttribute('data-testid', 'plugins-page');
  h.body.appendChild(plugins);
  h.probe.layoutAll();
  assert.equal(activity.at(-1), false);
  plugins.remove();
  h.probe.layoutAll();
  assert.equal(activity.at(-1), true);
  h.probe.deferSkyInput();
  const timer = h.probe.skyTimer;
  assert.ok(h.activeTimeouts.has(timer));
  for (const state of ['reasoning', 'streaming', 'working', 'idle']) {
    h.probe.setStatusBarState(state);
    h.probe.layoutAll();
    assert.ok(h.activeTimeouts.has(timer));
  }
});
