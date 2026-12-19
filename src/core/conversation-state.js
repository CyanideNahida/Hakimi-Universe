// Own the run reducer independently of the visual stage. Snapshots contain
// counters and identifiers only. DOM nodes and conversation text stay outside.
export function createConversationState({ bus, core, getConvId }) {
  let convId = '';
  let ctx = core.createStatusContext('');
  let displayState = 'idle';
  let blockedKind = 'none';
  let running = false;
  let domTurns = 0;
  let rounds = null;
  let steps = null;
  let compactions = null;
  let model = '';
  let runId = 0;
  let submitted = false, confirmed = false, interrupted = false;
  let submitTurns = 0, hostBusy = false;

  const count = value => Number.isSafeInteger(value) && value >= 0 ? value : null;
  const snapshot = () => Object.freeze({
    convId, state: displayState, running, blockedKind, model, runId, submitted, confirmed, interrupted,
    turns: Math.max(domTurns, rounds || 0), rounds, steps, compactions,
  });
  const updated = () => bus.emit('telemetry:updated', snapshot());

  function endRun(reason) {
    if (!running) return;
    running = false;
    bus.emit('run:ended', { ...snapshot(), reason });
    submitted = confirmed = interrupted = hostBusy = false;
  }

  function select(nextId, preserveRun = false) {
    if (nextId === convId) return;
    const previousConvId = convId;
    const previous = snapshot();
    if (!preserveRun) {
      endRun('conversation_changed');
      displayState = 'idle';
      blockedKind = 'none';
    }
    convId = nextId;
    domTurns = 0;
    rounds = steps = compactions = null;
    model = '';
    bus.emit('conversation:changed', { previousConvId, convId, previous });
  }

  function apply(result, signals) {
    const previous = snapshot();
    const id = getConvId();
    // An initial submit may redirect a blank composer to its assigned ID.
    const redirected = !convId && id && ctx.lastSubmitTs > 0 && ctx.lastSubmitTs === result.ctx.lastSubmitTs;
    select(id, redirected);
    ctx = result.ctx;
    displayState = result.displayState;
    blockedKind = displayState === 'blocked'
      ? signals.blockedKind || (blockedKind === 'none' ? 'approval' : blockedKind)
      : 'none';
    domTurns = count(signals.userStepCount) ?? domTurns;
    if (hostBusy && submitted && Math.max(domTurns, rounds || 0) > submitTurns) confirmed = true;
    if (running && (displayState === 'signal_lost' || signals.cancelled || signals.rejected)) interrupted = true;
    if (displayState === 'idle') {
      endRun(interrupted ? 'interrupted' : confirmed ? 'idle' : 'unconfirmed');
    } else if (displayState !== 'signal_lost') {
      if (!running) {
        runId++;
        submitted = signals.submitted === true;
        submitTurns = Math.max(domTurns, rounds || 0);
        interrupted = Boolean(signals.cancelled || signals.rejected);
      }
      if (signals.running || signals.streamingHint || signals.blocked) {
        hostBusy = true;
        // A temporary busy control alone can also accompany a rejected submit.
        if (!submitted || signals.streamingHint || signals.blocked || signals.userStepCount == null ||
            Math.max(domTurns, rounds || 0) > submitTurns) confirmed = true;
      }
      if (!running) {
        running = true;
        bus.emit('run:started', snapshot());
      }
      if (blockedKind !== 'none' && (previous.blockedKind !== blockedKind || previous.convId !== convId)) {
        bus.emit('run:blocked', snapshot());
      }
    }
    if (previous.convId !== convId || previous.state !== displayState || previous.blockedKind !== blockedKind ||
        previous.turns !== Math.max(domTurns, rounds || 0)) updated();
    return { ...result, blockedKind };
  }

  function observe(signals, now = Date.now()) {
    return apply(core.resolveStatusState(signals, ctx, now), signals);
  }

  function submit(now, userStepCount) {
    const next = core.applyUserSubmit(ctx, now, userStepCount);
    return apply({ ctx: next, displayState: next.state === 'pending' ? 'reasoning' : next.state }, { userStepCount, submitted: true });
  }

  function reset(key = '') {
    endRun('reset');
    select(getConvId());
    ctx = core.resetStatusContextForNewSession(key);
    displayState = 'idle';
    blockedKind = 'none';
    domTurns = 0;
    rounds = steps = compactions = null;
    model = '';
    updated();
    return ctx;
  }

  function setTelemetry(id, stats) {
    if (id !== getConvId() || (stats?.id && stats.id !== id)) return;
    if (id !== convId) select(id, !convId && ctx.lastSubmitTs > 0);
    rounds = count(stats?.rounds);
    if (submitted && hostBusy && rounds > submitTurns) confirmed = true;
    steps = count(stats?.steps);
    if (stats?.modelLabel) model = String(stats.modelLabel).slice(0, 120);
    const next = count(stats?.compactions);
    if (next !== null && id && stats.id === id) {
      const previous = compactions;
      compactions = next;
      if (previous !== null && next > previous) bus.emit('chronicle:compaction', { convId, compactions });
    }
    updated();
  }

  function getConvRounds(id = getConvId()) {
    return id && id === convId ? rounds : null;
  }

  return { snapshot, observe, submit, reset, setTelemetry, getConvRounds };
}
