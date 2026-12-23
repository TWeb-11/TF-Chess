"use strict";

/*
 * Stockfish.js 19 lite, single-threaded UCI worker wrapper.
 * npm package files are served from /bin/. The matching WASM file is
 * resolved against the same directory through Emscripten's locateFile.
 */
const ENGINE_SOURCES = [
  { base: new URL("./vendor/stockfish/", self.location.href).href, version: "19.0.2 (lokal)" },
  { base: "https://cdn.jsdelivr.net/npm/stockfish@19.0.2/bin/", version: "19.0.2" },
  { base: "https://unpkg.com/stockfish@19.0.2/bin/", version: "19.0.2" },
  { base: "https://cdn.jsdelivr.net/npm/stockfish@19.0.1/bin/", version: "19.0.1" }
];

let currentAttempt = -1;
let ready = false;
let failed = false;
let loadTimer = null;
const loadErrors = [];

function clearLoadTimer() {
  if (loadTimer !== null) {
    clearTimeout(loadTimer);
    loadTimer = null;
  }
}

function failOrRetry(message) {
  if (ready || failed) return;
  clearLoadTimer();
  postMessage("TF_STOCKFISH_SOURCE_ERROR:" + String(message || "Ladefehler"));
  loadNext();
}

function loadNext() {
  if (ready || failed) return;
  clearLoadTimer();

  currentAttempt += 1;
  if (currentAttempt >= ENGINE_SOURCES.length) {
    failed = true;
    postMessage("TF_STOCKFISH_LOAD_FAILED:Stockfish 19 konnte nicht gestartet werden. " + loadErrors.join(" | "));
    return;
  }

  const attempt = currentAttempt;
  const source = ENGINE_SOURCES[attempt];
  postMessage("TF_STOCKFISH_LOADING:" + source.version + ":" + (attempt + 1) + "/" + ENGINE_SOURCES.length);

  self.Module = {
    locateFile: function (path) {
      return new URL(path, source.base).href;
    },
    onRuntimeInitialized: function () {
      if (attempt !== currentAttempt || ready || failed) return;
      clearLoadTimer();
      ready = true;
      postMessage("TF_STOCKFISH_RUNTIME_READY");
    },
    onAbort: function (reason) {
      if (attempt !== currentAttempt || ready || failed) return;
      failOrRetry("Stockfish " + source.version + " WebAssembly-Fehler: " + String(reason || "unbekannter Fehler"));
    }
  };

  loadTimer = setTimeout(function () {
    if (!ready && !failed && attempt === currentAttempt) {
      failOrRetry("Zeitüberschreitung beim Initialisieren von Stockfish " + source.version);
    }
  }, 30000);

  try {
    importScripts(source.base + "stockfish-19-lite-single.js");
  } catch (error) {
    if (attempt === currentAttempt && !ready) {
      failOrRetry("Stockfish " + source.version + " JavaScript-Datei: " + String(error));
    }
  }
}

self.onerror = function (message, source, line, column, error) {
  if (!ready && !failed) {
    failOrRetry(error || message || "Unbekannter Worker-Fehler");
    return true;
  }
  if (!failed) {
    failed = true;
    postMessage("TF_STOCKFISH_RUNTIME_ERROR:" + String(error || message || "Unbekannter Engine-Fehler"));
  }
  return true;
};

loadNext();
