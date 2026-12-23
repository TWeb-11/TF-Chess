"use strict";

/*
 * Stockfish.js 19 browser loader.
 * The engine is loaded as a single-threaded WebAssembly worker so that it
 * also works on static hosting without SharedArrayBuffer headers.
 */
const engineCandidates = [
  { version: "19.0.2", base: "https://cdn.jsdelivr.net/npm/stockfish@19.0.2/" },
  { version: "19.0.2", base: "https://unpkg.com/stockfish@19.0.2/" },
  { version: "19.0.2", base: "https://fastly.jsdelivr.net/npm/stockfish@19.0.2/" },
  { version: "19.0.1", base: "https://cdn.jsdelivr.net/npm/stockfish@19.0.1/" },
  { version: "19.0.1", base: "https://unpkg.com/stockfish@19.0.1/" }
];

let activeCandidate = -1;
let engineReady = false;
let candidateTimer = null;
let lastLoadError = "Keine Engine-Quelle erreichbar.";

function tryNextEngine(reason) {
  if (engineReady) return;
  if (candidateTimer !== null) {
    clearTimeout(candidateTimer);
    candidateTimer = null;
  }
  if (reason) lastLoadError = String(reason);
  const nextIndex = activeCandidate + 1;
  if (nextIndex >= engineCandidates.length) {
    postMessage("TF_STOCKFISH_LOAD_FAILED:" + lastLoadError);
    return;
  }

  activeCandidate = nextIndex;
  const candidate = engineCandidates[activeCandidate];
  postMessage("TF_STOCKFISH_LOADING:" + candidate.version + ":" + (activeCandidate + 1) + "/" + engineCandidates.length);

  self.Module = {
    locateFile: function (path) {
      return new URL(path, candidate.base).href;
    },
    onRuntimeInitialized: function () {
      if (activeCandidate !== nextIndex || engineReady) return;
      engineReady = true;
      if (candidateTimer !== null) clearTimeout(candidateTimer);
      candidateTimer = null;
      postMessage("TF_STOCKFISH_RUNTIME_READY");
    },
    onAbort: function (error) {
      if (activeCandidate !== nextIndex || engineReady) return;
      tryNextEngine("Stockfish " + candidate.version + ": " + String(error || "WASM konnte nicht gestartet werden."));
    }
  };

  candidateTimer = setTimeout(function () {
    if (!engineReady && activeCandidate === nextIndex) {
      tryNextEngine("Zeitüberschreitung beim Laden von Stockfish " + candidate.version + ".");
    }
  }, 25000);

  try {
    importScripts(new URL("stockfish-19-lite-single.js", candidate.base).href);
  } catch (error) {
    tryNextEngine("Stockfish " + candidate.version + ": " + String(error));
  }
}

tryNextEngine();
