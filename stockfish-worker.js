"use strict";
const engineSources = [
  "https://cdn.jsdelivr.net/npm/stockfish@19.0.2/",
  "https://unpkg.com/stockfish@19.0.2/",
  "https://fastly.jsdelivr.net/npm/stockfish@19.0.2/",
  "https://cdn.jsdelivr.net/npm/stockfish@19.0.1/",
  "https://unpkg.com/stockfish@19.0.1/"
];
let sourceIndex = 0;
let engineImported = false;
let engineFailureReported = false;
function loadSource() {
  if (engineImported || engineFailureReported) return;
  if (sourceIndex >= engineSources.length) {
    engineFailureReported = true;
    postMessage("TF_STOCKFISH_LOAD_FAILED:Keine der Stockfish-CDN-Quellen konnte geladen werden.");
    return;
  }
  const base = engineSources[sourceIndex++];
  const version = base.includes("19.0.1") ? "19.0.1" : "19.0.2";
  postMessage("TF_STOCKFISH_LOADING:" + version + ":" + sourceIndex + "/" + engineSources.length);
  self.Module = {
    locateFile: function (path) { return new URL(path, base).href; },
    onAbort: function (reason) {
      if (engineFailureReported) return;
      engineFailureReported = true;
      postMessage("TF_STOCKFISH_LOAD_FAILED:Stockfish " + version + " konnte die WebAssembly-Datei nicht starten: " + String(reason || "unbekannter Fehler"));
    }
  };
  try {
    importScripts(base + "stockfish-19-lite-single.js");
    engineImported = true;
    postMessage("TF_STOCKFISH_SCRIPT_READY");
  } catch (error) {
    loadSource();
  }
}
self.onerror = function (message, source, line, column, error) {
  if (!engineImported) {
    loadSource();
    return true;
  }
  if (!engineFailureReported) {
    engineFailureReported = true;
    postMessage("TF_STOCKFISH_LOAD_FAILED:" + String(error || message || "Unbekannter Engine-Fehler"));
  }
  return true;
};
loadSource();
