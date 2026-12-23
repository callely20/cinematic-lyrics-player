import { showScene, clearScene } from "./visualEngine.js";
import { mountStage } from "./stage.js";
import "./style.css";
import "./bright.css";

const options = (items) =>
  items.map(([value, label]) => `<option value="${value}">${label}</option>`).join("");

document.querySelector("#app").innerHTML = `
  <div class="app-shell">
    <header class="topbar">
      <div class="brand">
        <span class="brand-icon">◉</span>
        <div><h1>CINEMATIC LYRICS</h1><p>YOUR PERSONAL MUSIC EXPERIENCE</p></div>
      </div>
      <button id="togglePanel" class="panel-toggle">Hide Dashboard</button>
    </header>
    <main class="main-layout">
      <section class="visual-stage" id="visualStage" data-theme="pop">
        <div class="stage-background"></div>
        <div class="stage-content">
          <p class="stage-label">NOW PLAYING</p>
          <h2 id="songTitle">Choose your music</h2>
          <p id="songArtist">Your artist will appear here</p>
          <div class="lyrics-container">
            <h2 class="lyric-line lyric-current" id="currentLyric" data-position="center">Cinematic Lyrics</h2>
          </div>
          <p class="stage-status" id="stageStatus">READY</p>
        </div>
      </section>
      <aside class="dashboard" id="dashboard">
        <div class="dashboard-heading"><h2>Dashboard</h2><p>Customize your experience</p></div>
        <section class="control-section">
          <h3>Music Library</h3>
          <label class="file-label" for="audioInput">Choose Audio (MP3)</label>
          <input id="audioInput" type="file" accept="audio/*">
          <label class="file-label secondary" for="lrcInput">Choose Lyrics (LRC)</label>
          <input id="lrcInput" type="file" accept=".lrc,text/plain">
          <p class="file-info" id="audioInfo">No audio selected</p>
          <p class="file-info" id="lrcInfo">No lyrics selected</p>
        </section>
        <section class="control-section">
          <h3>Visual Theme</h3>
          <select id="themeSelect">${options([["pop", "Pop"], ["dreamy", "Dreamy"], ["experimental", "Experimental"], ["vintage", "Vintage"], ["cyberpunk", "Cyberpunk"]])}</select>
        </section>
        <section class="control-section">
          <h3>Typography</h3>
          <select id="fontSelect">${options([["Arial, sans-serif", "Arial"], ["Georgia, serif", "Georgia"], ["'Courier New', monospace", "Courier New"], ["Verdana, sans-serif", "Verdana"], ["'Trebuchet MS', sans-serif", "Trebuchet"]])}</select>
          <label for="fontSize">Font Size</label>
          <input id="fontSize" type="range" min="24" max="80" value="48">
        </section>
        <section class="control-section">
          <h3>Animation</h3>
          <select id="animationSelect">${options([["fade", "Fade"], ["bounce", "Bounce"], ["zoom", "Zoom"], ["rotate", "Rotate"], ["glitch", "Glitch"]])}</select>
          <label for="animationSpeed">Animation Speed</label>
          <input id="animationSpeed" type="range" min="1" max="10" value="5">
        </section>
        <section class="control-section">
          <h3>Lyric Position</h3>
          <select id="positionSelect">${options([["center", "Center"], ["top", "Top"], ["bottom", "Bottom"]])}</select>
        </section>
        <section class="control-section">
          <h3>Background</h3>
          <select id="backgroundSelect">${options([["#1688ea", "Biru terang"], ["#e8457f", "Pink"], ["#e8650e", "Oranye"], ["#12945a", "Hijau"], ["#8b4fe0", "Ungu"]])}</select>
        </section>
        <button id="randomizeButton" class="randomize-button">Randomize Visuals</button>
        <button id="autoVisualButton" class="auto-visual-button">AUTO VISUAL: ON</button>
      </aside>
    </main>
    <section class="player-bar">
      <div class="player-controls">
        <button id="restartButton" title="Restart">↺</button>
        <button id="playButton" class="play-button" title="Play">▶</button>
        <button id="stopButton" title="Stop">■</button>
      </div>
      <div class="timeline">
        <span id="currentTime">00:00</span>
        <input id="progressBar" type="range" min="0" max="1000" value="0">
        <span id="duration">00:00</span>
      </div>
      <div class="extra-controls">
        <label for="volumeControl">VOL</label>
        <input id="volumeControl" type="range" min="0" max="1" step="0.01" value="0.7">
        <button id="fullscreenButton" title="Fullscreen">⛶</button>
      </div>
    </section>
  </div>`;

const $ = (selector) => document.querySelector(selector);
const on = (id, type, handler) => $(id).addEventListener(type, handler);
const audio = new Audio();
audio.volume = 0.7;

const lyricEl = $("#currentLyric");
const progress = $("#progressBar");
let audioURL = null;
let lyrics = [];
let lyricOffset = 0;
let currentIndex = null; // null = must redraw
let isSeeking = false;
let autoVisual = true;
let lastAnimation = "";
let lastPosition = "";

const animations = [
  "soft-fade", "slide-left", "slide-right", "slide-up", "slide-down", "zoom-in",
  "blur-in", "float-in", "rotate-in", "word-reveal", "letter-reveal", "camera-zoom"
];
const positions = [
  "center", "left", "right", "top", "bottom",
  "top-left", "top-right", "bottom-left", "bottom-right"
];
const fonts = ["Arial, sans-serif", "Georgia, serif", "'Trebuchet MS', sans-serif", "'Courier New', monospace"];
const colors = ["#ffffff", "#fff7c2"];

const setStatus = (text) => { $("#stageStatus").textContent = text; };

function formatTime(seconds) {
  if (!Number.isFinite(seconds)) return "00:00";
  const pad = (n) => String(Math.floor(n)).padStart(2, "0");
  return `${pad(seconds / 60)}:${pad(seconds % 60)}`;
}

function parseLRC(content) {
  const lines = [];
  let offset = 0;

  for (const line of content.split(/\r?\n/)) {
    const offsetMatch = line.match(/^\[offset:\s*([+-]?\d+)\]/i);
    if (offsetMatch) {
      offset = Number(offsetMatch[1]) / 1000;
      continue;
    }
    const stamps = [...line.matchAll(/\[(\d{1,3}):(\d{2}(?:\.\d{1,3})?)\]/g)];
    const text = line.replace(/\[\d{1,3}:\d{2}(?:\.\d{1,3})?\]/g, "").trim() || "♪";
    for (const [, minutes, seconds] of stamps) {
      lines.push({ time: Number(minutes) * 60 + Number(seconds), text });
    }
  }

  lines.sort((a, b) => a.time - b.time);
  return { lines, offset };
}

// Binary search: last line whose time has passed.
function findCurrentLine(time) {
  let low = 0;
  let high = lyrics.length - 1;
  let answer = -1;
  while (low <= high) {
    const middle = Math.floor((low + high) / 2);
    if (lyrics[middle].time <= time) {
      answer = middle;
      low = middle + 1;
    } else {
      high = middle - 1;
    }
  }
  return answer;
}

function randomChoice(array, previous) {
  const choices = array.filter((item) => item !== previous);
  return choices[Math.floor(Math.random() * choices.length)];
}

function createUnit(text, delay) {
  const span = document.createElement("span");
  span.className = "lyric-unit";
  span.textContent = text;
  span.style.animationDelay = `${delay}s`;
  return span;
}

function splitLyric(byLetter) {
  const text = lyricEl.textContent.trim();
  const words = text.split(/\s+/);
  const step = Math.min(byLetter ? 0.045 : 0.16, 1.2 / (byLetter ? text.length : words.length));
  let count = 0;

  lyricEl.replaceChildren();
  words.forEach((word, i) => {
    if (i > 0) lyricEl.append(" ");
    if (!byLetter) {
      lyricEl.append(createUnit(word, count++ * step));
      return;
    }
    const group = document.createElement("span");
    group.style.display = "inline-block";
    for (const character of word) group.append(createUnit(character, count++ * step));
    lyricEl.append(group);
  });
}

function playAnimation() {
  const name = lyricEl.dataset.animation;
  lyricEl.textContent = lyricEl.textContent; // remove old spans
  lyricEl.classList.remove("lyric-animate");

  if (name === "word-reveal" || name === "letter-reveal") {
    splitLyric(name === "letter-reveal");
    return;
  }
  void lyricEl.offsetWidth; // restart the CSS animation
  lyricEl.classList.add("lyric-animate");
}

function applyAutoVisual() {
  const line = lyrics[currentIndex];
  const start = line ? line.time : 0;
  const next = lyrics[line ? currentIndex + 1 : 0];
  showScene(lyricEl, line ? line.text : "♪", start, next ? next.time : start + 5,
    () => audio.currentTime + lyricOffset);
}

function applyManual() {
  clearScene(lyricEl);
  lyricEl.style.color = "#ffffff";
  lyricEl.style.fontFamily = $("#fontSelect").value;
  lyricEl.style.fontSize = `${$("#fontSize").value}px`;
  lyricEl.dataset.animation = $("#animationSelect").value;
  lyricEl.dataset.position = $("#positionSelect").value;
  playAnimation();
}

// Check the lyric time every frame (timeupdate alone is too slow).
(function tick() {
  if (!audio.paused) syncLyrics();
  requestAnimationFrame(tick);
})();

function syncLyrics() {
  if (lyrics.length === 0) return;
  const index = findCurrentLine(audio.currentTime + lyricOffset);
  if (index === currentIndex) return;

  currentIndex = index;
  lyricEl.textContent = index >= 0 ? lyrics[index].text : "♪";
  if (autoVisual) applyAutoVisual();
  else playAnimation();
}

function redrawLyrics() {
  currentIndex = null;
  syncLyrics();
}

function playAudio() {
  audio.play().catch((error) => {
    console.error("Playback error:", error);
    setStatus("CANNOT PLAY AUDIO");
  });
}

// Files
on("#audioInput", "change", (event) => {
  const file = event.target.files[0];
  if (!file) return;

  if (audioURL) URL.revokeObjectURL(audioURL);
  audioURL = URL.createObjectURL(file);
  audio.src = audioURL;

  $("#audioInfo").textContent = file.name;
  $("#songTitle").textContent = file.name.replace(/\.[^/.]+$/, "");
  $("#songArtist").textContent = "Local Audio";
  setStatus("AUDIO LOADED");
  redrawLyrics();
  event.target.value = ""; // lets the same file be chosen again
});

on("#lrcInput", "change", async (event) => {
  const file = event.target.files[0];
  if (!file) return;

  try {
    const parsed = parseLRC(await file.text());
    lyrics = parsed.lines;
    lyricOffset = parsed.offset;
    $("#lrcInfo").textContent = lyrics.length
      ? `${file.name} · ${lyrics.length} lines`
      : "No valid timestamps found";
    redrawLyrics();
  } catch (error) {
    console.error("LRC loading error:", error);
    $("#lrcInfo").textContent = "Failed to read LRC file";
  }
  event.target.value = "";
});

// Player
on("#playButton", "click", () => {
  if (!audio.src) return setStatus("CHOOSE AN AUDIO FILE FIRST");
  if (audio.paused) playAudio();
  else audio.pause();
});

on("#restartButton", "click", () => {
  if (!audio.src) return;
  audio.currentTime = 0;
  redrawLyrics();
  playAudio();
});

on("#stopButton", "click", () => {
  audio.pause();
  audio.currentTime = 0;
  redrawLyrics();
});

audio.addEventListener("play", () => { $("#playButton").textContent = "Ⅱ"; setStatus("PLAYING"); });
audio.addEventListener("pause", () => { $("#playButton").textContent = "▶"; if (!audio.ended) setStatus("PAUSED"); });
audio.addEventListener("ended", () => { $("#playButton").textContent = "▶"; setStatus("FINISHED"); });
audio.addEventListener("error", () => setStatus("FILE AUDIO TIDAK BISA DIPUTAR"));
audio.addEventListener("loadedmetadata", () => { $("#duration").textContent = formatTime(audio.duration); });

audio.addEventListener("timeupdate", () => {
  if (!isSeeking && audio.duration > 0) progress.value = (audio.currentTime / audio.duration) * 1000;
  $("#currentTime").textContent = formatTime(audio.currentTime);
  syncLyrics();
});

progress.addEventListener("input", () => {
  if (!(audio.duration > 0)) return;
  isSeeking = true;
  $("#currentTime").textContent = formatTime((progress.value / 1000) * audio.duration);
});

progress.addEventListener("change", () => {
  isSeeking = false;
  if (!(audio.duration > 0)) return;
  audio.currentTime = (progress.value / 1000) * audio.duration;
  redrawLyrics();
});

on("#volumeControl", "input", (event) => { audio.volume = Number(event.target.value); });

// Dashboard
on("#togglePanel", "click", () => {
  const hidden = $("#dashboard").classList.toggle("panel-hidden");
  $("#togglePanel").textContent = hidden ? "Show Dashboard" : "Hide Dashboard";
});

on("#fullscreenButton", "click", () => {
  const request = document.fullscreenElement
    ? document.exitFullscreen()
    : $(".app-shell").requestFullscreen();
  request.catch((error) => console.error("Fullscreen error:", error));
});

const setTheme = () => { $("#visualStage").dataset.theme = $("#themeSelect").value; };
const setBackground = () => {
  $("#visualStage").style.setProperty("--stage", $("#backgroundSelect").value);
};

on("#themeSelect", "change", setTheme);
on("#backgroundSelect", "change", setBackground);
on("#fontSelect", "change", (event) => { lyricEl.style.fontFamily = event.target.value; });
on("#fontSize", "input", (event) => { lyricEl.style.fontSize = `${event.target.value}px`; });
on("#positionSelect", "change", (event) => { lyricEl.dataset.position = event.target.value; });
on("#animationSelect", "change", (event) => {
  lyricEl.dataset.animation = event.target.value;
  playAnimation();
});
on("#animationSpeed", "input", (event) => {
  lyricEl.style.animationDuration = `${1.5 - (event.target.value - 1) * 0.12}s`;
});

on("#randomizeButton", "click", () => {
  for (const id of ["#themeSelect", "#animationSelect", "#backgroundSelect"]) {
    $(id).value = randomChoice([...$(id).options].map((option) => option.value), $(id).value);
  }
  setTheme();
  setBackground();
  lyricEl.dataset.animation = $("#animationSelect").value;
  playAnimation();
});

on("#autoVisualButton", "click", () => {
  autoVisual = !autoVisual;
  $("#autoVisualButton").textContent = `AUTO VISUAL: ${autoVisual ? "ON" : "OFF"}`;
  if (autoVisual) applyAutoVisual();
  else applyManual();
});

// Geser sinkron lirik
$("#lrcInfo").insertAdjacentHTML("afterend", `
  <button id="slowerButton" class="auto-visual-button">Lirik terlalu cepat (tunda 0,5 dtk)</button>
  <button id="fasterButton" class="auto-visual-button">Lirik telat (majukan 0,5 dtk)</button>`);

function nudgeLyrics(seconds) {
  lyricOffset += seconds;
  redrawLyrics();
  $("#lrcInfo").textContent = `Geseran lirik: ${lyricOffset.toFixed(1)} dtk`;
}
on("#slowerButton", "click", () => nudgeLyrics(-0.5));
on("#fasterButton", "click", () => nudgeLyrics(0.5));

mountStage(audio);