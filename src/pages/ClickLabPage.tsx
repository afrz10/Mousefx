import React, { useEffect, useRef, useState } from 'react';
import {
  Activity,
  AlertTriangle,
  ArrowDown,
  ArrowUp,
  Download,
  Play,
  RotateCcw,
  Square,
} from 'lucide-react';
import type {
  AppEventLevel,
  ClickEventRecord,
  ClickLabSessionMetrics,
} from '../types/mousefx';
import { INITIAL_CLICK_LAB_METRICS } from '../services/storage/StorageManager';
import { formatDuration, triggerFileDownload } from '../utils/download';
import { Gm333Svg } from '../components/ui/Gm333Svg';

interface TrailPoint {
  x: number;
  y: number;
  time: number;
}

interface ClickLabPageProps {
  metrics: ClickLabSessionMetrics;
  faultThresholdMs: number;
  onUpdateMetrics: React.Dispatch<React.SetStateAction<ClickLabSessionMetrics>>;
  onPointerObserved: () => void;
  onToast: (level: AppEventLevel, title: string, description?: string) => void;
}

function getButtonName(button: number): string {
  switch (button) {
    case 0:
      return 'Left Click (M1)';
    case 1:
      return 'Middle Click (M3)';
    case 2:
      return 'Right Click (M2)';
    case 3:
      return 'Side Back (X1)';
    case 4:
      return 'Side Forward (X2)';
    default:
      return `Aux (${button})`;
  }
}

export const ClickLabPage: React.FC<ClickLabPageProps> = ({
  metrics,
  faultThresholdMs,
  onUpdateMetrics,
  onPointerObserved,
  onToast,
}) => {
  const [isRunning, setIsRunning] = useState(false);
  const [sessionStartPerf, setSessionStartPerf] = useState<number | null>(null);
  const [activeButtons, setActiveButtons] = useState<Record<number, boolean>>({});
  const [activeScrollDir, setActiveScrollDir] = useState<'up' | 'down' | null>(null);
  const [cursorPos, setCursorPos] = useState({ x: 0, y: 0 });
  const [velocity, setVelocity] = useState(0);
  const [eventLog, setEventLog] = useState<ClickEventRecord[]>([]);

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const trailRef = useRef<TrailPoint[]>([]);
  const lastMoveTimeRef = useRef<number | null>(null);
  const lastMovePosRef = useRef<{ x: number; y: number } | null>(null);
  const moveIntervalsRef = useRef<number[]>([]);
  const lastClickByButtonRef = useRef<Record<number, number>>({});
  const scrollTimerRef = useRef<number | null>(null);

  // Track session duration only while test is running
  useEffect(() => {
    if (!isRunning || sessionStartPerf === null) return;
    const baseMs = metrics.sessionDurationMs;
    const id = window.setInterval(() => {
      onUpdateMetrics((prev) => ({
        ...prev,
        sessionDurationMs: baseMs + (performance.now() - sessionStartPerf),
      }));
    }, 100);
    return () => window.clearInterval(id);
  }, [isRunning, sessionStartPerf]);

  // Clean up scroll timeout on unmount
  useEffect(() => {
    return () => {
      if (scrollTimerRef.current !== null) window.clearTimeout(scrollTimerRef.current);
    };
  }, []);

  // Low-overhead trajectory canvas loop (only active when running!)
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const drawGrid = () => {
      const w = canvas.width;
      const h = canvas.height;
      ctx.clearRect(0, 0, w, h);
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.04)';
      ctx.lineWidth = 1;
      for (let x = 36; x < w; x += 36) {
        ctx.beginPath();
        ctx.moveTo(x, 0);
        ctx.lineTo(x, h);
        ctx.stroke();
      }
      for (let y = 36; y < h; y += 36) {
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(w, y);
        ctx.stroke();
      }
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.08)';
      ctx.beginPath();
      ctx.moveTo(w / 2, 0);
      ctx.lineTo(w / 2, h);
      ctx.moveTo(0, h / 2);
      ctx.lineTo(w, h / 2);
      ctx.stroke();
    };

    if (!isRunning) {
      drawGrid();
      return;
    }

    let rafId = 0;
    const render = () => {
      drawGrid();
      const now = performance.now();
      trailRef.current = trailRef.current.filter((p) => now - p.time < 600);
      const pts = trailRef.current;
      if (pts.length > 1) {
        for (let i = 1; i < pts.length; i++) {
          const p0 = pts[i - 1];
          const p1 = pts[i];
          const ratio = Math.max(0.08, 1 - (now - p1.time) / 600);
          ctx.strokeStyle = `rgba(96, 165, 250, ${ratio * 0.9})`;
          ctx.lineWidth = Math.max(1.5, ratio * 3);
          ctx.lineCap = 'round';
          ctx.beginPath();
          ctx.moveTo(p0.x, p0.y);
          ctx.lineTo(p1.x, p1.y);
          ctx.stroke();
        }
        const head = pts[pts.length - 1];
        ctx.fillStyle = '#60a5fa';
        ctx.beginPath();
        ctx.arc(head.x, head.y, 4, 0, Math.PI * 2);
        ctx.fill();
      }
      rafId = requestAnimationFrame(render);
    };
    rafId = requestAnimationFrame(render);
    return () => cancelAnimationFrame(rafId);
  }, [isRunning]);

  const handleStart = () => {
    setIsRunning(true);
    setSessionStartPerf(performance.now());
    lastMoveTimeRef.current = null;
    lastMovePosRef.current = null;
    onToast('info', 'Click Lab Test Started', 'Click, scroll, and move inside the arena to record statistics.');
  };

  const handleStop = () => {
    setIsRunning(false);
    setSessionStartPerf(null);
    setActiveButtons({});
    setVelocity(0);
    onToast('info', 'Click Lab Test Stopped', 'Session paused. Export results or reset counters anytime.');
  };

  const handleReset = () => {
    setIsRunning(false);
    setSessionStartPerf(null);
    onUpdateMetrics(INITIAL_CLICK_LAB_METRICS);
    setEventLog([]);
    setActiveButtons({});
    setVelocity(0);
    trailRef.current = [];
    lastClickByButtonRef.current = {};
    moveIntervalsRef.current = [];
    onToast('info', 'Counters Reset', 'Click Lab session statistics cleared.');
  };

  const totalClicks =
    metrics.leftClicks +
    metrics.rightClicks +
    metrics.middleClicks +
    metrics.backButtonClicks +
    metrics.forwardButtonClicks;

  const cps =
    metrics.sessionDurationMs > 250
      ? (totalClicks / (metrics.sessionDurationMs / 1000)).toFixed(2)
      : '0.00';

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    onPointerObserved();
    if (!isRunning) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const x = Math.round(((e.clientX - rect.left) / rect.width) * 720);
    const y = Math.round(((e.clientY - rect.top) / rect.height) * 300);
    const now = performance.now();

    setCursorPos({ x: Math.round(e.clientX - rect.left), y: Math.round(e.clientY - rect.top) });
    trailRef.current.push({ x, y, time: now });
    if (trailRef.current.length > 90) trailRef.current.shift();

    if (lastMovePosRef.current && lastMoveTimeRef.current !== null) {
      const dist = Math.hypot(x - lastMovePosRef.current.x, y - lastMovePosRef.current.y);
      const dtMs = now - lastMoveTimeRef.current;
      if (dtMs > 0.4 && dtMs < 80) {
        const vel = Math.round((dist / dtMs) * 1000);
        setVelocity(vel);
        moveIntervalsRef.current.push(dtMs);
        if (moveIntervalsRef.current.length > 35) moveIntervalsRef.current.shift();
        const avg =
          moveIntervalsRef.current.reduce((a, b) => a + b, 0) /
          moveIntervalsRef.current.length;
        const estHz = avg > 0 ? Math.min(1000, Math.round(1000 / avg)) : 0;
        if (dist > 0) {
          onUpdateMetrics((prev) => ({
            ...prev,
            totalDistancePx: Math.round(prev.totalDistancePx + dist),
            peakVelocityPxPerSec: Math.max(prev.peakVelocityPxPerSec, vel),
            estimatedPollingHz: estHz || prev.estimatedPollingHz,
          }));
        }
      }
    }
    lastMovePosRef.current = { x, y };
    lastMoveTimeRef.current = now;
  };

  const handleMouseDown = (e: React.MouseEvent<HTMLDivElement>) => {
    onPointerObserved();
    if (!isRunning) return;
    e.preventDefault();

    const btn = e.button;
    const nowPerf = performance.now();
    const prevTime = lastClickByButtonRef.current[btn];
    const deltaMs = prevTime !== undefined ? Math.max(0.1, nowPerf - prevTime) : null;
    lastClickByButtonRef.current[btn] = nowPerf;

    const isFault = deltaMs !== null && deltaMs < faultThresholdMs;
    const label = getButtonName(btn);
    const rect = e.currentTarget.getBoundingClientRect();
    const coords = `${Math.round(e.clientX - rect.left)}, ${Math.round(e.clientY - rect.top)}`;

    setActiveButtons((prev) => ({ ...prev, [btn]: true }));

    onUpdateMetrics((prev) => {
      const nextCount = deltaMs !== null ? prev.clickIntervalCount + 1 : prev.clickIntervalCount;
      const nextSum = deltaMs !== null ? prev.clickIntervalSumMs + deltaMs : prev.clickIntervalSumMs;
      return {
        ...prev,
        leftClicks: btn === 0 ? prev.leftClicks + 1 : prev.leftClicks,
        middleClicks: btn === 1 ? prev.middleClicks + 1 : prev.middleClicks,
        rightClicks: btn === 2 ? prev.rightClicks + 1 : prev.rightClicks,
        backButtonClicks: btn === 3 ? prev.backButtonClicks + 1 : prev.backButtonClicks,
        forwardButtonClicks: btn === 4 ? prev.forwardButtonClicks + 1 : prev.forwardButtonClicks,
        fastestDoubleClickMs:
          deltaMs !== null
            ? prev.fastestDoubleClickMs === null
              ? deltaMs
              : Math.min(prev.fastestDoubleClickMs, deltaMs)
            : prev.fastestDoubleClickMs,
        slowestClickIntervalMs:
          deltaMs !== null
            ? prev.slowestClickIntervalMs === null
              ? deltaMs
              : Math.max(prev.slowestClickIntervalMs, deltaMs)
            : prev.slowestClickIntervalMs,
        clickIntervalCount: nextCount,
        clickIntervalSumMs: nextSum,
        averageClickIntervalMs: nextCount > 0 ? nextSum / nextCount : null,
        potentialDoubleClickFaults: isFault
          ? prev.potentialDoubleClickFaults + 1
          : prev.potentialDoubleClickFaults,
        lastButtonEventLabel: label,
        lastEventTimestamp: new Date().toISOString(),
      };
    });

    setEventLog((prev) => [
      {
        id: `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        buttonName: label,
        buttonCode: btn,
        deltaFromPreviousSameButtonMs: deltaMs,
        isBounceFault: isFault,
        coords,
        timestamp: new Date().toLocaleTimeString([], { hour12: false }),
      },
      ...prev.slice(0, 29),
    ]);
  };

  const handleMouseUp = (e: React.MouseEvent<HTMLDivElement>) => {
    if (!isRunning) return;
    e.preventDefault();
    setActiveButtons((prev) => ({ ...prev, [e.button]: false }));
  };

  const handleWheel = (e: React.WheelEvent<HTMLDivElement>) => {
    onPointerObserved();
    if (!isRunning) return;
    const dy = e.deltaY;
    const dx = e.deltaX;
    if (dy < 0) setActiveScrollDir('up');
    else if (dy > 0) setActiveScrollDir('down');

    if (scrollTimerRef.current !== null) window.clearTimeout(scrollTimerRef.current);
    scrollTimerRef.current = window.setTimeout(() => setActiveScrollDir(null), 160);

    onUpdateMetrics((prev) => ({
      ...prev,
      scrollUpTicks: dy < 0 ? prev.scrollUpTicks + 1 : prev.scrollUpTicks,
      scrollDownTicks: dy > 0 ? prev.scrollDownTicks + 1 : prev.scrollDownTicks,
      scrollLeftTicks: dx < 0 ? prev.scrollLeftTicks + 1 : prev.scrollLeftTicks,
      scrollRightTicks: dx > 0 ? prev.scrollRightTicks + 1 : prev.scrollRightTicks,
      lastButtonEventLabel:
        dy < 0 ? 'Scroll Up' : dy > 0 ? 'Scroll Down' : 'Horizontal Scroll',
      lastEventTimestamp: new Date().toISOString(),
    }));
  };

  const exportJson = () => {
    triggerFileDownload(
      `mousefx-click-lab-${new Date().toISOString().slice(0, 10)}.json`,
      JSON.stringify(
        {
          exportedAt: new Date().toISOString(),
          faultThresholdMs,
          totalClicks,
          clicksPerSecond: Number(cps),
          metrics,
          events: eventLog,
        },
        null,
        2
      ),
      'application/json;charset=utf-8'
    );
    onToast('success', 'Results Exported', 'Click Lab JSON report downloaded.');
  };

  return (
    <div className="space-y-5 mfx-page-enter">
      {/* Control Toolbar */}
      <section className="mfx-card p-4 lg:p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="space-y-1">
          <div className="flex items-center gap-2.5">
            <span
              className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-medium border ${
                isRunning
                  ? 'bg-emerald-500/12 border-emerald-500/30 text-emerald-300'
                  : 'bg-white/[0.04] border-white/[0.08] text-zinc-400'
              }`}
            >
              <span
                className={`w-1.5 h-1.5 rounded-full ${
                  isRunning ? 'bg-emerald-400' : 'bg-zinc-500'
                }`}
              />
              <span>{isRunning ? 'Test Running' : 'Test Idle'}</span>
            </span>
            <span className="font-mono text-xs text-zinc-300">
              {formatDuration(metrics.sessionDurationMs)}
            </span>
            <span className="text-xs text-zinc-500">· Bounce alert &lt;{faultThresholdMs} ms</span>
          </div>
          <p className="text-xs text-zinc-400">
            Captures pointer events strictly inside the test arena — never blocks or alters normal Windows mouse operation.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          {!isRunning ? (
            <button type="button" onClick={handleStart} className="mfx-btn mfx-btn-primary">
              <Play className="w-3.5 h-3.5" />
              <span>Start Test</span>
            </button>
          ) : (
            <button type="button" onClick={handleStop} className="mfx-btn mfx-btn-danger">
              <Square className="w-3.5 h-3.5" />
              <span>Stop Test</span>
            </button>
          )}
          <button type="button" onClick={handleReset} className="mfx-btn mfx-btn-secondary">
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Reset</span>
          </button>
          <button type="button" onClick={exportJson} className="mfx-btn mfx-btn-secondary">
            <Download className="w-3.5 h-3.5" />
            <span>Export Results</span>
          </button>
        </div>
      </section>

      {/* Summary Stats */}
      <section className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-6 gap-3">
        <div className="mfx-card p-3.5">
          <div className="text-[11px] text-zinc-500">Total Clicks</div>
          <div className="mt-1 text-xl font-semibold font-mono tabular-nums text-zinc-100">
            {totalClicks}
          </div>
        </div>
        <div className="mfx-card p-3.5">
          <div className="text-[11px] text-zinc-500">Click Rate</div>
          <div className="mt-1 text-xl font-semibold font-mono tabular-nums text-zinc-100">
            {cps} <span className="text-[11px] text-zinc-500">CPS</span>
          </div>
        </div>
        <div className="mfx-card p-3.5">
          <div className="text-[11px] text-zinc-500">Fastest Interval</div>
          <div className="mt-1 text-xl font-semibold font-mono tabular-nums text-zinc-100">
            {metrics.fastestDoubleClickMs !== null
              ? `${metrics.fastestDoubleClickMs.toFixed(0)}`
              : '—'}{' '}
            <span className="text-[11px] text-zinc-500">ms</span>
          </div>
        </div>
        <div className="mfx-card p-3.5">
          <div className="text-[11px] text-zinc-500">Avg Interval</div>
          <div className="mt-1 text-xl font-semibold font-mono tabular-nums text-zinc-100">
            {metrics.averageClickIntervalMs !== null
              ? `${metrics.averageClickIntervalMs.toFixed(0)}`
              : '—'}{' '}
            <span className="text-[11px] text-zinc-500">ms</span>
          </div>
        </div>
        <div className="mfx-card p-3.5">
          <div className="text-[11px] text-zinc-500">Double-Click Alerts</div>
          <div
            className={`mt-1 text-xl font-semibold font-mono tabular-nums ${
              metrics.potentialDoubleClickFaults > 0 ? 'text-amber-400' : 'text-emerald-400'
            }`}
          >
            {metrics.potentialDoubleClickFaults}
          </div>
        </div>
        <div className="mfx-card p-3.5">
          <div className="text-[11px] text-zinc-500">Est. Report Rate</div>
          <div className="mt-1 text-xl font-semibold font-mono tabular-nums text-zinc-100">
            {metrics.estimatedPollingHz > 0 ? metrics.estimatedPollingHz : '—'}{' '}
            <span className="text-[11px] text-zinc-500">Hz</span>
          </div>
        </div>
      </section>

      {/* Arena + Live Switch Map */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5">
        <section className="xl:col-span-8 mfx-card p-5 space-y-4">
          <div className="flex items-center justify-between text-xs">
            <span className="font-semibold text-zinc-100">Interactive Test Surface</span>
            <span className="font-mono text-zinc-500">
              X:{cursorPos.x} Y:{cursorPos.y} · {velocity} px/s
            </span>
          </div>

          <div
            onPointerMove={handlePointerMove}
            onMouseDown={handleMouseDown}
            onMouseUp={handleMouseUp}
            onWheel={handleWheel}
            onContextMenu={(e) => {
              if (isRunning) e.preventDefault();
            }}
            role="region"
            aria-label="Click Lab input arena"
            className={`relative h-[300px] w-full rounded-xl bg-[#08090c] border overflow-hidden select-none transition-colors ${
              isRunning
                ? 'border-[var(--accent-border)] cursor-crosshair'
                : 'border-white/[0.06] cursor-default'
            }`}
          >
            <canvas
              ref={canvasRef}
              width={720}
              height={300}
              className="w-full h-full block pointer-events-none"
            />
            {!isRunning && (
              <div className="absolute inset-0 flex flex-col items-center justify-center bg-black/35 text-center p-4">
                <p className="text-sm font-medium text-zinc-200">Click &ldquo;Start Test&rdquo; to begin measuring inputs</p>
                <p className="text-xs text-zinc-500 mt-1">
                  Right-click menus are suppressed only inside this area while testing is active.
                </p>
              </div>
            )}
          </div>

          {/* Individual Button Counts */}
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2.5">
            {[
              { label: 'Left (M1)', count: metrics.leftClicks, active: activeButtons[0] },
              { label: 'Right (M2)', count: metrics.rightClicks, active: activeButtons[2] },
              { label: 'Middle (M3)', count: metrics.middleClicks, active: activeButtons[1] },
              { label: 'Back (X1)', count: metrics.backButtonClicks, active: activeButtons[3] },
              { label: 'Forward (X2)', count: metrics.forwardButtonClicks, active: activeButtons[4] },
              {
                label: 'Scroll U/D',
                count: `${metrics.scrollUpTicks}/${metrics.scrollDownTicks}`,
                active: Boolean(activeScrollDir),
              },
            ].map((item) => (
              <div
                key={item.label}
                className={`p-3 rounded-lg border transition-colors ${
                  item.active
                    ? 'border-[var(--accent)] bg-[var(--accent-soft)]'
                    : 'border-white/[0.06] bg-[#161820]'
                }`}
              >
                <div className="text-[11px] text-zinc-500">{item.label}</div>
                <div className="text-base font-semibold font-mono tabular-nums text-zinc-100 mt-0.5">
                  {item.count}
                </div>
              </div>
            ))}
          </div>
        </section>

        <section className="xl:col-span-4 mfx-card p-5 flex flex-col justify-between gap-4">
          <div className="flex items-center justify-between">
            <div>
              <h3 className="text-sm font-semibold text-zinc-100">Live Switch Map</h3>
              <p className="text-[11.5px] text-zinc-500">Lights up as buttons actuate</p>
            </div>
            <div className="flex items-center gap-1">
              <span
                className={`p-1 rounded border ${
                  activeScrollDir === 'up'
                    ? 'border-[var(--accent)] text-[var(--accent-text)] bg-[var(--accent-soft)]'
                    : 'border-white/[0.06] text-zinc-600'
                }`}
              >
                <ArrowUp className="w-3.5 h-3.5" />
              </span>
              <span
                className={`p-1 rounded border ${
                  activeScrollDir === 'down'
                    ? 'border-[var(--accent)] text-[var(--accent-text)] bg-[var(--accent-soft)]'
                    : 'border-white/[0.06] text-zinc-600'
                }`}
              >
                <ArrowDown className="w-3.5 h-3.5" />
              </span>
            </div>
          </div>

          <div className="rounded-xl bg-[#0a0b0f] border border-white/[0.06] py-4 px-3 flex items-center justify-center flex-1">
            <div className="w-52 h-64">
              <Gm333Svg
                mode="click-lab"
                activeSwitches={activeButtons}
                activeScrollDir={activeScrollDir}
              />
            </div>
          </div>

          <div className="text-xs text-zinc-400 flex items-center justify-between pt-2 border-t border-white/[0.06]">
            <span>Last event</span>
            <span className="font-mono text-zinc-200">{metrics.lastButtonEventLabel}</span>
          </div>
        </section>
      </div>

      {/* Recent Event Table */}
      <section className="mfx-card p-5 space-y-3">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Activity className="w-4 h-4 text-zinc-400" />
            <h3 className="text-sm font-semibold text-zinc-100">Recent Click Events</h3>
          </div>
          <span className="text-xs text-zinc-500">Latest 30 events</span>
        </div>

        {eventLog.length === 0 ? (
          <div className="rounded-lg border border-dashed border-white/[0.08] py-8 text-center text-xs text-zinc-500">
            No click events captured yet.
          </div>
        ) : (
          <div className="overflow-x-auto rounded-lg border border-white/[0.06]">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-[#0d0e13] border-b border-white/[0.06] text-zinc-500">
                  <th className="py-2 px-3 font-medium">Time</th>
                  <th className="py-2 px-3 font-medium">Button</th>
                  <th className="py-2 px-3 font-medium">Coords</th>
                  <th className="py-2 px-3 font-medium text-right">Interval</th>
                  <th className="py-2 px-3 font-medium text-right">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/[0.05]">
                {eventLog.map((item) => (
                  <tr key={item.id} className="hover:bg-white/[0.02]">
                    <td className="py-2 px-3 font-mono text-zinc-500">{item.timestamp}</td>
                    <td className="py-2 px-3 text-zinc-200 font-medium">{item.buttonName}</td>
                    <td className="py-2 px-3 font-mono text-zinc-400">{item.coords}</td>
                    <td className="py-2 px-3 font-mono text-right text-zinc-300">
                      {item.deltaFromPreviousSameButtonMs !== null
                        ? `${item.deltaFromPreviousSameButtonMs.toFixed(1)} ms`
                        : 'Initial'}
                    </td>
                    <td className="py-2 px-3 text-right">
                      {item.isBounceFault ? (
                        <span className="inline-flex items-center gap-1 text-amber-400 font-medium">
                          <AlertTriangle className="w-3 h-3" />
                          <span>Bounce</span>
                        </span>
                      ) : (
                        <span className="text-emerald-400">Nominal</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
};
