import { colors as C, mount, fitCanvas, onResize, mono, monoSm } from './canvas.js';

const LO = 0, HI = 8;   /* value axis */

mount('.duel-viz', 'data-duel', (fig, canvas, ctx, out) => {
  var Q = [2, 6, 3, 7];
  var V = mean(Q);

  function mean(arr) { var s = 0; for (var i = 0; i < arr.length; i++) s += arr[i]; return s / arr.length; }
  function maxOf(arr) { var m = -Infinity; for (var i = 0; i < arr.length; i++) if (arr[i] > m) m = arr[i]; return m; }
  function clamp(x, lo, hi) { return Math.max(lo, Math.min(hi, x)); }

  function setPreset(name) {
    if (name === 'matters') Q = [2, 6, 3, 7];
    else if (name === 'barely') Q = [4.0, 4.3, 3.8, 4.1];
    else {
      Q = [];
      for (var i = 0; i < 4; i++) Q.push(Math.round((1 + Math.random() * 6) * 10) / 10);
    }
    V = mean(Q);
  }

  var w = 0, h = 0;
  var padL = 52, padR = 132, padT = 38, padB = 34;

  function resize() {
    h = 340;
    w = fitCanvas(ctx, h);
    draw();
  }

  function plotTop() { return padT; }
  function plotBot() { return h - padB; }
  function yOf(v) {
    return plotBot() - (v - LO) / (HI - LO) * (plotBot() - plotTop());
  }
  function vOf(y) {
    return LO + (plotBot() - y) / (plotBot() - plotTop()) * (HI - LO);
  }

  function draw() {
    ctx.clearRect(0, 0, w, h);
    var x0 = padL, x1 = w - padR;
    var meanQ = mean(Q), maxQ = maxOf(Q);

    /* axis ticks */
    ctx.strokeStyle = C.grid; ctx.lineWidth = 1;
    ctx.fillStyle = C.dim; ctx.font = monoSm; ctx.textAlign = 'right';
    for (var t = LO; t <= HI; t += 2) {
      var ty = yOf(t);
      ctx.beginPath(); ctx.moveTo(x0, ty); ctx.lineTo(x1, ty); ctx.stroke();
      ctx.fillText(t.toFixed(0), x0 - 6, ty + 3.5);
    }

    var balanced = Math.abs(V - meanQ) < 0.06;
    ctx.font = mono; ctx.textAlign = 'left';
    ctx.fillStyle = balanced ? C.accentHi : C.dim;
    ctx.fillText(balanced ? 'advantages sum to zero' : 'drag the waterline', x0, plotTop() - 12);

    var n = Q.length;
    var slot = (x1 - x0) / n;
    var bw = Math.min(slot * 0.5, 58);

    /* the Q bars (fixed) */
    for (var i = 0; i < n; i++) {
      var xc = x0 + slot * (i + 0.5);
      var topY = yOf(Q[i]), baseY = yOf(LO);
      ctx.fillStyle = 'rgba(212,175,122,0.10)';
      ctx.strokeStyle = 'rgba(212,175,122,0.55)'; ctx.lineWidth = 1.4;
      ctx.fillRect(xc - bw / 2, topY, bw, baseY - topY);
      ctx.strokeRect(xc - bw / 2, topY, bw, baseY - topY);
      ctx.fillStyle = C.muted; ctx.font = monoSm; ctx.textAlign = 'center';
      ctx.fillText('Q ' + Q[i].toFixed(1), xc, topY - 6);
      ctx.fillStyle = C.dim;
      ctx.fillText('a' + (i + 1), xc, baseY + 14);
    }

    /* advantage segments: gap between bar top and waterline */
    var wy = yOf(V);
    for (var j = 0; j < n; j++) {
      var xcj = x0 + slot * (j + 0.5);
      var a = Q[j] - V;
      var qy = yOf(Q[j]);
      var col = a >= 0 ? C.accent : C.err;
      var segTop = Math.min(qy, wy), segH = Math.abs(qy - wy);
      ctx.fillStyle = a >= 0 ? 'rgba(212,175,122,0.38)' : 'rgba(224,138,122,0.34)';
      ctx.fillRect(xcj - bw / 2, segTop, bw, segH);
      ctx.fillStyle = col; ctx.font = monoSm; ctx.textAlign = 'left';
      var ly = (qy + wy) / 2 + 3.5;
      ctx.fillText('A ' + (a >= 0 ? '+' : '') + a.toFixed(1), xcj + bw / 2 + 4, ly);
    }

    /* reference lines: mean(Q) and max(Q) */
    function refLine(val, color, label, above) {
      var ry = yOf(val);
      ctx.strokeStyle = color; ctx.lineWidth = 1.1; ctx.setLineDash([5, 4]);
      ctx.beginPath(); ctx.moveTo(x0, ry); ctx.lineTo(x1, ry); ctx.stroke();
      ctx.setLineDash([]);
      ctx.fillStyle = color; ctx.font = monoSm; ctx.textAlign = 'left';
      ctx.fillText(label, x1 + 6, ry + (above ? -3 : 11));
    }
    refLine(maxQ, C.dim, 'max(Q): max variant', true);
    refLine(meanQ, C.accentHi, 'mean(Q): dueling', false);

    /* the draggable waterline */
    ctx.strokeStyle = C.accentHi; ctx.lineWidth = 2.4;
    ctx.beginPath(); ctx.moveTo(x0, wy); ctx.lineTo(x1, wy); ctx.stroke();
    /* a grab handle on the right edge */
    ctx.fillStyle = C.accentHi;
    ctx.beginPath(); ctx.arc(x1, wy, 5, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = C.fg; ctx.font = mono; ctx.textAlign = 'left';
    ctx.fillText('V = ' + V.toFixed(2), x1 + 6, wy - 14);

    updateReadout();
  }

  function fmt(v) { return (v >= 0 ? '+' : '') + v.toFixed(2); }
  function updateReadout() {
    var A = Q.map(function (q) { return q - V; });
    out.v.textContent = V.toFixed(2);
    out.meanA.textContent = fmt(mean(A));
    out.maxA.textContent = fmt(maxOf(A));
    out.sumA.textContent = fmt(A.reduce(function (s, x) { return s + x; }, 0));
  }

  /* ---------- dragging the waterline ---------- */
  var dragging = false;
  function pointerVal(ev) {
    var rect = canvas.getBoundingClientRect();
    var py = (ev.touches ? ev.touches[0].clientY : ev.clientY) - rect.top;
    return clamp(vOf(py), LO, HI);
  }
  function startDrag(ev) { dragging = true; V = pointerVal(ev); draw(); ev.preventDefault(); }
  function moveDrag(ev) { if (!dragging) return; V = pointerVal(ev); draw(); ev.preventDefault(); }
  function endDrag() { dragging = false; }
  canvas.addEventListener('mousedown', startDrag);
  window.addEventListener('mousemove', moveDrag);
  window.addEventListener('mouseup', endDrag);
  canvas.addEventListener('touchstart', startDrag, { passive: false });
  canvas.addEventListener('touchmove', moveDrag, { passive: false });
  window.addEventListener('touchend', endDrag);

  /* ---------- controls ---------- */
  fig.querySelectorAll('[data-duel-preset]').forEach(function (b) {
    b.addEventListener('click', function () { setPreset(b.dataset.duelPreset); draw(); });
  });
  fig.querySelectorAll('[data-duel-snap]').forEach(function (b) {
    b.addEventListener('click', function () {
      V = b.dataset.duelSnap === 'mean' ? mean(Q) : maxOf(Q);
      draw();
    });
  });

  onResize(resize);

  resize();
});
