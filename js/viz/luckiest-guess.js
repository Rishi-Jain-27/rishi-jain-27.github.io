import { colors as C, mount, fitCanvas, onResize, mono, monoSm } from './canvas.js';

const TRUE = 10;   /* the number everyone is guessing */

mount('.luck-viz', 'data-luck', (fig, canvas, ctx, out) => {
  var n = 4;        /* number of guessers */
  var c = 2;        /* wobble half-width: each guess = TRUE + U[-c, c] */
  var N = 0;        /* rounds played */
  var sumMax = 0;
  var hist = [];    /* running mean of the biggest guess */
  var guesses = [], biggest = 0;   /* last round */

  function bias() { return c * (n - 1) / (n + 1); }

  function reset() { N = 0; sumMax = 0; hist = []; guesses = []; biggest = 0; }

  function playRound() {
    var best = -Infinity, bi = 0;
    guesses = [];
    for (var i = 0; i < n; i++) {
      var g = TRUE + (Math.random() * 2 - 1) * c;
      guesses.push(g);
      if (g > best) { best = g; bi = i; }
    }
    biggest = bi;
    N++; sumMax += best;
    if (hist.length < 4000) hist.push(sumMax / N);
  }

  var w = 0, h = 0;
  var padL = 52, padR = 16;

  function resize() {
    h = 376;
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

  /* ---------- top panel: one round ---------- */
  function drawTop() {
    var x0 = padL, x1 = w - padR;
    var tTop = 22, tBot = 172, tTrue = 100, tHalf = 64;
    var vmax = c * 1.08;
    var sc = tHalf / vmax;

    ctx.fillStyle = C.dim; ctx.font = mono; ctx.textAlign = 'left';
    ctx.fillText('one round', x0, tTop - 4);

    /* true-value line */
    ctx.strokeStyle = C.axis; ctx.lineWidth = 1.2;
    ctx.beginPath(); ctx.moveTo(x0, tTrue); ctx.lineTo(x1, tTrue); ctx.stroke();
    ctx.fillStyle = C.muted; ctx.textAlign = 'right'; ctx.font = monoSm;
    ctx.fillText('true number = 10', x1, tTrue - 5);

    if (!guesses.length) {
      ctx.fillStyle = C.dim; ctx.font = mono; ctx.textAlign = 'center';
      ctx.fillText('press “guess once” to play a round', (x0 + x1) / 2, tTrue + 26);
      return;
    }

    var slot = (x1 - x0) / n;
    var bw = Math.min(slot * 0.42, 42);
    for (var i = 0; i < n; i++) {
      var xc = x0 + slot * (i + 0.5);
      var isMax = (i === biggest);
      var dev = guesses[i] - TRUE;
      var topY = clampY(tTrue - dev * sc, tTop, tBot);
      ctx.fillStyle = isMax ? 'rgba(235,201,153,0.34)' : 'rgba(212,175,122,0.12)';
      ctx.strokeStyle = isMax ? C.accentHi : C.accent; ctx.lineWidth = isMax ? 2 : 1.2;
      var by = Math.min(tTrue, topY), bh = Math.abs(topY - tTrue);
      ctx.fillRect(xc - bw / 2, by, bw, bh);
      ctx.strokeRect(xc - bw / 2, by, bw, bh);
      /* the guessed number above each bar */
      ctx.fillStyle = isMax ? C.accentHi : C.dim; ctx.font = monoSm; ctx.textAlign = 'center';
      ctx.fillText(guesses[i].toFixed(1), xc, (dev >= 0 ? by - 5 : by + bh + 12));
      ctx.fillStyle = C.dim;
      ctx.fillText('#' + (i + 1), xc, tBot + 14);
    }

    /* mark the kept (biggest) guess */
    var mx = x0 + slot * (biggest + 0.5);
    var keepY = clampY(tTrue - (guesses[biggest] - TRUE) * sc, tTop, tBot);
    ctx.strokeStyle = C.accentHi; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(mx - bw / 2 - 6, keepY); ctx.lineTo(mx + bw / 2 + 6, keepY); ctx.stroke();
    ctx.fillStyle = C.accentHi; ctx.font = mono; ctx.textAlign = 'left';
    ctx.fillText('we keep ' + guesses[biggest].toFixed(2), Math.min(mx + bw / 2 + 10, x1 - 96), keepY - 6);
  }

  /* ---------- bottom panel: running average ---------- */
  function drawBottom() {
    var x0 = padL, x1 = w - padR;
    var bTop = 222, bBot = 356, bTrue = 318, bHigh = 240;
    /* axis spans from the true value up to a touch above the bias */
    var span = Math.max(bias() * 1.25, 0.4);
    function yOf(v) {  /* v measured as overshoot above TRUE */
      return clampY(bTrue - (v / span) * (bTrue - bHigh), bTop, bBot);
    }

    ctx.fillStyle = C.dim; ctx.font = mono; ctx.textAlign = 'left';
    ctx.fillText('running average of the biggest guess, over ' + N + ' rounds', x0, bTop - 6);

    /* true-value line */
    ctx.strokeStyle = C.axis; ctx.lineWidth = 1.2; ctx.setLineDash([]);
    ctx.beginPath(); ctx.moveTo(x0, bTrue); ctx.lineTo(x1, bTrue); ctx.stroke();
    ctx.fillStyle = C.muted; ctx.font = monoSm; ctx.textAlign = 'right';
    ctx.fillText('10', x0 - 6, bTrue + 3.5);

    /* bias line */
    var by = yOf(bias());
    ctx.strokeStyle = C.err; ctx.lineWidth = 1.2; ctx.setLineDash([5, 4]);
    ctx.beginPath(); ctx.moveTo(x0, by); ctx.lineTo(x1, by); ctx.stroke();
    ctx.setLineDash([]);
    ctx.fillStyle = C.err; ctx.textAlign = 'right';
    ctx.fillText('settles at 10 + ' + bias().toFixed(2), x1, by - 5);

    if (hist.length < 1) {
      ctx.fillStyle = C.dim; ctx.font = mono; ctx.textAlign = 'center';
      ctx.fillText('the average builds up here', (x0 + x1) / 2, bTrue - 26);
      return;
    }

    var L = hist.length;
    var stride = Math.max(1, Math.floor(L / (x1 - x0)));
    ctx.strokeStyle = C.accent; ctx.lineWidth = 2; ctx.beginPath();
    var started = false;
    for (var j = 0; j < L; j += stride) {
      var px = x0 + (L > 1 ? (j / (L - 1)) : 0) * (x1 - x0);
      var py = yOf(hist[j] - TRUE);
      if (!started) { ctx.moveTo(px, py); started = true; } else { ctx.lineTo(px, py); }
    }
    var ex = x1, ey = yOf(hist[L - 1] - TRUE);
    ctx.lineTo(ex, ey); ctx.stroke();
    ctx.beginPath(); ctx.arc(ex, ey, 3.5, 0, Math.PI * 2);
    ctx.fillStyle = C.accent; ctx.fill();
  }

  function updateReadout() {
    out.n.textContent = String(N);
    out.avg.textContent = N ? (sumMax / N).toFixed(3) : '—';
    out.bias.textContent = N ? ('+' + (sumMax / N - TRUE).toFixed(3)) : '—';
  }

  /* ---------- controls ---------- */
  function syncToggles() {
    fig.querySelectorAll('[data-luck-n]').forEach(function (b) {
      b.classList.toggle('is-on', parseInt(b.dataset.luckN, 10) === n);
    });
    fig.querySelectorAll('[data-luck-c]').forEach(function (b) {
      b.classList.toggle('is-on', parseFloat(b.dataset.luckC) === c);
    });
  }
  fig.querySelectorAll('[data-luck-n]').forEach(function (b) {
    b.addEventListener('click', function () {
      n = parseInt(b.dataset.luckN, 10); reset(); syncToggles(); draw();
    });
  });
  fig.querySelectorAll('[data-luck-c]').forEach(function (b) {
    b.addEventListener('click', function () {
      c = parseFloat(b.dataset.luckC); reset(); syncToggles(); draw();
    });
  });
  fig.querySelector('[data-luck-draw]').addEventListener('click', function () { playRound(); draw(); });
  fig.querySelector('[data-luck-run]').addEventListener('click', function () {
    for (var k = 0; k < 1000; k++) playRound();
    draw();
  });
  fig.querySelector('[data-luck-reset]').addEventListener('click', function () { reset(); draw(); });

  onResize(resize);

  syncToggles();
  for (var s = 0; s < 200; s++) playRound();   /* a warm start so panels aren't empty */
  playRound();
  resize();
});
