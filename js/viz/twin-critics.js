import { colors as C, mount, fitCanvas, onResize, mono, monoSm } from './canvas.js';

mount('.tc-viz', 'data-tc', (fig, canvas, ctx, out) => {
  var c = 1;            /* uniform noise half-width: eps ~ U[-c, c] */
  var N = 0;
  var sumOne = 0, sumMin = 0;
  var hist = [];        /* running means: {o: oneMean, m: minMean} */
  var q1 = 0, q2 = 0, keep = 0;   /* last draw */

  function biasVal() { return -c / 3; }

  function reset() { N = 0; sumOne = 0; sumMin = 0; hist = []; q1 = q2 = 0; keep = 0; }

  function drawSample() {
    q1 = (Math.random() * 2 - 1) * c;
    q2 = (Math.random() * 2 - 1) * c;
    keep = Math.min(q1, q2);
    N++; sumOne += q1; sumMin += keep;
    if (hist.length < 4000) hist.push({ o: sumOne / N, m: sumMin / N });
  }

  var w = 0, h = 0;
  var padL = 48, padR = 16;

  function resize() {
    h = 384;
    w = fitCanvas(ctx, h);
    draw();
  }

  function clampY(y, lo, hi) { return Math.max(lo, Math.min(hi, y)); }

  function draw() {
    ctx.clearRect(0, 0, w, h);
    drawTop();
    drawBottom();
    updateReadout();
  }

  /* ---------- top panel: one draw, two critics ---------- */
  function drawTop() {
    var x0 = padL, x1 = w - padR;
    var tTop = 24, tBot = 176, tZero = 100, tHalf = 62;
    var vmax = c * 1.08, sc = tHalf / vmax;

    ctx.fillStyle = C.dim; ctx.font = mono; ctx.textAlign = 'left';
    ctx.fillText('one draw', x0, tTop - 6);

    ctx.strokeStyle = C.axis; ctx.lineWidth = 1.2;
    ctx.beginPath(); ctx.moveTo(x0, tZero); ctx.lineTo(x1, tZero); ctx.stroke();
    ctx.fillStyle = C.muted; ctx.textAlign = 'right'; ctx.font = monoSm;
    ctx.fillText('true value 0', x1, tZero - 5);

    if (N === 0) {
      ctx.fillStyle = C.dim; ctx.font = mono; ctx.textAlign = 'center';
      ctx.fillText('press “draw 1” to draw two critic estimates', (x0 + x1) / 2, tZero + 26);
      return;
    }

    var slot = (x1 - x0) / 2;
    var bw = Math.min(slot * 0.34, 54);
    var vals = [q1, q2];
    var labels = ['critic 1', 'critic 2'];
    for (var i = 0; i < 2; i++) {
      var xc = x0 + slot * (i + 0.5);
      var isKept = (vals[i] === keep);
      var topY = clampY(tZero - vals[i] * sc, tTop, tBot);
      ctx.fillStyle = isKept ? 'rgba(212,175,122,0.35)' : 'rgba(173,173,186,0.12)';
      ctx.strokeStyle = isKept ? C.accent : C.muted; ctx.lineWidth = isKept ? 2 : 1.2;
      var by = Math.min(tZero, topY), bh = Math.abs(topY - tZero);
      ctx.fillRect(xc - bw / 2, by, bw, bh);
      ctx.strokeRect(xc - bw / 2, by, bw, bh);
      ctx.fillStyle = isKept ? C.accent : C.dim; ctx.font = mono; ctx.textAlign = 'center';
      ctx.fillText(labels[i] + ' = ' + vals[i].toFixed(2), xc, topY + (vals[i] >= 0 ? -8 : 16));
      ctx.fillStyle = C.dim; ctx.font = monoSm;
      ctx.fillText(labels[i], xc, tBot + 13);
    }
    /* tag the kept (minimum) one */
    var keepX = x0 + slot * ((q1 <= q2 ? 0 : 1) + 0.5);
    ctx.fillStyle = C.accentHi; ctx.font = monoSm; ctx.textAlign = 'center';
    ctx.fillText('↑ SAC keeps the smaller', keepX, tBot + 27);
  }

  /* ---------- bottom panel: running averages ---------- */
  function drawBottom() {
    var x0 = padL, x1 = w - padR;
    var bTop = 226, bBot = 360, bZero = 280, bHalf = 66;
    var vmax = Math.max(c * 0.5, 0.2), sc = bHalf / vmax;

    ctx.fillStyle = C.dim; ctx.font = mono; ctx.textAlign = 'left';
    ctx.fillText('running average over ' + N + ' draws', x0, bTop - 6);

    function yOf(v) { return clampY(bZero - v * sc, bTop, bBot); }

    ctx.strokeStyle = C.axis; ctx.lineWidth = 1.2; ctx.setLineDash([]);
    ctx.beginPath(); ctx.moveTo(x0, bZero); ctx.lineTo(x1, bZero); ctx.stroke();
    ctx.fillStyle = C.muted; ctx.font = monoSm; ctx.textAlign = 'right';
    ctx.fillText('0', x0 - 6, bZero + 3.5);

    /* theoretical -c/3 line */
    var by = yOf(biasVal());
    ctx.strokeStyle = C.accent; ctx.lineWidth = 1.2; ctx.setLineDash([5, 4]);
    ctx.beginPath(); ctx.moveTo(x0, by); ctx.lineTo(x1, by); ctx.stroke();
    ctx.setLineDash([]);
    ctx.fillStyle = C.accent; ctx.textAlign = 'right';
    ctx.fillText('−c/3 = ' + biasVal().toFixed(2), x1, by + 13);

    if (hist.length < 1) {
      ctx.fillStyle = C.dim; ctx.font = mono; ctx.textAlign = 'center';
      ctx.fillText('the two averages build up here', (x0 + x1) / 2, bZero + 26);
      return;
    }

    var L = hist.length;
    var stride = Math.max(1, Math.floor(L / (x1 - x0)));
    function trace(key, color) {
      ctx.strokeStyle = color; ctx.lineWidth = 2; ctx.beginPath();
      var started = false;
      for (var j = 0; j < L; j += stride) {
        var px = x0 + (L > 1 ? (j / (L - 1)) : 0) * (x1 - x0);
        var py = yOf(hist[j][key]);
        if (!started) { ctx.moveTo(px, py); started = true; } else { ctx.lineTo(px, py); }
      }
      var ex = x1, ey = yOf(hist[L - 1][key]);
      ctx.lineTo(ex, ey); ctx.stroke();
      ctx.beginPath(); ctx.arc(ex, ey, 3.5, 0, Math.PI * 2);
      ctx.fillStyle = color; ctx.fill();
    }
    trace('o', C.muted);     /* single critic */
    trace('m', C.accent);    /* min of two */
  }

  function fmt(v) { return (v >= 0 ? '+' : '') + v.toFixed(3); }
  function updateReadout() {
    out.n.textContent = String(N);
    out.one.textContent = N ? fmt(sumOne / N) : '—';
    out.min.textContent = N ? fmt(sumMin / N) : '—';
    out.bias.textContent = biasVal().toFixed(3);
  }

  function syncToggles() {
    fig.querySelectorAll('[data-tc-c]').forEach(function (b) {
      b.classList.toggle('is-on', parseFloat(b.dataset.tcC) === c);
    });
  }
  fig.querySelectorAll('[data-tc-c]').forEach(function (b) {
    b.addEventListener('click', function () { c = parseFloat(b.dataset.tcC); reset(); syncToggles(); draw(); });
  });
  fig.querySelector('[data-tc-draw]').addEventListener('click', function () { drawSample(); draw(); });
  fig.querySelector('[data-tc-run]').addEventListener('click', function () {
    for (var k = 0; k < 1000; k++) drawSample(); draw();
  });
  fig.querySelector('[data-tc-reset]').addEventListener('click', function () { reset(); draw(); });

  onResize(resize);

  syncToggles();
  for (var s = 0; s < 200; s++) drawSample();
  resize();
});
