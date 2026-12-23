import "./stage.css";

const $ = (selector) => document.querySelector(selector);
const MOTIONS = ["rise", "cross", "diagonal", "spin", "twinkle", "pulse", "bounce"];
const HEART = "M12 21C5 15 2 12 2 8a5 5 0 0 1 10-2 5 5 0 0 1 10 2c0 4-3 7-10 13z";
const STAR = "M12 1l3 7.5 8 .6-6 5.2 2 7.9-7-4.3-7 4.3 2-7.9-6-5.2 8-.6z";
const DOT = "M12 6a6 6 0 1 0 .1 0z";
const random = (min, max) => min + Math.random() * (max - min);
const reduced = matchMedia("(prefers-reduced-motion: reduce)");

// Each panel: [style, end frame, duration in ms, start frame]
const WIPES = [
  // horizontal split
  [["inset:0 0 50%", { transform: "translateY(-101%)" }, 1100], ["inset:50% 0 0", { transform: "translateY(101%)" }, 1100]],
  // vertical split
  [["inset:0 50% 0 0", { transform: "translateX(-101%)" }, 1100], ["inset:0 0 0 50%", { transform: "translateX(101%)" }, 1100]],
  // curtain
  ["left", "right"].map((side) => [
    `top:0;bottom:0;${side}:0;width:50.5%;transform-origin:${side};background-image:repeating-linear-gradient(90deg,#0003 0 2%,#fff2 6%,#0003 12%)`,
    { transform: "scaleX(0)" }, 1400]),
  // circular reveal (NEW is replaced by the new color)
  [["inset:0", {}, 1100], ["inset:0;background:NEW", { clipPath: "circle(75%)" }, 1100, { clipPath: "circle(0%)" }]],
  // color wipe
  [["inset:0", { transform: "translateX(101%)" }, 900]],
  // zoom
  [["inset:0", { transform: "scale(2.5)", opacity: 0 }, 900]],
  // layered
  [1, 0.7, 0.45].map((opacity, i) => [`inset:0;opacity:${opacity}`, { transform: "translateY(-101%)" }, 800 + i * 350]),
];

export function mountStage(audio) {
  const stage = $("#visualStage");
  const layer = (name) => {
    const element = document.createElement("div");
    element.className = name;
    stage.append(element);
    return element;
  };
  const wipes = layer("wipes");
  const deco = layer("deco");
  let shapeKey = "";
  let color = "";
  let turn = 0;

  function decorate(paths, accent) {
    if (shapeKey === paths.join() + accent) return;
    shapeKey = paths.join() + accent;
    deco.replaceChildren(...Array.from({ length: 20 }, (_, i) => {
      const motion = MOTIONS[i % MOTIONS.length];
      const particle = i >= 13;
      const travels = ["rise", "cross", "diagonal"].includes(motion);
      let x = Math.random() < 0.5 ? random(2, 16) : random(82, 94);
      let y = random(6, 88);
      if (motion === "rise") { x = random(3, 95); y = 102; }
      if (motion === "cross") x = -10;
      if (motion === "diagonal") { x = -10; y = random(55, 110); }

      const item = document.createElement("i");
      item.className = motion;
      item.innerHTML = `<svg viewBox="0 0 24 24"><path d="${particle ? DOT : paths[i % paths.length]}"/></svg>`;
      item.style.cssText = `left:${x}%;top:${y}%;width:${particle ? random(8, 16) : random(24, 60)}px;` +
        `color:${i % 2 ? accent : "#fff"};animation-duration:${travels ? random(10, 20) : random(2.5, 8)}s;` +
        `animation-delay:-${random(0, 12)}s`;
      return item;
    }));
  }

  // The old color moves away and reveals the new one.
  function transition(oldColor, newColor) {
    if (reduced.matches) return;
    const panels = WIPES[turn++ % WIPES.length];
    wipes.replaceChildren();
    const done = panels.map(([style, to, duration, from = {}]) => {
      const panel = document.createElement("div");
      panel.style.cssText = `background-color:${oldColor};${style.replace("NEW", newColor)}`;
      wipes.append(panel);
      return panel.animate([from, to], { duration, easing: "cubic-bezier(.7,0,.2,1)", fill: "both" }).finished;
    });
    Promise.all(done).then(() => wipes.replaceChildren()).catch(() => {});
  }

  // Sent by visualEngine.js for every new lyric line.
  stage.addEventListener("scene", ({ detail: { paths, accent, box } }) => {
    const next = stage.style.getPropertyValue("--stage");
    if (color && next !== color) transition(color, next);
    color = next;
    decorate(paths, accent);

    // Move the composition around the screen.
    if (/marquee|tunnel|heart/.test(box.className)) return;
    const across = Math.floor(random(0, 3));
    box.style.justifyContent = ["flex-start", "center", "flex-end"][across];
    box.style.textAlign = ["left", "center", "right"][across];
    box.style.alignContent = ["flex-start", "center", "flex-end"][Math.floor(random(0, 3))];
  });

  // CSS delays do the fading, so there are no timers to clean up.
  const toggle = (name, state) => stage.classList.toggle(name, state);
  audio.addEventListener("loadedmetadata", () => toggle("started", false));
  audio.addEventListener("play", () => { toggle("started", true); toggle("playing", true); });
  audio.addEventListener("pause", () => toggle("playing", false));
  audio.addEventListener("ended", () => toggle("started", false));

  // F = fullscreen, Space = play/pause
  document.addEventListener("keydown", (event) => {
    if (event.target.matches("input, select, textarea")) return;
    if (event.code === "KeyF") $("#fullscreenButton").click();
    if (event.code === "Space" && !event.target.matches("button")) {
      event.preventDefault();
      $("#playButton").click();
    }
  });

  // Re-layout the current line after fullscreen or window resize.
  new ResizeObserver(() => $("#themeSelect").dispatchEvent(new Event("change"))).observe(stage);
  decorate([HEART, STAR], "#ffe45e");
}