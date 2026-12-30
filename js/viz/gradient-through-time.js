import { colors as C, mount, fitCanvas, onResize, mono } from './canvas.js';

const FLOOR = 1.2e-38;           /* smallest normal float32 */
const GMIN = 0.2, GMAX = 1.6;    /* knob travel for gamma */

mount('.gtt-viz', 'data-gtt', (fig, canvas, ctx, out) => {
  var gamma = 0.45;            /* per-step Jacobian factor */
  var T = 50;                  /* sequence length / unrolled depth */

  var w = 0, h = 0;
  var padL = 52, padR = 18, padTop = 56, padBot = 34;
  var trackY = 30, trackX0 = 0, trackX1 = 0;

  function resize() {
    h = 320;
    w = fitCanvas(ctx, h);
    trackX0 = padL; trackX1 = w - padR;
    draw();
  }

  /* log10 axis: top is 10^TOP, bottom is the float32 floor */
  function topExp() { return Math.max(2, Math.ceil(T * Math.log10(GMAX)) + 1); }
  function botExp() { return Math.floor(Math.log10(FLOOR)); }   /* -38 */

  function yOfExp(e) {
    var t = topExp(), b = botExp();
    return padTop + (t - e) / (t - b) * (h - padTop - padBot);
  }
  function xOfStep(n) {
    return padL + (n / T) * (w - padL - padR);
  }
  function gammaToKnobX(g) {
    return trackX0 + (g - GMIN) / (GMAX - GMIN) * (trackX1 - trackX0);
  }
  function knobXToGamma(px) {
    var g = GMIN + (px - trackX0) / (trackX1 - trackX0) * (GMAX - GMIN);
    return Math.max(GMIN, Math.min(GMAX, Math.round(g * 100) / 100));
  }

  function draw() {
    ctx.clearRect(0, 0, w, h);
    var t = topExp(), b = botExp();

    /* horizontal gridlines every few decades + labels */
    ctx.font = mono;
    ctx.textAlign = 'right';
    for (var e = t; e >= b; e -= (t - b > 24 ? 6 : 3)) {
      var gy = yOfExp(e);
      ctx.strokeStyle = (e === 0) ? C.axis : C.grid;
      ctx.lineWidth = (e === 0) ? 1.4 : 1;
      ctx.beginPath(); ctx.moveTo(padL, gy); ctx.lineTo(w - padR, gy); ctx.stroke();
      ctx.fillStyle = (e === 0) ? C.muted : C.dim;
      ctx.fillText(e === 0 ? '1' : '1e' + e, padL - 6, gy + 3.5);
    }

    /* float32 underflow floor */
    var fy = yOfExp(b);
    ctx.strokeStyle = C.err; ctx.lineWidth = 1.4; ctx.setLineDash([5, 4]);
    ctx.beginPath(); ctx.moveTo(padL, fy); ctx.lineTo(w - padR, fy); ctx.stroke();
    ctx.setLineDash([]);
    ctx.fillStyle = C.err; ctx.textAlign = 'left';
    ctx.fillText('float32 floor', padL + 4, fy - 5);

    /* the gamma^n curve, clamped at the floor */
    var lg = Math.log10(gamma);
    ctx.beginPath();
    var started = false, underAt = -1;
    for (var n = 0; n <= T; n++) {
      var exp = n * lg;                 /* log10(gamma^n) */
      var clamped = Math.max(exp, b);
      var px = xOfStep(n), py = yOfExp(clamped);
      if (!started) { ctx.moveTo(px, py); started = true; } else { ctx.lineTo(px, py); }
      if (underAt < 0 && exp < b) underAt = n;
    }
    var explodes = gamma > 1.0000001, vanishes = gamma < 0.9999999;
    var line = explodes ? C.errHi : (vanishes ? C.accent : C.accentHi);
    ctx.strokeStyle = line; ctx.lineWidth = 2.4; ctx.stroke();

    /* shade the region that underflowed to zero */
    if (underAt >= 0) {
      var ux = xOfStep(underAt);
      ctx.fillStyle = 'rgba(224,138,122,0.12)';
      ctx.fillRect(ux, padTop, (w - padR) - ux, h - padTop - padBot);
      ctx.strokeStyle = 'rgba(224,138,122,0.5)'; ctx.lineWidth = 1; ctx.setLineDash([3, 3]);
      ctx.beginPath(); ctx.moveTo(ux, padTop); ctx.lineTo(ux, h - padBot); ctx.stroke();
      ctx.setLineDash([]);
      ctx.fillStyle = C.err; ctx.textAlign = 'center'; ctx.font = mono;
      ctx.fillText('gradient = 0 past step ' + underAt, Math.min(ux + 88, w - padR - 4), padTop + 14);
    }

    /* endpoint marker */
    var endExp = Math.max(T * lg, b);
    ctx.beginPath(); ctx.arc(xOfStep(T), yOfExp(endExp), 4.5, 0, Math.PI * 2);
    ctx.fillStyle = line; ctx.fill();

    /* x-axis labels */
    ctx.fillStyle = C.dim; ctx.font = mono; ctx.textAlign = 'center';
    ctx.fillText('0', padL, h - padBot + 16);
    ctx.fillText(T + ' steps back', (padL + w - padR) / 2, h - padBot + 16);
    ctx.textAlign = 'right';
    ctx.fillText(String(T), w - padR, h - padBot + 16);

    /* the gamma knob track at the top */
    ctx.strokeStyle = C.rule; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(trackX0, trackY); ctx.lineTo(trackX1, trackY); ctx.stroke();
    /* gamma = 1 marker on the track */
    var oneX = gammaToKnobX(1.0);
    ctx.strokeStyle = C.axis; ctx.lineWidth = 1;
    ctx.beginPath(); ctx.moveTo(oneX, trackY - 7); ctx.lineTo(oneX, trackY + 7); ctx.stroke();
    ctx.fillStyle = C.dim; ctx.font = '10px ui-monospace, SFMono-Regular, Menlo, monospace';
    ctx.textAlign = 'center'; ctx.fillText('1', oneX, trackY - 11);
    /* knob */
    var kx = gammaToKnobX(gamma);
    ctx.beginPath(); ctx.arc(kx, trackY, 8, 0, Math.PI * 2);
    ctx.fillStyle = line; ctx.fill();
    ctx.strokeStyle = '#1e1f2a'; ctx.lineWidth = 2; ctx.stroke();
    ctx.fillStyle = C.fg; ctx.font = mono; ctx.textAlign = 'center';
    ctx.fillText('γ = ' + gamma.toFixed(2), kx, trackY - 13);

    updateReadout(explodes, vanishes);
  }

  function updateReadout(explodes, vanishes) {
    var boundExp = T * Math.log10(gamma);
    var boundStr;
    if (boundExp < -300) boundStr = '~0 (underflow)';
    else if (boundExp > 12) boundStr = Math.pow(10, boundExp).toExponential(1);
    else boundStr = Math.pow(gamma, T).toPrecision(3);
    out.gamma.textContent = gamma.toFixed(2);
    out.steps.textContent = String(T);
    out.bound.textContent = boundStr;
    out.verdict.textContent = explodes ? 'exploding' : (vanishes ? 'vanishing' : 'stable');
  }

  /* drag the knob (grab anywhere along the track row) */
  var drag = false;
  function px(e) { var r = canvas.getBoundingClientRect(); return e.clientX - r.left; }
  function py(e) { var r = canvas.getBoundingClientRect(); return e.clientY - r.top; }
  canvas.addEventListener('pointerdown', function (e) {
    var x = px(e), y = py(e);
    if (Math.abs(y - trackY) <= 20 || Math.abs(x - gammaToKnobX(gamma)) <= 16) {
      drag = true; gamma = knobXToGamma(x); canvas.setPointerCapture(e.pointerId);
      e.preventDefault(); draw();
    }
  });
  canvas.addEventListener('pointermove', function (e) {
    if (!drag) return; gamma = knobXToGamma(px(e)); draw();
  });
  function end(e) { if (drag) { try { canvas.releasePointerCapture(e.pointerId); } catch (x) {} drag = false; } }
  canvas.addEventListener('pointerup', end);
  canvas.addEventListener('pointercancel', end);

  /* preset + step buttons */
  fig.querySelectorAll('[data-gtt-preset]').forEach(function (btn) {
    btn.addEventListener('click', function () {
      gamma = parseFloat(btn.dataset.gttPreset); draw();
    });
  });
  fig.querySelectorAll('[data-gtt-steps]').forEach(function (btn) {
    btn.addEventListener('click', function () {
      T = parseInt(btn.dataset.gttSteps, 10);
      syncSteps(); resize();
    });
  });
  function syncSteps() {
    fig.querySelectorAll('[data-gtt-steps]').forEach(function (btn) {
      btn.classList.toggle('is-on', parseInt(btn.dataset.gttSteps, 10) === T);
    });
  }

  onResize(resize);

  syncSteps();
  resize();
});
