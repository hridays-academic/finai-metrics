(function () {
  var mode = null;
  try {
    var old = localStorage.getItem("finai-metrics-mode");
    if (old !== null) {
      if (localStorage.getItem("stackly-mode") === null) localStorage.setItem("stackly-mode", old);
      localStorage.removeItem("finai-metrics-mode");
    }
    var v = localStorage.getItem("stackly-mode");
    if (v === "light" || v === "dark") mode = v;
    if (v === "device") {
      try {
        mode = window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light";
      } catch (e) {
        mode = "dark";
      }
    }
  } catch (e) {}
  if (!mode) mode = "dark";
  document.documentElement.setAttribute("data-mode", mode);
  try {
    if (localStorage.getItem("stackly-motion") === "reduced") document.documentElement.setAttribute("data-motion", "reduced");
    if (localStorage.getItem("stackly-still-bg") === "on") document.documentElement.setAttribute("data-still-bg", "on");
    var ball = localStorage.getItem("stackly-ball");
    if (ball) document.documentElement.setAttribute("data-ball", ball);
    var slab = localStorage.getItem("stackly-slab");
    if (slab) document.documentElement.setAttribute("data-slab", slab);
  } catch (e) {}
})();

(function () {
  try {
    if (window.matchMedia("(hover: hover) and (pointer: fine) and (min-width: 761px)").matches) {
      document.documentElement.classList.add("custom-scrollbar");
    }
  } catch (e) {}
})();

(function () {
  var style = "sign";
  try {
    var live = /(^|\.)stackslymetrics\.com$|^stackly-metrics\.vercel\.app$|^finai-metrics\.vercel\.app$/.test(location.hostname);
    if (!live) {
      var m = /[?&]style=(sign|cream)\b/.exec(location.search + location.hash);
      if (m) sessionStorage.setItem("stackly-style", m[1]);
      var saved = sessionStorage.getItem("stackly-style");
      if (saved === "sign" || saved === "cream") style = saved;
    }
  } catch (e) {}
  document.documentElement.setAttribute("data-style", style);
})();
