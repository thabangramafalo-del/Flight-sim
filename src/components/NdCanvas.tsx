import React, { useEffect, useRef } from 'react';
import { AiTrafficPlane } from '../utils/traffic';

export interface NdCanvasProps {
  heading: number;
  speed: number;
  distanceNm: number;
  ndZoom: number;
  destCode: string;
  runwayLabel: string;
  runwayHeading: number;
  crossTrackNm: number;
  wxOverlay: boolean;
  showIls: boolean;
  onCycleZoom: () => void;
  aiTraffic?: AiTrafficPlane[];
  playerAltitudeFt?: number;
}

export const NdCanvas: React.FC<NdCanvasProps> = (props) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const targetRef = useRef(props);
  const smoothRef = useRef({
    heading: props.heading,
    distanceNm: props.distanceNm,
    crossTrackNm: props.crossTrackNm,
    ndZoom: props.ndZoom,
  });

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

    const draw = () => {
      const t = targetRef.current;
      const s = smoothRef.current;

      const k = 0.22;
      let hdgDelta = t.heading - s.heading;
      if (hdgDelta > 180) hdgDelta -= 360;
      if (hdgDelta < -180) hdgDelta += 360;
      s.heading = (s.heading + hdgDelta * k + 360) % 360;
      s.distanceNm += (t.distanceNm - s.distanceNm) * k;
      s.crossTrackNm += (t.crossTrackNm - s.crossTrackNm) * k;
      s.ndZoom += (t.ndZoom - s.ndZoom) * 0.25;

      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const W = canvas.width / dpr;
      const H = canvas.height / dpr;

      ctx.save();
      ctx.scale(dpr, dpr);

      // Deep cockpit ND black
      ctx.fillStyle = '#05080c';
      ctx.fillRect(0, 0, W, H);

      // ARC-mode pivot positioned near bottom center so approaching runway has full vertical travel
      const cx = W / 2;
      const cy = H * 0.84;
      const outerR = Math.min(W * 0.44, H * 0.72);
      const pxPerNm = outerR / Math.max(5, s.ndZoom);

      // ==============================
      // 1. ROTATING COMPASS ROSE (-heading)
      // ==============================
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate((-s.heading * Math.PI) / 180);

      // Outer compass ring
      ctx.beginPath();
      ctx.arc(0, 0, outerR, 0, Math.PI * 2);
      ctx.strokeStyle = 'rgba(226, 232, 240, 0.35)';
      ctx.lineWidth = 1.4;
      ctx.stroke();

      // Compass ticks every 5° and labels every 30°
      ctx.font = 'bold 10px ui-monospace, SFMono-Regular, monospace';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';

      for (let deg = 0; deg < 360; deg += 5) {
        const rad = ((deg - 90) * Math.PI) / 180;
        const isThirty = deg % 30 === 0;
        const isTen = deg % 10 === 0;
        const tickLen = isThirty ? 10 : isTen ? 7 : 4;

        ctx.beginPath();
        ctx.moveTo(Math.cos(rad) * (outerR - tickLen), Math.sin(rad) * (outerR - tickLen));
        ctx.lineTo(Math.cos(rad) * outerR, Math.sin(rad) * outerR);
        ctx.strokeStyle = isThirty ? '#ffffff' : 'rgba(226, 232, 240, 0.65)';
        ctx.lineWidth = isThirty ? 1.8 : 1;
        ctx.stroke();

        if (isThirty) {
          const labelR = outerR - 20;
          const lx = Math.cos(rad) * labelR;
          const ly = Math.sin(rad) * labelR;
          const label =
            deg === 0 ? 'N' : deg === 90 ? 'E' : deg === 180 ? 'S' : deg === 270 ? 'W' : String(deg / 10);

          ctx.save();
          ctx.translate(lx, ly);
          ctx.rotate((deg * Math.PI) / 180);
          ctx.fillStyle = deg === 0 ? '#22d3ee' : '#e2e8f0';
          ctx.fillText(label, 0, 0);
          ctx.restore();
        }
      }

      // Inner range rings (1/2 range & 1/4 range)
      ctx.setLineDash([4, 4]);
      ctx.strokeStyle = 'rgba(34, 211, 238, 0.35)';
      ctx.lineWidth = 1;
      [0.5, 0.25].forEach((frac) => {
        ctx.beginPath();
        ctx.arc(0, 0, outerR * frac, 0, Math.PI * 2);
        ctx.stroke();
      });
      ctx.setLineDash([]);

      // ==============================
      // 2. ROTATING WEATHER RADAR CELLS (in world frame)
      // ==============================
      if (t.wxOverlay) {
        const rwyRad = ((t.runwayHeading - 90) * Math.PI) / 180;
        const cells = [
          { angleOffset: -0.35, distFrac: 0.62, r: 22, color: 'rgba(34, 197, 94, 0.28)' },
          { angleOffset: -0.33, distFrac: 0.63, r: 12, color: 'rgba(250, 204, 21, 0.32)' },
          { angleOffset: 0.42, distFrac: 0.50, r: 18, color: 'rgba(34, 197, 94, 0.24)' },
          { angleOffset: 0.40, distFrac: 0.51, r: 8, color: 'rgba(239, 68, 68, 0.28)' },
        ];
        cells.forEach((cell) => {
          const a = rwyRad + cell.angleOffset;
          const x = Math.cos(a) * (outerR * cell.distFrac);
          const y = Math.sin(a) * (outerR * cell.distFrac);
          ctx.beginPath();
          ctx.arc(x, y, cell.r, 0, Math.PI * 2);
          ctx.fillStyle = cell.color;
          ctx.fill();
        });
      }

      // ==============================
      // 3. MAGENTA ROUTE TRACK & APPROACHING RUNWAY
      // Scaled strictly by distanceNm / ndZoom!
      // ==============================
      const rwyAngleRad = (t.runwayHeading * Math.PI) / 180;
      // Rotate into runway coordinate frame so +Y-down = behind runway, -Y-up = toward runway
      ctx.save();
      ctx.rotate(rwyAngleRad);

      // Lateral offset from centerline (crossTrackNm: + = aircraft is RIGHT of centerline -> centerline is LEFT of aircraft)
      const centerlineX = -s.crossTrackNm * pxPerNm;
      // Runway position along forward track (negative Y is ahead of aircraft)
      const rawRwyDistPx = s.distanceNm * pxPerNm;
      const clampedRwyY = -Math.min(outerR * 1.15, rawRwyDistPx);

      // Magenta extended centerline / ILS approach path
      ctx.beginPath();
      ctx.setLineDash([7, 5]);
      ctx.moveTo(centerlineX, clampedRwyY - 40);
      ctx.lineTo(centerlineX, outerR * 0.45);
      ctx.strokeStyle = '#ff00ff';
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.setLineDash([]);

      // Solid magenta track line from aircraft toward destination runway
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(centerlineX, clampedRwyY);
      ctx.strokeStyle = 'rgba(255, 0, 255, 0.9)';
      ctx.lineWidth = 1.8;
      ctx.stroke();

      // Destination runway symbol (moves closer down screen as DIST -> 0.0 NM!)
      const rwyLen = Math.max(18, Math.min(34, pxPerNm * 2.2));
      const rwyWid = Math.max(6, rwyLen * 0.28);

      // Runway asphalt rectangle
      ctx.fillStyle = '#e2e8f0';
      ctx.strokeStyle = '#ff00ff';
      ctx.lineWidth = 1.6;
      ctx.fillRect(centerlineX - rwyWid / 2, clampedRwyY - rwyLen, rwyWid, rwyLen);
      ctx.strokeRect(centerlineX - rwyWid / 2, clampedRwyY - rwyLen, rwyWid, rwyLen);

      // Centerline stripe
      ctx.strokeStyle = '#0f172a';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(centerlineX, clampedRwyY - rwyLen + 2);
      ctx.lineTo(centerlineX, clampedRwyY - 2);
      ctx.stroke();

      // Magenta waypoint circle at runway threshold
      ctx.beginPath();
      ctx.arc(centerlineX, clampedRwyY, 5, 0, Math.PI * 2);
      ctx.strokeStyle = '#ff00ff';
      ctx.lineWidth = 2;
      ctx.stroke();

      // Runway label kept upright
      ctx.save();
      ctx.translate(centerlineX + 12, clampedRwyY - rwyLen / 2);
      ctx.rotate(-rwyAngleRad + (s.heading * Math.PI) / 180);
      ctx.fillStyle = '#f472b6';
      ctx.font = 'bold 10px ui-monospace, SFMono-Regular, monospace';
      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';
      ctx.fillText(`${t.destCode} ${t.runwayLabel}`, 0, 0);
      ctx.restore();

      // ==============================
      // 3b. TCAS AI TRAFFIC DIAMONDS (+10 / -05 tags)
      // ==============================
      if (t.aiTraffic && t.aiTraffic.length > 0) {
        const playerZNm = s.distanceNm <= 20 ? -s.distanceNm : 0;
        const playerXNm = s.crossTrackNm;
        const playerAlt = t.playerAltitudeFt ?? 0;

        t.aiTraffic.forEach((plane) => {
          const dxNm = plane.xNm - playerXNm;
          const dzNm = plane.zNm - playerZNm;
          const px = dxNm * pxPerNm;
          const py = -dzNm * pxPerNm;
          if (Math.hypot(px, py) > outerR * 1.05) return;

          const relHundreds = Math.round((plane.altitudeFt - playerAlt) / 100);
          const tag = `${relHundreds >= 0 ? '+' : '-'}${String(Math.abs(relHundreds)).padStart(2, '0')}`;

          ctx.save();
          ctx.translate(px, py);
          ctx.rotate(-rwyAngleRad + (s.heading * Math.PI) / 180);

          const col = plane.conflict ? '#f59e0b' : '#ffffff';
          const sz = plane.conflict ? 6 : 4.5;
          ctx.beginPath();
          ctx.moveTo(0, -sz);
          ctx.lineTo(sz, 0);
          ctx.lineTo(0, sz);
          ctx.lineTo(-sz, 0);
          ctx.closePath();
          if (plane.conflict) {
            ctx.fillStyle = '#f59e0b';
            ctx.fill();
          }
          ctx.strokeStyle = col;
          ctx.lineWidth = 1.6;
          ctx.stroke();

          ctx.fillStyle = col;
          ctx.font = 'bold 9px ui-monospace, SFMono-Regular, monospace';
          ctx.textAlign = 'left';
          ctx.textBaseline = 'middle';
          ctx.fillText(tag, sz + 3, -4);
          ctx.fillStyle = plane.conflict ? '#fbbf24' : '#94a3b8';
          ctx.font = 'bold 7.5px ui-monospace, SFMono-Regular, monospace';
          ctx.fillText(plane.callsign, sz + 3, 5);
          ctx.restore();
        });
      }

      ctx.restore(); // End runway frame
      ctx.restore(); // End rotating compass frame

      // ==============================
      // 4. FIXED ELEMENTS (Lubber Line, Range Labels, Aircraft Triangle)
      // ==============================
      // Range ring numeric labels along 12 o'clock / lower arc
      ctx.fillStyle = '#22d3ee';
      ctx.font = 'bold 9px ui-monospace, SFMono-Regular, monospace';
      ctx.textAlign = 'left';
      ctx.fillText(`${Math.round(t.ndZoom / 2)} NM`, cx + 6, cy - outerR * 0.5 + 10);
      ctx.fillText(`${t.ndZoom} NM`, cx + 6, cy - outerR + 12);

      // Fixed Yellow Heading Lubber Line
      ctx.strokeStyle = '#facc15';
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.moveTo(cx, cy - outerR - 8);
      ctx.lineTo(cx, cy - outerR + 6);
      ctx.stroke();

      // Heading digital pill at top center
      ctx.fillStyle = '#090d12';
      ctx.strokeStyle = '#facc15';
      ctx.lineWidth = 1.4;
      ctx.fillRect(cx - 22, 6, 44, 18);
      ctx.strokeRect(cx - 22, 6, 44, 18);
      ctx.fillStyle = '#facc15';
      ctx.font = 'bold 11px ui-monospace, SFMono-Regular, monospace';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(`${String(Math.round(s.heading) % 360).padStart(3, '0')}°`, cx, 15.5);

      // Fixed Yellow Airbus Aircraft Symbol at pivot
      ctx.strokeStyle = '#facc15';
      ctx.lineWidth = 2.8;
      ctx.beginPath();
      ctx.moveTo(cx, cy - 11);
      ctx.lineTo(cx, cy + 12);
      ctx.moveTo(cx - 12, cy - 2);
      ctx.lineTo(cx + 12, cy - 2);
      ctx.moveTo(cx - 5, cy + 9);
      ctx.lineTo(cx + 5, cy + 9);
      ctx.stroke();

      // Top-left GS / TAS readout
      ctx.textAlign = 'left';
      ctx.textBaseline = 'top';
      ctx.fillStyle = '#94a3b8';
      ctx.font = 'bold 9px ui-monospace, SFMono-Regular, monospace';
      ctx.fillText('GS', 10, 10);
      ctx.fillStyle = '#22c55e';
      ctx.font = 'bold 12px ui-monospace, SFMono-Regular, monospace';
      ctx.fillText(`${Math.round(t.speed)} KT`, 28, 8);

      // Top-right DEST / DIST / CRS readout
      ctx.textAlign = 'right';
      ctx.fillStyle = '#e2e8f0';
      ctx.font = 'bold 10px ui-monospace, SFMono-Regular, monospace';
      ctx.fillText(`${t.destCode} ${t.runwayLabel}`, W - 10, 9);
      ctx.fillStyle = '#22c55e';
      ctx.font = 'bold 11px ui-monospace, SFMono-Regular, monospace';
      ctx.fillText(`${Math.max(0, t.distanceNm).toFixed(1)} NM`, W - 10, 23);
      ctx.fillStyle = '#f59e0b';
      ctx.font = 'bold 9.5px ui-monospace, SFMono-Regular, monospace';
      ctx.fillText(`CRS ${String(t.runwayHeading).padStart(3, '0')}°`, W - 10, 37);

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
    <div
      ref={containerRef}
      onClick={props.onCycleZoom}
      title="Tap to cycle ND zoom range (10 / 20 / 40 / 80 NM)"
      className="relative w-full h-full min-h-[240px] bg-[#05080c] rounded-lg border border-[#1f2937] overflow-hidden shadow-inner cursor-pointer"
    >
      <canvas ref={canvasRef} className="w-full h-full block" />
    </div>
  );
};
