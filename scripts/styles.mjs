import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const source = fileURLToPath(new URL('../src/', import.meta.url));
const css = (folder, name) => fs.readFileSync(path.join(source, folder, name + '.css'), 'utf8');
export const STAGE_SOURCES = ['stage', 'terminal', 'stage-effects', 'glass'];
export const FEATURE_SOURCES = {
  fileCtx: 'file-ctx',
  modelPicker: 'model-picker',
  codexQuote: 'codex-quote',
  statsBar: 'stats-bar',
  liquidGlass: 'liquid-glass',
  chronicle: 'chronicle',
  commandDeck: 'command-deck',
};

const active = 'html:is([data-agy-theme="orbital"], [data-orb-active="1"])';
const settings = 'html:is([data-agy-theme="orbital"], [data-orb-active="1"], [data-orb-standalone="1"])';

function expandOrbitSelectors(text) {
  return text.replace(/^.*(?:data-agy-theme="orbital"|data-agy-browser-hole="1").*$/gm, line => {
    const root = line.includes('#agy-orbital-settings-view') ? settings : active;
    return line
      .replaceAll('html[data-agy-theme="orbital"][data-agy-theme="orbital"]', root + active.slice(4))
      .replaceAll('html[data-agy-theme="orbital"]', root)
      .replace(/:not\(\[data-agy-browser-hole="1"\]\)|\[data-agy-browser-hole="1"\]/g, guard =>
        guard.startsWith(':not') ? guard + ':not([data-orb-browser-hole="1"])'
          : ':is([data-agy-browser-hole="1"], [data-orb-browser-hole="1"])');
  });
}

// Keep quoted text, escapes and descendant combinators intact.
export function compactCss(text, preserveFormatting = false) {
  // A hex escape consumes one optional whitespace character. Keep any
  // following descendant space separate from that terminator.
  const tokens = /"(?:\\[\s\S]|[^"\\])*"|'(?:\\[\s\S]|[^'\\])*'|\\(?:[\da-fA-F]{1,6}(?:\r\n|[ \t\r\n\f])?|[\s\S])|\/\*[\s\S]*?\*\/|;(?=[ \t\r\n\f]*\})|[ \t\r\n\f]+/g;
  let escapedEnd = -1;
  return text.replace(tokens, (token, i) => {
    const before = i === escapedEnd ? '' : text[i - 1];
    const after = text[i + token.length];
    if (token.startsWith('\\')) escapedEnd = i + token.length;
    if (token.startsWith('/*')) {
      return !i || /\s/.test(before) || /\s/.test(after) ? '' : '/**/';
    }
    if (preserveFormatting) return /^[ \t\r\n\f]/.test(token) ? (before === ';' ? '' : ' ') : token;
    if (token === ';') return '';
    if (!/^[ \t\r\n\f]/.test(token)) return token;
    if (before === ':') return !after || /[;}]/.test(after) ? ' ' : '';
    return !i || !after || /[{};,]/.test(before) || /[{}]/.test(after) ? '' : ' ';
  });
}

// Native nesting under a single parent retains specificity, unlike grouping
// unrelated selectors with :is(). Leave mixed lists and the host shield flat.
function relativeSelectors(list) {
  if (!list.startsWith(active) || /\.agy-user-bubble|\.theme-light|\.reactTooltipComponentlight/.test(list)) return null;
  const selectors = [];
  let start = 0;
  let depth = 0;
  for (const match of list.matchAll(/"(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*'|\\.|[(),]/g)) {
    if (match[0] === '(') depth++;
    if (match[0] === ')') depth--;
    if (match[0] === ',' && depth === 0) {
      selectors.push(list.slice(start, match.index).trim());
      start = match.index + 1;
    }
  }
  selectors.push(list.slice(start).trim());
  if (!selectors.every(selector => selector.startsWith(active))) return null;
  return selectors.map(selector => '&' + selector.slice(active.length)).join(', ');
}

export function compactOrbitSelectors(text) {
  let result = '';
  let end = 0;
  let group = '';
  let original = '';
  const flush = () => {
    const nested = active + ' {' + group + '}';
    result += nested.length < original.length ? nested : original;
    group = original = '';
  };
  // Only adjacent leaf rules can be joined. Every intervening at-rule,
  // layer boundary or nested declaration block terminates the group.
  for (const match of text.matchAll(/([^{}]+)\{([^{}]*)\}/g)) {
    const relative = relativeSelectors(match[1].trim());
    if (!relative) continue;
    if (match.index !== end) {
      flush();
      result += text.slice(end, match.index);
    }
    original += match[0];
    group += relative + '{' + match[2] + '}';
    end = match.index + match[0].length;
  }
  flush();
  return result + text.slice(end);
}

function orbit(name) {
  const expanded = compactCss(expandOrbitSelectors(css('skin-orbit', name)), true);
  return name === 'tokens' ? expanded : compactOrbitSelectors(expanded);
}

export function skinStyles(version) {
  return [
    '/* Hakimi Universe — Orbit Skin CSS Bundle (v' + version + ') */',
    ...['tokens', 'frame', ...STAGE_SOURCES, 'pixel-dither', 'crt', 'standalone', 'standby'].map(orbit),
    '',
  ].join('\n');
}

export function buildLazyChunkStyles(version) {
  return Object.fromEntries(['settings', 'diagnostics', 'boot-intro'].map(name =>
    [name, '/* Hakimi Universe ' + name + ' (v' + version + ') */\n' + compactCss(orbit(name))]));
}

export function buildFeatureChunkStyles(version) {
  return Object.fromEntries(['orbital-workbench', 'orbital-feel', 'orbital-pulse'].map(name =>
    [name, '/* Hakimi Universe ' + name + ' (v' + version + ') */\n' + compactCss(css('features/lazy', name))]));
}

export function standbyStyles(version) {
  return [
    '/* Hakimi Universe Standby CSS (v' + version + ') */',
    '@layer orbital.tokens, orbital.stage, orbital.crt, orbital.frame, orbital.standalone, orbital.override;',
    '@layer orbital.stage { #agy-orbital-settings-view { display: none; } }',
    orbit('standby'),
    '',
  ].join('\n');
}

export function buildFeaturesCss(version = JSON.parse(fs.readFileSync(path.join(source, '../package.json'), 'utf8')).version) {
  return (version ? '/* Hakimi Universe v' + version + ' */\n' : '') + compactCss(css('features', 'universe-features'));
}

// Include optional sheets once in the JS payload for offline use. The registry
// mounts only the sheets for enabled features and owns their entire lifetime.
export function buildModuleStyles() {
  const sheets = {
    layoutDensity: compactCss(css('skin-orbit', 'density')),
  };
  for (const [id, name] of Object.entries(FEATURE_SOURCES)) {
    sheets[id] = compactCss(css('features', name));
  }
  return sheets;
}
