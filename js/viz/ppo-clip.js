import { colors as C, mount, fitCanvas, onResize, mono, monoSm } from './canvas.js';

const R0 = 0.4, R1 = 1.8;      /* ratio range on the x-axis */
const G = 280;                 /* sample points along the curve */

function clamp(x, lo, hi) { return x < lo ? lo : (x > hi ? hi : x); }

mount('.pc-viz', 'data-pc', (fig, canvas, ctx, out) => {
  var sign = 1;     /* sign of the advantage, magnitude fixed at 1 */
  var eps = 0.2;

  var w = 0, h = 0;
  var padL = 16, padR = 16, padT = 22, padB = 30;

  function resize() {
    h = 300;
    w = fitCanvas(ctx, h);
    draw();
  }

  /* objective value range is [-(1+eps_max), +(1+eps_max)] worth of room;
     fix the y-window so flipping the sign keeps the same scale */
  var YMAX = R1;   /* the largest |r*A| we ever draw, at r = R1, |A| = 1 */

  function xOf(r) { return padL + (r - R0) / (R1 - R0) * (w - padL - padR); }
  function yOf(v) {
    var yTop = padT, yBot = h - padB;
    var mid = (yTop + yBot) / 2;
    return mid - (v / YMAX) * ((yBot - yTop) / 2);
  }

  function draw() {
    ctx.clearRect(0, 0, w, h);
    var x0 = padL, x1 = w - padR, yTop = padT, yBot = h - padB;
    var A = sign;
    var lo = 1 - eps, hi = 1 + eps;

    /* shaded trust region [1-eps, 1+eps] */
    ctx.fillStyle = 'rgba(212,175,122,0.08)';
    ctx.fillRect(xOf(lo), yTop, xOf(hi) - xOf(lo), yBot - yTop);

    /* zero axis */
    ctx.strokeStyle = C.axis; ctx.lineWidth = 1.2;
    ctx.beginPath(); ctx.moveTo(x0, yOf(0)); ctx.lineTo(x1, yOf(0)); ctx.stroke();

    /* vertical line at r = 1 (new policy equals old) */
    ctx.strokeStyle = C.rule; ctx.lineWidth = 1; ctx.setLineDash([2, 3]);
    ctx.beginPath(); ctx.moveTo(xOf(1), yTop); ctx.lineTo(xOf(1), yBot); ctx.stroke();
    ctx.setLineDash([]);
    ctx.fillStyle = C.dim; ctx.font = monoSm; ctx.textAlign = 'center';
    ctx.fillText('r = 1', xOf(1), yBot + 16);

    /* clip-band edges */
    ctx.fillStyle = C.accent;
    ctx.fillText('1−ε', xOf(lo), yBot + 16);
    ctx.fillText('1+ε', xOf(hi), yBot + 16);

    /* unclipped objective r*A, dashed */
    ctx.strokeStyle = C.dim; ctx.lineWidth = 1.4; ctx.setLineDash([5, 4]);
    ctx.beginPath();
    for (var i = 0; i < G; i++) {
      var r = R0 + (R1 - R0) * i / (G - 1);
      var px = xOf(r), py = yOf(r * A);
      if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
    }
    ctx.stroke();
    ctx.setLineDash([]);

    /* clipped objective min(r*A, clip(r)*A), solid gold */
    ctx.strokeStyle = C.accent; ctx.lineWidth = 2.4;
    ctx.beginPath();
    for (var j = 0; j < G; j++) {
      var rr = R0 + (R1 - R0) * j / (G - 1);
      var obj = Math.min(rr * A, clamp(rr, lo, hi) * A);
      var qx = xOf(rr), qy = yOf(obj);
      if (j === 0) ctx.moveTo(qx, qy); else ctx.lineTo(qx, qy);
    }
    ctx.stroke();

    /* dot where the objective stops following the unclipped line, i.e.
       where the gradient is killed: r = 1+eps for A>0, r = 1-eps for A<0 */
    var rKink = A > 0 ? hi : lo;
    var vKink = rKink * A;
    ctx.fillStyle = C.accentHi;
    ctx.beginPath(); ctx.arc(xOf(rKink), yOf(vKink), 3.5, 0, Math.PI * 2); ctx.fill();

    /* labels for the two curves */
    ctx.font = mono; ctx.textAlign = 'left';
    ctx.fillStyle = C.dim;
    ctx.fillText('r·A', xOf(R1) - 34, yOf(R1 * A) + (A > 0 ? -6 : 14));
    ctx.fillStyle = C.accent;
    var labelR = A > 0 ? (R0 + 0.06) : (R1 - 0.40);
    ctx.fillText('clipped', xOf(labelR), yOf(clamp(labelR, lo, hi) * A) + (A > 0 ? 16 : -8));

    updateReadout(lo, hi);
  }

  function updateReadout(lo, hi) {
    out.a.textContent = sign > 0 ? '+1 (good action)' : '−1 (bad action)';
    out.e.textContent = eps.toFixed(2);
    out.r.textContent = '[' + lo.toFixed(2) + ', ' + hi.toFixed(2) + ']';
    out.g.textContent = '0 (flat)';
  }

  function syncToggles() {
    fig.querySelectorAll('[data-pc-sign]').forEach(function (b) {
      b.classList.toggle('is-on', parseInt(b.dataset.pcSign, 10) === sign);
    });
    fig.querySelectorAll('[data-pc-eps]').forEach(function (b) {
      b.classList.toggle('is-on', parseFloat(b.dataset.pcEps) === eps);
    });
  }
  fig.querySelectorAll('[data-pc-sign]').forEach(function (b) {
    b.addEventListener('click', function () {
      sign = parseInt(b.dataset.pcSign, 10); syncToggles(); draw();
    });
  });
  fig.querySelectorAll('[data-pc-eps]').forEach(function (b) {
    b.addEventListener('click', function () {
      eps = parseFloat(b.dataset.pcEps); syncToggles(); draw();
    });
  });

  onResize(resize);

  syncToggles();
  resize();
});
