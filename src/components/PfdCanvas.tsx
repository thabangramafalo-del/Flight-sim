import React, { useEffect, useRef } from 'react';

export interface PfdCanvasProps {
  pitch: number;
  roll: number;
  speed: number;
  altitude: number;
  verticalSpeed: number;
  heading: number;
  localizerDeviation: number; // -1 to +1
  glideslopeDeviation: number; // -1 to +1
  targetAltitude: number;
  targetSpeed?: number;
  targetHeading?: number;
  aglFt?: number;
  runwayHeading: number;
  showIls: boolean;
  fdActive: boolean;
  flaps: number;
  athrActive: boolean;
  qnhHpa?: number;
}

export const PfdCanvas: React.FC<PfdCanvasProps> = (props) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const targetRef = useRef(props);
  const smoothRef = useRef({
    pitch: props.pitch,
    roll: props.roll,
    speed: props.speed,
    altitude: props.altitude,
    verticalSpeed: props.verticalSpeed,
    heading: props.heading,
    locDev: props.localizerDeviation,
    gsDev: props.glideslopeDeviation,
  });

  // Always keep targetRef synced with latest live props
  useEffect(() => {
    targetRef.current = props;
  }, [props]);

  useEffect(() => {
    const canvas = canvasRef.current;
    const container = containerRef.current;
    if (!canvas || !container) return;

    let rafId = 0;

    const resize = () => {
      const rect = container.getBoundingClientRect();
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const w = Math.max(260, Math.floor(rect.width));
      const h = Math.max(200, Math.floor(rect.height));
      if (canvas.width !== w * dpr || canvas.height !== h * dpr) {
        canvas.width = w * dpr;
        canvas.height = h * dpr;
      }
    };

    resize();
    const ro = new ResizeObserver(resize);
    ro.observe(container);

    const drawDiamond = (
      ctx: CanvasRenderingContext2D,
      cx: number,
      cy: number,
      r: number,
      filled: boolean
    ) => {
      ctx.beginPath();
      ctx.moveTo(cx, cy - r);
      ctx.lineTo(cx + r * 0.85, cy);
      ctx.lineTo(cx, cy + r);
      ctx.lineTo(cx - r * 0.85, cy);
      ctx.closePath();
      if (filled) {
        ctx.fillStyle = '#ff00ff';
        ctx.fill();
      }
      ctx.lineWidth = 1.6;
      ctx.strokeStyle = '#ff00ff';
      ctx.stroke();
    };

    const draw = () => {
      const t = targetRef.current;
      const s = smoothRef.current;

      // Smooth interpolation toward live state so every tick animates fluidly
      const k = 0.22;
      s.pitch += (t.pitch - s.pitch) * k;
      s.roll += (t.roll - s.roll) * k;
      s.speed += (t.speed - s.speed) * k;
      s.altitude += (t.altitude - s.altitude) * k;
      s.verticalSpeed += (t.verticalSpeed - s.verticalSpeed) * k;
      s.locDev += (t.localizerDeviation - s.locDev) * k;
      s.gsDev += (t.glideslopeDeviation - s.gsDev) * k;

      // Shortest-angle heading interpolation
      let hdgDelta = t.heading - s.heading;
      if (hdgDelta > 180) hdgDelta -= 360;
      if (hdgDelta < -180) hdgDelta += 360;
      s.heading = (s.heading + hdgDelta * k + 360) % 360;

      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const W = canvas.width / dpr;
      const H = canvas.height / dpr;

      ctx.save();
      ctx.scale(dpr, dpr);

      // Clear background
      ctx.fillStyle = '#05080c';
      ctx.fillRect(0, 0, W, H);

      // Layout geometry scaled cleanly to container size
      const spdW = Math.max(48, Math.min(62, W * 0.145));
      const altW = Math.max(54, Math.min(68, W * 0.16));
      const vsiW = Math.max(28, Math.min(38, W * 0.088));
      const hdgH = Math.max(28, Math.min(34, H * 0.13));
      const padTop = 8;
      const padSide = 6;

      const attLeft = padSide + spdW + 10;
      const attRight = W - padSide - vsiW - altW - 14;
      const attTop = padTop;
      const attBottom = H - hdgH - 12;
      const attW = Math.max(100, attRight - attLeft);
      const attH = Math.max(100, attBottom - attTop);
      const cx = attLeft + attW / 2;
      const cy = attTop + attH / 2;

      // Pixels per degree of pitch (~4px per degree, scaled gently for height)
      const pxPerDeg = Math.max(2.8, Math.min(4.8, (attH / 52)));

      // ==============================
      // 1. ARTIFICIAL HORIZON (CLIPPED)
      // ==============================
      ctx.save();
      const cornerR = 14;
      ctx.beginPath();
      ctx.roundRect(attLeft, attTop, attW, attH, cornerR);
      ctx.clip();

      // Rotate by -roll and translate vertically by pitch
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate((-s.roll * Math.PI) / 180);
      ctx.translate(0, s.pitch * pxPerDeg);

      const bigSize = Math.max(attW, attH) * 2.4;

      // Sky gradient
      const skyGrad = ctx.createLinearGradient(0, -bigSize * 0.35, 0, 0);
      skyGrad.addColorStop(0, '#044a85');
      skyGrad.addColorStop(1, '#0d82cc');
      ctx.fillStyle = skyGrad;
      ctx.fillRect(-bigSize, -bigSize, bigSize * 2, bigSize);

      // Ground gradient
      const gndGrad = ctx.createLinearGradient(0, 0, 0, bigSize * 0.35);
      gndGrad.addColorStop(0, '#965a1e');
      gndGrad.addColorStop(1, '#5c330d');
      ctx.fillStyle = gndGrad;
      ctx.fillRect(-bigSize, 0, bigSize * 2, bigSize);

      // Crisp white horizon line
      ctx.beginPath();
      ctx.moveTo(-bigSize, 0);
      ctx.lineTo(bigSize, 0);
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 2;
      ctx.stroke();

      // Pitch Ladder (-30° to +30°)
      ctx.font = 'bold 9px ui-monospace, SFMono-Regular, monospace';
      ctx.textBaseline = 'middle';
      ctx.fillStyle = '#ffffff';
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 1.4;

      for (let deg = -30; deg <= 30; deg += 2.5) {
        if (deg === 0) continue;
        const y = -deg * pxPerDeg;
        const isTen = Math.abs(deg % 10) < 0.01;
        const isFive = Math.abs(deg % 5) < 0.01;
        const halfW = isTen ? 28 : isFive ? 16 : 8;

        ctx.beginPath();
        ctx.moveTo(-halfW, y);
        ctx.lineTo(halfW, y);
        ctx.stroke();

        if (isTen) {
          const label = Math.abs(deg).toString();
          ctx.textAlign = 'right';
          ctx.fillText(label, -halfW - 4, y);
          ctx.textAlign = 'left';
          ctx.fillText(label, halfW + 4, y);
        }
      }
      ctx.restore(); // End horizon rotation/translation

      // Bank Angle Scale Arc at Top (Fixed)
      const arcR = Math.min(attW, attH) * 0.43;
      ctx.save();
      ctx.translate(cx, cy);
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 1.5;

      // Top reference yellow fixed triangle
      ctx.fillStyle = '#facc15';
      ctx.beginPath();
      ctx.moveTo(0, -arcR + 1);
      ctx.lineTo(-5, -arcR - 7);
      ctx.lineTo(5, -arcR - 7);
      ctx.closePath();
      ctx.fill();

      // White bank tick marks at ±10, ±20, ±30, ±45
      const bankMarks = [-45, -30, -20, -10, 10, 20, 30, 45];
      bankMarks.forEach((b) => {
        const rad = ((b - 90) * Math.PI) / 180;
        const inner = arcR;
        const outer = arcR + (Math.abs(b) === 30 || Math.abs(b) === 45 ? 8 : 5);
        ctx.beginPath();
        ctx.moveTo(Math.cos(rad) * inner, Math.sin(rad) * inner);
        ctx.lineTo(Math.cos(rad) * outer, Math.sin(rad) * outer);
        ctx.stroke();
      });

      // Moving Sky Pointer triangle rotated with -roll
      ctx.save();
      ctx.rotate((-s.roll * Math.PI) / 180);
      ctx.strokeStyle = '#facc15';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(0, -arcR + 2);
      ctx.lineTo(-5, -arcR + 10);
      ctx.lineTo(5, -arcR + 10);
      ctx.closePath();
      ctx.stroke();

      // Slip indicator trapezoid
      ctx.beginPath();
      ctx.moveTo(-6, -arcR + 12);
      ctx.lineTo(6, -arcR + 12);
      ctx.lineTo(7, -arcR + 16);
      ctx.lineTo(-7, -arcR + 16);
      ctx.closePath();
      ctx.stroke();
      ctx.restore();
      ctx.restore();

      // Flight Director Green Crossbars (moving toward LOC & GS)
      if (t.fdActive) {
        const fdOffsetX = t.showIls ? Math.max(-28, Math.min(28, s.locDev * 26)) : 0;
        const fdOffsetY = t.showIls ? Math.max(-24, Math.min(24, -s.gsDev * 22)) : 0;
        ctx.strokeStyle = '#22c55e';
        ctx.lineWidth = 2.4;
        // Vertical bar (roll command)
        ctx.beginPath();
        ctx.moveTo(cx + fdOffsetX, cy - 34);
        ctx.lineTo(cx + fdOffsetX, cy + 34);
        ctx.stroke();
        // Horizontal bar (pitch command)
        ctx.beginPath();
        ctx.moveTo(cx - 38, cy + fdOffsetY);
        ctx.lineTo(cx + 38, cy + fdOffsetY);
        ctx.stroke();
      }

      // Fixed Yellow Airbus Aircraft Symbol
      ctx.lineWidth = 3.5;
      ctx.strokeStyle = '#000000';
      // Center square
      ctx.fillStyle = '#000000';
      ctx.fillRect(cx - 5, cy - 5, 10, 10);
      // Left wing outline
      ctx.beginPath();
      ctx.moveTo(cx - 46, cy);
      ctx.lineTo(cx - 18, cy);
      ctx.lineTo(cx - 18, cy + 9);
      ctx.stroke();
      // Right wing outline
      ctx.beginPath();
      ctx.moveTo(cx + 46, cy);
      ctx.lineTo(cx + 18, cy);
      ctx.lineTo(cx + 18, cy + 9);
      ctx.stroke();

      ctx.strokeStyle = '#facc15';
      ctx.lineWidth = 2.2;
      ctx.strokeRect(cx - 3.5, cy - 3.5, 7, 7);
      // Left wing
      ctx.beginPath();
      ctx.moveTo(cx - 45, cy);
      ctx.lineTo(cx - 18, cy);
      ctx.lineTo(cx - 18, cy + 8);
      ctx.stroke();
      // Right wing
      ctx.beginPath();
      ctx.moveTo(cx + 45, cy);
      ctx.lineTo(cx + 18, cy);
      ctx.lineTo(cx + 18, cy + 8);
      ctx.stroke();

      // Radio Altitude (RA) readout when below 2,500 ft AGL
      if (typeof t.aglFt === 'number' && t.aglFt < 2500) {
        const ra = Math.max(0, Math.round(t.aglFt));
        ctx.fillStyle = ra <= 400 ? '#f59e0b' : '#22c55e';
        ctx.font = 'bold 12px ui-monospace, SFMono-Regular, monospace';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'bottom';
        ctx.fillText(String(ra), cx, attBottom - (t.showIls ? 24 : 8));
      }

      // ILS Localizer Scale (Bottom inside Attitude frame)
      if (t.showIls) {
        const locY = attBottom - 13;
        const locSpan = Math.min(attW * 0.36, 56);
        ctx.strokeStyle = '#facc15';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(cx, locY - 5);
        ctx.lineTo(cx, locY + 5);
        ctx.stroke();

        [-1, -0.5, 0.5, 1].forEach((dot) => {
          ctx.beginPath();
          ctx.arc(cx + dot * locSpan, locY, 2.5, 0, Math.PI * 2);
          ctx.strokeStyle = '#ffffff';
          ctx.lineWidth = 1.2;
          ctx.stroke();
        });

        const locX = cx + Math.max(-1, Math.min(1, s.locDev)) * locSpan;
        drawDiamond(ctx, locX, locY, 6, Math.abs(s.locDev) < 0.98);
      }

      // ILS Glideslope Scale (Right inside Attitude frame)
      if (t.showIls) {
        const gsX = attRight - 13;
        const gsSpan = Math.min(attH * 0.34, 54);
        ctx.strokeStyle = '#facc15';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(gsX - 5, cy);
        ctx.lineTo(gsX + 5, cy);
        ctx.stroke();

        [-1, -0.5, 0.5, 1].forEach((dot) => {
          ctx.beginPath();
          ctx.arc(gsX, cy + dot * gsSpan, 2.5, 0, Math.PI * 2);
          ctx.strokeStyle = '#ffffff';
          ctx.lineWidth = 1.2;
          ctx.stroke();
        });

        // +gsDev means glideslope is ABOVE aircraft -> diamond moves UP (-y)
        const gsY = cy - Math.max(-1, Math.min(1, s.gsDev)) * gsSpan;
        drawDiamond(ctx, gsX, gsY, 6, Math.abs(s.gsDev) < 0.98);
      }

      ctx.restore(); // End Attitude clip

      // Attitude frame border
      ctx.strokeStyle = '#374151';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.roundRect(attLeft, attTop, attW, attH, cornerR);
      ctx.stroke();

      // ==============================
      // 2. AIRSPEED TAPE (LEFT)
      // ==============================
      const spdLeft = padSide;
      const spdTop = attTop;
      const spdH = attH;
      const spdMidY = spdTop + spdH / 2;
      const pxPerKt = spdH / 90; // shows ~90 kts range

      ctx.save();
      ctx.beginPath();
      ctx.rect(spdLeft, spdTop, spdW, spdH);
      ctx.fillStyle = '#18202c';
      ctx.fill();
      ctx.clip();

      const minKt = Math.max(0, Math.floor((s.speed - 55) / 10) * 10);
      const maxKt = Math.ceil((s.speed + 55) / 10) * 10;

      ctx.font = 'bold 10px ui-monospace, SFMono-Regular, monospace';
      ctx.textAlign = 'right';
      ctx.textBaseline = 'middle';

      for (let kt = minKt; kt <= maxKt; kt += 10) {
        const y = spdMidY - (kt - s.speed) * pxPerKt;
        if (y < spdTop - 12 || y > spdTop + spdH + 12) continue;
        ctx.strokeStyle = '#e2e8f0';
        ctx.lineWidth = 1.3;
        ctx.beginPath();
        ctx.moveTo(spdLeft + spdW - 8, y);
        ctx.lineTo(spdLeft + spdW, y);
        ctx.stroke();
        if (kt % 20 === 0) {
          ctx.fillStyle = '#f8fafc';
          ctx.fillText(String(kt), spdLeft + spdW - 11, y);
        }
      }

      // Low-speed amber/red stall protection strip
      const vlsKt = t.flaps >= 3 ? 128 : 145;
      const vlsY = spdMidY - (vlsKt - s.speed) * pxPerKt;
      if (vlsY < spdTop + spdH) {
        ctx.fillStyle = '#ef4444';
        ctx.fillRect(spdLeft + spdW - 5, Math.max(spdTop, vlsY), 5, spdTop + spdH - Math.max(spdTop, vlsY));
      }

      // Magenta target approach/FCU speed bug
      const targetSpd = t.targetSpeed ?? (t.flaps >= 3 ? 142 : 160);
      const bugY = spdMidY - (targetSpd - s.speed) * pxPerKt;
      if (bugY >= spdTop && bugY <= spdTop + spdH) {
        ctx.strokeStyle = '#ff00ff';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(spdLeft + spdW - 10, bugY - 5);
        ctx.lineTo(spdLeft + spdW, bugY);
        ctx.lineTo(spdLeft + spdW - 10, bugY + 5);
        ctx.stroke();
      }
      ctx.restore();

      // Speed tape border & yellow lubber box
      ctx.strokeStyle = '#475569';
      ctx.lineWidth = 1.2;
      ctx.strokeRect(spdLeft, spdTop, spdW, spdH);

      ctx.fillStyle = '#05080c';
      ctx.strokeStyle = '#facc15';
      ctx.lineWidth = 2;
      ctx.fillRect(spdLeft - 1, spdMidY - 11, spdW + 3, 22);
      ctx.strokeRect(spdLeft - 1, spdMidY - 11, spdW + 3, 22);

      ctx.fillStyle = '#facc15';
      ctx.font = 'bold 12px ui-monospace, SFMono-Regular, monospace';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(String(Math.round(s.speed)).padStart(3, '0'), spdLeft + spdW / 2, spdMidY + 0.5);

      // Mach readout below speed tape
      ctx.fillStyle = '#22c55e';
      ctx.font = 'bold 9px ui-monospace, SFMono-Regular, monospace';
      ctx.fillText(`.${String(Math.min(99, Math.round((s.speed / 660) * 100))).padStart(2, '0')}`, spdLeft + spdW / 2, spdTop + spdH + 12);

      // ==============================
      // 3. ALTITUDE TAPE (RIGHT)
      // ==============================
      const altLeft = attRight + 8;
      const altTop = attTop;
      const altH = attH;
      const altMidY = altTop + altH / 2;
      const pxPerFt = altH / 900; // shows ~900 ft range

      ctx.save();
      ctx.beginPath();
      ctx.rect(altLeft, altTop, altW, altH);
      ctx.fillStyle = '#18202c';
      ctx.fill();
      ctx.clip();

      const minFt = Math.max(0, Math.floor((s.altitude - 550) / 100) * 100);
      const maxFt = Math.ceil((s.altitude + 550) / 100) * 100;

      ctx.font = 'bold 9px ui-monospace, SFMono-Regular, monospace';
      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';

      for (let ft = minFt; ft <= maxFt; ft += 100) {
        const y = altMidY - (ft - s.altitude) * pxPerFt;
        if (y < altTop - 12 || y > altTop + altH + 12) continue;
        ctx.strokeStyle = '#e2e8f0';
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.moveTo(altLeft, y);
        ctx.lineTo(altLeft + 7, y);
        ctx.stroke();
        if (ft % 200 === 0) {
          ctx.fillStyle = '#f8fafc';
          ctx.fillText(String(ft).padStart(4, '0'), altLeft + 10, y);
        }
      }

      // Ground reference red strip below 0 ft
      const gndY = altMidY - (0 - s.altitude) * pxPerFt;
      if (gndY < altTop + altH) {
        ctx.fillStyle = '#ef4444';
        ctx.fillRect(altLeft, gndY, 6, altTop + altH - gndY);
      }

      // Cyan target altitude bug
      const targetAltY = altMidY - (t.targetAltitude - s.altitude) * pxPerFt;
      if (targetAltY >= altTop && targetAltY <= altTop + altH) {
        ctx.strokeStyle = '#22d3ee';
        ctx.lineWidth = 2;
        ctx.strokeRect(altLeft - 1, targetAltY - 8, 9, 16);
      }
      ctx.restore();

      ctx.strokeStyle = '#475569';
      ctx.lineWidth = 1.2;
      ctx.strokeRect(altLeft, altTop, altW, altH);

      // Green-bordered Airbus live Altitude readout box
      ctx.fillStyle = '#05080c';
      ctx.strokeStyle = '#facc15';
      ctx.lineWidth = 1.8;
      ctx.fillRect(altLeft - 1, altMidY - 12, altW + 3, 24);
      ctx.strokeRect(altLeft - 1, altMidY - 12, altW + 3, 24);

      ctx.fillStyle = '#22c55e';
      ctx.font = 'bold 11px ui-monospace, SFMono-Regular, monospace';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(String(Math.max(0, Math.round(s.altitude))).padStart(5, '0'), altLeft + altW / 2, altMidY + 0.5);

      // QNH label below altitude tape
      ctx.fillStyle = '#22d3ee';
      ctx.font = 'bold 8.5px ui-monospace, SFMono-Regular, monospace';
      ctx.fillText(String(Math.round(t.qnhHpa ?? 1013)), altLeft + altW / 2, altTop + altH + 12);

      // ==============================
      // 4. VERTICAL SPEED INDICATOR
      // ==============================
      const vsiLeft = altLeft + altW + 6;
      const vsiTop = attTop + 6;
      const vsiH = attH - 12;
      const vsiMidY = vsiTop + vsiH / 2;

      ctx.fillStyle = '#141a24';
      ctx.fillRect(vsiLeft, vsiTop, vsiW, vsiH);
      ctx.strokeStyle = '#334155';
      ctx.lineWidth = 1;
      ctx.strokeRect(vsiLeft, vsiTop, vsiW, vsiH);

      const vsMarks = [2000, 1000, 0, -1000, -2000];
      ctx.font = '7.5px ui-monospace, SFMono-Regular, monospace';
      ctx.fillStyle = '#cbd5e1';
      ctx.textAlign = 'left';
      vsMarks.forEach((v) => {
        const frac = Math.max(-1, Math.min(1, v / 2500));
        const y = vsiMidY - frac * (vsiH * 0.44);
        ctx.beginPath();
        ctx.moveTo(vsiLeft, y);
        ctx.lineTo(vsiLeft + 5, y);
        ctx.strokeStyle = v === 0 ? '#facc15' : '#94a3b8';
        ctx.stroke();
        if (v !== 0) {
          ctx.fillText(String(Math.abs(v) / 1000), vsiLeft + 6, y);
        }
      });

      // Moving VSI green needle & digital value
      const vsFrac = Math.max(-1, Math.min(1, s.verticalSpeed / 2500));
      const vsTipY = vsiMidY - vsFrac * (vsiH * 0.44);
      ctx.strokeStyle = Math.abs(s.verticalSpeed) > 1000 ? '#f59e0b' : '#22c55e';
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.moveTo(vsiLeft + vsiW, vsiMidY);
      ctx.lineTo(vsiLeft + 4, vsTipY);
      ctx.stroke();

      ctx.fillStyle = Math.abs(s.verticalSpeed) > 1000 ? '#f59e0b' : '#22c55e';
      ctx.font = 'bold 8px ui-monospace, SFMono-Regular, monospace';
      ctx.textAlign = 'center';
      const vsText = Math.round(s.verticalSpeed / 100);
      ctx.fillText(vsText > 0 ? `+${vsText}` : String(vsText), vsiLeft + vsiW / 2, vsiTop + vsiH + 10);

      // ==============================
      // 5. SCROLLING HEADING TAPE (BOTTOM)
      // ==============================
      const hdgTop = attBottom + 6;
      const pxPerHdgDeg = attW / 55; // shows ~55° window

      ctx.save();
      ctx.beginPath();
      ctx.rect(attLeft, hdgTop, attW, hdgH - 4);
      ctx.fillStyle = '#18202c';
      ctx.fill();
      ctx.clip();

      const startHdg = Math.floor((s.heading - 35) / 5) * 5;
      const endHdg = Math.ceil((s.heading + 35) / 5) * 5;

      ctx.font = 'bold 9.5px ui-monospace, SFMono-Regular, monospace';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'top';

      for (let h = startHdg; h <= endHdg; h += 5) {
        const x = cx + (h - s.heading) * pxPerHdgDeg;
        if (x < attLeft - 14 || x > attRight + 14) continue;
        const norm = ((h % 360) + 360) % 360;
        const isTen = norm % 10 === 0;
        ctx.strokeStyle = '#e2e8f0';
        ctx.lineWidth = isTen ? 1.5 : 1;
        ctx.beginPath();
        ctx.moveTo(x, hdgTop);
        ctx.lineTo(x, hdgTop + (isTen ? 7 : 4));
        ctx.stroke();
        if (isTen) {
          ctx.fillStyle = '#f8fafc';
          ctx.fillText(String(norm / 10).padStart(2, '0'), x, hdgTop + 9);
        }
      }

      // Magenta runway heading bug on tape
      let rwyDiff = t.runwayHeading - s.heading;
      if (rwyDiff > 180) rwyDiff -= 360;
      if (rwyDiff < -180) rwyDiff += 360;
      const rwyBugX = cx + rwyDiff * pxPerHdgDeg;
      if (rwyBugX >= attLeft && rwyBugX <= attRight) {
        ctx.fillStyle = '#ff00ff';
        ctx.beginPath();
        ctx.moveTo(rwyBugX, hdgTop + 1);
        ctx.lineTo(rwyBugX - 5, hdgTop + 9);
        ctx.lineTo(rwyBugX + 5, hdgTop + 9);
        ctx.closePath();
        ctx.fill();
      }

      // Cyan FCU selected heading bug on tape
      if (typeof t.targetHeading === 'number') {
        let tgtDiff = t.targetHeading - s.heading;
        if (tgtDiff > 180) tgtDiff -= 360;
        if (tgtDiff < -180) tgtDiff += 360;
        const tgtBugX = cx + tgtDiff * pxPerHdgDeg;
        if (tgtBugX >= attLeft && tgtBugX <= attRight) {
          ctx.strokeStyle = '#22d3ee';
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.moveTo(tgtBugX - 5, hdgTop + 1);
          ctx.lineTo(tgtBugX + 5, hdgTop + 1);
          ctx.lineTo(tgtBugX, hdgTop + 8);
          ctx.closePath();
          ctx.stroke();
        }
      }
      ctx.restore();

      ctx.strokeStyle = '#475569';
      ctx.lineWidth = 1.2;
      ctx.strokeRect(attLeft, hdgTop, attW, hdgH - 4);

      // Fixed Yellow Lubber line on Heading tape
      ctx.strokeStyle = '#facc15';
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.moveTo(cx, hdgTop - 2);
      ctx.lineTo(cx, hdgTop + 10);
      ctx.stroke();

      ctx.restore();

      rafId = requestAnimationFrame(draw);
    };

    rafId = requestAnimationFrame(draw);

    return () => {
      cancelAnimationFrame(rafId);
      ro.disconnect();
    };
  }, []);

  return (
    <div ref={containerRef} className="relative w-full h-full min-h-[240px] bg-[#05080c] rounded-lg border border-[#1f2937] overflow-hidden shadow-inner">
      <canvas ref={canvasRef} className="w-full h-full block" />
    </div>
  );
};
