/**
 * v109 SefinehClock — readable timing/quality helpers
 * Game logic always advances in fixed 1/60s ticks.
 * Graphics quality (shadows/blur) adapts; target display rate stays vsync/rAF.
 */
(function (global) {
  "use strict";
  var FIXED_MS = 1000 / 60;
  var MAX_STEPS = 3;
  var state = {
    quality: "high", // high | balanced | low
    lastFrameMs: 16.7,
    emaFrameMs: 16.7,
    updatesThisFrame: 0,
    frameHistory: [],
    locked: false, // battery saver lock
    framesSinceAdjust: 0
  };
  function observe(frameMs) {
    frameMs = Math.max(0, Math.min(50, Number(frameMs) || 16.7));
    state.lastFrameMs = frameMs;
    state.emaFrameMs = state.emaFrameMs * 0.9 + frameMs * 0.1;
    state.frameHistory.push(frameMs);
    if (state.frameHistory.length > 30) state.frameHistory.shift();
    state.framesSinceAdjust++;
    // auto quality: avg of last 30 > 22ms -> drop one level; 300 frames under 14ms -> raise
    if (!state.locked && state.framesSinceAdjust > 30) {
      var avg = 0;
      for (var i = 0; i < state.frameHistory.length; i++) avg += state.frameHistory[i];
      avg /= state.frameHistory.length || 1;
      if (avg > 22 && state.quality !== "low") {
        var next = state.quality === "high" ? "balanced" : "low";
        setQuality(next);
        state.framesSinceAdjust = 0;
      } else if (avg < 14 && state.framesSinceAdjust > 300 && state.quality !== "high") {
        var nextUp = state.quality === "low" ? "balanced" : "high";
        setQuality(nextUp);
        state.framesSinceAdjust = 0;
      }
    }
  }
  function setQuality(q) {
    if (q !== "high" && q !== "balanced" && q !== "low") return;
    state.quality = q;
    try {
      document.documentElement.dataset.perf = q;
      // central quality flags used by render path
      global.__SEFINEH_Q = {
        shadows: q === "high",
        bossShadows: q !== "low",
        particles: q === "high" ? 1 : (q === "balanced" ? 0.5 : 0.25),
        gradients: q !== "low",
        vignette: q === "high",
        bgAnim: q !== "low",
        reflections: q === "high"
      };
    } catch (e) {}
  }
  function lockBattery(on) {
    state.locked = !!on;
    if (on) setQuality("low");
  }
  // init defaults
  setQuality("high");
  global.SefinehClock = {
    FIXED_MS: FIXED_MS,
    MAX_STEPS: MAX_STEPS,
    state: state,
    observe: observe,
    setQuality: setQuality,
    lockBattery: lockBattery,
    version: "134.0.0"
  };
  /* bridge legacy performance hook if missing */
  if (!global.SefinehPerformance) {
    global.SefinehPerformance = {
      observeFrame: function (dt, now) { observe(dt); }
    };
  }
})(window);
