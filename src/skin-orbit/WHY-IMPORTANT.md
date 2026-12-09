# Why `!important` Is Retained in `Hakimi Universe` (`Hakimi Orbit` & `Hakimi Boost`)

## 1. CSS Cascade Architecture (`@layer` Governance)

As of **Hakimi Universe `v1.0.0`**, the plugin runs as a standalone zero-ASAR Antigravity sidecar injected via CDP into an Author-origin `<style id="agy-orbital-css">` (Orbit skin) and `<style id="hakimi-universe-features-css">` (Boost features) pinned at the tail of `document.head` (skin CSS automatically swaps to a lightweight standby-only sheet when `enabled: false`).

### Quantitative Audit Breakdown (Host Overrides vs. Self-Owned Invariants)

| Module | Total `!important` | Host UI Overrides | Self-Owned Overlay / Invariants |
| :--- | :---: | :---: | :---: |
| `src/skin-orbit/frame.css` | 692 | 407 | 280 |
| `src/features/universe-features.css` | 106 | 63 | 43 |
| `src/skin-orbit/standalone.css` | 65 | 21 | 44 |
| `src/skin-orbit/tokens.css` | 49 | 42 | 7 |
| `src/skin-orbit/stage.css` | 35 | 7 | 28 |
| `src/skin-orbit/crt.css` | 11 | 8 | 3 |
| **Total** | **958** | **548** | **405** |

*(Counts audited directly against `v1.0.0` CSS rules: host-override rules defeat unlayered Electron/Tailwind host rules and inline styles; self-owned `!important` entries are strictly restricted to BUG-001 browser-hole hide guards, top-level z-index layering, Blink UA button resets, and reduced-motion/high-contrast a11y kill switches.)*

The bundle declares a deterministic layer order at the top of `src/tokens.css`:

```css
@layer orbital.tokens, orbital.stage, orbital.crt, orbital.frame, orbital.standalone, orbital.override;
```

Antigravity 2.37.0+ compiles its host UI using **Tailwind v4** (`@layer properties, theme, base, components, utilities;`) alongside unlayered host rules (`jetbox.css`, inline styles, and third-party plugin `<style>` blocks such as `#ag-topbar-host-fix`, `#ag-cm-host-settings-styles`, `#gemini-neko-hud-style`, and `antigravity-community-kit` user-origin `theme.css`).

Because all `orbital.*` layers are declared **after** Tailwind's `base` and `utilities` layers:
- **Self-owned overlay nodes** (`#agy-orbital-brand-card`, `#agy-orbital-hero-stage`, `#agy-orbital-loading-hint`, `#agy-orbital-settings-view`, `#agy-orbital-diag-panel`, `#agy-orbital-crt-layer`) beat Tailwind Preflight (`@layer base`) **without `!important`**.
- **Host UI overrides & security/a11y invariants** MUST retain `!important` where they compete against **unlayered Author styles**, **inline `style=""` attributes**, or **Electron user-origin `theme.css`** rules. Per W3C CSS Cascade Level 5, `!important` declarations inside `@layer` outrank unlayered Author `!important` and inline normal styles.

---

## 2. Retained `!important` Whitelist by Module

### 2.1 `src/tokens.css` (`@layer orbital.tokens`)
- **Host Design Token Bridge (`--background`, `--sidebar`, `--card`, `--border`, `--foreground`, `--primary`, etc.)**: Overrides unlayered `.theme-dark` / `:root` token assignments in `jetbox.css` and host inline `<style>` tags so native Radix dialogs, inputs, and scroll containers inherit Orbital surfaces.
- **Root Canvas & Browser-Hole Transparency (BUG-001)**: Keeps `html`/`body` painted with `--orb-bg-base` normally and forces `background-color: transparent !important; background-image: none !important;` when `[data-agy-browser-hole="1"]` or `[data-browser-hole]` is active, preventing opaque canvas paint from occluding native Chromium `WebContentsView` browser panes.
- **Reduced-Motion Duration Floor**: Forces `0.001ms` animation/transition durations under `@media (prefers-reduced-motion: reduce)`.

### 2.2 `src/frame.css` (`@layer orbital.frame`)
> **Strict Red-Line**: Do NOT strip host-override `!important` rules here to chase vanity metrics.
- **Composer Flat Surface & Zero-Gray Button Normalization (Wave 11 / 12 / 15 / 16)**: Neutralizes unlayered Tailwind/Radix/Blink `ButtonFace` gray pills, `appearance: button`, rounded corners, and `surface-composer` gradients (while excluding Lexical `role="combobox"` and preserving crisp `send-button` / `input-cancel-button` borders).
- **Stacking-Context & Context Meter Isolation (Wave 11 P0 / Wave 16 P0 / Wave 16.1)**:
  - Counteracts `dist/meter-renderer.js` writing inline `z0.style.zIndex = '40'` on `div.relative.z-0`.
  - Quarantines mis-injected `#ag-cm-host-settings-nav` / `#ag-cm-host-settings-page` inside native `.toast-viewport` and `[data-testid="fastpick"]` Conversation Search modals without touching genuine `.settings-modal-container`.
- **Sidebar Alignment, Spacer & History Scroll Clip (Wave 13 / 14 / 15 / 16 P0)**:
  - Beats host `group/section-header` margins (`--orb-sidebar-entry-gap`) and neutralizes virtualized gray project headers.
  - Enforces `--orb-conv-top-inset` on `[data-testid="conversation-view"]` so scrolling history never collides with the `/ orbital.core` frame label.
  - Neutralizes history bottom gradient seams and lifts `.toast-viewport` above `#agy-orbital-statusbar` clear of `#gemini-neko-pet-root`.
- **Body-Mounted Chrome (`#agy-orbital-frame-overlay`, `#agy-orbital-statusbar`, `#agy-orbital-sidebar-entry`, `#agy-orbital-settings-fab`)**: Locks fixed stacking order (`z: 25` / `z: 80` above Antigravity 2.37's `z: 10` sidebar and below `z: 30` titlebar / `999999` Radix) and enforces `font-variant-numeric: tabular-nums` + fixed `min-width` on A2 telemetry counters.
- **Accessibility Overrides**: `@media (prefers-reduced-motion: reduce)` and `@media (prefers-contrast: more)` disable all animations, transitions, and glow shadows.

### 2.3 `src/stage.css` (`@layer orbital.stage`, trimmed from 946 to <= 40 `!important`)
Only strict invariants retain `!important`:
1. **Host DOM Suppression**: Hiding native `[data-testid="home-greeting"]` when `data-orb-empty="1"` so the Orbital Hero Stage never double-renders over host welcome text.
2. **BUG-001 Browser-Hole Hide Guards**: `display: none !important` on `#agy-orbital-brand-card`, `#agy-orbital-hero-stage`, `#agy-orbital-settings-view`, and `#agy-orbital-diag-panel` when `[data-agy-browser-hole="1"]` is active.
3. **Top-Level Host Container Layering (`z-index`)**: `z-index: 15 / 26 / 60 / 95 !important` on body-mounted host nodes to guarantee strict stacking above Antigravity 2.37's `z: 10` sidebar and below native topbar/Radix portals.
4. **Interactive & Performance Hardening**:
   - `cursor: pointer !important` on `.orb-brand-avatar-wrap` (Wave 18 A1 new-session trigger).
   - `contain: layout paint size !important` on `.orb-root-art` and `.orb-root-log` (Wave 18 A5 reflow isolation).
   - `appearance: none !important; -webkit-appearance: none !important;` on settings/diagnostics buttons against Blink UA button chrome.
5. **Accessibility Kill Switches**: `animation: none !important; transition: none !important; display: none !important` under `@media (prefers-reduced-motion: reduce)`, `[data-orb-motion="off"]`, `[data-agy-motion="off"]`, and high-contrast border/shadow overrides under `@media (prefers-contrast: more)`.

### 2.4 `src/crt.css` (`@layer orbital.crt`)
- **BUG-001 Browser-Hole Hide**: Forces `#agy-orbital-crt-layer` hidden (`display: none !important`) over WebContentsView holes.
- **Reading-Surface Zero-Glow Guarantee**: Forces `filter: none !important; text-shadow: none !important;` on `.markdown-body`, `[data-testid="planner-response-text"]`, `pre`, `code`, `.surface-composer`, and `.surface-composer-card`.
- **Accessibility Hide**: Forces `#agy-orbital-crt-layer` completely hidden (`display: none !important`) under `@media (prefers-reduced-motion: reduce)` and `@media (prefers-contrast: more)`.

### 2.5 `src/standalone.css` (`@layer orbital.standalone`)
- **Standalone Mode Bridge & Standby UI**: Bridges `--gs-*` variables when `html[data-orb-active="1"]` and keeps `#agy-orbital-sidebar-entry` ("Hakimi Orbit") and its spacer styled and clickable in `STANDBY` mode (`html[data-orb-standalone="1"]:not([data-orb-active="1"])`) even when `antigravity-community-kit` is absent or inactive.

---

## 3. Progressive Degradation (`@supports`)

All `color-mix()` declarations across `src/tokens.css`, `src/frame.css`, and `src/stage.css` are paired with static RGBA fallback values and/or guarded by `@supports (color: color-mix(in srgb, white, black))` so environments lacking CSS Color 5 degrade cleanly without transparent or broken surfaces.
