    const renderVoyage = voyage(scenes);
    const loopMs = scenes.reduce((sum, scene) => sum + scene.ms, 0);
    const painters = new WeakMap();
    const paintTerminal = (root, art) => {
      if (!painters.has(root)) {
        const texts = Array.from(root.querySelectorAll('.orb-art-plane'), plane =>
          plane.appendChild(document.createTextNode('')));
        painters.set(root, painter(texts));
      }
      return painters.get(root)(art);
    };
    let sortedSeed, fragmentOrder;
    const runtimeCache = new Map();
    const events = (TERMINAL_COPY.events || []).flatMap((list, scene) =>
      list.map(([at, text]) => ({ scene, at, text, danger: false })));
    const eventLogs = events.map((_, i) => Array.from({length: 6}, (_, j) =>
      events[i + j - 5] || { text: '', danger: false }));
    const loopLogs = events.map((_, i) => Array.from({length: 6}, (_, j) =>
      events[(i + j - 5 + events.length) % events.length]));
    const orbitalTerminalScene = (elapsed, seed = 0, reduced = false) => {
      const poweringOn = !reduced && elapsed < TERMINAL_POWER_ON_MS;
      const runElapsed = reduced ? 0 : Math.max(0, elapsed - TERMINAL_POWER_ON_MS);
      const compact = heroStage?.getAttribute('data-stage-compact') === '1';
      const px = document.documentElement.getAttribute('data-orbital-element') === 'pixel';
      const needsAscii = !terminalCanvasRenderer;
      const { index, sceneTime, scene, art: clean } = renderVoyage(runElapsed, seed, compact, px, reduced, needsAscii);
      const choose = items => items[(Math.floor(runElapsed / loopMs) + seed) % items.length];

      const random = (value) => {
        let n = (value + (seed >>> 0) + 0x9e3779b9) >>> 0;
        n = Math.imul(n ^ (n >>> 16), 0x21f0aaad);
        n = Math.imul(n ^ (n >>> 15), 0x735a2d97);
        return (n ^ (n >>> 15)) >>> 0;
      };

      if (sortedSeed !== seed) {
        sortedSeed = seed;
        runtimeCache.clear();
        fragmentOrder = fragments.map((_, i) => i)
          .sort((a, b) => random(a + 1000) - random(b + 1000) || a - b);
      }

      const cycleMs = 157000;
      const cycleLines = Math.ceil(cycleMs / 700);
      const makeRuntimeLine = (index) => {
        const cycle = Math.floor(index / cycleLines);
        const offset = index % cycleLines;
        const start = 4 + (random(cycle * 3) % 5);
        const incident = incidents[random(cycle * 3 + 1) % incidents.length];
        const faultStep = offset - start;
        const fatal = random(cycle * 17 + 77) % 100 < 12;
        const variant = ['noise', 'mirror', 'rain', 'blocks'][random(cycle * 17 + 91) % 4];
        const sequence = [
          incident[0],
          '[ ERROR / SIM ] ' + incident[1],
          '> 0x' + random(cycle * 3 + 2).toString(16).padStart(8, '0') + ' :: #!?/<>  NUL  %%% [corrupt]',
          '[ RECOVER ] isolating damaged buffers...',
          '[ CHECK ] snapshot checksum / scanning...',
          '[ CHECK ] snapshot checksum / verified',
          '[ RESTORE ] rebuilding orbital pages...',
          '[ RESTORE ] glyph atlas / reconstructed',
          '[ SYNC ] horizontal deflection / locking...',
          '[ SYNC ] vertical deflection / locking...',
          '[ VERIFY ] display coherence / checking...',
          '[ OK ] snapshot restored / channel online',
        ];
        if (fatal) {
          sequence[3] = '[ FATAL / SIM ] reality watchdog lost';
          sequence[4] = '[ FATAL ] snapshot recovery failed';
          sequence[5] = '[ WATCHDOG ] preparing display restart';
          sequence[6] = '[ POWER ] vertical deflection collapsing';
          sequence[7] = '[ POWER ] horizontal signal collapsing';
          sequence[8] = '[ POWER ] phosphor fading...';
          sequence[9] = '[ POWER ] display offline';
          sequence[10] = '[ WAIT ] discharge complete';
          sequence[11] = '[ BOOT ] warm restart';
        }
        return {
          command: sequence[faultStep] ?? fragments[fragmentOrder[index % fragments.length]],
          danger: faultStep === 0,
          variant,
          faultStep,
          reboot: fatal && faultStep >= 11,
          channel:
            fatal && faultStep >= 3 && faultStep <= 5
              ? 'PANIC'
              : fatal && faultStep >= 6 && faultStep <= 8
                ? 'SHUTDOWN'
                : fatal && faultStep >= 9 && faultStep <= 10
                  ? 'OFFLINE'
                  : faultStep === 1 || faultStep === 2
                    ? 'FAULT'
                    : faultStep >= 3 && faultStep <= 10
                      ? 'RECOVER'
                      : 'OPEN',
        };
      };

      const runtimeLine = index => {
        if (!runtimeCache.has(index)) {
          if (runtimeCache.size >= 16) runtimeCache.delete(runtimeCache.keys().next().value);
          runtimeCache.set(index, makeRuntimeLine(index));
        }
        return runtimeCache.get(index);
      };
      let remaining = runElapsed;
      let line = 0;
      while (line < startup.length && remaining >= startup[line][0]) {
        remaining -= startup[line][0];
        line += 1;
      }
      let lineElapsed = remaining % 700;
      if (line === startup.length) {
        const cycle = Math.floor(remaining / cycleMs);
        const local = remaining % cycleMs;
        lineElapsed = local % 700;
        const recoverStart = (4 + (random(cycle * 3) % 5) + 3) * 700;
        const fatal = random(cycle * 17 + 77) % 100 < 12;
        let offset = Math.floor(local / 700);
        if (!fatal && local >= recoverStart) {
          if (local < recoverStart + 2000) {
            offset = recoverStart / 700 + Math.floor((local - recoverStart) / 250);
            lineElapsed = (local - recoverStart) % 250;
          } else {
            offset = Math.min(cycleLines - 1, Math.floor((local + 3600) / 700));
            lineElapsed = (local + 3600) % 700;
          }
        }
        line += cycle * cycleLines + offset;
      }



      const activeLine =
        line < startup.length
          ? { channel: 'OPEN', variant: 'noise', reboot: false, faultStep: -1 }
          : runtimeLine(line - startup.length);
      const channel = activeLine.channel;
      const fault =
        channel === 'PANIC' || channel === 'SHUTDOWN'
          ? 'panic'
          : channel === 'OFFLINE'
            ? 'blackout'
            : channel === 'FAULT'
              ? 'broken'
              : channel === 'RECOVER'
                ? 'recovering'
                : 'none';

      if (fault === 'panic' || fault === 'blackout') {
        const lastCorruptTime =
          runElapsed - (activeLine.faultStep - 3) * 700 - lineElapsed + TERMINAL_POWER_ON_MS - TERMINAL_FRAME_MS;
        const frozen = orbitalTerminalScene(Math.max(0, lastCorruptTime), seed);
        return {
          ...frozen,
          fault,
          displayFault: 'broken',
          reboot: false,
          power: channel === 'SHUTDOWN' ? 'stopping' : channel === 'OFFLINE' ? 'off' : 'on',
        };
      }

      const logs = Array.from({ length: 6 }, (_, i) => {
        const logIdx = line - 5 + i;
        const entry =
          logIdx < startup.length
            ? { command: logIdx < 0 ? '' : startup[logIdx][1], danger: logIdx === 13 }
            : runtimeLine(logIdx - startup.length);
        const routine = logIdx >= startup.length ? entry.faultStep < 0 || entry.faultStep >= 12 : logIdx >= 13;
        const command = routine && craft.tone !== 'intimate' ? systemLines[logIdx % systemLines.length] : entry.command;
        return {
          text: logIdx < 0 ? '' : `${String(logIdx % 10000).padStart(4, '0')} ${command}`,
          danger: Boolean(entry.danger),
        };
      });
      let art = clean;
      const noiseFrame = Math.floor(runElapsed / 250);
      const glyphs = '#%/\\|!?<>[]{}01:*=+';
      if (clean && fault !== 'none') {
        const width = 58, height = 15;
        art = { glyphs: clean.glyphs.slice(), inks: clean.inks.slice() };
        const recovery = ((activeLine.faultStep - 3) + lineElapsed / 250) / 8;
        for (let y = 0; y < height; y += 1) {
          if (fault === 'recovering' && y < Math.floor(height * recovery)) continue;
          const row = y * width;
          const shift = random(noiseFrame * 31 + y) % 19;
          for (let x = 0; x < width; x += 1) {
            const n = random(noiseFrame * 997 + y * width + x);
            const source = row + (activeLine.variant === 'mirror'
              ? width - 1 - x + noiseFrame % 7 : x + shift) % width;
            let noise = n % 5 < 3 ? glyphs[n % glyphs.length] : null;
            switch (activeLine.variant) {
              case 'mirror': noise = y % 4 === 0 ? '=' : null; break;
              case 'rain': noise = (y + noiseFrame + x * 3) % 15 < 6 ? glyphs[n % glyphs.length] : ' '; break;
              case 'blocks': noise = random(Math.floor(y / 3) * 23 + Math.floor(x / 7) + noiseFrame) % 3 ? '#' : ' '; break;
            }
            if (noise) put(art, x, y, noise, n % 5 + 1);
            else {
              art.glyphs[row + x] = clean.glyphs[source];
              art.inks[row + x] = clean.inks[source];
            }
          }
        }
        if (fault === 'broken') {
          put(art, 1, 0, 'ORBITAL / SIMULATED SIGNAL LOSS', 4);
          put(art, 1, 14, 'DISPLAY / RESYNCHRONIZING', 5);
        }
      }
      const faultCaptions =
        TERMINAL_COPY.faultCaptions && typeof TERMINAL_COPY.faultCaptions === 'object'
          ? TERMINAL_COPY.faultCaptions
          : {
              panic: ['ORBITAL / RESTORING FIELD'],
              broken: ['ORBITAL / SIGNAL LOST'],
              recovering: ['ORBITAL / RECOVERING'],
            };

      const meter = (n) => '[' + '#'.repeat(n) + '.'.repeat(Math.max(0, 12 - n)) + ']';
      const seconds = Math.floor(sceneTime / 1000);
      const uptimeSeconds = Math.floor(elapsed / 1000);
      const uptime = fault === 'none'
        ? [Math.floor(uptimeSeconds / 60), uptimeSeconds % 60].map(n => String(n).padStart(2, '0')).join(':')
        : '--:--';
      const sector = (random(index) & 0xffff).toString(16).toUpperCase().padStart(4, '0');
      const telemetry = `UPTIME ${uptime}\nORBIT  ${sector.slice(0, 2)}-${sector.slice(2)}`;

      return {
        fault,
        displayFault: fault,
        power: poweringOn ? 'starting' : channel === 'SHUTDOWN' ? 'stopping' : channel === 'OFFLINE' ? 'off' : 'on',
        variant: activeLine.variant,
        reboot: Boolean(activeLine.reboot),
        header:
          fault === 'panic'
            ? 'ORBITAL / FATAL DISPLAY FAILURE'
            : fault === 'broken'
              ? '0RB//IT_AL / SIGNAL LOST'
              : fault === 'recovering'
                ? 'ORBITAL / REASSEMBLING...'
                : effectiveFullAccess ? 'ORBITAL / TURBO' : 'ORBITAL / TWIN-EYE',
        footer:
          fault === 'broken'
            ? 'NO CARRIER / ? ? ?'
            : fault === 'recovering'
              ? String(TERMINAL_COPY.footerSync || 'RESYNC')
              : String(TERMINAL_COPY.footerWait || 'AWAIT INPUT'),
        title:
          fault === 'panic'
            ? 'WATCHDOG / AUTOMATIC RESTART'
            : fault === 'broken'
              ? '?? / FRAME ADDRESS: NULL / ??'
              : fault === 'recovering'
                ? 'SYNC / REBUILDING DISPLAY'
                : `◈ ${scene.title}`,
        art, index,
        logs,
        status:
          fault === 'broken'
            ? `ACCESS   ?!?\nCHANNEL  FAULT\n\nLINK [//??##%!!]\nFLUX [NULL/NaN]\n\n${telemetry}`
            : `ACCESS   ${effectiveFullAccess ? 'TURBO' : 'STD'}\nCHANNEL  ${channel}\n\nLINK ${meter(12)}\nFLUX ${meter(Math.floor(seconds * 12000 / scene.ms))}\n\n${telemetry}`,
        caption: fault === 'none'
          ? (craft.tone === 'familiar'
            ? choose([craft.caption(index), ...(TERMINAL_COPY.captions?.[index] || [])])
            : craft.caption(index))
          : choose(faultCaptions[fault]),
      };
    };
