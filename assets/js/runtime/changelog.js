/* Machine-readable map for tools/AI — mirror of HTML comment above */
window.SEFINEH_CHANGELOG = Object.freeze({
  version: "134.0.0",
  app: "sefineh-sabz",
  critical: [
    "showing-gameover required for #overlay after Gl()",
    "vt fixed 60Hz; do not throttle logic FPS",
    "no resetGameDataBtn",
    "language click must call se() to main menu",
    "exit: ql/eo/Hs — paint menu before native exit"
  ],
  screens: ["start","stages","guide","settings","shop","account","wallet","language","gameover","paused","exit-confirm"],
  loop: { update: "vt→ds→fs→us", render: "vt→Ls→Ns", tickHz: 60, maxSteps: 3 },
  history: {
    "108": "exit confirm, no black screen",
    "109": "fixed timestep, quality-only adaptive",
    "110": "gameover overlay visibility fix",
    "111": "remove reset; i18n to main menu; lighter enemies",
    "112": "changelog/architecture map baseline",
    "113": "language overlay open; faster lighter combat; UI",
    "114": "performance pass: gradient cache, no-hypot, no-splice, quality tiers, battery saver, debug panel",
    "115": "fix broken CSS (#{ #.); unify versions to 115.0.0; modular changelog stamp",
    "116": "fix neon theme broken template literal; unify quality system; TextEncoder base64; nav polish; version unification",
    "116.1": "fix l.ok regression, Me undefined, dead k",
    "117": "modular refactor step 1: extract Audio module (IIFE namespace); legacy aliases kept for compat",
    "117.1": "gate remaining shadowBlur on SH(); fix spread shot quality gate; Ns __q local",
    "118": "day-mode readable text; restaurant theme+chef boss; military gun/mortar; meat powerup",
    "119": "i18n stages/guide/store; animal_farm+lion; shark boss",
    "120": "unlock stages 11-13; distinct animal sprites; crowned lion boss; more challenging animal-farm waves",
    "121": "remove gogo blast form",
    "122": "add offline Breaker Quest overlay with local best score and preferences",
    "123": "route Start through a bilingual-mode picker; keep all 14 aircraft stages and launch Breaker Quest from the picker",
    "124": "repair PWA offline shell and icons; align Persian manifest; restore browser zoom; label game canvas; sync version stamps",
    "127": "Android WebView wrapper; synchronized app version stamps; refreshed offline shell cache",
    "128": "aircraft-based Breaker Quest; 14 themed targets; full-game pause",
    "129": "repair aircraft mode launch routing; remove duplicated out-of-script tail; refresh offline cache",
    "130": "restore complete Breaker controls markup; fix mode picker visibility; align v131 version and offline cache stamps",
    "132.0.1": "fix guide card and title contrast in light theme; add browser regression checks for light and dark guide themes",
    "133.0.0": "add Stage 15 Halloween winter-fantasy theme, friendly enemies, Pumpkin King boss, pumpkin projectiles and themed audio",
    "134.0.0": "modular htdocs package; separate runtime, engine, modes, UI and styles; update offline precache while preserving classic-script compatibility"
  }
});
