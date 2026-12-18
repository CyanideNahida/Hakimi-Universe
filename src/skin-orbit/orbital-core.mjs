// Hakimi Orbit Pure Core Logic (bundled in Hakimi Universe)
// Zero DOM / zero external dependencies. Imported directly by Node tests and inlined into orbital-bundle.js.

export const STAGE_DENSITY_THRESHOLDS = {
  compactEnter: 480,
  compactExit: 496,
  tightEnter: 380,
  tightExit: 396,
};

export const SUBMIT_FALLBACK_MS = 1500;
export const SUBMIT_GRACE_MS = 10000;
export const STREAMING_HOLD_MS = 1500;
export const IDLE_CONFIRM_PROBES = 2;
export const IDLE_CONFIRM_MS = 1500;
export const ACCEPTED_PENDING_CAP_MS = 30000;

export function normalizeStageSettings({ fullAccessTint, heroStageMode, terminalRenderer } = {}) {
  return {
    fullAccessTint: fullAccessTint === 'classic' ? 'classic' : 'border',
    terminalRenderer: terminalRenderer === 'ascii' ? 'ascii' : 'canvas',
    heroStageMode: ['persona', 'terminal'].includes(heroStageMode) ? heroStageMode : 'auto',
  };
}

export const ELEMENT_ORDER = ['neon', 'helium', 'hydrogen', 'carbon', 'pixel', 'argon'];
export const ELEMENT_BADGES = {
  neon: '[Ne]',
  helium: '[He]',
  hydrogen: '[H]',
  carbon: '[C]',
  pixel: '[Px]',
  argon: '[Ar]',
};

export function cycleElementPalette(current) {
  const norm = typeof current === 'string' ? current.trim().toLowerCase() : '';
  const idx = ELEMENT_ORDER.indexOf(norm);
  return ELEMENT_ORDER[(idx + 1) % ELEMENT_ORDER.length];
}

export function getElementBadgeMeta(element) {
  const norm = typeof element === 'string' ? element.trim().toLowerCase() : '';
  const key = Object.prototype.hasOwnProperty.call(ELEMENT_BADGES, norm) ? norm : 'neon';
  return { element: key, code: ELEMENT_BADGES[key] };
}

export function isRestorableSessionPath(rawPath) {
  if (typeof rawPath !== 'string') return false;
  const trimmed = rawPath.trim();
  return /^\/c\/[A-Za-z0-9_-]{4,}/i.test(trimmed);
}

let cachedBeijingFmt = null;
function getBeijingFormatter() {
  if (cachedBeijingFmt) return cachedBeijingFmt;
  if (typeof Intl !== 'undefined' && typeof Intl.DateTimeFormat === 'function') {
    cachedBeijingFmt = new Intl.DateTimeFormat('en-GB', {
      timeZone: 'Asia/Shanghai',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
      hour12: false,
    });
  }
  return cachedBeijingFmt;
}

export function formatBeijingDateTime(now) {
  const ts = Number.isFinite(Number(now)) ? Number(now) : Date.now();
  const d = new Date(ts);
  try {
    const fmt = getBeijingFormatter();
    if (fmt && typeof fmt.formatToParts === 'function') {
      const parts = fmt.formatToParts(d);
      const map = {};
      for (let i = 0; i < parts.length; i += 1) {
        map[parts[i].type] = parts[i].value;
      }
      if (map.month && map.day && map.hour && map.minute && map.second) {
        const hh = map.hour === '24' ? '00' : map.hour;
        const datePart = `${map.month}-${map.day}`;
        const timePart = `${hh}:${map.minute}:${map.second}`;
        return { datePart, timePart, full: `${datePart} ${timePart}`, timeZone: 'Asia/Shanghai' };
      }
    }
  } catch {
    // fallback to local clock below
  }
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  const dd = String(d.getDate()).padStart(2, '0');
  const hh = String(d.getHours()).padStart(2, '0');
  const mi = String(d.getMinutes()).padStart(2, '0');
  const ss = String(d.getSeconds()).padStart(2, '0');
  const datePart = `${mm}-${dd}`;
  const timePart = `${hh}:${mi}:${ss}`;
  return { datePart, timePart, full: `${datePart} ${timePart}`, timeZone: 'local' };
}

export function resolveStageDensity(availableHeight, prevDensity = 'normal') {
  const h = Number(availableHeight);
  if (!Number.isFinite(h)) return 'normal';
  const prev = prevDensity === 'tight' || prevDensity === 'compact' ? prevDensity : 'normal';
  if (h < STAGE_DENSITY_THRESHOLDS.tightEnter) return 'tight';
  if (prev === 'tight' && h < STAGE_DENSITY_THRESHOLDS.tightExit) return 'tight';
  if (h < STAGE_DENSITY_THRESHOLDS.compactEnter) return 'compact';
  if ((prev === 'compact' || prev === 'tight') && h < STAGE_DENSITY_THRESHOLDS.compactExit) return 'compact';
  return 'normal';
}

export function createStatusContext(conversationKey = '') {
  return {
    state: 'idle',
    lastSubmitTs: 0,
    lastActiveTs: 0,
    submitUserStepCount: 0,
    submitAccepted: false,
    lastReplyLen: 0,
    lastReplyGrowTs: 0,
    idleProbeStreak: 0,
    wasRunning: false,
    lastActiveState: 'reasoning',
    conversationKey: String(conversationKey || ''),
  };
}

export function resetStatusContextForNewSession(conversationKey = '') {
  return createStatusContext(conversationKey);
}

function isConcreteConversationKey(key) {
  return /\/c\/[^/?#]+/i.test(String(key || ''));
}

export function applyUserSubmit(prevCtx, now, userStepCount = 0) {
  const base = prevCtx && typeof prevCtx === 'object' ? { ...prevCtx } : createStatusContext();
  const ts = Number.isFinite(Number(now)) ? Number(now) : Date.now();
  const steps = Math.max(0, Number(userStepCount) || 0);
  if (base.wasRunning) {
    return base;
  }
  return {
    ...base,
    state: base.state === 'signal_lost' ? 'signal_lost' : 'pending',
    lastSubmitTs: ts,
    lastActiveTs: ts,
    submitUserStepCount: steps,
    submitAccepted: false,
    lastReplyLen: 0,
    lastReplyGrowTs: 0,
    idleProbeStreak: 0,
    wasRunning: false,
    lastActiveState: 'reasoning',
  };
}

export function resolveStatusState(signals, prevCtx, now) {
  const sig = signals && typeof signals === 'object' ? signals : {};
  const ts = Number.isFinite(Number(now)) ? Number(now) : Date.now();
  let ctx = prevCtx && typeof prevCtx === 'object' ? { ...prevCtx } : createStatusContext();

  // Handle conversation key changes without resetting state on initial blank -> /c/<id> redirect after submit
  if (sig.conversationKey !== undefined) {
    const nextKey = String(sig.conversationKey || '');
    if (ctx.conversationKey && nextKey !== ctx.conversationKey) {
      const isInitialSubmitRedirect =
        !isConcreteConversationKey(ctx.conversationKey) &&
        isConcreteConversationKey(nextKey) &&
        ctx.lastSubmitTs > 0 &&
        ts - ctx.lastSubmitTs <= SUBMIT_GRACE_MS;
      if (isInitialSubmitRedirect) {
        ctx.conversationKey = nextKey;
      } else {
        ctx = createStatusContext(nextKey);
      }
    } else if (!ctx.conversationKey && nextKey) {
      ctx.conversationKey = nextKey;
    }
  }

  // Priority 1: signal_lost
  if (sig.offline) {
    ctx.state = 'signal_lost';
    return { state: 'signal_lost', displayState: 'signal_lost', ctx };
  }

  const prevState = ctx.state;
  const blocked = Boolean(sig.blocked);
  const running = Boolean(sig.running);
  const streamingHint = Boolean(sig.streamingHint);
  const hostActive = blocked || running || streamingHint;
  const replyLen = Math.max(0, Number(sig.lastReplyLen) || 0);
  const stepCount = Math.max(0, Number(sig.userStepCount) || 0);

  if (hostActive) {
    ctx.idleProbeStreak = 0;
    ctx.wasRunning = true;
    ctx.lastActiveTs = ts;

    // Priority 2: blocked
    if (blocked) {
      ctx.state = 'blocked';
      ctx.lastActiveState = 'blocked';
      return { state: 'blocked', displayState: 'blocked', ctx };
    }

    // Priority 3: streaming (first chunk 0 -> N also counts as growth)
    if (replyLen > ctx.lastReplyLen) {
      ctx.lastReplyLen = replyLen;
      ctx.lastReplyGrowTs = ts;
    } else if (replyLen < ctx.lastReplyLen) {
      ctx.lastReplyLen = replyLen;
    }
    const isStreaming =
      streamingHint || (ctx.lastReplyGrowTs > 0 && ts - ctx.lastReplyGrowTs <= STREAMING_HOLD_MS);
    if (isStreaming) {
      ctx.state = 'streaming';
      ctx.lastActiveState = 'streaming';
      return { state: 'streaming', displayState: 'streaming', ctx };
    }

    // Priority 4: reasoning / working
    const nextWorkState = sig.thinking === false ? 'working' : 'reasoning';
    ctx.state = nextWorkState;
    ctx.lastActiveState = nextWorkState;
    return { state: nextWorkState, displayState: nextWorkState, ctx };
  }

  // Host is NOT active
  if (ctx.wasRunning) {
    const returningFromOffline = prevState === 'signal_lost';
    ctx.idleProbeStreak += 1;
    const idleElapsed = ctx.lastActiveTs > 0 ? ts - ctx.lastActiveTs : IDLE_CONFIRM_MS;
    if (!returningFromOffline && (ctx.idleProbeStreak < IDLE_CONFIRM_PROBES || idleElapsed < IDLE_CONFIRM_MS)) {
      const holdState =
        ctx.lastActiveState === 'streaming' &&
        ctx.lastReplyGrowTs > 0 &&
        ts - ctx.lastReplyGrowTs > STREAMING_HOLD_MS
          ? 'reasoning'
          : ctx.lastActiveState || 'reasoning';
      ctx.state = holdState;
      return { state: holdState, displayState: holdState, ctx };
    }
    ctx.wasRunning = false;
    ctx.idleProbeStreak = 0;
    ctx.lastReplyLen = 0;
    ctx.lastReplyGrowTs = 0;
    ctx.lastSubmitTs = 0;
    ctx.submitAccepted = false;
    ctx.state = 'idle';
    return { state: 'idle', displayState: 'idle', ctx };
  }

  if (ctx.state === 'pending') {
    if (stepCount > ctx.submitUserStepCount) {
      ctx.submitAccepted = true;
    }
    if (ctx.submitAccepted) {
      if (ctx.lastSubmitTs > 0 && ts - ctx.lastSubmitTs >= ACCEPTED_PENDING_CAP_MS) {
        ctx.submitAccepted = false;
        ctx.lastSubmitTs = 0;
        ctx.state = 'idle';
        return { state: 'idle', displayState: 'idle', ctx };
      }
      return { state: 'pending', displayState: 'reasoning', ctx };
    }
    if (ctx.lastSubmitTs > 0 && ts - ctx.lastSubmitTs >= SUBMIT_FALLBACK_MS) {
      ctx.state = 'idle';
      return { state: 'idle', displayState: 'idle', ctx };
    }
    return { state: 'pending', displayState: 'reasoning', ctx };
  }

  if (ctx.lastSubmitTs > 0 && ts - ctx.lastSubmitTs > SUBMIT_GRACE_MS) {
    ctx.lastSubmitTs = 0;
  }
  ctx.state = 'idle';
  return { state: 'idle', displayState: 'idle', ctx };
}

export function resolveStatusTelemetryDisplay(ctx) {
  const c = ctx && typeof ctx === 'object' ? ctx : createStatusContext();
  return { offline: c.state === 'signal_lost' };
}

export function classifyBlockedKind(meta) {
  if (!meta || typeof meta !== 'object') return 'none';
  const combined = `${meta.testId || ''} ${meta.role || ''} ${meta.ariaLabel || ''} ${meta.text || ''}`
    .replace(/\s+/g, ' ')
    .trim();
  if (!combined) return 'approval';
  const approvalRx =
    /\b(?:approval|permission|command-approval|confirm-run|allow\s+once|allow\s+always|deny|reject|run\s+command|execute\s+command|dangerous)\b|\u5ba1\u6279|\u6279\u51c6|\u6388\u6743|\u5141\u8bb8\u8fd0\u884c|\u62d2\u7edd/i;
  const choiceRx =
    /\b(?:ask[-_\s]?question|ask[-_\s]?user|choice|option|select\s+an?\s+option|clarif|multiple[-_\s]?choice|radiogroup|choose)\b|\u8bf7\u9009\u62e9|\u9009\u62e9|\u9009\u9879|\u786e\u8ba4\u65b9\u6848/i;
  if (approvalRx.test(combined)) return 'approval';
  if (choiceRx.test(combined)) return 'choice';
  return 'approval';
}

export function resolveViewChrome(input) {
  const v = input && typeof input === 'object' ? input : {};
  const pageKind = String(v.pageKind || 'chat');
  const settingsOpen = Boolean(v.settingsOpen);
  const historyLoading = Boolean(v.historyLoading);
  const effectiveFullAccess = Boolean(v.effectiveFullAccess);
  const sbState = String(v.statusBarState || 'idle');
  const rawBlockedKind = String(v.blockedKind || 'none');
  const blockedKind = rawBlockedKind === 'choice' || rawBlockedKind === 'approval' ? rawBlockedKind : 'none';
  const isOffline = sbState === 'signal_lost';
  const realError = Boolean(v.realError) && pageKind !== 'module' && !settingsOpen;

  let headerSuffix = 'standby';
  let headerTone = 'theme';
  if (settingsOpen) {
    headerSuffix = 'settings';
  } else if (isOffline || realError) {
    headerSuffix = 'alert';
    headerTone = 'alert';
  } else if (pageKind === 'module') {
    headerSuffix = 'module';
  } else if (historyLoading) {
    headerSuffix = 'loading...';
  } else if (sbState === 'streaming') {
    headerSuffix = 'streaming...';
  } else if (sbState === 'reasoning') {
    headerSuffix = 'reasoning';
  } else if (sbState === 'working') {
    headerSuffix = 'working';
  } else if (sbState === 'blocked') {
    headerSuffix = blockedKind === 'choice' ? 'await choice' : 'approval';
  } else if (effectiveFullAccess) {
    headerSuffix = 'TURBO';
  }

  let sbStateKey = 'idle';
  let sbBadgeKey = 'idle';
  if (isOffline) {
    sbStateKey = 'signal_lost';
    sbBadgeKey = 'signal_lost';
  } else if (settingsOpen) {
    sbStateKey = 'settings';
    sbBadgeKey = 'idle';
  } else if (pageKind === 'module') {
    sbStateKey = 'module';
    sbBadgeKey = 'idle';
  } else if (sbState === 'blocked' || sbState === 'streaming' || sbState === 'reasoning' || sbState === 'working') {
    sbStateKey = sbState;
    sbBadgeKey = sbState;
  }

  const waitBorder =
    !settingsOpen && pageKind !== 'module' && !isOffline && !effectiveFullAccess && sbState === 'blocked'
      ? (blockedKind === 'choice' ? 'choice' : 'approval')
      : '';

  return { headerSuffix, headerTone, sbStateKey, sbBadgeKey, waitBorder };
}
