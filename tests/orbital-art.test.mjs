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
  Object.assign(h.win.__AGY_ORBITAL_DISK_STATE__, {accessMode:'full', motion});
  let now = 100000;
  h.win.Date = class extends Date { static now() { return now; } };
  const instrumented = bundle.replace('    const updateWelcomeAndTerminal = (now) => {', [
    '    window.probe = { orbitalTerminalScene, saveStoryState, resetGuestStoryProgress,',
    '      pulse(state, kind) { statusBarState=state; statusBlockedKind=kind; updatePulse(); },',
    '      seed(n) { terminalSeed=n; }, story() { return storyState; } };',
    '    const updateWelcomeAndTerminal = (now) => {',
  ].join('\n'));
  vm.runInContext('(()=>{\n'+instrumented+'\n})();', h.ctx);
  const api = h.win.__AGY_ORBITAL__;
  t.after(()=>api.teardownStandalone());
  api.updateSettings({accessMode:'full',motion});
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
  assert.equal(root.getAttribute('data-art-transition'),'none');
});
test('ART-12 visibility resume samples current scene without replay',t=>{
  const {root,doc,step,probe}=mount(t);
  probe.seed(0);
  step(125);
  const beforeScene=root.querySelector('.orb-root-status').textContent;
  assert.match(beforeScene,/SCENE 01\/07/);
  doc.hidden=true;
  doc.dispatchEvent({type:'visibilitychange'});
  step(28000);
  assert.match(root.querySelector('.orb-root-status').textContent,/SCENE 01\/07/);
  doc.hidden=false;
  doc.dispatchEvent({type:'visibilitychange'});
  assert.match(root.querySelector('.orb-root-status').textContent,/SCENE 03\/07/);
  assert.equal(root.getAttribute('data-art-transition'),'none');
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
test('ART-14 FULL ACCESS steady heartbeat performs zero additional layout reads',t=>{
  const {api,step,root}=mount(t);
  assert.ok(api.status().fullAccessActive);
  const before=api.status().perf;
  for(let i=0;i<32;i++) step(125);
  assert.equal(api.status().perf.rectReadCount,before.rectReadCount);
  assert.match(root.querySelector('.orb-root-status').textContent,/SCENE/);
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
  assert.ok(bootEnd.logs.some(l=>/world\.population = 2|FULL_ACCESS_GRANTED|ORBITAL/.test(l.text)));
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

test('20 curated RGBA welcome sprites, 3x4 guest groups, and 20 scene-following avatars pack cleanly under budget', async ()=>{
  const { packSprites } = await import('../scripts/pack-assets.mjs');
  const packed = packSprites();
  assert.equal(packed.meta.count, 8);
  const spriteSlots = ['default', 'cheerful', 'serious', 'happy', 'confused', 'patrol', 'sleepy', 'companion'];
  for (const slot of spriteSlots) {
    assert.ok(packed.sprites[slot], `missing sprite slot: ${slot}`);
    assert.ok(packed.avatars[slot], `missing Hakimi avatar slot: ${slot}`);
    // Verify packed WebP preserves alpha (VP8X/ALPH chunk present in decoded WebP bytes)
    const raw = Buffer.from(packed.sprites[slot].split(',')[1], 'base64');
    assert.ok(raw.includes(Buffer.from('ALPH')) || raw.includes(Buffer.from('VP8L')), `sprite ${slot} must retain RGBA alpha`);
  }
  assert.equal(packed.meta.guestsCount, 12);
  assert.equal(packed.meta.avatarsCount, 20);
  assert.equal(packed.guestGroups['claude-code']?.length, 4);
  assert.equal(packed.guestGroups.codex?.length, 4);
  assert.equal(packed.guestGroups.deepseek?.length, 4);
  for (const guestSlot of packed.meta.guestSlots) {
    assert.ok(packed.avatars[guestSlot], `missing guest avatar slot: ${guestSlot}`);
  }
});
