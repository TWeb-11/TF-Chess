"use strict";

/*
 * Stockfish.js 19 lite, single-threaded build.
 * npm distributes the browser engine in /bin/. The page talks UCI to this
 * same-origin wrapper; this wrapper imports the engine and waits for the
 * Emscripten runtime callback before announcing readiness.
 */
const engineSources = [
  "https://cdn.jsdelivr.net/npm/stockfish@19.0.2/bin/",
  "https://unpkg.com/stockfish@19.0.2/bin/",
  "https://fastly.jsdelivr.net/npm/stockfish@19.0.2/bin/",
  "https://cdn.jsdelivr.net/npm/stockfish@19.0.1/bin/"
];

let sourceIndex = -1;
let activeSource = -1;
let engineReady = false;
let engineFailed = false;
let attemptTimer = null;

function clearAttemptTimer() {
  if (attemptTimer !== null) {
    clearTimeout(attemptTimer);
    attemptTimer = null;
  }
}

function loadNextSource(reason) {
  if (engineReady || engineFailed) return;
  clearAttemptTimer();

  if (reason) {
    postMessage("TF_STOCKFISH_SOURCE_ERROR:" + reason);
  }

  sourceIndex += 1;
  if (sourceIndex >= engineSources.length) {
    engineFailed = true;
    postMessage("TF_STOCKFISH_LOAD_FAILED:Stockfish 19 konnte über keine der CDN-Quellen geladen werden.");
    return;
  }

  activeSource = sourceIndex;
  const thisSource = activeSource;
  const base = engineSources[thisSource];
  const version = base.includes("19.0.1") ? "19.0.1" : "19.0.2";
  postMessage("TF_STOCKFISH_LOADING:" + version + ":" + (thisSource + 1) + "/" + engineSources.length);

  self.Module = {
    locateFile: function (path) {
      return new URL(path, base).href;
    },
    onRuntimeInitialized: function () {
      if (activeSource !== thisSource || engineReady || engineFailed) return;
      clearAttemptTimer();
      engineReady = true;
      postMessage("TF_STOCKFISH_RUNTIME_READY");
    },
    onAbort: function (reasonText) {
      if (activeSource !== thisSource || engineReady || engineFailed) return;
      loadNextSource("WebAssembly-Initialisierung fehlgeschlagen: " + String(reasonText || "unbekannter Fehler"));
    }
  };

  attemptTimer = setTimeout(function () {
    if (!engineReady && !engineFailed && activeSource === thisSource) {
      loadNextSource("Zeitüberschreitung beim Laden von Stockfish " + version + ".");
    }
  }, 18000);

  try {
    importScripts(base + "stockfish-19-lite-single.js");
  } catch (error) {
    if (activeSource === thisSource && !engineReady) {
      loadNextSource("Stockfish " + version + ": " + String(error));
    }
  }
}

self.onerror = function (message, source, line, column, error) {
  if (!engineReady && !engineFailed) {
    loadNextSource(String(error || message || "Unbekannter Ladefehler"));
    return true;
  }
  if (!engineFailed) {
    engineFailed = true;
    postMessage("TF_STOCKFISH_RUNTIME_ERROR:" + String(error || message || "Unbekannter Engine-Fehler"));
  }
  return true;
};

loadNextSource();
