import React, { useEffect, useRef, useState } from 'react';
import {
  Activity,
  AlertTriangle,
  ArrowDown,
  ArrowUp,
  Crosshair,
  MousePointerClick,
  RotateCcw,
} from 'lucide-react';
import { ClickLabSessionMetrics } from '../types/mousefx';

interface ClickEventLogItem {
  id: string;
  buttonName: string;
  buttonCode: number;
  deltaFromPreviousSameButtonMs: number | null;
  isBounceFault: boolean;
  coords: string;
  timestamp: string;
}

interface TrailPoint {
  x: number;
  y: number;
  time: number;
}

interface ClickLabModuleProps {
  metrics: ClickLabSessionMetrics;
  faultThresholdMs: number;
  onUpdateMetrics: React.Dispatch<React.SetStateAction<ClickLabSessionMetrics>>;
  onResetMetrics: () => void;
  onPointerActivityObserved: () => void;
}

export const ClickLabModule: React.FC<ClickLabModuleProps> = ({
  metrics,
  faultThresholdMs,
  onUpdateMetrics,
  onResetMetrics,
  onPointerActivityObserved,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const trailRef = useRef<TrailPoint[]>([]);
  const lastMoveTimeRef = useRef<number | null>(null);
  const lastMovePosRef = useRef<{ x: number; y: number } | null>(null);
  const moveIntervalsRef = useRef<number[]>([]);
  const lastClickByButtonRef = useRef<Record<number, number>>({});

  const [activeButtons, setActiveButtons] = useState<Record<number, boolean>>({});
  const [activeScrollDir, setActiveScrollDir] = useState<'up' | 'down' | null>(null);
  const [cursorPos, setCursorPos] = useState<{ x: number; y: number }>({ x: 0, y: 0 });
  const [currentVelocity, setCurrentVelocity] = useState<number>(0);
  const [lastWheelDelta, setLastWheelDelta] = useState<number>(0);
  const [eventLog, setEventLog] = useState<ClickEventLogItem[]>([]);

  // Render smooth movement visualization on the HTML5 canvas
  useEffect(() => {
    let animationFrameId: number;

    const renderCanvas = () => {
      const canvas = canvasRef.current;
      if (canvas) {
        const ctx = canvas.getContext('2d');
        if (ctx) {
          const width = canvas.width;
          const height = canvas.height;
          ctx.clearRect(0, 0, width, height);

          // Subtle technical coordinate grid
          ctx.strokeStyle = 'rgba(148, 163, 184, 0.1)';
          ctx.lineWidth = 1;
          const step = 32;
          for (let x = step; x < width; x += step) {
            ctx.beginPath();
            ctx.moveTo(x, 0);
            ctx.lineTo(x, height);
            ctx.stroke();
          }
          for (let y = step; y < height; y += step) {
            ctx.beginPath();
            ctx.moveTo(0, y);
            ctx.lineTo(width, y);
            ctx.stroke();
          }

          // Center crosshair axis
          ctx.strokeStyle = 'rgba(148, 163, 184, 0.2)';
          ctx.beginPath();
          ctx.moveTo(width / 2, 0);
          ctx.lineTo(width / 2, height);
          ctx.moveTo(0, height / 2);
          ctx.lineTo(width, height / 2);
          ctx.stroke();

          // Prune trail points older than 650ms
          const now = performance.now();
          trailRef.current = trailRef.current.filter((pt) => now - pt.time < 650);
          const pts = trailRef.current;

          if (pts.length > 1) {
            for (let i = 1; i < pts.length; i++) {
              const p0 = pts[i - 1];
              const p1 = pts[i];
              const ageRatio = 1 - (now - p1.time) / 650;
              ctx.strokeStyle = `rgba(56, 189, 248, ${Math.max(0.08, ageRatio * 0.9)})`;
              ctx.lineWidth = Math.max(1.5, ageRatio * 3.5);
              ctx.lineCap = 'round';
              ctx.beginPath();
              ctx.moveTo(p0.x, p0.y);
              ctx.lineTo(p1.x, p1.y);
              ctx.stroke();
            }

            const head = pts[pts.length - 1];
            ctx.fillStyle = '#38BDF8';
            ctx.beginPath();
            ctx.arc(head.x, head.y, 4.5, 0, Math.PI * 2);
            ctx.fill();

            ctx.strokeStyle = 'rgba(56, 189, 248, 0.45)';
            ctx.lineWidth = 1.5;
            ctx.beginPath();
            ctx.arc(head.x, head.y, 10, 0, Math.PI * 2);
            ctx.stroke();
          }
        }
      }
      animationFrameId = requestAnimationFrame(renderCanvas);
    };

    animationFrameId = requestAnimationFrame(renderCanvas);
    return () => cancelAnimationFrame(animationFrameId);
  }, []);

  const getButtonLabel = (button: number): string => {
    switch (button) {
      case 0:
        return 'Left Click (M1)';
      case 1:
        return 'Middle Wheel Click (M3)';
      case 2:
        return 'Right Click (M2)';
      case 3:
        return 'Side Back (XButton1 / M4)';
      case 4:
        return 'Side Forward (XButton2 / M5)';
      default:
        return `Aux Button (${button})`;
    }
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    onPointerActivityObserved();
    const rect = e.currentTarget.getBoundingClientRect();
    const x = Math.round(e.clientX - rect.left);
    const y = Math.round(e.clientY - rect.top);
    const now = performance.now();

    setCursorPos({ x, y });
    trailRef.current.push({ x, y, time: now });
    if (trailRef.current.length > 90) {
      trailRef.current.shift();
    }

    let distanceDelta = 0;
    let instantVelocity = 0;
    let estimatedHz = metrics.estimatedPollingHz;

    if (lastMovePosRef.current && lastMoveTimeRef.current !== null) {
      const dx = x - lastMovePosRef.current.x;
      const dy = y - lastMovePosRef.current.y;
      distanceDelta = Math.hypot(dx, dy);
      const dtMs = now - lastMoveTimeRef.current;

      if (dtMs > 0.4 && dtMs < 80) {
        instantVelocity = Math.round((distanceDelta / dtMs) * 1000);
        setCurrentVelocity(instantVelocity);
        moveIntervalsRef.current.push(dtMs);
        if (moveIntervalsRef.current.length > 35) {
          moveIntervalsRef.current.shift();
        }
        const avgInterval =
          moveIntervalsRef.current.reduce((a, b) => a + b, 0) /
          moveIntervalsRef.current.length;
        if (avgInterval > 0) {
          estimatedHz = Math.min(1000, Math.round(1000 / avgInterval));
        }
      }
    }

    lastMovePosRef.current = { x, y };
    lastMoveTimeRef.current = now;

    if (distanceDelta > 0) {
      onUpdateMetrics((prev) => ({
        ...prev,
        totalDistancePx: Math.round(prev.totalDistancePx + distanceDelta),
        peakVelocityPxPerSec: Math.max(prev.peakVelocityPxPerSec, instantVelocity),
        estimatedPollingHz: estimatedHz || prev.estimatedPollingHz,
      }));
    }
  };

  const handleMouseDown = (e: React.MouseEvent<HTMLDivElement>) => {
    e.preventDefault();
    onPointerActivityObserved();

    const btn = e.button;
    const nowPerf = performance.now();
    const prevClickTime = lastClickByButtonRef.current[btn];
    const deltaMs =
      prevClickTime !== undefined ? Math.max(0.1, nowPerf - prevClickTime) : null;
    lastClickByButtonRef.current[btn] = nowPerf;

    const isFault = deltaMs !== null && deltaMs < faultThresholdMs;
    const label = getButtonLabel(btn);
    const rect = e.currentTarget.getBoundingClientRect();
    const cx = Math.round(e.clientX - rect.left);
    const cy = Math.round(e.clientY - rect.top);

    setActiveButtons((prev) => ({ ...prev, [btn]: true }));

    onUpdateMetrics((prev) => {
      const nextFastest =
        deltaMs !== null
          ? prev.fastestDoubleClickMs === null
            ? deltaMs
            : Math.min(prev.fastestDoubleClickMs, deltaMs)
          : prev.fastestDoubleClickMs;

      return {
        ...prev,
        leftClicks: btn === 0 ? prev.leftClicks + 1 : prev.leftClicks,
        middleClicks: btn === 1 ? prev.middleClicks + 1 : prev.middleClicks,
        rightClicks: btn === 2 ? prev.rightClicks + 1 : prev.rightClicks,
        backButtonClicks: btn === 3 ? prev.backButtonClicks + 1 : prev.backButtonClicks,
        forwardButtonClicks:
          btn === 4 ? prev.forwardButtonClicks + 1 : prev.forwardButtonClicks,
        fastestDoubleClickMs: nextFastest,
        potentialDoubleClickFaults: isFault
          ? prev.potentialDoubleClickFaults + 1
          : prev.potentialDoubleClickFaults,
        lastButtonEventLabel: label,
        lastEventTimestamp: new Date().toISOString(),
      };
    });

    const newEntry: ClickEventLogItem = {
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      buttonName: label,
      buttonCode: btn,
      deltaFromPreviousSameButtonMs: deltaMs,
      isBounceFault: isFault,
      coords: `${cx}, ${cy}`,
      timestamp: new Date().toLocaleTimeString(),
    };

    setEventLog((prev) => [newEntry, ...prev.slice(0, 19)]);
  };

  const handleMouseUp = (e: React.MouseEvent<HTMLDivElement>) => {
    e.preventDefault();
    const btn = e.button;
    setActiveButtons((prev) => ({ ...prev, [btn]: false }));
  };

  const handleWheel = (e: React.WheelEvent<HTMLDivElement>) => {
    onPointerActivityObserved();
    const dy = e.deltaY;
    const dx = e.deltaX;
    setLastWheelDelta(Math.round(dy !== 0 ? dy : dx));

    if (dy < 0) {
      setActiveScrollDir('up');
    } else if (dy > 0) {
      setActiveScrollDir('down');
    }

    window.setTimeout(() => {
      setActiveScrollDir(null);
    }, 160);

    onUpdateMetrics((prev) => ({
      ...prev,
      scrollUpTicks: dy < 0 ? prev.scrollUpTicks + 1 : prev.scrollUpTicks,
      scrollDownTicks: dy > 0 ? prev.scrollDownTicks + 1 : prev.scrollDownTicks,
      scrollLeftTicks: dx < 0 ? prev.scrollLeftTicks + 1 : prev.scrollLeftTicks,
      scrollRightTicks: dx > 0 ? prev.scrollRightTicks + 1 : prev.scrollRightTicks,
      lastButtonEventLabel:
        dy < 0 ? 'Scroll Wheel Up' : dy > 0 ? 'Scroll Wheel Down' : 'Horizontal Scroll',
      lastEventTimestamp: new Date().toISOString(),
    }));
  };

  const handleResetAll = () => {
    onResetMetrics();
    setEventLog([]);
    setCurrentVelocity(0);
    setLastWheelDelta(0);
    lastClickByButtonRef.current = {};
    moveIntervalsRef.current = [];
  };

  return (
    <div className="space-y-6">
      {/* Header Bar */}
      <section className="bg-white dark:bg-[#14171F] border border-neutral-200 dark:border-[#232834] rounded-xl p-6 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 text-xs text-neutral-500 dark:text-neutral-400">
            <span className="font-medium text-emerald-600 dark:text-emerald-400">
              Verified Software Instrumentation
            </span>
            <span aria-hidden="true">·</span>
            <span className="font-mono tabular-nums">
              Bounce Fault Threshold: &lt;{faultThresholdMs} ms
            </span>
          </div>
          <h1 className="text-xl font-bold text-neutral-900 dark:text-neutral-100 mt-1">
            Click Lab &amp; Switch Telemetry Arena
          </h1>
          <p className="text-xs text-neutral-600 dark:text-neutral-400 mt-0.5">
            Move, click, and scroll inside the interactive arena below to test Left, Right, Middle,
            Scroll Wheel, and Side (XButton1 / XButton2) switches in real time.
          </p>
        </div>

        <button
          type="button"
          onClick={handleResetAll}
          className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold rounded-lg bg-neutral-100 dark:bg-[#1D222D] text-neutral-800 dark:text-neutral-200 border border-neutral-300 dark:border-[#2E3545] hover:bg-neutral-200 dark:hover:bg-[#262C3A] transition-colors cursor-pointer whitespace-nowrap shrink-0"
        >
          <RotateCcw className="w-3.5 h-3.5" />
          <span>Reset Session Telemetry</span>
        </button>
      </section>

      {/* Main Split: Interactive Movement & Click Arena (7 cols) + Live Physical Mouse Schematic (5 cols) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
        {/* Left 7 Cols: Movement & Click Capture Surface */}
        <section className="lg:col-span-7 bg-white dark:bg-[#14171F] border border-neutral-200 dark:border-[#232834] rounded-xl p-6 flex flex-col justify-between">
          <div className="flex items-center justify-between gap-4 mb-3">
            <div className="flex items-center gap-2">
              <Crosshair className="w-4 h-4 text-sky-500" />
              <h2 className="text-sm font-semibold text-neutral-900 dark:text-neutral-100">
                Interactive Pointer &amp; Switch Test Arena
              </h2>
            </div>
            <div className="text-xs font-mono tabular-nums text-neutral-500 dark:text-neutral-400">
              X: {cursorPos.x}px · Y: {cursorPos.y}px · {currentVelocity} px/s
            </div>
          </div>

          {/* Interactive Test Surface */}
          <div
            onPointerMove={handlePointerMove}
            onMouseDown={handleMouseDown}
            onMouseUp={handleMouseUp}
            onWheel={handleWheel}
            onContextMenu={(e) => e.preventDefault()}
            className="relative w-full h-[320px] rounded-lg bg-neutral-950 border border-neutral-800 overflow-hidden cursor-crosshair select-none"
            role="region"
            aria-label="Interactive Mouse Movement and Click Test Arena"
          >
            <canvas
              ref={canvasRef}
              width={720}
              height={320}
              className="w-full h-full block pointer-events-none"
            />

            {/* Top-left HUD Overlay */}
            <div className="absolute top-3 left-3 pointer-events-none space-y-1 text-xs font-mono tabular-nums text-neutral-300 bg-neutral-900/80 border border-neutral-800 rounded-md px-3 py-2">
              <div>
                EST. REPORT RATE:{' '}
                <span className="text-sky-400 font-semibold">
                  {metrics.estimatedPollingHz > 0 ? `${metrics.estimatedPollingHz} Hz` : 'Move mouse'}
                </span>
              </div>
              <div>
                PEAK VELOCITY:{' '}
                <span className="text-neutral-100 font-semibold">
                  {metrics.peakVelocityPxPerSec} px/s
                </span>
              </div>
              <div>
                TRAVEL DISTANCE:{' '}
                <span className="text-neutral-100 font-semibold">
                  {metrics.totalDistancePx.toLocaleString()} px
                </span>
              </div>
            </div>

            {/* Bottom instruction overlay */}
            <div className="absolute bottom-3 left-3 right-3 pointer-events-none flex items-center justify-between text-[11px] font-mono text-neutral-400 bg-neutral-900/80 border border-neutral-800 rounded-md px-3 py-1.5">
              <span>
                Right-click &amp; Middle-click menus are suppressed inside this arena for pure switch testing
              </span>
              <span className="text-sky-400 shrink-0 ml-2">
                Last: {metrics.lastButtonEventLabel}
              </span>
            </div>
          </div>

          {/* 6-Switch Live Counter Strip */}
          <div className="mt-4 grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2.5">
            <div
              className={`rounded-lg border p-3 transition-colors ${
                activeButtons[0]
                  ? 'bg-sky-500/15 border-sky-500 text-sky-400'
                  : 'bg-neutral-50 dark:bg-[#10131A] border-neutral-200 dark:border-[#232834]'
              }`}
            >
              <div className="text-[11px] text-neutral-500 dark:text-neutral-400">
                Left (M1)
              </div>
              <div className="mt-1 text-lg font-bold font-mono tabular-nums text-neutral-900 dark:text-neutral-100">
                {metrics.leftClicks}
              </div>
            </div>

            <div
              className={`rounded-lg border p-3 transition-colors ${
                activeButtons[2]
                  ? 'bg-sky-500/15 border-sky-500 text-sky-400'
                  : 'bg-neutral-50 dark:bg-[#10131A] border-neutral-200 dark:border-[#232834]'
              }`}
            >
              <div className="text-[11px] text-neutral-500 dark:text-neutral-400">
                Right (M2)
              </div>
              <div className="mt-1 text-lg font-bold font-mono tabular-nums text-neutral-900 dark:text-neutral-100">
                {metrics.rightClicks}
              </div>
            </div>

            <div
              className={`rounded-lg border p-3 transition-colors ${
                activeButtons[1]
                  ? 'bg-sky-500/15 border-sky-500 text-sky-400'
                  : 'bg-neutral-50 dark:bg-[#10131A] border-neutral-200 dark:border-[#232834]'
              }`}
            >
              <div className="text-[11px] text-neutral-500 dark:text-neutral-400">
                Middle (M3)
              </div>
              <div className="mt-1 text-lg font-bold font-mono tabular-nums text-neutral-900 dark:text-neutral-100">
                {metrics.middleClicks}
              </div>
            </div>

            <div
              className={`rounded-lg border p-3 transition-colors ${
                activeButtons[3]
                  ? 'bg-sky-500/15 border-sky-500 text-sky-400'
                  : 'bg-neutral-50 dark:bg-[#10131A] border-neutral-200 dark:border-[#232834]'
              }`}
            >
              <div className="text-[11px] text-neutral-500 dark:text-neutral-400">
                Side Back (X1)
              </div>
              <div className="mt-1 text-lg font-bold font-mono tabular-nums text-neutral-900 dark:text-neutral-100">
                {metrics.backButtonClicks}
              </div>
            </div>

            <div
              className={`rounded-lg border p-3 transition-colors ${
                activeButtons[4]
                  ? 'bg-sky-500/15 border-sky-500 text-sky-400'
                  : 'bg-neutral-50 dark:bg-[#10131A] border-neutral-200 dark:border-[#232834]'
              }`}
            >
              <div className="text-[11px] text-neutral-500 dark:text-neutral-400">
                Side Fwd (X2)
              </div>
              <div className="mt-1 text-lg font-bold font-mono tabular-nums text-neutral-900 dark:text-neutral-100">
                {metrics.forwardButtonClicks}
              </div>
            </div>

            <div
              className={`rounded-lg border p-3 transition-colors ${
                activeScrollDir !== null
                  ? 'bg-sky-500/15 border-sky-500 text-sky-400'
                  : 'bg-neutral-50 dark:bg-[#10131A] border-neutral-200 dark:border-[#232834]'
              }`}
            >
              <div className="text-[11px] text-neutral-500 dark:text-neutral-400">
                Scroll Up/Dn
              </div>
              <div className="mt-1 text-lg font-bold font-mono tabular-nums text-neutral-900 dark:text-neutral-100">
                {metrics.scrollUpTicks}/{metrics.scrollDownTicks}
              </div>
            </div>
          </div>
        </section>

        {/* Right 5 Cols: Interactive Physical GM333 Switch Schematic & Bounce Diagnostics */}
        <section className="lg:col-span-5 bg-white dark:bg-[#14171F] border border-neutral-200 dark:border-[#232834] rounded-xl p-6 flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between pb-4 border-b border-neutral-200 dark:border-[#232834]">
              <div>
                <h2 className="text-sm font-semibold text-neutral-900 dark:text-neutral-100">
                  ANT Esports GM333 Physical Switch Map
                </h2>
                <p className="text-xs text-neutral-500 dark:text-neutral-400 mt-0.5">
                  Highlights active switches and scroll encoder direction in real time
                </p>
              </div>
              <MousePointerClick className="w-4 h-4 text-sky-500" />
            </div>

            {/* Interactive SVG Hardware Diagram */}
            <div className="my-5 flex items-center justify-center">
              <div className="relative w-56 h-72 flex items-center justify-center">
                <svg
                  viewBox="0 0 220 300"
                  className="w-full h-full"
                  aria-label="ANT Esports GM333 Switch Layout"
                >
                  {/* Outer Mouse Chassis */}
                  <path
                    d="M55,35 C55,15 165,15 165,35 L175,140 C180,215 160,280 110,280 C60,280 40,215 45,140 Z"
                    fill="#181C26"
                    stroke="#2E3648"
                    strokeWidth="2.5"
                  />

                  {/* Left Click Plate (M1) */}
                  <path
                    d="M57,38 C57,24 106,20 106,20 L106,118 L48,118 L57,38 Z"
                    fill={activeButtons[0] ? '#0284C7' : '#222836'}
                    stroke={activeButtons[0] ? '#38BDF8' : '#353E52'}
                    strokeWidth="2"
                  />
                  <text
                    x="77"
                    y="75"
                    textAnchor="middle"
                    fill={activeButtons[0] ? '#FFFFFF' : '#94A3B8'}
                    fontSize="11"
                    fontWeight="600"
                  >
                    M1
                  </text>

                  {/* Right Click Plate (M2) */}
                  <path
                    d="M163,38 C163,24 114,20 114,20 L114,118 L172,118 L163,38 Z"
                    fill={activeButtons[2] ? '#0284C7' : '#222836'}
                    stroke={activeButtons[2] ? '#38BDF8' : '#353E52'}
                    strokeWidth="2"
                  />
                  <text
                    x="143"
                    y="75"
                    textAnchor="middle"
                    fill={activeButtons[2] ? '#FFFFFF' : '#94A3B8'}
                    fontSize="11"
                    fontWeight="600"
                  >
                    M2
                  </text>

                  {/* Middle Scroll Wheel (M3) */}
                  <rect
                    x="99"
                    y="42"
                    width="22"
                    height="48"
                    rx="10"
                    fill={
                      activeButtons[1]
                        ? '#0284C7'
                        : activeScrollDir
                        ? '#0EA5E9'
                        : '#11141C'
                    }
                    stroke={activeButtons[1] || activeScrollDir ? '#38BDF8' : '#475569'}
                    strokeWidth="2"
                  />
                  <text
                    x="110"
                    y="70"
                    textAnchor="middle"
                    fill="#E2E8F0"
                    fontSize="9"
                    fontWeight="600"
                  >
                    M3
                  </text>

                  {/* Top Hardware DPI Cycle Button (Informational) */}
                  <rect
                    x="102"
                    y="98"
                    width="16"
                    height="18"
                    rx="4"
                    fill="#1D222E"
                    stroke="#334155"
                    strokeWidth="1.5"
                  />

                  {/* Side Forward Button (XButton2 / M5) */}
                  <rect
                    x="32"
                    y="122"
                    width="14"
                    height="32"
                    rx="5"
                    fill={activeButtons[4] ? '#0284C7' : '#222836'}
                    stroke={activeButtons[4] ? '#38BDF8' : '#3B4459'}
                    strokeWidth="2"
                  />
                  <text
                    x="22"
                    y="141"
                    textAnchor="end"
                    fill={activeButtons[4] ? '#38BDF8' : '#64748B'}
                    fontSize="10"
                    fontWeight="600"
                  >
                    X2
                  </text>

                  {/* Side Back Button (XButton1 / M4) */}
                  <rect
                    x="32"
                    y="160"
                    width="14"
                    height="32"
                    rx="5"
                    fill={activeButtons[3] ? '#0284C7' : '#222836'}
                    stroke={activeButtons[3] ? '#38BDF8' : '#3B4459'}
                    strokeWidth="2"
                  />
                  <text
                    x="22"
                    y="179"
                    textAnchor="end"
                    fill={activeButtons[3] ? '#38BDF8' : '#64748B'}
                    fontSize="10"
                    fontWeight="600"
                  >
                    X1
                  </text>

                  {/* Palm Emblem */}
                  <circle
                    cx="110"
                    cy="210"
                    r="22"
                    fill="none"
                    stroke="#2A3244"
                    strokeWidth="2"
                  />
                  <text
                    x="110"
                    y="214"
                    textAnchor="middle"
                    fill="#64748B"
                    fontSize="9"
                    fontWeight="700"
                  >
                    GM333
                  </text>
                </svg>

                {/* Scroll Wheel Direction Indicator Overlay */}
                <div className="absolute right-0 top-4 flex flex-col items-center gap-1 text-xs font-mono">
                  <div
                    className={`p-1.5 rounded border ${
                      activeScrollDir === 'up'
                        ? 'bg-sky-500/20 border-sky-500 text-sky-400'
                        : 'border-neutral-200 dark:border-[#232834] text-neutral-400'
                    }`}
                    title="Scroll Up Indicator"
                  >
                    <ArrowUp className="w-3.5 h-3.5" />
                  </div>
                  <div
                    className={`p-1.5 rounded border ${
                      activeScrollDir === 'down'
                        ? 'bg-sky-500/20 border-sky-500 text-sky-400'
                        : 'border-neutral-200 dark:border-[#232834] text-neutral-400'
                    }`}
                    title="Scroll Down Indicator"
                  >
                    <ArrowDown className="w-3.5 h-3.5" />
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Switch Debounce & Double-Click Integrity Summary */}
          <div className="pt-4 border-t border-neutral-200 dark:border-[#232834] space-y-2.5 text-xs">
            <div className="flex items-center justify-between">
              <span className="text-neutral-500 dark:text-neutral-400">
                Fastest Consecutive Click Interval
              </span>
              <span className="font-mono tabular-nums font-semibold text-neutral-900 dark:text-neutral-100">
                {metrics.fastestDoubleClickMs !== null
                  ? `${metrics.fastestDoubleClickMs.toFixed(1)} ms`
                  : 'Awaiting 2+ clicks'}
              </span>
            </div>

            <div className="flex items-center justify-between">
              <span className="text-neutral-500 dark:text-neutral-400">
                Unintended Bounce Faults (&lt;{faultThresholdMs}ms)
              </span>
              <span
                className={`font-mono tabular-nums font-semibold ${
                  metrics.potentialDoubleClickFaults > 0
                    ? 'text-amber-500'
                    : 'text-emerald-600 dark:text-emerald-400'
                }`}
              >
                {metrics.potentialDoubleClickFaults} detected
              </span>
            </div>

            <div className="flex items-center justify-between">
              <span className="text-neutral-500 dark:text-neutral-400">
                Last Scroll Encoder Delta
              </span>
              <span className="font-mono tabular-nums font-semibold text-neutral-900 dark:text-neutral-100">
                {lastWheelDelta} units (H: {metrics.scrollLeftTicks}/{metrics.scrollRightTicks})
              </span>
            </div>
          </div>
        </section>
      </div>

      {/* Live Switch Event Log Table */}
      <section className="bg-white dark:bg-[#14171F] border border-neutral-200 dark:border-[#232834] rounded-xl p-6">
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center gap-2">
            <Activity className="w-4 h-4 text-sky-500" />
            <h2 className="text-sm font-semibold text-neutral-900 dark:text-neutral-100">
              Recent Switch Actuation Log (Last 20 Events)
            </h2>
          </div>
          <span className="text-xs text-neutral-500 dark:text-neutral-400">
            Sub-millisecond delta timer checks for mechanical switch chatter
          </span>
        </div>

        {eventLog.length === 0 ? (
          <div className="text-xs text-neutral-500 dark:text-neutral-400 py-6 text-center border border-dashed border-neutral-200 dark:border-[#232834] rounded-lg">
            Click any mouse button inside the test arena above to inspect switch timing intervals.
          </div>
        ) : (
          <div className="overflow-x-auto border border-neutral-200 dark:border-[#232834] rounded-lg">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-neutral-200 dark:border-[#232834] bg-neutral-50 dark:bg-[#10131A] text-neutral-500 dark:text-neutral-400">
                  <th className="py-2 px-3 font-medium">Timestamp</th>
                  <th className="py-2 px-3 font-medium">Switch Input</th>
                  <th className="py-2 px-3 font-medium">Arena Coordinates</th>
                  <th className="py-2 px-3 font-medium text-right">Same-Switch Interval</th>
                  <th className="py-2 px-3 font-medium text-right">Debounce Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-neutral-200 dark:divide-[#232834]">
                {eventLog.map((item) => (
                  <tr
                    key={item.id}
                    className="hover:bg-neutral-50 dark:hover:bg-[#191D27] transition-colors"
                  >
                    <td className="py-2 px-3 font-mono tabular-nums text-neutral-500 dark:text-neutral-400">
                      {item.timestamp}
                    </td>
                    <td className="py-2 px-3 font-medium text-neutral-900 dark:text-neutral-100">
                      {item.buttonName}
                    </td>
                    <td className="py-2 px-3 font-mono tabular-nums text-neutral-600 dark:text-neutral-400">
                      {item.coords}
                    </td>
                    <td className="py-2 px-3 font-mono tabular-nums text-right text-neutral-800 dark:text-neutral-200">
                      {item.deltaFromPreviousSameButtonMs !== null
                        ? `${item.deltaFromPreviousSameButtonMs.toFixed(1)} ms`
                        : 'Initial click'}
                    </td>
                    <td className="py-2 px-3 text-right font-medium">
                      {item.isBounceFault ? (
                        <span className="inline-flex items-center gap-1 text-amber-500">
                          <AlertTriangle className="w-3.5 h-3.5" />
                          <span>Chatter Alert (&lt;{faultThresholdMs}ms)</span>
                        </span>
                      ) : (
                        <span className="text-emerald-600 dark:text-emerald-400">Nominal</span>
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
