import { colors as C, mount, fitCanvas, onResize, mono, monoSm } from './canvas.js';

/* four smoothly drifting action-value curves: base + amp*sin(2*pi*f*t + ph) */
const BASE = 5;
const CURVES_MATTER = [
  { a: 1.7, f: 1.0, p: 0.0 },
  { a: 1.4, f: 1.4, p: 1.1 },
  { a: 1.8, f: 0.7, p: 2.3 },
  { a: 1.3, f: 1.7, p: 4.0 }
];
const SAMPLES = 480;
const TAU = Math.PI * 2;

mount('.duelstab-viz', 'data-stab', (fig, canvas, ctx, out) => {
  var reduce = window.matchMedia &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  var ampScale = 1;     /* 1 = actions matter, small = barely matter */
  var cursor = 0;       /* t in [0, 1] */
  var playing = false;
  var rafId = null;

  function qAt(i, t) {
    var cu = CURVES_MATTER[i];
    return BASE + ampScale * cu.a * Math.sin(TAU * cu.f * t + cu.p);
  }
  function allAt(t) {
    var v = [];
    for (var i = 0; i < 4; i++) v.push(qAt(i, t));
    return v;
  }
  function meanOf(v) { return (v[0] + v[1] + v[2] + v[3]) / 4; }
  function argmaxOf(v) {
    var m = -Infinity, mi = 0;
    for (var i = 0; i < v.length; i++) if (v[i] > m) { m = v[i]; mi = i; }
    return mi;
  }
  function flipCount() {
    var prev = -1, flips = 0;
    for (var s = 0; s <= SAMPLES; s++) {
      var am = argmaxOf(allAt(s / SAMPLES));
      if (prev !== -1 && am !== prev) flips++;
      prev = am;
    }
    return flips;
  }

  /* dynamic value axis with a little padding */
  function bounds() {
    var lo = Infinity, hi = -Infinity;
    for (var s = 0; s <= SAMPLES; s++) {
      var v = allAt(s / SAMPLES);
      for (var i = 0; i < 4; i++) { if (v[i] < lo) lo = v[i]; if (v[i] > hi) hi = v[i]; }
    }
    var pad = (hi - lo) * 0.12 + 0.05;
    return { lo: lo - pad, hi: hi + pad };
  }

  var w = 0, h = 0;
  var padL = 44, padR = 92, padT = 30, padB = 30;

  function resize() {
    h = 320;
    w = fitCanvas(ctx, h);
    draw();
  }

  function draw() {
    ctx.clearRect(0, 0, w, h);
    var x0 = padL, x1 = w - padR, yT = padT, yB = h - padB;
    var bd = bounds();
    function xOf(t) { return x0 + t * (x1 - x0); }
    function yOf(v) { return yB - (v - bd.lo) / (bd.hi - bd.lo) * (yB - yT); }

    /* value grid */
    ctx.strokeStyle = C.grid; ctx.lineWidth = 1;
    ctx.fillStyle = C.dim; ctx.font = monoSm; ctx.textAlign = 'right';
    var step = (bd.hi - bd.lo) > 3 ? 1 : 0.5;
    var t0 = Math.ceil(bd.lo / step) * step;
    for (var g = t0; g <= bd.hi; g += step) {
      var gy = yOf(g);
      ctx.beginPath(); ctx.moveTo(x0, gy); ctx.lineTo(x1, gy); ctx.stroke();
      ctx.fillText(g.toFixed(step < 1 ? 1 : 0), x0 - 6, gy + 3.5);
    }
    ctx.fillStyle = C.dim; ctx.font = mono; ctx.textAlign = 'left';
    ctx.fillText('training steps →', x0, yT - 12);

    /* four thin action-value curves */
    for (var i = 0; i < 4; i++) {
      ctx.strokeStyle = 'rgba(173,173,186,0.5)'; ctx.lineWidth = 1; ctx.beginPath();
      for (var s = 0; s <= SAMPLES; s++) {
        var t = s / SAMPLES, px = xOf(t), py = yOf(qAt(i, t));
        if (s === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
      }
      ctx.stroke();
      ctx.fillStyle = C.dim; ctx.font = monoSm; ctx.textAlign = 'left';
      ctx.fillText('a' + (i + 1), x1 + 5, yOf(qAt(i, 1)) + 3.5);
    }

    /* max curve (red, with corners) */
    ctx.strokeStyle = C.err; ctx.lineWidth = 2.2; ctx.beginPath();
    for (var s2 = 0; s2 <= SAMPLES; s2++) {
      var t2 = s2 / SAMPLES, v2 = allAt(t2);
      var mx = Math.max(v2[0], v2[1], v2[2], v2[3]);
      var px2 = xOf(t2), py2 = yOf(mx);
      if (s2 === 0) ctx.moveTo(px2, py2); else ctx.lineTo(px2, py2);
    }
    ctx.stroke();

    /* mean curve (gold, smooth) */
    ctx.strokeStyle = C.accent; ctx.lineWidth = 2.2; ctx.beginPath();
    for (var s3 = 0; s3 <= SAMPLES; s3++) {
      var t3 = s3 / SAMPLES, px3 = xOf(t3), py3 = yOf(meanOf(allAt(t3)));
      if (s3 === 0) ctx.moveTo(px3, py3); else ctx.lineTo(px3, py3);
    }
    ctx.stroke();

    /* end labels for the two value lines */
    ctx.font = monoSm; ctx.textAlign = 'left';
    ctx.fillStyle = C.err; ctx.fillText('max', x1 + 5, yOf(Math.max.apply(null, allAt(1))) - 4);
    ctx.fillStyle = C.accent; ctx.fillText('mean', x1 + 5, yOf(meanOf(allAt(1))) + 12);

    /* cursor */
    var cv = allAt(cursor);
    var cx = xOf(cursor);
    ctx.strokeStyle = C.rule; ctx.lineWidth = 1; ctx.setLineDash([3, 3]);
    ctx.beginPath(); ctx.moveTo(cx, yT); ctx.lineTo(cx, yB); ctx.stroke();
    ctx.setLineDash([]);
    /* dots where the cursor meets each value line */
    var mxv = Math.max(cv[0], cv[1], cv[2], cv[3]);
    var mnv = meanOf(cv);
    ctx.fillStyle = C.err;
    ctx.beginPath(); ctx.arc(cx, yOf(mxv), 4, 0, TAU); ctx.fill();
    ctx.fillStyle = C.accent;
    ctx.beginPath(); ctx.arc(cx, yOf(mnv), 4, 0, TAU); ctx.fill();

    updateReadout(cv);
  }

  function updateReadout(cv) {
    cv = cv || allAt(cursor);
    out.top.textContent = 'a' + (argmaxOf(cv) + 1);
    out.flips.textContent = String(flipCount());
    out.vmean.textContent = meanOf(cv).toFixed(2);
    out.vmax.textContent = Math.max(cv[0], cv[1], cv[2], cv[3]).toFixed(2);
  }

  /* ---------- playback ---------- */
  function tick() {
    if (!playing) return;
    cursor += 0.0016;
    if (cursor > 1) cursor = 0;
    draw();
    rafId = requestAnimationFrame(tick);
  }
  function setPlaying(on) {
    playing = on;
    var btn = fig.querySelector('[data-stab-play]');
    if (btn) { btn.textContent = on ? 'pause' : 'play'; btn.classList.toggle('is-on', on); }
    if (on) { rafId = requestAnimationFrame(tick); }
    else if (rafId) { cancelAnimationFrame(rafId); rafId = null; }
  }

  fig.querySelector('[data-stab-play]').addEventListener('click', function () {
    setPlaying(!playing);
  });
  fig.querySelector('[data-stab-reset]').addEventListener('click', function () {
    setPlaying(false); cursor = 0; draw();
  });
  fig.querySelectorAll('[data-stab-preset]').forEach(function (b) {
    b.addEventListener('click', function () {
      ampScale = b.dataset.stabPreset === 'barely' ? 0.16 : 1;
      fig.querySelectorAll('[data-stab-preset]').forEach(function (o) {
        o.classList.toggle('is-on', o === b);
      });
      draw();
    });
  });

  /* scrub by dragging on the canvas */
  var scrubbing = false;
  function scrub(ev) {
    var rect = canvas.getBoundingClientRect();
    var px = (ev.touches ? ev.touches[0].clientX : ev.clientX) - rect.left;
    cursor = Math.max(0, Math.min(1, (px - padL) / (rect.width - padL - padR)));
    draw();
  }
  canvas.addEventListener('mousedown', function (e) { setPlaying(false); scrubbing = true; scrub(e); });
  window.addEventListener('mousemove', function (e) { if (scrubbing) scrub(e); });
  window.addEventListener('mouseup', function () { scrubbing = false; });
  canvas.addEventListener('touchstart', function (e) { setPlaying(false); scrubbing = true; scrub(e); e.preventDefault(); }, { passive: false });
  canvas.addEventListener('touchmove', function (e) { if (scrubbing) { scrub(e); e.preventDefault(); } }, { passive: false });
  window.addEventListener('touchend', function () { scrubbing = false; });

  onResize(resize);

  /* default to the "actions matter" preset toggle lit */
  var firstPreset = fig.querySelector('[data-stab-preset="matters"]');
  if (firstPreset) firstPreset.classList.add('is-on');
  resize();
  if (!reduce) setPlaying(true);
});
