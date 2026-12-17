import React, { Suspense, lazy, useState, useEffect, useMemo, useRef, useCallback } from 'react';
import {
  Sliders,
  Play,
  Pause,
  RotateCcw,
  Sparkles,
  CloudRain,
  Gauge,
  Droplet,
  CheckCircle2,
  AlertTriangle,
  Beaker,
  Volume2,
  VolumeX,
  Award,
  Activity,
  Eye,
  Crosshair,
  ShieldCheck,
  Box,
  Layers
} from 'lucide-react';

const VirtualLab3DScene = lazy(() =>
  import('../components/VirtualLab3DScene').then((m) => ({ default: m.VirtualLab3DScene }))
);

type PipeMaterial = 'PVC' | 'HDPE' | 'IRON' | 'COPPER';
type RigPerspective = 'THREED' | 'LONGITUDINAL' | 'CROSS_SECTION';
type DemoStage = 1 | 2 | 3 | 4 | null;

interface InteractiveLabViewProps {
  initialPreset?: 'NORMAL' | 'PINHOLE' | 'RAIN' | 'BURST' | null;
  onClearInitialPreset?: () => void;
}

interface DemoStageInfo {
  stage: number;
  title: string;
  badge: string;
  description: string;
  judgeTakeaway: string;
  params: {
    crackSize: number;
    pressure: number;
    flowRate: number;
    externalRain: number;
    material: PipeMaterial;
  };
}

const DEMO_STAGES: DemoStageInfo[] = [
  {
    stage: 1,
    title: 'Stage 1: Pristine Pipeline (Nominal High-Impedance Baseline)',
    badge: 'NORMAL BASELINE',
    description:
      'The pipeline operates under standard 3.5 bar hydrostatic pressure with intact wall integrity (0 µm crack). Dry ambient air between the interdigitated electrodes results in open-circuit resistance (>480 kΩ).',
    judgeTakeaway:
      'Proves high electrical baseline impedance (>450 kΩ), establishing zero baseline noise and zero spurious current leakage.',
    params: { crackSize: 0, pressure: 3.5, flowRate: 45, externalRain: 0, material: 'PVC' }
  },
  {
    stage: 2,
    title: 'Stage 2: Micro-Fissure Inception & Gravity Invert Wetting',
    badge: 'MICRO-SEEPAGE DETECTED',
    description:
      'A 140 µm hairline fracture forms on the pipe circumference. Escaping droplets travel down the outer wall under gravity to the 6 o’clock invert strip, collapsing impedance from 490 kΩ down to 18 kΩ in 1.4 seconds.',
    judgeTakeaway:
      'Demonstrates deterministic gravity accumulation: internal leaks ALWAYS concentrate at the lower invert, triggering sub-2-second local buzzer alarms.',
    params: { crackSize: 140, pressure: 3.8, flowRate: 42, externalRain: 0, material: 'PVC' }
  },
  {
    stage: 3,
    title: 'Stage 3: Weather Stress Test (Differential Rain Rejection)',
    badge: 'EXTERNAL RAIN (NO FALSE ALARM)',
    description:
      'Torrential rainfall (85%) strikes the pipe exterior. The top crown strip wets first, while the internal pipe is safe. The dual-strip differential algorithm classifies this as weather and rejects the alarm.',
    judgeTakeaway:
      'Solves the #1 problem of surface moisture sensors: differential crown-invert analysis eliminates false alarms without requiring expensive acoustic sensors.',
    params: { crackSize: 0, pressure: 3.2, flowRate: 45, externalRain: 85, material: 'PVC' }
  },
  {
    stage: 4,
    title: 'Stage 4: Critical Joint Burst & Automated Isolation Protocol',
    badge: 'EMERGENCY RUPTURE',
    description:
      'A major 420 µm joint displacement under 5.2 bar pressure discharges >85 L/h. Resistance collapses to <8 kΩ. The controller issues an immediate digital isolation trigger to save the campus drinking reserve.',
    judgeTakeaway:
      'Proves full-scale emergency response capability, bridging affordable student hardware with automated municipal safety protocols.',
    params: { crackSize: 420, pressure: 5.2, flowRate: 65, externalRain: 10, material: 'PVC' }
  }
];

export const InteractiveLabView: React.FC<InteractiveLabViewProps> = ({
  initialPreset,
  onClearInitialPreset
}) => {
  // Physical simulation parameters
  const [flowRate, setFlowRate] = useState<number>(45); // L/min (0 - 100)
  const [pressure, setPressure] = useState<number>(3.5); // bar (0.5 - 8.0)
  const [crackSize, setCrackSize] = useState<number>(140); // µm (0 - 500) - start with compelling demo leak!
  const lastActiveCrackRef = useRef<number>(160);
  const [externalRain, setExternalRain] = useState<number>(0); // % (0 - 100)
  const [stripGain, setStripGain] = useState<number>(1.0); // 0.2 - 2.0
  const [dualStripMode, setDualStripMode] = useState<boolean>(true);
  const [pipeMaterial, setPipeMaterial] = useState<PipeMaterial>('PVC');

  // Leak placement & visualization layers
  const [leakAxialPercent, setLeakAxialPercent] = useState<number>(46); // 20% - 80% along span
  const [leakAngularPos, setLeakAngularPos] = useState<number>(135); // 0=top crown, 90=right, 180=bottom invert, 270=left
  const [perspective, setPerspective] = useState<RigPerspective>('THREED');
  const [cutawayMode, setCutawayMode] = useState<boolean>(true);
  const [showStreamlines, setShowStreamlines] = useState<boolean>(true);
  const [showLeakVisuals, setShowLeakVisuals] = useState<boolean>(true);
  const [showSensorPulses, setShowSensorPulses] = useState<boolean>(true);
  const [showCadDimensions, setShowCadDimensions] = useState<boolean>(true);

  // Judge Demonstration Tour State
  const [demoStage, setDemoStage] = useState<DemoStage>(null);
  const [isDemoPlaying, setIsDemoPlaying] = useState<boolean>(false);
  const [demoTimerSeconds, setDemoTimerSeconds] = useState<number>(15);

  // Audio buzzer feedback
  const [soundEnabled, setSoundEnabled] = useState<boolean>(false);
  const audioContextRef = useRef<AudioContext | null>(null);
  const lastBeepTimeRef = useRef<number>(0);

  // Oscilloscope History Points (last 20 points)
  const [chartHistory, setChartHistory] = useState<{ t: number; r: number; v: number }[]>([
    { t: Date.now(), r: 492.0, v: 2.74 }
  ]);

  // Smooth continuous 60fps simulation phase & playback controls
  const [simTime, setSimTime] = useState<number>(0);
  const [isSimPlaying, setIsSimPlaying] = useState<boolean>(true);
  const [simSpeed, setSimSpeed] = useState<number>(1.0); // 0.25x to 3.0x
  const lastRafRef = useRef<number | null>(null);

  // Remember last non-zero crack aperture for seamless Show Leak toggling
  useEffect(() => {
    if (crackSize > 0) {
      lastActiveCrackRef.current = crackSize;
    }
  }, [crackSize]);

  // Initialize Web Audio Context on user request
  const playBuzzerBeep = useCallback(
    (freq = 2400, duration = 0.08) => {
      if (!soundEnabled) return;
      try {
        if (!audioContextRef.current) {
          const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
          audioContextRef.current = new AudioCtx();
        }
        const ctx = audioContextRef.current;
        if (ctx.state === 'suspended') {
          ctx.resume();
        }
        const now = ctx.currentTime;
        if (now - lastBeepTimeRef.current < 0.45) return;
        lastBeepTimeRef.current = now;

        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'square';
        osc.frequency.setValueAtTime(freq, now);

        gain.gain.setValueAtTime(0.06, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + duration);

        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(now);
        osc.stop(now + duration);
      } catch {
        // Ignore audio errors if restricted by browser autoplay policy
      }
    },
    [soundEnabled]
  );

  // Smooth 60fps requestAnimationFrame simulation loop
  useEffect(() => {
    if (!isSimPlaying) {
      lastRafRef.current = null;
      return;
    }

    let frameId: number;
    const step = (timestamp: number) => {
      if (lastRafRef.current !== null) {
        const dt = Math.min(0.05, (timestamp - lastRafRef.current) / 1000);
        setSimTime((prev) => (prev + dt * simSpeed) % 10000);
      }
      lastRafRef.current = timestamp;
      frameId = requestAnimationFrame(step);
    };

    frameId = requestAnimationFrame(step);
    return () => {
      cancelAnimationFrame(frameId);
      lastRafRef.current = null;
    };
  }, [isSimPlaying, simSpeed]);

  // Physical hydraulic & electrical impedance model
  // Orifice equation: Q_leak = Cd * Area * sqrt(2 * P / rho)
  const leakRateLPerHour = useMemo(() => {
    if (crackSize === 0) return 0;
    const crackAreaMm2 = (crackSize / 1000) * 1.5;
    const pressurePa = pressure * 100000;
    const velocity = Math.sqrt((2 * pressurePa) / 1000); // m/s
    const rateM3PerSec = 0.62 * (crackAreaMm2 * 1e-6) * velocity;
    return Number((rateM3PerSec * 3600 * 1000).toFixed(2));
  }, [crackSize, pressure]);

  const annualLossM3 = useMemo(() => {
    return Number(((leakRateLPerHour * 24 * 365) / 1000).toFixed(1));
  }, [leakRateLPerHour]);

  // Lower Invert Strip Wetting (internal leak accumulates at 6 o'clock invert by gravity)
  const invertWettingPercent = useMemo(() => {
    const leakFactor = Math.min(100, (crackSize / 350) * 100);
    const rainInvertBleed = externalRain * 0.25;
    const total = Math.min(100, (leakFactor + rainInvertBleed) * stripGain);
    return Number(total.toFixed(1));
  }, [crackSize, externalRain, stripGain]);

  // Upper Crown Strip Wetting (rain hits crown first; internal leak stays below core)
  const crownWettingPercent = useMemo(() => {
    const rainFactor = externalRain * 0.95;
    const total = Math.min(100, rainFactor * stripGain);
    return Number(total.toFixed(1));
  }, [externalRain, stripGain]);

  // Electrical Resistance Model: R(wet) = R_dry / (1 + k * Wetting)
  const invertResistanceKOhms = useMemo(() => {
    if (invertWettingPercent <= 0.5) return 492.0;
    const r = 500 / (1 + invertWettingPercent / 2.5);
    return Number(Math.max(4.2, r).toFixed(1));
  }, [invertWettingPercent]);

  const crownResistanceKOhms = useMemo(() => {
    if (crownWettingPercent <= 0.5) return 498.0;
    const r = 500 / (1 + crownWettingPercent / 2.5);
    return Number(Math.max(4.5, r).toFixed(1));
  }, [crownWettingPercent]);

  const invertVoltage = useMemo(() => {
    return Number((3.3 * (invertResistanceKOhms / (invertResistanceKOhms + 100))).toFixed(2));
  }, [invertResistanceKOhms]);

  // Update oscilloscope trace history based on playback & speed
  useEffect(() => {
    if (!isSimPlaying) return;
    const sampleIntervalMs = Math.max(150, Math.round(700 / simSpeed));
    const interval = setInterval(() => {
      setChartHistory((prev) => {
        const next = [...prev, { t: Date.now(), r: invertResistanceKOhms, v: invertVoltage }];
        return next.slice(-20);
      });
    }, sampleIntervalMs);
    return () => clearInterval(interval);
  }, [isSimPlaying, simSpeed, invertResistanceKOhms, invertVoltage]);

  // Intelligent Differential Classification
  const classification = useMemo(() => {
    if (crackSize > 300 && invertResistanceKOhms < 15) {
      return {
        label: 'CRITICAL PIPE BURST DETECTED',
        type: 'CRITICAL',
        color: 'text-rose-900 bg-rose-50 border-rose-300',
        detail: 'High volume fluid rupture. Automated isolation valve shutoff recommended.',
        isAlert: true
      };
    }
    if (invertResistanceKOhms < 60 && crownResistanceKOhms > 350) {
      return {
        label: 'CONFIRMED INTERNAL SEEPAGE',
        type: 'LEAK',
        color: 'text-rose-900 bg-rose-50 border-rose-300',
        detail: 'Bottom invert saturated while crown strip remains dry. Fluid originated inside pipeline.',
        isAlert: true
      };
    }
    if (crownResistanceKOhms < 120 && invertResistanceKOhms < 120) {
      return {
        label: 'EXTERNAL RAIN / WEATHER DETECTED (SUPPRESSED)',
        type: 'RAIN',
        color: 'text-amber-900 bg-amber-50 border-amber-300',
        detail: 'Both crown and invert wet simultaneously from above. Classifier suppresses false alarm.',
        isAlert: false
      };
    }
    if (crownResistanceKOhms < 150 && invertResistanceKOhms > 300) {
      return {
        label: 'SURFACE RAIN / CONDENSATION ONLY',
        type: 'RAIN',
        color: 'text-amber-900 bg-amber-50 border-amber-300',
        detail: 'Moisture isolated to upper exterior crown. Internal pipeline core intact.',
        isAlert: false
      };
    }
    return {
      label: 'NOMINAL · PIPELINE INTACT',
      type: 'NOMINAL',
      color: 'text-emerald-900 bg-emerald-50 border-emerald-300',
      detail: 'High electrical impedance maintained (>450 kΩ). Zero moisture contact.',
      isAlert: false
    };
  }, [invertResistanceKOhms, crownResistanceKOhms, crackSize]);

  // Smooth continuous pulse & color-shift values
  const isCriticalLeak = classification.type === 'CRITICAL';
  const pulseFreq = isCriticalLeak ? 1.5 : 0.85;
  const pulsePhaseA = (simTime * pulseFreq) % 1;
  const pulsePhaseB = (simTime * pulseFreq + 0.33) % 1;
  const pulsePhaseC = (simTime * pulseFreq + 0.66) % 1;
  const colorOsc = 0.5 + 0.5 * Math.sin(simTime * (isCriticalLeak ? 9.0 : 5.2));
  const leakColorShift = `rgb(${Math.round(2 + (225 - 2) * colorOsc)}, ${Math.round(
    132 + (29 - 132) * colorOsc
  )}, ${Math.round(199 + (72 - 199) * colorOsc)})`;

  // Trigger audio beep when leak alert active
  useEffect(() => {
    if (isSimPlaying && classification.isAlert) {
      playBuzzerBeep(classification.type === 'CRITICAL' ? 2800 : 2200, 0.08);
    }
  }, [isSimPlaying, classification, simTime, playBuzzerBeep]);

  // Apply Demo Stage Parameters
  const applyDemoStage = useCallback((stage: DemoStage) => {
    if (!stage) return;
    const info = DEMO_STAGES.find((s) => s.stage === stage);
    if (!info) return;
    setCrackSize(info.params.crackSize);
    setPressure(info.params.pressure);
    setFlowRate(info.params.flowRate);
    setExternalRain(info.params.externalRain);
    setPipeMaterial(info.params.material);
    setShowLeakVisuals(true);
    setDemoTimerSeconds(15);
  }, []);

  // Demo auto-advance timer
  useEffect(() => {
    if (!isDemoPlaying || demoStage === null) return;
    const timer = setInterval(() => {
      setDemoTimerSeconds((prev) => {
        if (prev <= 1) {
          setDemoStage((curr) => {
            const next = (((curr || 1) % 4) + 1) as DemoStage;
            applyDemoStage(next);
            return next;
          });
          return 15;
        }
        return prev - 1;
      });
    }, 1000);
    return () => clearInterval(timer);
  }, [isDemoPlaying, demoStage, applyDemoStage]);

  const startJudgeDemo = () => {
    setIsSimPlaying(true);
    setDemoStage(1);
    setIsDemoPlaying(true);
    applyDemoStage(1);
  };

  const exitJudgeDemo = () => {
    setDemoStage(null);
    setIsDemoPlaying(false);
  };

  const applyPreset = (presetName: 'NORMAL' | 'PINHOLE' | 'RAIN' | 'BURST') => {
    exitJudgeDemo();
    if (presetName === 'NORMAL') {
      setFlowRate(45);
      setPressure(3.5);
      setCrackSize(0);
      setExternalRain(0);
      setStripGain(1.0);
    } else if (presetName === 'PINHOLE') {
      setFlowRate(42);
      setPressure(3.8);
      setCrackSize(140);
      setExternalRain(0);
      setStripGain(1.0);
      setShowLeakVisuals(true);
    } else if (presetName === 'RAIN') {
      setFlowRate(45);
      setPressure(3.2);
      setCrackSize(0);
      setExternalRain(85);
      setStripGain(1.0);
    } else if (presetName === 'BURST') {
      setFlowRate(65);
      setPressure(5.2);
      setCrackSize(420);
      setExternalRain(10);
      setStripGain(1.2);
      setShowLeakVisuals(true);
    }
  };

  // Apply initial preset when launched from Homepage onboarding cards
  useEffect(() => {
    if (!initialPreset) return;
    setDemoStage(null);
    setIsDemoPlaying(false);
    setPerspective('THREED');
    setIsSimPlaying(true);
    if (initialPreset === 'NORMAL') {
      setFlowRate(45);
      setPressure(3.5);
      setCrackSize(0);
      setExternalRain(0);
      setStripGain(1.0);
    } else if (initialPreset === 'PINHOLE') {
      setFlowRate(42);
      setPressure(3.8);
      setCrackSize(140);
      setExternalRain(0);
      setStripGain(1.0);
      setShowLeakVisuals(true);
    } else if (initialPreset === 'RAIN') {
      setFlowRate(45);
      setPressure(3.2);
      setCrackSize(0);
      setExternalRain(85);
      setStripGain(1.0);
    } else if (initialPreset === 'BURST') {
      setFlowRate(65);
      setPressure(5.2);
      setCrackSize(420);
      setExternalRain(10);
      setStripGain(1.2);
      setShowLeakVisuals(true);
    }
    onClearInitialPreset?.();
  }, [initialPreset, onClearInitialPreset]);

  const toggleLeakActive = () => {
    exitJudgeDemo();
    if (crackSize > 0) {
      setCrackSize(0);
    } else {
      setCrackSize(lastActiveCrackRef.current || 160);
      setShowLeakVisuals(true);
      setIsSimPlaying(true);
    }
  };

  const handleResetSimulation = () => {
    exitJudgeDemo();
    setFlowRate(45);
    setPressure(3.5);
    setCrackSize(0);
    setExternalRain(0);
    setStripGain(1.0);
    setPipeMaterial('PVC');
    setDualStripMode(true);
    setLeakAxialPercent(46);
    setLeakAngularPos(135);
    setShowStreamlines(true);
    setShowLeakVisuals(true);
    setShowSensorPulses(true);
    setShowCadDimensions(true);
    setSimTime(0);
    setChartHistory([{ t: Date.now(), r: 492.0, v: 2.74 }]);
    setSimSpeed(1.0);
    setIsSimPlaying(true);
  };

  // Longitudinal SVG Coordinate Geometry
  const pipeStartX = 76;
  const pipeEndX = 536;
  const pipeSpanW = pipeEndX - pipeStartX; // 460
  const leakX = Math.round(pipeStartX + (leakAxialPercent / 100) * pipeSpanW);
  const gapW = crackSize > 0 ? Math.max(6, Math.min(22, Math.round(crackSize / 20))) : 0;
  const badgeCenterX = Math.max(185, Math.min(445, leakX));

  // Pipe wall gradient ID per material
  const pipeGradId =
    pipeMaterial === 'PVC'
      ? 'url(#pvcPipeGrad)'
      : pipeMaterial === 'HDPE'
      ? 'url(#hdpePipeGrad)'
      : pipeMaterial === 'COPPER'
      ? 'url(#copperPipeGrad)'
      : 'url(#ironPipeGrad)';

  return (
    <div className="bg-white text-slate-900 min-h-screen py-8 sm:py-12">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-8">
        {/* 1. Header Bar & Judge Demonstration Banner */}
        <div className="space-y-4">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 border-b border-slate-200 pb-5">
            <div className="space-y-1.5">
              <div className="flex flex-wrap items-center gap-2 text-xs font-mono font-medium text-slate-500">
                <span className="inline-flex items-center gap-1.5 text-blue-700 font-semibold">
                  <Beaker className="w-3.5 h-3.5 text-blue-600" />
                  <span>SEEPORA Hydraulic Digital Twin</span>
                </span>
                <span aria-hidden="true">·</span>
                <span>Bench Telemetry & Dual-Strip Differential Test Rig</span>
              </div>
              <h1 className="text-2xl sm:text-3xl md:text-4xl font-bold text-slate-900 tracking-tight text-balance">
                Interactive Test Bench & Pipeline Simulator
              </h1>
              <p className="text-sm text-slate-600 max-w-2xl leading-relaxed">
                Configure hydrostatic pressure, laminar flow velocity, micro-fissure geometry, and external rainfall to inspect live pipeline hydraulics and electrical impedance telemetry.
              </p>
            </div>

            {/* Quick Actions & Sound Toggle */}
            <div className="flex flex-wrap items-center gap-2.5 shrink-0">
              <button
                type="button"
                onClick={() => setSoundEnabled(!soundEnabled)}
                className={`px-3.5 py-2 rounded-lg text-xs font-mono font-semibold flex items-center gap-1.5 border transition-colors cursor-pointer whitespace-nowrap ${
                  soundEnabled
                    ? 'bg-amber-50 text-amber-800 border-amber-300'
                    : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
                }`}
                title="Toggle simulated hardware buzzer audio"
              >
                {soundEnabled ? (
                  <Volume2 className="w-3.5 h-3.5 text-amber-600" />
                ) : (
                  <VolumeX className="w-3.5 h-3.5 text-slate-500" />
                )}
                <span>{soundEnabled ? 'Buzzer Active' : 'Buzzer Muted'}</span>
              </button>

              {demoStage === null ? (
                <button
                  type="button"
                  onClick={startJudgeDemo}
                  className="px-4 py-2 rounded-lg bg-slate-900 hover:bg-slate-800 text-white font-semibold text-xs flex items-center gap-2 transition-colors cursor-pointer whitespace-nowrap shadow-xs"
                >
                  <Sparkles className="w-3.5 h-3.5 text-amber-400" />
                  <span>Guided 4-Stage Demo</span>
                </button>
              ) : (
                <button
                  type="button"
                  onClick={exitJudgeDemo}
                  className="px-4 py-2 rounded-lg bg-rose-600 hover:bg-rose-700 text-white font-semibold text-xs flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap"
                >
                  <span>Exit Guided Demo</span>
                </button>
              )}
            </div>
          </div>

          {/* Judge Guided Demonstration Overlay (When Active) */}
          {demoStage !== null && (
            <div className="p-5 rounded-xl bg-slate-50 border border-amber-300 space-y-3">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-200 pb-3">
                <div className="flex items-center gap-3">
                  <div className="w-8 h-8 rounded-lg bg-amber-100 border border-amber-300 flex items-center justify-center text-amber-800 font-bold font-mono text-xs">
                    0{demoStage}
                  </div>
                  <div>
                    <div className="text-[11px] font-mono text-amber-700 font-semibold">
                      Guided Showcase · Stage {demoStage} of 4
                    </div>
                    <h3 className="text-base font-bold text-slate-900">
                      {DEMO_STAGES[demoStage - 1].title}
                    </h3>
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setIsDemoPlaying(!isDemoPlaying)}
                    className="px-3 py-1.5 rounded-lg bg-white hover:bg-slate-100 border border-slate-200 text-slate-700 text-xs font-mono flex items-center gap-1.5 cursor-pointer"
                  >
                    {isDemoPlaying ? (
                      <Pause className="w-3 h-3 text-amber-600" />
                    ) : (
                      <Play className="w-3 h-3 text-emerald-600" />
                    )}
                    <span className="tabular-nums">
                      {isDemoPlaying ? `Auto (${demoTimerSeconds}s)` : 'Paused'}
                    </span>
                  </button>

                  <div className="flex items-center gap-1">
                    {[1, 2, 3, 4].map((s) => (
                      <button
                        key={s}
                        type="button"
                        onClick={() => {
                          setDemoStage(s as DemoStage);
                          applyDemoStage(s as DemoStage);
                        }}
                        className={`w-7 h-7 rounded-lg text-xs font-mono font-bold transition-colors cursor-pointer ${
                          demoStage === s
                            ? 'bg-slate-900 text-white'
                            : 'bg-white border border-slate-200 text-slate-600 hover:bg-slate-100'
                        }`}
                      >
                        {s}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-12 gap-4 text-xs">
                <div className="md:col-span-8">
                  <p className="text-slate-700 leading-relaxed text-sm">
                    {DEMO_STAGES[demoStage - 1].description}
                  </p>
                </div>
                <div className="md:col-span-4 p-3 rounded-lg bg-white border border-slate-200 text-slate-700 space-y-1">
                  <div className="text-amber-700 font-mono text-[11px] font-semibold">
                    Engineering Takeaway
                  </div>
                  <p className="text-xs leading-relaxed">
                    {DEMO_STAGES[demoStage - 1].judgeTakeaway}
                  </p>
                </div>
              </div>
            </div>
          )}

          {/* Scenario Presets & Rig Perspective Bar */}
          {demoStage === null && (
            <div className="flex flex-wrap items-center justify-between gap-3 p-3 rounded-xl bg-slate-50 border border-slate-200">
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-xs font-mono text-slate-600 font-semibold px-1">
                  Test Scenarios:
                </span>
                <button
                  type="button"
                  onClick={() => applyPreset('NORMAL')}
                  className={`px-3 py-1.5 text-xs font-mono font-semibold rounded-lg border transition-colors cursor-pointer ${
                    crackSize === 0 && externalRain === 0
                      ? 'bg-slate-900 text-white border-slate-900'
                      : 'bg-white hover:bg-slate-100 text-slate-700 border-slate-200'
                  }`}
                >
                  Intact Pipe (0 µm)
                </button>
                <button
                  type="button"
                  onClick={() => applyPreset('PINHOLE')}
                  className={`px-3 py-1.5 text-xs font-mono font-semibold rounded-lg border transition-colors cursor-pointer ${
                    crackSize > 0 && crackSize <= 220
                      ? 'bg-rose-600 text-white border-rose-600'
                      : 'bg-white hover:bg-rose-50 text-rose-700 border-rose-200'
                  }`}
                >
                  Pinhole Leak (140 µm)
                </button>
                <button
                  type="button"
                  onClick={() => applyPreset('RAIN')}
                  className={`px-3 py-1.5 text-xs font-mono font-semibold rounded-lg border transition-colors cursor-pointer ${
                    crackSize === 0 && externalRain >= 60
                      ? 'bg-amber-600 text-white border-amber-600'
                      : 'bg-white hover:bg-amber-50 text-amber-800 border-amber-200'
                  }`}
                >
                  Rainstorm Wetting (85%)
                </button>
                <button
                  type="button"
                  onClick={() => applyPreset('BURST')}
                  className={`px-3 py-1.5 text-xs font-mono font-semibold rounded-lg border transition-colors cursor-pointer ${
                    crackSize > 300
                      ? 'bg-rose-700 text-white border-rose-700'
                      : 'bg-white hover:bg-rose-50 text-rose-800 border-rose-300'
                  }`}
                >
                  Joint Burst (420 µm)
                </button>
              </div>

              {/* Rig Perspective Switcher (3D Hyper-Real Rig + 2D CAD Views) */}
              <div className="flex flex-wrap items-center gap-1 bg-white p-1 rounded-lg border border-slate-200 text-xs font-mono">
                <button
                  type="button"
                  onClick={() => setPerspective('THREED')}
                  className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-md text-xs transition-colors cursor-pointer whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 ${
                    perspective === 'THREED'
                      ? 'bg-blue-700 text-white font-semibold'
                      : 'text-slate-700 hover:text-slate-900 hover:bg-slate-50'
                  }`}
                >
                  <Box className="w-3.5 h-3.5" />
                  <span>3D Interactive Rig</span>
                </button>
                <button
                  type="button"
                  onClick={() => setPerspective('LONGITUDINAL')}
                  className={`px-3 py-1 rounded-md text-xs transition-colors cursor-pointer whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 ${
                    perspective === 'LONGITUDINAL'
                      ? 'bg-blue-700 text-white font-semibold'
                      : 'text-slate-700 hover:text-slate-900 hover:bg-slate-50'
                  }`}
                >
                  2D Longitudinal CAD
                </button>
                <button
                  type="button"
                  onClick={() => setPerspective('CROSS_SECTION')}
                  className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-md text-xs transition-colors cursor-pointer whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 ${
                    perspective === 'CROSS_SECTION'
                      ? 'bg-blue-700 text-white font-semibold'
                      : 'text-slate-700 hover:text-slate-900 hover:bg-slate-50'
                  }`}
                >
                  <Layers className="w-3.5 h-3.5" />
                  <span>Radial Cross-Section</span>
                </button>
              </div>
            </div>
          )}

          {/* Classifier Decision Banner */}
          <div
            className={`p-4 rounded-xl border flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${classification.color}`}
          >
            <div className="flex items-center gap-3">
              {classification.type === 'NOMINAL' ? (
                <CheckCircle2 className="w-5 h-5 shrink-0 text-emerald-600" />
              ) : classification.type === 'RAIN' ? (
                <CloudRain className="w-5 h-5 shrink-0 text-amber-600" />
              ) : (
                <AlertTriangle className="w-5 h-5 shrink-0 text-rose-600" />
              )}
              <div>
                <div className="text-xs font-mono font-bold tracking-wide">
                  Classifier Diagnostic: {classification.label}
                </div>
                <div className="text-xs mt-0.5 opacity-90">{classification.detail}</div>
              </div>
            </div>
            <div className="flex items-center gap-3 text-xs font-mono shrink-0">
              <span className="opacity-80 tabular-nums">Threshold: 2.00 V</span>
              <span className="px-2.5 py-1 rounded-md bg-white border border-slate-200 text-slate-900 font-bold tabular-nums">
                Sense: {invertVoltage.toFixed(2)} V ({invertResistanceKOhms.toFixed(1)} kΩ)
              </span>
            </div>
          </div>
        </div>

        {/* 2. Main Lab Grid: Left Physical Controls (4 cols) + Right Simulation Stage & Telemetry (8 cols) */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-8 items-start">
          {/* Left Column (4 cols on desktop, second on mobile/tablet so 3D viewport sits first) */}
          <div className="order-2 lg:order-1 lg:col-span-4 bg-white rounded-xl border border-slate-200 p-5 sm:p-6 space-y-5 sm:space-y-6">
            <div className="flex items-center justify-between border-b border-slate-200 pb-3">
              <h2 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                <Sliders className="w-4 h-4 text-blue-600" />
                <span>Physical Bench Parameters</span>
              </h2>
              <button
                type="button"
                onClick={handleResetSimulation}
                className="text-xs font-mono text-slate-500 hover:text-slate-900 flex items-center gap-1 cursor-pointer"
              >
                <RotateCcw className="w-3 h-3" />
                <span>Reset</span>
              </button>
            </div>

            {/* Pipe Material Selector */}
            <div className="space-y-2">
              <div className="flex justify-between items-center text-xs">
                <span className="font-semibold text-slate-700 font-mono">Pipe Conduit Material</span>
                <span className="text-blue-700 font-mono font-bold">{pipeMaterial}</span>
              </div>
              <div className="grid grid-cols-4 gap-1.5 text-xs font-mono">
                {(['PVC', 'HDPE', 'COPPER', 'IRON'] as PipeMaterial[]).map((mat) => (
                  <button
                    key={mat}
                    type="button"
                    onClick={() => setPipeMaterial(mat)}
                    aria-pressed={pipeMaterial === mat}
                    className={`py-2 rounded-lg text-xs font-bold transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 ${
                      pipeMaterial === mat
                        ? 'bg-blue-700 text-white'
                        : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                    }`}
                  >
                    {mat}
                  </button>
                ))}
              </div>
              <p className="text-xs text-slate-500 leading-snug">
                {pipeMaterial === 'PVC' || pipeMaterial === 'HDPE'
                  ? 'Polymer conduits attenuate acoustic waves by 47×; direct conductance sensing remains unaffected.'
                  : 'Metallic conduits conduct sound waves, while SEEPORA verifies moisture directly at lower cost.'}
              </p>
            </div>

            {/* Control 1: Crack Aperture */}
            <div className="space-y-2 pt-3 border-t border-slate-200">
              <div className="flex items-center justify-between text-xs">
                <label htmlFor="crack-slider" className="font-semibold text-slate-700 font-mono">
                  Micro-Fissure Aperture
                </label>
                <span className="font-mono font-bold text-blue-700 tabular-nums">{crackSize} µm</span>
              </div>
              <input
                id="crack-slider"
                type="range"
                min="0"
                max="500"
                step="10"
                value={crackSize}
                onChange={(e) => {
                  exitJudgeDemo();
                  setCrackSize(Number(e.target.value));
                }}
                className="w-full accent-blue-700 cursor-pointer h-2 bg-slate-200 rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600"
              />
              <div className="flex justify-between text-[11px] text-slate-500 font-mono">
                <span>0 µm (Sealed)</span>
                <span>250 µm</span>
                <span>500 µm (Burst)</span>
              </div>
            </div>

            {/* Control 2: Leak Location (Axial or Circumferential depending on view) */}
            <div className="space-y-2">
              {perspective !== 'CROSS_SECTION' ? (
                <>
                  <div className="flex items-center justify-between text-xs">
                    <label htmlFor="axial-slider" className="font-semibold text-slate-700 font-mono">
                      Axial Fissure Position
                    </label>
                    <span className="font-mono font-bold text-blue-700 tabular-nums">
                      {Math.round(leakAxialPercent * 4.2)} mm ({leakAxialPercent}%)
                    </span>
                  </div>
                  <input
                    id="axial-slider"
                    type="range"
                    min="20"
                    max="80"
                    step="2"
                    value={leakAxialPercent}
                    onChange={(e) => setLeakAxialPercent(Number(e.target.value))}
                    className="w-full accent-blue-700 cursor-pointer h-2 bg-slate-200 rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600"
                  />
                  <div className="flex justify-between text-[11px] text-slate-500 font-mono">
                    <span>Inlet Side</span>
                    <span>Mid-Span</span>
                    <span>Outlet Side</span>
                  </div>
                </>
              ) : (
                <>
                  <div className="flex items-center justify-between text-xs">
                    <label htmlFor="angle-slider" className="font-semibold text-slate-700 font-mono">
                      Circumferential Fissure Angle
                    </label>
                    <span className="font-mono font-bold text-blue-700 tabular-nums">
                      {leakAngularPos}°
                    </span>
                  </div>
                  <input
                    id="angle-slider"
                    type="range"
                    min="30"
                    max="330"
                    step="15"
                    value={leakAngularPos}
                    onChange={(e) => setLeakAngularPos(Number(e.target.value))}
                    className="w-full accent-blue-700 cursor-pointer h-2 bg-slate-200 rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600"
                  />
                  <div className="flex justify-between text-[11px] text-slate-500 font-mono">
                    <span>30° Upper-R</span>
                    <span>180° Invert</span>
                    <span>330° Upper-L</span>
                  </div>
                </>
              )}
            </div>

            {/* Control 3: Internal Pressure */}
            <div className="space-y-2 pt-3 border-t border-slate-200">
              <div className="flex items-center justify-between text-xs">
                <label htmlFor="pressure-slider" className="font-semibold text-slate-700 font-mono">
                  Hydrostatic Line Pressure
                </label>
                <span className="font-mono font-bold text-blue-700 tabular-nums">
                  {pressure.toFixed(1)} bar
                </span>
              </div>
              <input
                id="pressure-slider"
                type="range"
                min="0.5"
                max="8.0"
                step="0.1"
                value={pressure}
                onChange={(e) => {
                  exitJudgeDemo();
                  setPressure(Number(e.target.value));
                }}
                className="w-full accent-blue-700 cursor-pointer h-2 bg-slate-200 rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600"
              />
              <div className="flex justify-between text-[11px] text-slate-500 font-mono">
                <span>0.5 bar</span>
                <span>3.5 bar (Riser)</span>
                <span>8.0 bar</span>
              </div>
            </div>

            {/* Control 4: Flow Velocity */}
            <div className="space-y-2">
              <div className="flex items-center justify-between text-xs">
                <label htmlFor="flow-slider" className="font-semibold text-slate-700 font-mono">
                  Circulation Flow Rate
                </label>
                <span className="font-mono font-bold text-blue-700 tabular-nums">
                  {flowRate} L/min
                </span>
              </div>
              <input
                id="flow-slider"
                type="range"
                min="0"
                max="100"
                step="5"
                value={flowRate}
                onChange={(e) => {
                  exitJudgeDemo();
                  setFlowRate(Number(e.target.value));
                }}
                className="w-full accent-blue-700 cursor-pointer h-2 bg-slate-200 rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600"
              />
            </div>

            {/* Control 5: External Rain & Moisture */}
            <div className="space-y-2 pt-3 border-t border-slate-200">
              <div className="flex items-center justify-between text-xs">
                <label
                  htmlFor="rain-slider"
                  className="font-semibold text-slate-700 font-mono flex items-center gap-1.5"
                >
                  <CloudRain className="w-3.5 h-3.5 text-blue-600" />
                  <span>Ambient Rainfall Wetting</span>
                </label>
                <span className="font-mono font-bold text-blue-700 tabular-nums">
                  {externalRain}%
                </span>
              </div>
              <input
                id="rain-slider"
                type="range"
                min="0"
                max="100"
                step="5"
                value={externalRain}
                onChange={(e) => {
                  exitJudgeDemo();
                  setExternalRain(Number(e.target.value));
                }}
                className="w-full accent-blue-700 cursor-pointer h-2 bg-slate-200 rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600"
              />
              <div className="flex justify-between text-[11px] text-slate-500 font-mono">
                <span>0% (Dry)</span>
                <span>50%</span>
                <span>100% (Downpour)</span>
              </div>
            </div>

            {/* Dual Strip Differential Toggle */}
            <div className="pt-3 border-t border-slate-200 flex items-center justify-between">
              <div>
                <div className="text-xs font-semibold text-slate-900 font-mono">
                  Dual-Strip Differential Mode
                </div>
                <div className="text-xs text-slate-500">Crown strip (top) + Invert strip (bottom)</div>
              </div>
              <input
                type="checkbox"
                aria-label="Enable dual-strip differential mode with crown and invert sensors"
                checked={dualStripMode}
                onChange={(e) => setDualStripMode(e.target.checked)}
                className="w-4 h-4 rounded text-blue-700 focus-visible:ring-2 focus-visible:ring-blue-600 cursor-pointer accent-blue-700"
              />
            </div>

            {/* Live Serial UART Packet Display */}
            <div className="pt-3 border-t border-slate-200 space-y-1.5">
              <span className="text-[11px] font-mono text-slate-500 block">
                ESP8266 UART Telemetry Frame
              </span>
              <div className="p-2.5 rounded-lg bg-slate-50 border border-slate-200 font-mono text-[11px] text-emerald-700 font-semibold break-all select-all tabular-nums">
                $SEEPORA,NODE_01,Z_INV={invertResistanceKOhms}k,Z_CRN={crownResistanceKOhms}k,V=
                {invertVoltage.toFixed(2)}V,STAT={classification.type}*4A
              </div>
            </div>
          </div>

          {/* Right Column (8 cols on desktop, first on mobile/tablet) */}
          <div className="order-1 lg:order-2 lg:col-span-8 space-y-5 sm:space-y-6">
            {/* Simulation & Leak Control Panel */}
            <div className="bg-white rounded-xl border border-slate-200 p-4 sm:p-5 space-y-4">
              <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-4">
                {/* Playback Controls + Quick Show Leak Toggle */}
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setIsSimPlaying(true)}
                    aria-label="Play lab hydraulic simulation"
                    aria-pressed={isSimPlaying}
                    className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-mono font-bold border transition-colors cursor-pointer whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 ${
                      isSimPlaying
                        ? 'bg-emerald-50 text-emerald-800 border-emerald-500'
                        : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
                    }`}
                  >
                    <Play className="w-3.5 h-3.5 fill-current" />
                    <span>Simulate</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setIsSimPlaying(false)}
                    aria-label="Pause lab hydraulic simulation"
                    aria-pressed={!isSimPlaying}
                    className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-mono font-bold border transition-colors cursor-pointer whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 ${
                      !isSimPlaying
                        ? 'bg-amber-50 text-amber-900 border-amber-500'
                        : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
                    }`}
                  >
                    <Pause className="w-3.5 h-3.5 fill-current" />
                    <span>Pause</span>
                  </button>

                  <button
                    type="button"
                    onClick={handleResetSimulation}
                    aria-label="Reset lab simulation clock and parameters"
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-mono font-bold bg-slate-50 hover:bg-slate-100 text-slate-700 border border-slate-200 transition-colors cursor-pointer whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600"
                    title="Reset simulation clock, waveform data, speed, and default parameters"
                  >
                    <RotateCcw className="w-3.5 h-3.5 text-blue-700" />
                    <span>Reset</span>
                  </button>

                  <span className="hidden sm:inline-block h-5 w-px bg-slate-200 mx-1" aria-hidden="true" />

                  {/* Explicit Show Leak / Seal Pipe Toggle */}
                  <button
                    type="button"
                    onClick={toggleLeakActive}
                    aria-label={crackSize > 0 ? 'Seal micro-fissure leak' : 'Trigger micro-fissure leak'}
                    aria-pressed={crackSize > 0}
                    className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-mono font-bold border transition-colors cursor-pointer whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 ${
                      crackSize > 0
                        ? 'bg-rose-700 text-white border-rose-700 hover:bg-rose-800'
                        : 'bg-white text-slate-800 border-slate-300 hover:bg-rose-50 hover:text-rose-800 hover:border-rose-300'
                    }`}
                  >
                    {crackSize > 0 ? (
                      <>
                        <ShieldCheck className="w-3.5 h-3.5" />
                        <span>Seal Leak ({crackSize} µm)</span>
                      </>
                    ) : (
                      <>
                        <Droplet className="w-3.5 h-3.5 text-rose-700" />
                        <span>Show Leak</span>
                      </>
                    )}
                  </button>
                </div>

                {/* Visualization Speed Slider */}
                <div className="flex-1 xl:max-w-[240px] space-y-1">
                  <div className="flex items-center justify-between text-xs font-mono">
                    <label
                      htmlFor="sim-speed-slider"
                      className="text-slate-600 font-semibold flex items-center gap-1.5"
                    >
                      <Gauge className="w-3.5 h-3.5 text-blue-700" />
                      <span>Speed</span>
                    </label>
                    <span className="font-bold text-blue-700 tabular-nums">
                      {simSpeed.toFixed(2)}x
                    </span>
                  </div>
                  <input
                    id="sim-speed-slider"
                    type="range"
                    min="0.25"
                    max="3.0"
                    step="0.25"
                    value={simSpeed}
                    onChange={(e) => setSimSpeed(Number(e.target.value))}
                    className="w-full accent-blue-700 cursor-pointer h-1.5 bg-slate-200 rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600"
                  />
                </div>
              </div>

              {/* Visualization Layer Options Bar */}
              <div className="pt-3 border-t border-slate-100 flex flex-wrap items-center justify-between gap-3 text-xs">
                <div className="flex flex-wrap items-center gap-3">
                  <span className="font-mono text-slate-500 flex items-center gap-1.5">
                    <Eye className="w-3.5 h-3.5 text-slate-400" />
                    <span>Visual Layers:</span>
                  </span>
                  <label className="inline-flex items-center gap-1.5 font-mono text-slate-700 cursor-pointer select-none">
                    <input
                      type="checkbox"
                      checked={showStreamlines}
                      onChange={(e) => setShowStreamlines(e.target.checked)}
                      className="rounded accent-blue-700 cursor-pointer focus-visible:ring-2 focus-visible:ring-blue-600"
                    />
                    <span>Flow Streamlines</span>
                  </label>
                  <label className="inline-flex items-center gap-1.5 font-mono text-slate-700 cursor-pointer select-none">
                    <input
                      type="checkbox"
                      checked={showLeakVisuals}
                      onChange={(e) => setShowLeakVisuals(e.target.checked)}
                      className="rounded accent-blue-700 cursor-pointer focus-visible:ring-2 focus-visible:ring-blue-600"
                    />
                    <span>Leak Plume</span>
                  </label>
                  <label className="inline-flex items-center gap-1.5 font-mono text-slate-700 cursor-pointer select-none">
                    <input
                      type="checkbox"
                      checked={showSensorPulses}
                      onChange={(e) => setShowSensorPulses(e.target.checked)}
                      className="rounded accent-blue-700 cursor-pointer focus-visible:ring-2 focus-visible:ring-blue-600"
                    />
                    <span>Signal Pulses</span>
                  </label>
                  <label className="inline-flex items-center gap-1.5 font-mono text-slate-700 cursor-pointer select-none">
                    <input
                      type="checkbox"
                      checked={showCadDimensions}
                      onChange={(e) => setShowCadDimensions(e.target.checked)}
                      className="rounded accent-blue-600 cursor-pointer"
                    />
                    <span>CAD Callouts</span>
                  </label>
                </div>

                {perspective === 'LONGITUDINAL' && (
                  <span className="text-[11px] font-mono text-slate-500 flex items-center gap-1">
                    <Crosshair className="w-3 h-3 text-blue-600" />
                    <span>Click pipe wall to relocate leak</span>
                  </span>
                )}
              </div>
            </div>

            {/* Virtual Apparatus 3D Stage / 2D CAD Canvas */}
            <div className="bg-white rounded-xl border border-slate-200 p-4 sm:p-5 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-mono text-slate-600 border-b border-slate-200 pb-2.5">
                <span className="flex items-center gap-2 text-slate-900 font-bold">
                  <Activity className="w-4 h-4 text-blue-700" />
                  <span>
                    {perspective === 'THREED'
                      ? 'Hyper-Realistic 3D Hydraulic Lab Rig (50 mm Bore)'
                      : perspective === 'LONGITUDINAL'
                      ? 'Longitudinal Hydraulic Profile (50 mm Bore)'
                      : 'Radial Cross-Section View (End-On)'}
                  </span>
                </span>
                <div className="flex items-center gap-3 text-xs tabular-nums">
                  <span
                    className={`font-semibold ${
                      isSimPlaying ? 'text-emerald-700' : 'text-amber-700'
                    }`}
                  >
                    {isSimPlaying ? `● Simulating ${simSpeed.toFixed(2)}×` : '❚❚ Paused'}
                  </span>
                  <span aria-hidden="true" className="text-slate-300">
                    ·
                  </span>
                  <span className="text-slate-600">
                    {pipeMaterial} · t = {simTime.toFixed(1)}s
                  </span>
                </div>
              </div>

              {/* VIEW 0: Hyper-Realistic 3D Studio Rig (Default Flagship Attraction) */}
              {perspective === 'THREED' ? (
                <Suspense
                  fallback={
                    <div className="w-full h-[340px] sm:h-[430px] lg:h-[500px] rounded-2xl border border-slate-200 bg-[#0c1524] flex flex-col items-center justify-center gap-2 text-slate-300">
                      <div className="w-7 h-7 border-2 border-sky-400 border-t-transparent rounded-full animate-spin" />
                      <span className="text-xs font-mono text-sky-300">Loading 3D Pipeline Test Bench...</span>
                    </div>
                  }
                >
                  <VirtualLab3DScene
                    pipeMaterial={pipeMaterial}
                    flowRate={flowRate}
                    pressure={pressure}
                    crackSize={crackSize}
                    externalRain={externalRain}
                    dualStripMode={dualStripMode}
                    leakAxialPercent={leakAxialPercent}
                    leakAngularPos={leakAngularPos}
                    showStreamlines={showStreamlines}
                    showLeakVisuals={showLeakVisuals}
                    showSensorPulses={showSensorPulses}
                    cutawayMode={cutawayMode}
                    isSimPlaying={isSimPlaying}
                    simSpeed={simSpeed}
                    invertResistanceKOhms={invertResistanceKOhms}
                    crownResistanceKOhms={crownResistanceKOhms}
                    invertVoltage={invertVoltage}
                    invertWettingPercent={invertWettingPercent}
                    crownWettingPercent={crownWettingPercent}
                    classificationLabel={classification.label}
                    classificationType={classification.type}
                    isAlert={classification.isAlert}
                    onRelocateLeakAxial={(pct) => setLeakAxialPercent(pct)}
                    onToggleCutaway={() => setCutawayMode((c) => !c)}
                  />
                </Suspense>
              ) : perspective === 'LONGITUDINAL' ? (
                <div className="relative w-full h-[340px] sm:h-[380px] flex items-center justify-center bg-[#FAFBFD] rounded-lg border border-slate-200 overflow-hidden">
                  <svg
                    viewBox="0 0 760 390"
                    className="w-full h-full select-none"
                    xmlns="http://www.w3.org/2000/svg"
                    onClick={(e) => {
                      const svg = e.currentTarget;
                      const rect = svg.getBoundingClientRect();
                      const clickX = ((e.clientX - rect.left) / rect.width) * 760;
                      const clickY = ((e.clientY - rect.top) / rect.height) * 390;
                      if (clickX >= pipeStartX + 40 && clickX <= pipeEndX - 40 && clickY >= 95 && clickY <= 265) {
                        const pct = Math.round(((clickX - pipeStartX) / pipeSpanW) * 100);
                        setLeakAxialPercent(Math.max(20, Math.min(80, pct)));
                      }
                    }}
                  >
                    <defs>
                      {/* CAD Blueprint Grid */}
                      <pattern id="cadMinorGrid" width="20" height="20" patternUnits="userSpaceOnUse">
                        <path d="M 20 0 L 0 0 0 20" fill="none" stroke="#e2e8f0" strokeWidth="0.6" />
                      </pattern>
                      <pattern id="cadMajorGrid" width="100" height="100" patternUnits="userSpaceOnUse">
                        <rect width="100" height="100" fill="url(#cadMinorGrid)" />
                        <path d="M 100 0 L 0 0 0 100" fill="none" stroke="#cbd5e1" strokeWidth="0.9" />
                      </pattern>

                      {/* Cylindrical 3D Pipe Material Gradients */}
                      <linearGradient id="pvcPipeGrad" x1="0%" y1="0%" x2="0%" y2="100%">
                        <stop offset="0%" stopColor="#94a3b8" />
                        <stop offset="35%" stopColor="#e2e8f0" />
                        <stop offset="70%" stopColor="#64748b" />
                        <stop offset="100%" stopColor="#475569" />
                      </linearGradient>
                      <linearGradient id="hdpePipeGrad" x1="0%" y1="0%" x2="0%" y2="100%">
                        <stop offset="0%" stopColor="#475569" />
                        <stop offset="30%" stopColor="#64748b" />
                        <stop offset="75%" stopColor="#1e293b" />
                        <stop offset="100%" stopColor="#0f172a" />
                      </linearGradient>
                      <linearGradient id="copperPipeGrad" x1="0%" y1="0%" x2="0%" y2="100%">
                        <stop offset="0%" stopColor="#d97706" />
                        <stop offset="35%" stopColor="#fdba74" />
                        <stop offset="75%" stopColor="#b45309" />
                        <stop offset="100%" stopColor="#78350f" />
                      </linearGradient>
                      <linearGradient id="ironPipeGrad" x1="0%" y1="0%" x2="0%" y2="100%">
                        <stop offset="0%" stopColor="#6b7280" />
                        <stop offset="35%" stopColor="#9ca3af" />
                        <stop offset="75%" stopColor="#374151" />
                        <stop offset="100%" stopColor="#1f2937" />
                      </linearGradient>

                      {/* Pressurized Fluid Cylindrical Gradient */}
                      <linearGradient id="fluidCoreGrad" x1="0%" y1="0%" x2="0%" y2="100%">
                        <stop offset="0%" stopColor="#0369a1" />
                        <stop offset="22%" stopColor="#0ea5e9" />
                        <stop offset="50%" stopColor="#38bdf8" />
                        <stop offset="82%" stopColor="#0284c7" />
                        <stop offset="100%" stopColor="#075985" />
                      </linearGradient>

                      {/* Flange Gradient */}
                      <linearGradient id="flangeGrad" x1="0%" y1="0%" x2="0%" y2="100%">
                        <stop offset="0%" stopColor="#cbd5e1" />
                        <stop offset="30%" stopColor="#f1f5f9" />
                        <stop offset="70%" stopColor="#94a3b8" />
                        <stop offset="100%" stopColor="#64748b" />
                      </linearGradient>

                      {/* Leak Glow & Strip Hotspot */}
                      <radialGradient id="leakDetectionGlow" cx="50%" cy="50%" r="50%">
                        <stop offset="0%" stopColor={leakColorShift} stopOpacity="0.65" />
                        <stop offset="55%" stopColor="#e11d48" stopOpacity="0.22" />
                        <stop offset="100%" stopColor="#e11d48" stopOpacity="0" />
                      </radialGradient>
                      <linearGradient id="stripHotspotGrad" x1="0%" y1="0%" x2="100%" y2="0%">
                        <stop offset="0%" stopColor="#0284c7" stopOpacity="0" />
                        <stop offset="50%" stopColor={leakColorShift} stopOpacity="0.95" />
                        <stop offset="100%" stopColor="#0284c7" stopOpacity="0" />
                      </linearGradient>

                      <clipPath id="fluidCoreClip">
                        <rect x={pipeStartX} y="126" width={pipeSpanW} height="92" />
                      </clipPath>
                    </defs>

                    {/* Subtle CAD Coordinate Grid */}
                    <rect width="760" height="390" fill="url(#cadMajorGrid)" opacity="0.6" />

                    {/* External Rain Streaks */}
                    {externalRain > 0 && (
                      <g opacity={Math.min(0.85, externalRain / 100)}>
                        {[...Array(22)].map((_, i) => {
                          const x = 35 + i * 28;
                          const yOffset = ((simTime * 220 + i * 31) % 390) - 20;
                          return (
                            <line
                              key={i}
                              x1={x}
                              y1={yOffset}
                              x2={x - 5}
                              y2={yOffset + 16}
                              stroke="#0284c7"
                              strokeWidth="1.5"
                              strokeLinecap="round"
                              opacity="0.55"
                            />
                          );
                        })}
                      </g>
                    )}

                    {/* CAD Dimension Callout: 50 mm Nominal Bore (Left) */}
                    {showCadDimensions && (
                      <g stroke="#64748b" strokeWidth="1" fill="#475569" fontSize="9" fontFamily="JetBrains Mono">
                        <line x1="28" y1="126" x2="28" y2="218" />
                        <line x1="23" y1="126" x2="33" y2="126" />
                        <line x1="23" y1="218" x2="33" y2="218" />
                        <text
                          x="20"
                          y="172"
                          textAnchor="middle"
                          transform="rotate(-90 20 172)"
                          stroke="none"
                          fontWeight="600"
                        >
                          Ø 50 mm BORE
                        </text>
                      </g>
                    )}

                    {/* Left & Right Bolted Coupling Flanges */}
                    <g>
                      {/* Left Flange */}
                      <rect x="52" y="96" width="16" height="152" rx="3" fill="url(#flangeGrad)" stroke="#475569" strokeWidth="1.2" />
                      <rect x="68" y="104" width="8" height="136" fill="#64748b" stroke="#334155" strokeWidth="1" />
                      {[108, 134, 210, 236].map((by) => (
                        <rect key={by} x="48" y={by - 3} width="24" height="6" rx="1.5" fill="#475569" />
                      ))}
                      {/* Right Flange */}
                      <rect x="544" y="96" width="16" height="152" rx="3" fill="url(#flangeGrad)" stroke="#475569" strokeWidth="1.2" />
                      <rect x="536" y="104" width="8" height="136" fill="#64748b" stroke="#334155" strokeWidth="1" />
                      {[108, 134, 210, 236].map((by) => (
                        <rect key={by} x="540" y={by - 3} width="24" height="6" rx="1.5" fill="#475569" />
                      ))}
                    </g>

                    {/* Upper Crown Sensor Strip */}
                    {dualStripMode && (
                      <g>
                        <rect
                          x="96"
                          y="99"
                          width="420"
                          height="7"
                          rx="2"
                          fill={crownWettingPercent > 10 ? '#0ea5e9' : '#eab308'}
                          stroke="#a16207"
                          strokeWidth="1"
                        />
                        <text x="100" y="88" fill="#92400e" fontSize="9.5" fontFamily="JetBrains Mono" fontWeight="bold">
                          ▲ UPPER CROWN STRIP · {crownResistanceKOhms.toFixed(1)} kΩ
                        </text>
                        {/* Wire trace to MCU */}
                        <polyline
                          points="516,102 586,102 586,165 604,165"
                          fill="none"
                          stroke={crownWettingPercent > 10 ? '#0284c7' : '#d97706'}
                          strokeWidth="1.5"
                        />
                      </g>
                    )}

                    {/* Upper Pipe Wall */}
                    <rect
                      x={pipeStartX}
                      y="108"
                      width={pipeSpanW}
                      height="18"
                      fill={pipeGradId}
                      stroke="#334155"
                      strokeWidth="1.2"
                      className="cursor-crosshair"
                    />

                    {/* Pressurized Fluid Core */}
                    <rect
                      x={pipeStartX}
                      y="126"
                      width={pipeSpanW}
                      height="92"
                      fill="url(#fluidCoreGrad)"
                      className="cursor-crosshair"
                    />

                    {/* Laminar Parabolic Velocity Streamlines & Flow Particles */}
                    {showStreamlines && flowRate > 0 && (
                      <g clipPath="url(#fluidCoreClip)">
                        {[-34, -22, -11, 0, 11, 22, 34].map((offsetY, idx) => {
                          const y = 172 + offsetY;
                          const normR = Math.abs(offsetY) / 46;
                          const parabolicFactor = Math.max(0.35, 1 - normR * normR * 0.72);
                          const pxSpeed = (30 + flowRate * 1.9) * parabolicFactor;
                          const dashOffset = -((simTime * pxSpeed) % 48);
                          return (
                            <g key={idx}>
                              <line
                                x1={pipeStartX}
                                y1={y}
                                x2={pipeEndX}
                                y2={y}
                                stroke="#bae6fd"
                                strokeWidth={idx === 3 ? '1.6' : '1.1'}
                                strokeDasharray="16 12"
                                strokeDashoffset={dashOffset}
                                opacity={0.45 + parabolicFactor * 0.35}
                              />
                              {/* Moving fluid tracer chevron/bubble */}
                              {[0, 1, 2].map((bIdx) => {
                                const bx =
                                  pipeStartX + ((simTime * pxSpeed + idx * 53 + bIdx * 155) % pipeSpanW);
                                return (
                                  <circle
                                    key={bIdx}
                                    cx={bx}
                                    cy={y}
                                    r={idx === 3 ? 2.6 : 1.8}
                                    fill="#f0f9ff"
                                    opacity="0.85"
                                  />
                                );
                              })}
                            </g>
                          );
                        })}

                        {/* Pressure-diversion streamline curving into fissure when leak is active */}
                        {crackSize > 0 && showLeakVisuals && (
                          <path
                            d={`M ${leakX - 60} 172 Q ${leakX - 10} 182 ${leakX} 218`}
                            fill="none"
                            stroke="#fde047"
                            strokeWidth="1.8"
                            strokeDasharray="5 4"
                            strokeDashoffset={-((simTime * (45 + pressure * 18)) % 18)}
                            opacity="0.9"
                          />
                        )}
                      </g>
                    )}

                    {/* Pipe Bore Centerline & Flow Readout */}
                    <rect
                      x="212"
                      y="159"
                      width="190"
                      height="24"
                      rx="4"
                      fill="#0c4a6e"
                      fillOpacity="0.65"
                      stroke="#7dd3fc"
                      strokeOpacity="0.45"
                      strokeWidth="1"
                    />
                    <text
                      x="307"
                      y="175"
                      fill="#ffffff"
                      fontSize="11"
                      fontFamily="JetBrains Mono"
                      fontWeight="bold"
                      textAnchor="middle"
                    >
                      {flowRate > 0 ? `FLOW: ${flowRate} L/min · ${pipeMaterial}` : 'STATIC COLUMN (0 L/min)'}
                    </text>

                    {/* Lower Pipe Wall (Split around Fissure if crackSize > 0) */}
                    {gapW > 0 ? (
                      <>
                        <rect
                          x={pipeStartX}
                          y="218"
                          width={Math.max(0, leakX - gapW / 2 - pipeStartX)}
                          height="18"
                          fill={pipeGradId}
                          stroke="#334155"
                          strokeWidth="1.2"
                          className="cursor-crosshair"
                        />
                        <rect
                          x={leakX + gapW / 2}
                          y="218"
                          width={Math.max(0, pipeEndX - (leakX + gapW / 2))}
                          height="18"
                          fill={pipeGradId}
                          stroke="#334155"
                          strokeWidth="1.2"
                          className="cursor-crosshair"
                        />
                        {/* Precision Fissure Channel */}
                        <polygon
                          points={`${leakX - gapW / 2},218 ${leakX + gapW / 2},218 ${leakX + gapW / 3},236 ${leakX - gapW / 3},236`}
                          fill="#ffffff"
                          stroke={classification.isAlert ? leakColorShift : '#e11d48'}
                          strokeWidth="1.8"
                        />
                      </>
                    ) : (
                      <rect
                        x={pipeStartX}
                        y="218"
                        width={pipeSpanW}
                        height="18"
                        fill={pipeGradId}
                        stroke="#334155"
                        strokeWidth="1.2"
                        className="cursor-crosshair"
                      />
                    )}

                    {/* Escaping Leakage Jet, Falling Droplets & Meniscus Puddle */}
                    {crackSize > 0 && showLeakVisuals && (
                      <g>
                        {/* Hydrostatic spray cone */}
                        <polygon
                          points={`${leakX - 2},235 ${leakX + 2},235 ${leakX + Math.min(18, 4 + crackSize / 25)},246 ${leakX - Math.min(18, 4 + crackSize / 25)},246`}
                          fill={classification.isAlert ? leakColorShift : '#0284c7'}
                          fillOpacity="0.32"
                        />

                        {/* Gravity-accelerated falling droplets */}
                        {[...Array(7)].map((_, i) => {
                          const fallSpeed = 1.6 + pressure * 0.35;
                          const frac = (simTime * fallSpeed + i / 7) % 1;
                          const dropY = 235 + frac * 13;
                          const spreadX = Math.sin(i * 2.1) * Math.min(8, crackSize / 65);
                          return (
                            <circle
                              key={i}
                              cx={leakX + spreadX}
                              cy={dropY}
                              r={2.2 + crackSize / 200}
                              fill={classification.isAlert ? leakColorShift : '#0284c7'}
                              opacity={0.95 - frac * 0.2}
                            />
                          );
                        })}

                        {/* Expanding fluid meniscus on lower invert strip */}
                        <ellipse
                          cx={leakX}
                          cy="246"
                          rx={Math.min(68, 16 + crackSize / 7 + Math.sin(simTime * 3) * 2)}
                          ry="4.5"
                          fill={classification.isAlert ? leakColorShift : '#0284c7'}
                          opacity="0.85"
                        />
                      </g>
                    )}

                    {/* LOWER INVERT SENSOR STRIP (PRIMARY DETECTOR) */}
                    <rect
                      x="96"
                      y="241"
                      width="420"
                      height="9"
                      rx="2"
                      fill={invertWettingPercent > 10 ? '#0ea5e9' : '#f59e0b'}
                      stroke={classification.isAlert ? leakColorShift : '#b45309'}
                      strokeWidth={classification.isAlert ? '1.8' : '1'}
                    />

                    {/* Hotspot Gradient on Strip Centered at Leak */}
                    {classification.isAlert && showSensorPulses && (
                      <rect
                        x={Math.max(96, leakX - 75)}
                        y="240"
                        width={Math.min(516, leakX + 75) - Math.max(96, leakX - 75)}
                        height="11"
                        rx="3"
                        fill="url(#stripHotspotGrad)"
                        opacity={0.65 + colorOsc * 0.35}
                      />
                    )}

                    {/* Interdigitated Comb Grid Lines */}
                    <g stroke="#78350f" strokeWidth="0.9" opacity="0.8">
                      {[...Array(21)].map((_, i) => (
                        <line key={i} x1={106 + i * 20} y1="243" x2={106 + i * 20} y2="248" />
                      ))}
                    </g>

                    {/* Wire Trace from Invert Strip to ESP8266 Node */}
                    <polyline
                      points="516,245 604,245"
                      fill="none"
                      stroke={classification.isAlert ? '#e11d48' : '#0284c7'}
                      strokeWidth="1.8"
                    />

                    {/* DYNAMIC PULSE & COLOR-SHIFT BEACON AT DETECTED LEAK LOCATION */}
                    {classification.isAlert && showSensorPulses && (
                      <g>
                        <circle
                          cx={leakX}
                          cy="245"
                          r={36 + colorOsc * 9}
                          fill="url(#leakDetectionGlow)"
                        />
                        <circle
                          cx={leakX}
                          cy="245"
                          r={8 + pulsePhaseA * (isCriticalLeak ? 42 : 32)}
                          fill="none"
                          stroke={leakColorShift}
                          strokeWidth={2.4 * (1 - pulsePhaseA * 0.6)}
                          opacity={Math.max(0, 1 - pulsePhaseA)}
                        />
                        <circle
                          cx={leakX}
                          cy="245"
                          r={8 + pulsePhaseB * (isCriticalLeak ? 42 : 32)}
                          fill="none"
                          stroke="#e11d48"
                          strokeWidth={1.8 * (1 - pulsePhaseB * 0.6)}
                          opacity={Math.max(0, 1 - pulsePhaseB)}
                        />
                        <circle
                          cx={leakX}
                          cy="245"
                          r={8 + pulsePhaseC * (isCriticalLeak ? 42 : 32)}
                          fill="none"
                          stroke="#0284c7"
                          strokeWidth={1.4 * (1 - pulsePhaseC * 0.6)}
                          opacity={Math.max(0, 0.85 - pulsePhaseC)}
                        />

                        {/* Crisp Callout Leader & Instrument Badge */}
                        <polyline
                          points={`${leakX},252 ${leakX},272 ${badgeCenterX},284`}
                          fill="none"
                          stroke={leakColorShift}
                          strokeWidth="1.5"
                          strokeDasharray="3 2"
                        />
                        <rect
                          x={badgeCenterX - 102}
                          y="284"
                          width="204"
                          height="26"
                          rx="6"
                          fill="#ffffff"
                          stroke={leakColorShift}
                          strokeWidth="1.6"
                        />
                        <circle cx={badgeCenterX - 88} cy="297" r="4" fill={leakColorShift} />
                        <text
                          x={badgeCenterX - 78}
                          y="300.5"
                          fill="#0f172a"
                          fontSize="9.5"
                          fontFamily="JetBrains Mono"
                          fontWeight="bold"
                        >
                          {isCriticalLeak ? 'BURST DETECTED' : 'LEAK DETECTED'} · {invertResistanceKOhms.toFixed(1)}kΩ
                        </text>
                      </g>
                    )}

                    {/* Lower Strip Dimension & Telemetry Label (Non-overlapping below callout) */}
                    <text
                      x="100"
                      y="338"
                      fill={classification.isAlert ? '#be123c' : '#92400e'}
                      fontSize="9.5"
                      fontFamily="JetBrains Mono"
                      fontWeight="bold"
                    >
                      ▼ LOWER INVERT STRIP (Z: {invertResistanceKOhms.toFixed(1)} kΩ · ADC: {invertVoltage.toFixed(2)} V)
                    </text>

                    {/* Calibrated Bourdon Pressure Gauge (Top Right) */}
                    <g transform="translate(624, 24)">
                      <circle cx="52" cy="52" r="44" fill="#e2e8f0" stroke="#64748b" strokeWidth="2.5" />
                      <circle cx="52" cy="52" r="39" fill="#ffffff" stroke="#cbd5e1" strokeWidth="1" />
                      {/* Safe / High / Burst arc */}
                      <path
                        d="M 22 70 A 34 34 0 0 1 82 70"
                        fill="none"
                        stroke="#e2e8f0"
                        strokeWidth="4"
                        strokeLinecap="round"
                      />
                      {/* Gauge ticks 0..8 */}
                      {[0, 2, 4, 6, 8].map((val) => {
                        const a = ((-125 + (val / 8) * 250) * Math.PI) / 180;
                        const x1 = 52 + Math.sin(a) * 29;
                        const y1 = 52 - Math.cos(a) * 29;
                        const x2 = 52 + Math.sin(a) * 35;
                        const y2 = 52 - Math.cos(a) * 35;
                        const lx = 52 + Math.sin(a) * 21;
                        const ly = 52 - Math.cos(a) * 21;
                        return (
                          <g key={val}>
                            <line x1={x1} y1={y1} x2={x2} y2={y2} stroke="#475569" strokeWidth="1.5" />
                            <text
                              x={lx}
                              y={ly + 3}
                              fontSize="7"
                              fontFamily="JetBrains Mono"
                              fill="#475569"
                              textAnchor="middle"
                            >
                              {val}
                            </text>
                          </g>
                        );
                      })}
                      {/* Needle */}
                      {(() => {
                        const angle = -125 + (pressure / 8.0) * 250;
                        const rad = (angle * Math.PI) / 180;
                        const nx = 52 + Math.sin(rad) * 30;
                        const ny = 52 - Math.cos(rad) * 30;
                        return (
                          <line
                            x1="52"
                            y1="52"
                            x2={nx}
                            y2={ny}
                            stroke="#e11d48"
                            strokeWidth="2.5"
                            strokeLinecap="round"
                          />
                        );
                      })()}
                      <circle cx="52" cy="52" r="4" fill="#0f172a" />
                      <text
                        x="52"
                        y="79"
                        fill="#0f172a"
                        fontSize="9.5"
                        fontFamily="JetBrains Mono"
                        textAnchor="middle"
                        fontWeight="bold"
                      >
                        {pressure.toFixed(1)} BAR
                      </text>
                    </g>

                    {/* ESP8266 Microcontroller & Voltage Divider Module (Bottom Right) */}
                    <g transform="translate(604, 148)">
                      <rect
                        x="0"
                        y="0"
                        width="136"
                        height="122"
                        rx="8"
                        fill="#ffffff"
                        stroke="#cbd5e1"
                        strokeWidth="1.5"
                      />
                      <rect x="0" y="0" width="136" height="24" rx="8" fill="#0f172a" />
                      <rect x="0" y="16" width="136" height="8" fill="#0f172a" />
                      <text
                        x="10"
                        y="16"
                        fill="#ffffff"
                        fontSize="9"
                        fontFamily="JetBrains Mono"
                        fontWeight="bold"
                      >
                        ESP8266 NODE_01
                      </text>
                      {/* Status LED */}
                      <circle
                        cx="122"
                        cy="12"
                        r="3.5"
                        fill={classification.isAlert ? '#f43f5e' : '#10b981'}
                      />

                      <text x="10" y="42" fill="#475569" fontSize="8.5" fontFamily="JetBrains Mono">
                        CROWN (D1): {crownResistanceKOhms.toFixed(1)} kΩ
                      </text>
                      <text x="10" y="60" fill="#0284c7" fontSize="8.5" fontFamily="JetBrains Mono" fontWeight="bold">
                        INVERT (A0): {invertResistanceKOhms.toFixed(1)} kΩ
                      </text>
                      <text x="10" y="78" fill="#0f172a" fontSize="8.5" fontFamily="JetBrains Mono">
                        ADC SENSE: {invertVoltage.toFixed(2)} V
                      </text>

                      <rect
                        x="10"
                        y="90"
                        width="116"
                        height="22"
                        rx="4"
                        fill={classification.isAlert ? '#fff1f2' : '#ecfdf5'}
                        stroke={classification.isAlert ? '#fda4af' : '#a7f3d0'}
                      />
                      <text
                        x="68"
                        y="104"
                        fill={classification.isAlert ? '#be123c' : '#047857'}
                        fontSize="8.5"
                        fontFamily="JetBrains Mono"
                        fontWeight="bold"
                        textAnchor="middle"
                      >
                        {classification.isAlert ? 'ALARM: TRIGGERED' : 'STATE: NOMINAL'}
                      </text>
                    </g>
                  </svg>
                </div>
              ) : (
                /* VIEW 2: Formal Radial Cross-Section View */
                <div className="relative w-full h-[340px] sm:h-[380px] flex items-center justify-center bg-[#FAFBFD] rounded-lg border border-slate-200 overflow-hidden">
                  <svg
                    viewBox="0 0 560 380"
                    className="w-full h-full select-none"
                    xmlns="http://www.w3.org/2000/svg"
                  >
                    <defs>
                      <pattern id="radialGrid" width="20" height="20" patternUnits="userSpaceOnUse">
                        <path d="M 20 0 L 0 0 0 20" fill="none" stroke="#e2e8f0" strokeWidth="0.6" />
                      </pattern>
                      <radialGradient id="crossSectionCoreGrad" cx="45%" cy="40%" r="60%">
                        <stop offset="0%" stopColor="#38bdf8" />
                        <stop offset="65%" stopColor="#0284c7" />
                        <stop offset="100%" stopColor="#0369a1" />
                      </radialGradient>
                      <radialGradient id="crossSectionLeakGlow" cx="50%" cy="50%" r="50%">
                        <stop offset="0%" stopColor={leakColorShift} stopOpacity="0.7" />
                        <stop offset="100%" stopColor="#e11d48" stopOpacity="0" />
                      </radialGradient>
                    </defs>

                    <rect width="560" height="380" fill="url(#radialGrid)" opacity="0.65" />

                    <g transform="translate(280, 175)">
                      {/* Protractor Reference Ring & Cardinal Crosshairs */}
                      {showCadDimensions && (
                        <g stroke="#cbd5e1" strokeWidth="1">
                          <circle cx="0" cy="0" r="132" fill="none" strokeDasharray="3 3" />
                          <line x1="-145" y1="0" x2="145" y2="0" strokeDasharray="4 4" />
                          <line x1="0" y1="-145" x2="0" y2="145" strokeDasharray="4 4" />
                          <text x="0" y="-140" fill="#64748b" fontSize="8.5" fontFamily="JetBrains Mono" textAnchor="middle" stroke="none">
                            0° CROWN
                          </text>
                          <text x="150" y="3" fill="#64748b" fontSize="8.5" fontFamily="JetBrains Mono" textAnchor="start" stroke="none">
                            90°
                          </text>
                          <text x="-150" y="3" fill="#64748b" fontSize="8.5" fontFamily="JetBrains Mono" textAnchor="end" stroke="none">
                            270°
                          </text>
                        </g>
                      )}

                      {/* Outer Pipe Wall Ring */}
                      <circle
                        cx="0"
                        cy="0"
                        r="102"
                        fill={pipeMaterial === 'COPPER' ? '#b45309' : pipeMaterial === 'HDPE' ? '#1e293b' : '#475569'}
                        stroke="#334155"
                        strokeWidth="3"
                      />

                      {/* Pressurized Inner Fluid Core */}
                      <circle
                        cx="0"
                        cy="0"
                        r="84"
                        fill="url(#crossSectionCoreGrad)"
                        stroke="#bae6fd"
                        strokeWidth="1.5"
                      />

                      {/* Internal Swirl / Axial Flow Vortex Particles */}
                      {showStreamlines && flowRate > 0 && (
                        <g>
                          {[...Array(10)].map((_, i) => {
                            const rRing = 25 + (i % 4) * 14;
                            const theta = simTime * (1.2 + flowRate / 30) * (i % 2 === 0 ? 1 : -0.6) + i * 0.9;
                            const px = Math.cos(theta) * rRing;
                            const py = Math.sin(theta) * rRing;
                            return (
                              <circle
                                key={i}
                                cx={px}
                                cy={py}
                                r={2.2 + (i % 2)}
                                fill="#e0f2fe"
                                opacity="0.8"
                              />
                            );
                          })}
                        </g>
                      )}

                      {/* Top Crown Strip (12 o'clock) */}
                      {dualStripMode && (
                        <rect
                          x="-36"
                          y="-111"
                          width="72"
                          height="8"
                          rx="2"
                          fill={crownWettingPercent > 10 ? '#0ea5e9' : '#eab308'}
                          stroke="#a16207"
                          strokeWidth="1"
                        />
                      )}

                      {/* Bottom Invert Strip (6 o'clock) */}
                      <rect
                        x="-42"
                        y="103"
                        width="84"
                        height="9"
                        rx="2"
                        fill={classification.isAlert ? leakColorShift : invertWettingPercent > 10 ? '#0ea5e9' : '#f59e0b'}
                        stroke={classification.isAlert ? '#0f172a' : '#a16207'}
                        strokeWidth={classification.isAlert ? '1.6' : '1'}
                      />

                      {/* Dynamic Pulse & Glow at Invert Detection Location (0, 107) */}
                      {classification.isAlert && showSensorPulses && (
                        <g>
                          <circle cx="0" cy="107" r={28 + colorOsc * 8} fill="url(#crossSectionLeakGlow)" />
                          <circle
                            cx="0"
                            cy="107"
                            r={10 + pulsePhaseA * (isCriticalLeak ? 38 : 28)}
                            fill="none"
                            stroke={leakColorShift}
                            strokeWidth="2.2"
                            opacity={Math.max(0, 1 - pulsePhaseA)}
                          />
                          <circle
                            cx="0"
                            cy="107"
                            r={10 + pulsePhaseB * (isCriticalLeak ? 38 : 28)}
                            fill="none"
                            stroke="#e11d48"
                            strokeWidth="1.8"
                            opacity={Math.max(0, 1 - pulsePhaseB)}
                          />
                        </g>
                      )}

                      {/* Dynamic Circumferential Fissure & Gravity Film Flow to 6 o'clock Invert */}
                      {(() => {
                        const effectiveAngle = crackSize > 0 ? leakAngularPos : 180;
                        const rad = (effectiveAngle * Math.PI) / 180;
                        const fx = Math.sin(rad) * 93;
                        const fy = -Math.cos(rad) * 93;
                        const arcX = Math.sin(rad) * 107;
                        const arcY = -Math.cos(rad) * 107;
                        // Gravity flows clockwise if angle <= 180, counter-clockwise if angle > 180
                        const sweepFlag = effectiveAngle <= 180 ? 1 : 0;

                        return (
                          <g>
                            {classification.isAlert && showSensorPulses && (
                              <circle
                                cx={fx}
                                cy={fy}
                                r={6 + pulsePhaseA * 22}
                                fill="none"
                                stroke={leakColorShift}
                                strokeWidth="2"
                                opacity={Math.max(0, 1 - pulsePhaseA)}
                              />
                            )}
                            <circle
                              cx={fx}
                              cy={fy}
                              r={crackSize > 0 ? 6.5 : 3}
                              fill={classification.isAlert ? leakColorShift : crackSize > 0 ? '#e11d48' : '#94a3b8'}
                              stroke="#ffffff"
                              strokeWidth="1.2"
                            />
                            {crackSize > 0 && showLeakVisuals && (
                              <g>
                                {/* Curved gravity-driven exterior film arc down to 6 o'clock (0, 107) */}
                                <path
                                  d={`M ${arcX} ${arcY} A 107 107 0 0 ${sweepFlag} 0 107`}
                                  fill="none"
                                  stroke={classification.isAlert ? leakColorShift : '#0284c7'}
                                  strokeWidth="3"
                                  strokeDasharray="6 4"
                                  strokeDashoffset={-((simTime * (40 + pressure * 12)) % 20)}
                                  strokeLinecap="round"
                                />
                                {/* Sliding droplet bead traveling from fissure angle to 180° */}
                                {[0, 0.5].map((phaseOffset, idx) => {
                                  const tBead = (simTime * 0.75 + phaseOffset) % 1;
                                  const beadDeg = effectiveAngle + (180 - effectiveAngle) * tBead;
                                  const beadRad = (beadDeg * Math.PI) / 180;
                                  return (
                                    <circle
                                      key={idx}
                                      cx={Math.sin(beadRad) * 107}
                                      cy={-Math.cos(beadRad) * 107}
                                      r="3.2"
                                      fill="#0284c7"
                                      stroke="#ffffff"
                                      strokeWidth="0.8"
                                    />
                                  );
                                })}

                                <text
                                  x="0"
                                  y="152"
                                  fill={classification.isAlert ? '#be123c' : '#0284c7'}
                                  fontSize="10"
                                  fontFamily="JetBrains Mono"
                                  fontWeight="bold"
                                  textAnchor="middle"
                                >
                                  {classification.isAlert
                                    ? `● GRAVITY DRAIN TO INVERT · LEAK DETECTED (${invertResistanceKOhms.toFixed(1)} kΩ)`
                                    : 'Gravity Accumulation → 6 o’clock Invert Strip'}
                                </text>
                              </g>
                            )}
                          </g>
                        );
                      })()}

                      <text
                        x="0"
                        y="-2"
                        fill="#ffffff"
                        fontSize="12"
                        fontFamily="JetBrains Mono"
                        textAnchor="middle"
                        fontWeight="bold"
                      >
                        Ø 50 mm BORE
                      </text>
                      <text
                        x="0"
                        y="16"
                        fill="#e0f2fe"
                        fontSize="9.5"
                        fontFamily="JetBrains Mono"
                        textAnchor="middle"
                      >
                        {pipeMaterial} · {pressure.toFixed(1)} bar
                      </text>
                    </g>
                  </svg>
                </div>
              )}
            </div>

            {/* Real-Time Quantitative Diagnostic Gauges */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div className="bg-white p-4 rounded-xl border border-slate-200 space-y-1">
                <div className="text-[11px] font-mono font-semibold text-slate-500 uppercase tracking-wider">
                  Volumetric Water Loss
                </div>
                <div className="text-2xl font-mono font-bold text-slate-900 tabular-nums">
                  {leakRateLPerHour}
                  <span className="text-xs font-normal text-slate-500 ml-1.5">L/hour</span>
                </div>
                <div className="text-xs text-slate-500 font-mono tabular-nums">
                  Projected Annual: {annualLossM3} m³
                </div>
              </div>

              <div className="bg-white p-4 rounded-xl border border-slate-200 space-y-1">
                <div className="text-[11px] font-mono font-semibold text-blue-700 uppercase tracking-wider">
                  Lower Invert Impedance
                </div>
                <div className="text-2xl font-mono font-bold text-blue-600 tabular-nums">
                  {invertResistanceKOhms.toFixed(1)}
                  <span className="text-xs font-normal text-slate-500 ml-1.5">kΩ</span>
                </div>
                <div className="text-xs text-slate-500 font-mono tabular-nums">
                  ADC Pin: {invertVoltage.toFixed(2)} V / 3.30 V
                </div>
              </div>

              <div className="bg-white p-4 rounded-xl border border-slate-200 space-y-1">
                <div className="text-[11px] font-mono font-semibold text-amber-700 uppercase tracking-wider">
                  Upper Crown Impedance
                </div>
                <div className="text-2xl font-mono font-bold text-amber-600 tabular-nums">
                  {crownResistanceKOhms.toFixed(1)}
                  <span className="text-xs font-normal text-slate-500 ml-1.5">kΩ</span>
                </div>
                <div className="text-xs text-slate-500 font-mono tabular-nums">
                  Surface Wetting: {crownWettingPercent}%
                </div>
              </div>
            </div>

            {/* Oscilloscope Rolling Chart (Visual Signal Trace) */}
            <div className="bg-white p-4 rounded-xl border border-slate-200 space-y-2.5">
              <div className="flex items-center justify-between text-xs font-mono">
                <span className="text-slate-800 font-bold flex items-center gap-2">
                  <Activity className="w-3.5 h-3.5 text-blue-600" />
                  <span>ADC Sense Voltage vs. Time (Rolling Trace)</span>
                </span>
                <span className="text-rose-600 font-semibold text-xs tabular-nums">
                  Trip Threshold = 2.00 V
                </span>
              </div>
              <div className="h-20 w-full bg-slate-50 rounded-lg p-2 border border-slate-200 flex items-end gap-1 relative overflow-hidden">
                <div className="absolute top-[39%] left-0 right-0 border-b border-rose-400 border-dashed z-0" />
                {Array.from({ length: 20 }).map((_, slotIdx) => {
                  const offset = 20 - chartHistory.length;
                  const pt = slotIdx >= offset ? chartHistory[slotIdx - offset] : null;
                  if (!pt) {
                    return (
                      <div
                        key={slotIdx}
                        className="flex-1 h-full flex flex-col justify-end items-center relative z-10"
                      >
                        <div className="w-full h-1 rounded-t bg-slate-200" />
                      </div>
                    );
                  }
                  const heightPercent = Math.max(5, Math.min(100, (pt.v / 3.3) * 100));
                  const isAlarm = pt.v < 2.0;
                  return (
                    <div
                      key={slotIdx}
                      className="flex-1 h-full flex flex-col justify-end items-center relative z-10"
                    >
                      <div
                        className={`w-full rounded-t transition-all duration-300 ${
                          isAlarm ? 'bg-rose-500' : 'bg-sky-500'
                        }`}
                        style={{ height: `${heightPercent}%` }}
                      />
                    </div>
                  );
                })}
              </div>
              <div className="flex justify-between text-[11px] font-mono text-slate-500 tabular-nums">
                <span>Buffer: {chartHistory.length}/20 samples</span>
                <span>
                  Current: {invertVoltage.toFixed(2)} V ({classification.isAlert ? 'ALARM ON' : 'SAFE'})
                </span>
                <span>{isSimPlaying ? `Streaming @ ${simSpeed.toFixed(2)}×` : 'Trace Paused'}</span>
              </div>
            </div>

            {/* Engineering Architecture Highlights */}
            <div className="bg-slate-50 p-5 rounded-xl border border-slate-200 space-y-3">
              <div className="flex items-center gap-2 text-xs font-mono font-bold text-slate-800">
                <Award className="w-4 h-4 text-amber-600" />
                <span>Core Engineering Validation</span>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs text-slate-700">
                <div className="p-3.5 bg-white rounded-lg border border-slate-200 space-y-1">
                  <strong className="text-slate-900 block">
                    01. Material-Independent Detection
                  </strong>
                  <p className="text-slate-600 leading-relaxed">
                    Acoustic loggers suffer 47× signal attenuation in PVC and HDPE lines. SEEPORA senses direct electrolytic conductance, performing identically on plastic and metallic conduits.
                  </p>
                </div>
                <div className="p-3.5 bg-white rounded-lg border border-slate-200 space-y-1">
                  <strong className="text-slate-900 block">
                    02. Dual-Strip Rain Rejection (₹600 Node)
                  </strong>
                  <p className="text-slate-600 leading-relaxed">
                    Comparing the upper crown strip against the 6 o’clock invert strip isolates external weather condensation from internal pressurized leaks using off-the-shelf ESP8266 hardware.
                  </p>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
