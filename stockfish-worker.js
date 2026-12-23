"use strict";

/*
 * Stockfish.js 19.0.2 single-threaded WebAssembly worker.
 * The upstream browser build is a UCI worker. We import it here so the
 * page can keep a same-origin Worker URL while the matching WASM is served
 * from the same CDN release directory.
 */
var STOCKFISH_BASE = "https://cdn.jsdelivr.net/npm/stockfish@19.0.2/";
var engineRuntimeReady = false;
var engineBootTimer = null;

/* Emscripten reads the global Module object before loading its WASM file. */
var Module = {
  locateFile: function (path) {
    if (/\.wasm(?:$|\?)/i.test(path)) {
      return STOCKFISH_BASE + "stockfish-19-lite-single.wasm";
    }
    return new URL(path, STOCKFISH_BASE).href;
  },
  onRuntimeInitialized: function () {
    engineRuntimeReady = true;
    if (engineBootTimer !== null) clearTimeout(engineBootTimer);
    engineBootTimer = null;
    postMessage("TF_STOCKFISH_RUNTIME_READY");
  },
  onAbort: function (reason) {
    postMessage("TF_STOCKFISH_LOAD_FAILED:Stockfish 19 konnte WebAssembly nicht initialisieren: " + String(reason || "unbekannter Fehler"));
  }
};

self.onerror = function (message, source, line, column, error) {
  if (!engineRuntimeReady) {
    postMessage("TF_STOCKFISH_LOAD_FAILED:" + String(error || message || "Fehler beim Laden der Engine-Datei"));
    return true;
  }
  return false;
};

engineBootTimer = setTimeout(function () {
  if (!engineRuntimeReady) {
    postMessage("TF_STOCKFISH_LOAD_FAILED:Zeitüberschreitung beim Laden von Stockfish 19.0.2.");
  }
}, 45000);

try {
  importScripts(STOCKFISH_BASE + "stockfish-19-lite-single.js");
} catch (error) {
  if (engineBootTimer !== null) clearTimeout(engineBootTimer);
  engineBootTimer = null;
  postMessage("TF_STOCKFISH_LOAD_FAILED:Stockfish 19.0.2 konnte nicht geladen werden: " + String(error));
}
