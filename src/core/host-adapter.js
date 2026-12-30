// Locale-dependent selectors come from the bundled copy table.
export const HOST_SELECTORS = Object.freeze({
  sidebar: 'div[role="navigation"].bg-sidebar',
  sidebarNav: 'div[role="navigation"][aria-label="Sidebar"], div[role="navigation"][aria-label="边栏"]',
  sidebarLabel: '[aria-label="Sidebar"], [aria-label="边栏"]',
  inputBox: '[data-testid="agent-input-box"]',
  composer: '.surface-composer-card, .surface-composer, [data-testid="agent-input-box"]',
  conversation: '[data-testid="conversation-view"]',
  userStep: '[data-testid="user-input-step"]',
  turn: '[data-testid="conversation-navigator-turn"]',
  response: '[data-testid="agent-response"]',
  planner: '[data-testid="planner-response-text"]',
  streaming: '[data-streaming="true"], [data-testid="planner-response-text"][data-state="streaming"], .streaming',
  shimmer: '[data-testid="tool-group-collapsible"] [class*="animate-shimmer-text"], [data-testid="tool-group-elapsed"]',
  stop: 'button[data-testid="input-cancel-button"], button[data-testid="input-stop-button"], [data-testid="running-items-card"]',
  collapse: '[data-testid="sidebar-toggle"], [data-sidebar-collapse], button[aria-label*="Collapse" i], button[aria-label*="Sidebar" i], button[aria-label*="边栏"]',
  newConversation: 'a[data-testid="new-conversation-button"], button[data-testid="new-conversation-button"], [aria-label*="New conversation" i]',
  explicitFullPerm: 'button[aria-label*="Full Access" i], [data-permission-mode="full"], [data-permission-mode="auto"], [data-permission-mode="turbo"], [data-access-mode="full"]',
  sendButton: 'button[data-testid="send-button"], button[data-testid="input-send-button"], button[data-testid="input-stop-button"], button[data-testid="input-cancel-button"]',
  submitButton: 'button[data-testid="send-button"], button[data-testid="input-send-button"], button[data-tooltip-id="input-send-button-send-tooltip"], button[aria-label*="Send" i]',
  stopBusy: 'button[data-testid="input-cancel-button"], button[data-testid="input-stop-button"], [data-testid="running-items-card"], button[aria-label*="Cancel" i], button[aria-label*="Stop" i]',
  thinking: '[data-testid="tool-group-collapsible"] [class*="animate-shimmer-text"], [data-testid="tool-group-elapsed"], [data-testid*="thought" i], [data-testid*="reason" i], [data-testid*="thinking" i], [aria-label*="Thinking" i], [aria-label*="Reasoning" i]',
  blockedDialog: '[data-testid*="approval" i], [data-testid*="permission-dialog" i], [data-testid*="command-approval" i], [data-testid*="ask-question" i], [data-testid*="ask-user" i], [data-testid*="question-card" i], [role="alertdialog"]',
});

export function createHostAdapter({ win, doc, bus, selectors = {} }) {
  const hostSelectors = { ...HOST_SELECTORS };
  for (const key of Object.keys(hostSelectors)) {
    if (typeof selectors[key] === 'string' && selectors[key]) hostSelectors[key] = selectors[key];
  }
  const cleanups = [];
  let focused = doc.hasFocus?.() ?? true;
  let visible = !doc.hidden;
  let disposed = false;
  const conversationPattern = /\/(?:c|conversation|conversations)\/([0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12})(?=$|[/?#])/i;
  function getConvId() {
    const loc = win.location || {};
    return conversationPattern.exec(loc.pathname)?.[1] || conversationPattern.exec(loc.hash)?.[1] || '';
  }
  function locationKey() {
    const loc = win.location || {};
    return (loc.pathname || '') + (loc.search || '') + (loc.hash || '');
  }
  function findInputBox() {
    const boxes = [...doc.querySelectorAll(hostSelectors.inputBox)].filter(box =>
      !box.closest?.('[data-side-panel-focus-scope="true"], [data-testid="side-question-panel"], [hidden], [inert], [aria-hidden="true"]'));
    const visible = boxes.filter(box => {
      const rect = box.getBoundingClientRect?.();
      return (!rect || (rect.width > 0 && rect.height > 0)) &&
        box.checkVisibility?.({ visibilityProperty: true }) !== false;
    });
    return visible.find(box => box.contains?.(doc.activeElement)) ||
      visible.find(box => box.closest?.(hostSelectors.conversation)) || visible[0] || null;
  }

  function listen(target, name, handler) {
    target.addEventListener?.(name, handler);
    cleanups.push(() => target.removeEventListener?.(name, handler));
  }
  function announceRoute() {
    if (!disposed) bus.emit('route:changed', { convId: getConvId() });
  }
  const history = win.history;
  for (const method of ['pushState', 'replaceState']) {
    const previous = history?.[method];
    if (typeof previous !== 'function') continue;
    const descriptor = Object.getOwnPropertyDescriptor(history, method);
    function wrapper(...args) {
      const result = Reflect.apply(previous, this, args);
      if (!disposed) queueMicrotask(announceRoute);
      return result;
    }
    try {
      history[method] = wrapper;
      cleanups.push(() => {
        // A later wrapper may still delegate to ours. Leave its chain intact.
        if (history[method] !== wrapper) return;
        if (descriptor) Object.defineProperty(history, method, descriptor);
        else delete history[method];
      });
    } catch {
      // A locked History object still supports popstate and the poll fallback.
    }
  }
  listen(win, 'popstate', announceRoute);
  listen(win, 'hashchange', announceRoute);
  const activity = () => ({ focused, visible });
  function setFocus(value) {
    focused = value;
    bus.emit('focus:changed', activity());
  }
  listen(win, 'focus', () => setFocus(true));
  listen(win, 'blur', () => setFocus(false));
  listen(doc, 'visibilitychange', () => {
    visible = !doc.hidden;
    focused = doc.hasFocus?.() ?? focused;
    bus.emit('visibility:changed', activity());
  });

  function dispose() {
    disposed = true;
    for (const cleanup of cleanups.splice(0)) {
      try { cleanup(); } catch {}
    }
  }
  return { selectors: Object.freeze(hostSelectors), getConvId, locationKey, findInputBox, activity, dispose };
}
