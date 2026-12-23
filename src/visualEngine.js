import "./visual.css";

const SHAPES = {
  heart: "M12 21C5 15 2 12 2 8a5 5 0 0 1 10-2 5 5 0 0 1 10 2c0 4-3 7-10 13z",
  star: "M12 1l3 7.5 8 .6-6 5.2 2 7.9-7-4.3-7 4.3 2-7.9-6-5.2 8-.6z",
  spark: "M12 0c1 8 4 11 12 12-8 1-11 4-12 12-1-8-4-11-12-12C8 11 11 8 12 0z",
  bolt: "M13 0 3 14h7L9 24l11-15h-7z",
  circle: "M12 2a10 10 0 1 0 .1 0zm0 4a6 6 0 1 1-.1 0z",
};
const ANTON = "Anton, Impact, sans-serif";
const BUNGEE = "Bungee, Impact, sans-serif";
const SORA = "Sora, Arial, sans-serif";
const SCRIPT = "Pacifico, cursive";
const SERIF = "Georgia, serif";

const THEMES = {
  pop: { name: "Pop Ceria", colors: ["#1688ea", "#e8457f", "#e8650e", "#8b4fe0", "#12945a"], accent: "#ffe45e",
    fonts: [ANTON, BUNGEE, SORA, SCRIPT], modes: ["stack", "pullback", "fly", "spin", "drop"], shapes: ["star", "spark", "circle"] },
  romantis: { name: "Romantis", colors: ["#e8457f", "#1688ea", "#12945a"], accent: "#fff3a6",
    fonts: [SCRIPT, SERIF], modes: ["heart", "stack", "flip", "pullback"], shapes: ["heart", "spark"] },
  rap: { name: "Rap / Hip-hop", colors: ["#0d0d0d", "#262626", "#4a4a4a"], accent: "#a8a8a8",
    fonts: [ANTON, BUNGEE], modes: ["slam", "slide", "fly", "drop"], shapes: ["bolt", "circle"] },
  semangat: { name: "Semangat / Rock", colors: ["#c9201a", "#d95300", "#161616"], accent: "#ffd21f",
    fonts: [ANTON, BUNGEE], modes: ["slam", "spin", "slide", "stack"], shapes: ["bolt", "star"] },
  tenang: { name: "Tenang / Galau", colors: ["#2f6f9f", "#3b7f72", "#62609f"], accent: "#d8f1ff",
    fonts: [SERIF, SORA], modes: ["flip", "stack", "pullback"], shapes: ["circle", "spark"] },
};
const SPOTS = [[5, 6], [88, 10], [8, 80], [85, 78], [46, 1], [2, 45], [93, 46], [60, 88]];
const $ = (selector) => document.querySelector(selector);

let fx;
let anims = [];
let clock = null;
let lineStart = 0;
let count = 0;
let mood = "pop";
let lastScene;

// Free mood guess from singing speed and keywords (not AI).
function detectMood(lrc) {
  const rows = [...lrc.matchAll(/^\[(\d+):([\d.]+)\](.*)$/gm)].map((m) => ({
    time: m[1] * 60 + Number(m[2]),
    words: m[3].replace(/\[.*?\]/g, "").split(/\s+/).filter(Boolean).length,
  }));
  let words = 0;
  let seconds = 0;
  rows.forEach((row, i) => {
    if (!row.words || !rows[i + 1]) return;
    words += row.words;
    seconds += Math.min(rows[i + 1].time - row.time, 5);
  });
  if (words / seconds > 2.8) return "rap";

  const hits = (pattern) => (lrc.match(pattern) || []).length;
  const scores = [
    ["romantis", hits(/\b(love|cinta|mencint|sayang|menyayang|rindu|kangen|kasih|heart)/gi)],
    ["semangat", hits(/\b(fight|fire|lawan|berani|bangkit|menang|power|api\b|juang)/gi)],
    ["tenang", hits(/\b(sedih|pergi|hilang|sendiri|cry|tears|alone|sunyi|hujan|luka)/gi)],
  ].sort((a, b) => b[1] - a[1]);
  return scores[0][1] >= 3 ? scores[0][0] : "pop";
}

// Runs after main.js has built the page.
setTimeout(() => {
  const select = $("#themeSelect");
  select.innerHTML = `<option value="auto">Otomatis</option>` +
    Object.entries(THEMES).map(([key, t]) => `<option value="${key}">${t.name}</option>`).join("");

  select.addEventListener("change", () => { if (clock) showScene(...lastScene); });
  $("#lrcInput").addEventListener("change", async (event) => {
    const file = event.target.files[0];
    if (!file) return;
    mood = detectMood(await file.text());
    select.options[0].textContent = `Otomatis (${THEMES[mood].name})`;
    if (clock) showScene(...lastScene);
  }, true);

  // Manual controls are only shown when Auto Visual is OFF.
  const tidy = () => {
    const auto = $("#autoVisualButton").textContent.endsWith("ON");
    ["#fontSelect", "#animationSelect", "#positionSelect", "#backgroundSelect"].forEach((id) => {
      $(id).closest("section").style.display = auto ? "none" : "";
    });
    $("#randomizeButton").style.display = auto ? "none" : "";
  };
  $("#autoVisualButton").addEventListener("click", tidy);
  tidy();
});

// Animations stay paused; the audio clock moves them.
function animate(element, frames, delay, duration, easing = "cubic-bezier(.2,.9,.3,1.3)") {
  const animation = element.animate(frames, {
    delay: delay * 1000, duration: duration * 1000, easing, fill: "both",
  });
  animation.pause();
  anims.push(animation);
}

function make(tag, className, parent) {
  const element = document.createElement(tag);
  element.className = className;
  parent.append(element);
  return element;
}

export function clearScene(lyric) {
  anims.forEach((animation) => animation.cancel());
  anims = [];
  clock = null;
  fx?.replaceChildren();
  lyric.style.visibility = "";
}

export function showScene(lyric, text, start, end, getTime) {
  clearScene(lyric);
  lastScene = [lyric, text, start, end, getTime];
  lyric.style.visibility = "hidden";
  const stage = lyric.closest(".visual-stage");
  if (!fx) fx = make("div", "fx", stage);

  const chosen = $("#themeSelect").value;
  const theme = THEMES[chosen] || THEMES[mood];
  const words = text.split(/\s+/);
  const duration = Math.min(Math.max(end - start, 0.8), 8);
  const width = fx.clientWidth;
  const height = fx.clientHeight;

  let modes = theme.modes.filter((m) => m !== "heart" || (words.length >= 5 && words.length <= 12));
  if (words.length <= 6 && duration / words.length >= 0.45) modes = ["tunnel", ...modes];
  if (words.length >= 5 && duration >= 2.5) modes.push("marquee");
  if (words.length > 12 && duration >= 2.5) modes = ["marquee"];
  const mode = modes[count % modes.length];

  stage.style.setProperty("--stage", theme.colors[Math.floor(count / 4) % theme.colors.length]);

  const camera = make("div", "fx-cam", fx);
  const box = make("div", `fx-words ${mode}`, camera);
  box.style.fontFamily = theme.fonts[count % theme.fonts.length];
  count += 1;

  const key = words.reduce((a, b) => (b.length > a.length ? b : a));

  const spans = words.map((word, i) => {
    const span = make("span", "", box);
    span.textContent = word;
    let size = width * 0.075;
    if (mode === "tunnel") size = width * 0.22;
    else if (mode === "marquee") size = width * 0.13;
    else if (mode === "heart") size = width * 0.045;
    else if (word === key) {
      size = width * 0.18;
      span.style.color = theme.accent;
    } else if (i % 2) size = width * 0.05;
    size = Math.min(size, height * 0.4);
    span.style.fontSize = `${size}px`;

    // Shrink words that are wider than the area, whatever the font.
    const max = width * (mode === "heart" ? 0.2 : 0.75);
    if (span.offsetWidth > max) span.style.fontSize = `${(size * max) / span.offsetWidth}px`;
    if (word === key && ["stack", "pullback", "fly", "spin", "drop", "flip", "slam", "slide"].includes(mode)) {
      span.className = "fx-key";
    }
    if (mode === "stack" || mode === "fly") span.style.rotate = `${[-6, 0, 5, 0][i % 4]}deg`;
    if (mode === "heart") {
      const t = (i / words.length) * Math.PI * 2;
      const x = Math.sin(t) ** 3;
      const y = -(13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t)) / 17;
      Object.assign(span.style, {
        position: "absolute", translate: "-50% -50%",
        left: `${width * (0.5 + x * 0.32)}px`, top: `${height * (0.48 + y * 0.34)}px`,
      });
    }
    return span;
  });

  // Word timing is an estimate: LRC only stores the start of each line.
  const step = Math.min(duration * 0.75, words.length * 0.5) / words.length;

  if (mode === "marquee") {
    const half = (spans.reduce((sum, s) => sum + s.offsetWidth + 24, 0) + width) / 2;
    animate(box, [{ transform: `translateX(${half * 0.8}px)` }, { transform: `translateX(${-half * 0.8}px)` }],
      0, duration, "linear");
    spans.forEach((span, i) => animate(span,
      [{ transform: "translateY(60px) scale(.3)", opacity: 0 }, { transform: "none", opacity: 1 }],
      i * step * 0.6, 0.35));
  } else {
    if (mode !== "heart") {
      const top = Math.min(...spans.map((s) => s.offsetTop));
      const bottom = Math.max(...spans.map((s) => s.offsetTop + s.offsetHeight));
      box.style.scale = Math.min(1, (height * 0.78) / (bottom - top));
    }

    spans.forEach((span, i) => {
      if (mode === "tunnel") {
        const last = i === spans.length - 1;
        const slot = (duration * 0.85) / words.length;
        animate(span, [
          { transform: "scale(.1)", opacity: 0, offset: 0 },
          { transform: "scale(1)", opacity: 1, offset: last ? 0.2 : 0.35 },
          { transform: "scale(1.15)", opacity: 1, offset: 0.8 },
          { transform: last ? "scale(1.15)" : "scale(6)", opacity: last ? 1 : 0, offset: 1 },
        ], i * slot, last ? Math.max(duration - i * slot, 0.4) : slot, "linear");
        return;
      }
      const side = i % 2 ? 1 : -1;
      const from = {
        stack: "translateY(80px) scale(0)",
        pullback: "scale(6)",
        fly: `translate(${side * 70}%, ${i % 3 ? 150 : -150}%) rotate(${side * 90}deg)`,
        spin: "rotate(720deg) scale(0)",
        drop: "translateY(-500px)",
        flip: "perspective(600px) rotateX(100deg)",
        slam: `scale(4) rotate(${side * 20}deg)`,
        slide: `translateX(${side * width}px) skewX(${side * 35}deg)`,
        heart: "scale(0)",
      }[mode];
      animate(span, [{ transform: from, opacity: 0 }, { transform: "none", opacity: 1 }], i * step, 0.45);
    });

    if (mode !== "tunnel") {
      const hard = theme === THEMES.rap || theme === THEMES.semangat;
      const tilt = hard ? ["rotate(-3deg) ", "rotate(3deg) "] : ["", ""];
      const zoom = count % 2 ? [0.85, 1.12] : [1.12, 0.88];
      animate(camera, [{ transform: `${tilt[0]}scale(${zoom[0]})` }, { transform: `${tilt[1]}scale(${zoom[1]})` }],
        0, duration, "linear");
    }
  }

    stage.dispatchEvent(new CustomEvent("scene", {
    detail: { paths: theme.shapes.map((s) => SHAPES[s]), accent: theme.accent, box },
  }));

  lineStart = start;
  clock = getTime;
}

(function frame() {
  if (clock) {
    const time = Math.max(0, (clock() - lineStart) * 1000);
    anims.forEach((animation) => { animation.currentTime = time; });
  }
  requestAnimationFrame(frame);
})();