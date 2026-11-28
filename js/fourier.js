/* ==========================================================================
   Home page: interactive Fourier series animation
   Rotating circles (epicycles) add up to approximate a periodic wave.
   ========================================================================== */

(function () {
  const canvas = document.getElementById("fourier-canvas");
  if (!canvas) return;

  const ctx = canvas.getContext("2d");
  const slider = document.getElementById("fourier-terms");
  const sliderValue = document.getElementById("fourier-terms-value");
  const formulaEl = document.getElementById("fourier-formula");
  const playBtn = document.getElementById("fourier-play");
  const waveButtons = document.querySelectorAll(".wave-btn");

  /* Each wave returns the list of [frequency, amplitude] for its first n terms */
  const WAVES = {
    square: {
      terms(n) {
        const list = [];
        for (let k = 1; k <= n; k++) {
          const f = 2 * k - 1;
          list.push([f, 4 / (Math.PI * f)]);
        }
        return list;
      },
      formula:
        "f(x) = <sup>4</sup>&frasl;<sub>π</sub> &sum;<sub>k=1</sub><sup>n</sup> " +
        "sin((2k&minus;1)x) / (2k&minus;1)",
    },
    sawtooth: {
      terms(n) {
        const list = [];
        for (let k = 1; k <= n; k++) {
          list.push([k, ((k % 2 ? 1 : -1) * 2) / (Math.PI * k)]);
        }
        return list;
      },
      formula:
        "f(x) = <sup>2</sup>&frasl;<sub>π</sub> &sum;<sub>k=1</sub><sup>n</sup> " +
        "(&minus;1)<sup>k+1</sup> sin(kx) / k",
    },
    triangle: {
      terms(n) {
        const list = [];
        for (let k = 0; k < n; k++) {
          const f = 2 * k + 1;
          list.push([f, ((k % 2 ? -1 : 1) * 8) / (Math.PI * Math.PI * f * f)]);
        }
        return list;
      },
      formula:
        "f(x) = <sup>8</sup>&frasl;<sub>π²</sub> &sum;<sub>k=0</sub><sup>n&minus;1</sup> " +
        "(&minus;1)<sup>k</sup> sin((2k+1)x) / (2k+1)²",
    },
  };

  const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  let wave = "square";
  let terms = WAVES[wave].terms(Number(slider.value));
  let time = 0;
  let trail = [];
  let playing = !reduceMotion;
  let visible = true;
  let width = 0;
  let height = 0;
  let colors = {};

  function readColors() {
    const css = getComputedStyle(document.documentElement);
    colors = {
      accent: css.getPropertyValue("--color-accent").trim() || "#2f6fdf",
      accent2: css.getPropertyValue("--color-accent-2").trim() || "#7c4dff",
      muted: css.getPropertyValue("--color-muted").trim() || "#5b6470",
      border: css.getPropertyValue("--color-border").trim() || "#e3e3df",
    };
  }

  function resize() {
    const ratio = window.devicePixelRatio || 1;
    width = canvas.clientWidth;
    height = canvas.clientHeight;
    canvas.width = Math.round(width * ratio);
    canvas.height = Math.round(height * ratio);
    ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
    trail = [];
    if (!playing) draw();
  }

  function updateFormula() {
    formulaEl.innerHTML = WAVES[wave].formula + ` &nbsp;·&nbsp; <em>n = ${slider.value}</em>`;
  }

  function setWave(name) {
    wave = name;
    terms = WAVES[wave].terms(Number(slider.value));
    trail = [];
    waveButtons.forEach((btn) => {
      const on = btn.dataset.wave === name;
      btn.classList.toggle("active", on);
      btn.setAttribute("aria-pressed", String(on));
    });
    updateFormula();
    if (!playing) draw();
  }

  function drawAxes(cy, waveX) {
    ctx.strokeStyle = colors.border;
    ctx.lineWidth = 1;
    ctx.setLineDash([4, 6]);
    ctx.beginPath();
    ctx.moveTo(waveX, cy);
    ctx.lineTo(width - 10, cy);
    ctx.stroke();
    ctx.setLineDash([]);

    ctx.beginPath();
    ctx.moveTo(waveX, 16);
    ctx.lineTo(waveX, height - 16);
    ctx.stroke();
  }

  function draw() {
    ctx.clearRect(0, 0, width, height);

    const small = width < 560;
    const cx = small ? width * 0.26 : width * 0.22;
    const cy = height / 2;
    const scale = Math.min(height * 0.3, cx * 0.62);
    const waveX = small ? width * 0.52 : width * 0.44;

    drawAxes(cy, waveX);

    /* Epicycles */
    let x = cx;
    let y = cy;
    terms.forEach(([freq, amp], i) => {
      const r = amp * scale;
      const prevX = x;
      const prevY = y;
      x += r * Math.cos(freq * time);
      y -= r * Math.sin(freq * time);

      ctx.strokeStyle = i === 0 ? "rgba(47, 111, 223, 0.35)" : "rgba(124, 77, 255, 0.22)";
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.arc(prevX, prevY, Math.abs(r), 0, Math.PI * 2);
      ctx.stroke();

      ctx.strokeStyle = colors.accent;
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(prevX, prevY);
      ctx.lineTo(x, y);
      ctx.stroke();
    });

    /* Store the tip height to draw the wave */
    if (playing || trail.length === 0) {
      trail.unshift(y);
      const maxLen = Math.ceil(width - waveX);
      if (trail.length > maxLen) trail.length = maxLen;
    }

    /* Connector from circle tip to the wave */
    ctx.strokeStyle = "rgba(124, 77, 255, 0.5)";
    ctx.setLineDash([3, 4]);
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(waveX, trail[0]);
    ctx.stroke();
    ctx.setLineDash([]);

    /* Wave with a gradient stroke */
    const gradient = ctx.createLinearGradient(waveX, 0, width, 0);
    gradient.addColorStop(0, colors.accent);
    gradient.addColorStop(1, colors.accent2);
    ctx.strokeStyle = gradient;
    ctx.lineWidth = 2.5;
    ctx.lineJoin = "round";
    ctx.beginPath();
    trail.forEach((ty, i) => {
      if (i === 0) ctx.moveTo(waveX, ty);
      else ctx.lineTo(waveX + i, ty);
    });
    ctx.stroke();

    /* Tip dots */
    ctx.fillStyle = colors.accent2;
    ctx.beginPath();
    ctx.arc(x, y, 4, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(waveX, trail[0], 4, 0, Math.PI * 2);
    ctx.fill();
  }

  function loop() {
    if (playing && visible) {
      time += 0.02;
      draw();
    }
    requestAnimationFrame(loop);
  }

  function setPlaying(on) {
    playing = on;
    playBtn.textContent = on ? "❚❚" : "▶";
    playBtn.setAttribute("aria-label", on ? "Pause animation" : "Play animation");
  }

  /* ---- Events ---- */
  slider.addEventListener("input", () => {
    sliderValue.textContent = slider.value;
    terms = WAVES[wave].terms(Number(slider.value));
    trail = [];
    updateFormula();
    if (!playing) draw();
  });

  waveButtons.forEach((btn) => {
    btn.addEventListener("click", () => setWave(btn.dataset.wave));
  });

  playBtn.addEventListener("click", () => setPlaying(!playing));

  window.addEventListener("resize", resize);

  /* Pause drawing while the canvas is off screen */
  if ("IntersectionObserver" in window) {
    new IntersectionObserver((entries) => {
      visible = entries[0].isIntersecting;
    }).observe(canvas);
  }

  readColors();
  setPlaying(playing);
  updateFormula();
  resize();
  draw();
  loop();
})();
