// One lifetime per activation. A previous activation can never unmount a newer one.
export function createFeatureRegistry({
  win, doc, bus, styles = {}, report = () => {}, onActivityChange = () => {},
}) {
  const modules = new Map();
  let disposed = false;

  function cleanup(scope, fn) {
    try {
      const result = fn();
      if (result?.then) Promise.resolve(result).catch(error => report(scope, error));
    } catch (error) {
      report(scope, error);
    }
  }

  function stop(mod) {
    const life = mod.life;
    if (!life) return;
    mod.life = null;
    life.controller.abort();
    for (const child of modules.values()) if (child.def.parent === mod.id) stop(child);
    cleanup(mod.id + '.unmount', () => mod.def.unmount?.(life.context));
    for (const release of [...life.cleanup].reverse()) release();
    for (const node of doc.querySelectorAll?.('[data-hu-owner="' + mod.id + '"]') || []) {
      cleanup(mod.id + '.remove', () => node.remove());
    }
  }

  function mount(mod) {
    const { id, def } = mod;
    const controller = new AbortController();
    const life = { controller, cleanup: new Set() };
    mod.life = life;
    const alive = () => mod.life === life && !controller.signal.aborted;

    function fail(source, error, trip = true) {
      if (!alive()) return;
      report(id + '.' + source, error);
      mod.tripped = trip;
      stop(mod);
      onActivityChange();
    }

    function onCleanup(fn) {
      let done = false;
      function release() {
        if (done) return;
        done = true;
        life.cleanup.delete(release);
        cleanup(id + '.cleanup', fn);
      }
      if (alive()) life.cleanup.add(release);
      else release();
      return release;
    }

    function guard(fn, source = 'callback') {
      return function guarded(...args) {
        if (!alive()) return;
        try {
          const value = Reflect.apply(fn, this, args);
          if (value?.then) return Promise.resolve(value).catch(error => fail(source, error));
          return value;
        } catch (error) {
          fail(source, error);
        }
      };
    }

    function own(node) {
      if (!node) return node;
      const owner = node.getAttribute('data-hu-owner');
      if (owner && owner !== id) throw new Error('Element already has a feature owner');
      if (!alive()) {
        node.remove();
        return node;
      }
      node.setAttribute('data-hu-owner', id);
      return node;
    }

    function create(tag, className, text) {
      const node = own(doc.createElement(tag));
      if (className) node.className = className;
      if (text != null) node.textContent = text;
      if (tag === 'button') node.type = 'button';
      return node;
    }

    function ownTree(root) {
      own(root);
      for (const el of root.querySelectorAll('*')) own(el);
      return root;
    }

    function listen(target, type, handler, options) {
      const wrapped = guard(handler, type);
      target.addEventListener(type, wrapped, options);
      return onCleanup(() => target.removeEventListener(type, wrapped, options));
    }
    function on(name, fn) {
      return onCleanup(bus.on(name, guard(fn, name)));
    }
    function schedule(begin, cancel, fn, ms, repeat = false) {
      const wrapped = guard(fn, begin);
      const handle = win[begin]((...args) => {
        if (!repeat) life.cleanup.delete(release);
        wrapped(...args);
      }, ms);
      const release = onCleanup(() => win[cancel](handle));
      return release;
    }
    function style(text) {
      if (!alive() || !text || !doc.head) return;
      const el = own(doc.createElement('style'));
      el.textContent = text;
      // Preserve sheet order when an earlier module is re-enabled.
      const names = Object.keys(styles);
      const later = names.slice(names.indexOf(id) + 1)
        .map(name => doc.head.querySelector('style[data-hu-owner="' + name + '"]')).find(Boolean);
      if (later && doc.head.insertBefore) doc.head.insertBefore(el, later);
      else doc.head.appendChild(el);
      return el;
    }

    const context = life.context = {
      id, signal: controller.signal, own, create, ownTree, style, listen, on, onCleanup, guard,
      timeout: (fn, ms) => schedule('setTimeout', 'clearTimeout', fn, ms),
      interval: (fn, ms) => schedule('setInterval', 'clearInterval', fn, ms, true),
      frame: fn => schedule('requestAnimationFrame', 'cancelAnimationFrame', fn),
    };
    if (def.onDomMutation) life.notify = guard(() => def.onDomMutation(context), 'onDomMutation');
    try {
      if (Object.hasOwn(styles, id)) style(styles[id]);
      const mounted = def.mount(context);
      const collect = result => {
        if (typeof result === 'function') onCleanup(result);
      };
      if (mounted?.then) Promise.resolve(mounted).then(collect, error => fail('mount', error));
      else collect(mounted);
    } catch (error) {
      // Existing synchronous features can retry transient missing-host failures on the next sync.
      fail('mount', error, false);
    }
  }

  function registerModule(id, def) {
    if (disposed || !/^[a-zA-Z][\w-]*$/.test(id) || !def?.key || typeof def.mount !== 'function') {
      throw new TypeError('Invalid module definition');
    }
    if (modules.has(id)) stop(modules.get(id));
    modules.set(id, { id, def, life: null, tripped: false, conflict: null });
  }

  function sync(settings = {}) {
    if (disposed) return;
    for (const mod of modules.values()) {
      // Parents register first. Children follow actual parent lifetimes, including conflicts.
      const { key, defaultOff, parent } = mod.def;
      const enabled = (!parent || modules.get(parent)?.life) &&
        (defaultOff ? settings[key] === true : settings[key] !== false);
      try {
        mod.conflict = mod.def.conflict?.() || null;
      } catch (error) {
        report(mod.id + '.conflict', error);
        mod.conflict = null;
        stop(mod);
        continue;
      }
      if (!enabled) mod.tripped = false;
      if (!enabled || mod.conflict || mod.tripped) stop(mod);
      else if (!mod.life) mount(mod);
    }
    onActivityChange();
  }

  function onDomMutation() {
    for (const mod of modules.values()) mod.life?.notify?.();
  }
  function needsObserver() {
    for (const mod of modules.values()) if (mod.life?.notify) return true;
    return false;
  }
  function status() {
    const states = {};
    const conflicts = [];
    for (const { id, def, life, tripped, conflict } of modules.values()) {
      states[id] = { key: def.key, active: Boolean(life), tripped };
      if (conflict) conflicts.push(conflict);
    }
    return { modules: states, conflicts };
  }
  function teardown() {
    disposed = true;
    for (const mod of [...modules.values()].reverse()) stop(mod);
    onActivityChange();
  }
  return { registerModule, sync, status, onDomMutation, needsObserver, teardown };
}
