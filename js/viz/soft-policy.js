import { colors as C, mount, fitCanvas, onResize, mono, monoSm } from './canvas.js';

const A0 = -1.2, A1 = 1.2;     /* action range */
const G = 320;                 /* integration grid points */
const DA = (A1 - A0) / (G - 1);

/* Fixed value landscape: tall best peak right, shorter worse peak left. */
function Qof(a) {
  var best  = 1.00 * Math.exp(-((a - 0.55) * (a - 0.55)) / (2 * 0.15 * 0.15));
  var worse = 0.78 * Math.exp(-((a + 0.55) * (a + 0.55)) / (2 * 0.18 * 0.18));
  return best + worse;
}

mount('.sp-viz', 'data-sp', (fig, canvas, ctx, out) => {
  var alpha = 0.3;

  /* precompute the grid of Q values, its global argmax and the valley */
  var grid = [], Qg = [], qMax = -Infinity, qArg = 0;
  for (var i = 0; i < G; i++) {
    var a = A0 + i * DA;
    var q = Qof(a);
    grid.push(a); Qg.push(q);
    if (q > qMax) { qMax = q; qArg = i; }
  }
  var bestAction = grid[qArg];
  /* basin split: the valley (lowest Q) between the two peaks, near a = 0 */
  var valI = 0, valMin = Infinity;
  for (var k = 0; k < G; k++) {
    if (grid[k] > -0.35 && grid[k] < 0.35 && Qg[k] < valMin) { valMin = Qg[k]; valI = k; }
  }

  /* the soft policy pi(a) ∝ exp(Q/alpha), plus entropy, soft value, masses */
  function policy() {
    var w = [], wsum = 0;
    for (var i = 0; i < G; i++) {
      var e = Math.exp((Qg[i] - qMax) / alpha);   /* shifted for stability */
      w.push(e); wsum += e;
    }
    var pi = [], H = 0, pL = 0, pR = 0, piMax = 0;
    for (var j = 0; j < G; j++) {
      var p = w[j] / wsum;            /* probability mass in this cell */
      pi.push(p);
      if (p > piMax) piMax = p;
      var dens = p / DA;              /* probability density */
      if (dens > 1e-12) H -= p * Math.log(dens);
      if (j <= valI) pL += p; else pR += p;
    }
    /* soft value V = alpha * log integral exp(Q/alpha) da, log-sum-exp form */
    var V = qMax + alpha * Math.log(wsum * DA);
    return { pi: pi, H: H, V: V, pL: pL, pR: pR, piMax: piMax };
  }

  var w = 0, h = 0;
  var padL = 16, padR = 16, padT = 26, padB = 30;

  function resize() {
    h = 300;
    w = fitCanvas(ctx, h);
    draw();
  }

  function xOf(a) { return padL + (a - A0) / (A1 - A0) * (w - padL - padR); }

  function draw() {
    ctx.clearRect(0, 0, w, h);
    var x0 = padL, x1 = w - padR, yTop = padT, yBot = h - padB;
    var P = policy();

    /* baseline */
    ctx.strokeStyle = C.axis; ctx.lineWidth = 1.2;
    ctx.beginPath(); ctx.moveTo(x0, yBot); ctx.lineTo(x1, yBot); ctx.stroke();

    /* Q landscape, scaled so its max sits near the top */
    var qScale = (yBot - yTop) / (qMax * 1.12);
    ctx.strokeStyle = C.dim; ctx.lineWidth = 1.6;
    ctx.beginPath();
    for (var i = 0; i < G; i++) {
      var px = xOf(grid[i]), py = yBot - Qg[i] * qScale;
      if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
    }
    ctx.stroke();
    ctx.fillStyle = C.dim; ctx.font = monoSm; ctx.textAlign = 'left';
    ctx.fillText('Q(a)', xOf(grid[Math.round(G * 0.5)]) + 4, yBot - qMax * qScale - 4);

    /* dashed line at the greedy (argmax) action */
    ctx.strokeStyle = C.accentHi; ctx.lineWidth = 1; ctx.setLineDash([4, 4]);
    ctx.beginPath(); ctx.moveTo(xOf(bestAction), yTop - 4); ctx.lineTo(xOf(bestAction), yBot); ctx.stroke();
    ctx.setLineDash([]);
    ctx.fillStyle = C.accentHi; ctx.textAlign = 'center';
    ctx.fillText('greedy a*', xOf(bestAction), yTop - 8);

    /* the soft policy density, filled */
    var pScale = (yBot - yTop) / (P.piMax * 1.15);
    ctx.beginPath();
    ctx.moveTo(x0, yBot);
    for (var j = 0; j < G; j++) {
      ctx.lineTo(xOf(grid[j]), yBot - P.pi[j] * pScale);
    }
    ctx.lineTo(x1, yBot);
    ctx.closePath();
    ctx.fillStyle = 'rgba(212,175,122,0.22)';
    ctx.fill();
    ctx.strokeStyle = C.accent; ctx.lineWidth = 2;
    ctx.beginPath();
    for (var m = 0; m < G; m++) {
      var qx = xOf(grid[m]), qy = yBot - P.pi[m] * pScale;
      if (m === 0) ctx.moveTo(qx, qy); else ctx.lineTo(qx, qy);
    }
    ctx.stroke();
    ctx.fillStyle = C.accent; ctx.font = mono; ctx.textAlign = 'left';
    ctx.fillText('π(a) ∝ exp(Q/α)', x0 + 4, yTop + 6);

    /* basin divider and labels */
    ctx.strokeStyle = C.rule; ctx.lineWidth = 1; ctx.setLineDash([2, 3]);
    ctx.beginPath(); ctx.moveTo(xOf(grid[valI]), yTop); ctx.lineTo(xOf(grid[valI]), yBot); ctx.stroke();
    ctx.setLineDash([]);
    ctx.fillStyle = C.blue; ctx.font = monoSm; ctx.textAlign = 'center';
    ctx.fillText('worse', xOf(-0.55), yBot + 16);
    ctx.fillStyle = C.accent;
    ctx.fillText('best', xOf(0.55), yBot + 16);

    updateReadout(P);
  }

  function updateReadout(P) {
    out.a.textContent = alpha.toFixed(2);
    out.h.textContent = (P.H >= 0 ? '+' : '') + P.H.toFixed(2) + ' nats';
    out.v.textContent = P.V.toFixed(3);
    out.pr.textContent = (P.pR * 100).toFixed(1) + '%';
    out.pl.textContent = (P.pL * 100).toFixed(1) + '%';
  }

  function syncToggles() {
    fig.querySelectorAll('[data-sp-a]').forEach(function (b) {
      b.classList.toggle('is-on', parseFloat(b.dataset.spA) === alpha);
    });
  }
  fig.querySelectorAll('[data-sp-a]').forEach(function (b) {
    b.addEventListener('click', function () {
      alpha = parseFloat(b.dataset.spA); syncToggles(); draw();
    });
  });

  onResize(resize);

  syncToggles();
  resize();
});
