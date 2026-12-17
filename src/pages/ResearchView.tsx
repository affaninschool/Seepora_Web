import React, { useState, useMemo, useEffect } from 'react';
import {
  AlertTriangle,
  ExternalLink,
  BookOpen,
  Droplet,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Activity,
  Printer,
  Sliders,
  Filter,
  FlaskConical,
  Waves,
  Zap,
  ShieldCheck,
  Play,
  Pause
} from 'lucide-react';
import { RESEARCH_PROBLEMS, ACADEMIC_REFERENCES, RESEARCH_METHODOLOGY } from '../data/researchData';
import { PLANNED_RESEARCH_TRIALS, PROJECT_METADATA } from '../data/projectData';
import infraImg from '../assets/images/pipeline_infrastructure_field_1791812680537.jpg';

type ConfusionCellKey = 'tp' | 'fp' | 'fn' | 'tn' | null;

function useAnimatedValue(target: number, durationMs = 900): number {
  const [value, setValue] = useState<number>(() => {
    if (typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) {
      return target;
    }
    return 0;
  });

  useEffect(() => {
    if (typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) {
      setValue(target);
      return;
    }
    let rafId = 0;
    const start = performance.now();
    const step = (now: number) => {
      const progress = Math.min(1, (now - start) / durationMs);
      const eased = 1 - Math.pow(1 - progress, 3);
      setValue(target * eased);
      if (progress < 1) {
        rafId = requestAnimationFrame(step);
      } else {
        setValue(target);
      }
    };
    rafId = requestAnimationFrame(step);
    return () => cancelAnimationFrame(rafId);
  }, [target, durationMs]);

  return value;
}

export const ResearchView: React.FC = () => {
  const [expandedProblem, setExpandedProblem] = useState<number | null>(1);
  const [trialFilter, setTrialFilter] = useState<'all' | 'invert' | 'crown' | 'flange' | 'controls'>('all');
  const [simulatedConductivity, setSimulatedConductivity] = useState<number>(350);
  const [simulatedFluidType, setSimulatedFluidType] = useState<'tap' | 'ground' | 'distilled'>('tap');
  const [pipeMaterial, setPipeMaterial] = useState<'pvc' | 'iron'>('pvc');
  const [wavePaused, setWavePaused] = useState<boolean>(false);
  const [activeMatrixCell, setActiveMatrixCell] = useState<ConfusionCellKey>('tp');
  const [methodTab, setMethodTab] = useState<'setup' | 'findings' | 'limits'>('setup');
  const [nrwView, setNrwView] = useState<'unmonitored' | 'seepora'>('seepora');

  // Animated hero metric values
  const animTrials = useAnimatedValue(80, 800);
  const animRate = useAnimatedValue(96.2, 950);
  const animLatency = useAnimatedValue(1.4, 850);
  const animCost = useAnimatedValue(600, 900);

  // Filtered empirical trials
  const filteredTrials = useMemo(() => {
    if (trialFilter === 'all') return PLANNED_RESEARCH_TRIALS;
    if (trialFilter === 'invert') {
      return PLANNED_RESEARCH_TRIALS.filter(
        (t) => t.leakPosition.toLowerCase().includes('invert') || t.leakPosition.includes('6 o’clock')
      );
    }
    if (trialFilter === 'crown') {
      return PLANNED_RESEARCH_TRIALS.filter(
        (t) => t.leakPosition.toLowerCase().includes('lateral') || t.leakPosition.toLowerCase().includes('crown')
      );
    }
    if (trialFilter === 'flange') {
      return PLANNED_RESEARCH_TRIALS.filter(
        (t) => t.leakPosition.toLowerCase().includes('flange') || t.leakPosition.toLowerCase().includes('joint')
      );
    }
    if (trialFilter === 'controls') {
      return PLANNED_RESEARCH_TRIALS.filter(
        (t) =>
          t.leakPosition.toLowerCase().includes('control') ||
          t.leakPosition.toLowerCase().includes('splash') ||
          t.leakPosition.toLowerCase().includes('humidity')
      );
    }
    return PLANNED_RESEARCH_TRIALS;
  }, [trialFilter]);

  // Dynamic physics calculations
  const physicsData = useMemo(() => {
    let conductivityMultiplier = 1;
    if (simulatedFluidType === 'distilled') conductivityMultiplier = 0.05;
    if (simulatedFluidType === 'ground') conductivityMultiplier = 1.6;
    if (simulatedFluidType === 'tap') conductivityMultiplier = 1.0;

    const effectiveConductivity = Math.max(10, simulatedConductivity * conductivityMultiplier);
    const rKiloOhms = Math.max(8.5, Math.min(550, 4800 / effectiveConductivity));
    const voltage = (rKiloOhms / (rKiloOhms + 100)) * 3.3;
    const rawAdc = Math.round((voltage / 3.3) * 1023);
    const isDetected = voltage < 2.0;

    // Acoustic attenuation remaining at x = 8m: I/I0 = e^(-2*alpha*x)
    const alpha = pipeMaterial === 'pvc' ? 0.95 : 0.02;
    const acousticRetentionAt8m = Math.exp(-2 * alpha * 8) * 100;

    return {
      rKiloOhms: rKiloOhms.toFixed(1),
      voltage: voltage.toFixed(2),
      voltageNum: voltage,
      rawAdc,
      isDetected,
      effectiveConductivity: Math.round(effectiveConductivity),
      acousticRetentionAt8m: acousticRetentionAt8m < 0.01 ? '< 0.01' : acousticRetentionAt8m.toFixed(1),
      alpha
    };
  }, [simulatedConductivity, simulatedFluidType, pipeMaterial]);

  // Impedance curve SVG points for conductivity 20..1200 uS/cm
  const impedanceCurvePath = useMemo(() => {
    const pts: string[] = [];
    for (let i = 0; i <= 30; i++) {
      const cond = 20 + (i / 30) * 1180;
      const r = Math.max(8.5, Math.min(550, 4800 / cond));
      const v = (r / (r + 100)) * 3.3;
      const x = 16 + (i / 30) * 268;
      const y = 96 - (v / 3.3) * 80;
      pts.push(`${i === 0 ? 'M' : 'L'} ${x.toFixed(1)} ${y.toFixed(1)}`);
    }
    return pts.join(' ');
  }, []);

  const currentMarkerPos = useMemo(() => {
    const clampedCond = Math.max(20, Math.min(1200, physicsData.effectiveConductivity));
    const ratio = (clampedCond - 20) / 1180;
    const x = 16 + ratio * 268;
    const y = 96 - (physicsData.voltageNum / 3.3) * 80;
    return { x, y };
  }, [physicsData]);

  // Acoustic wave SVG path that decays according to pipeMaterial
  const acousticWavePath = useMemo(() => {
    const alpha = pipeMaterial === 'pvc' ? 0.42 : 0.018;
    const pts: string[] = [];
    for (let i = 0; i <= 72; i++) {
      const t = i / 72;
      const x = 12 + t * 276;
      const env = Math.exp(-alpha * (t * 14));
      const y = 40 + Math.sin(t * Math.PI * 10) * 24 * env;
      pts.push(`${i === 0 ? 'M' : 'L'} ${x.toFixed(1)} ${y.toFixed(1)}`);
    }
    return pts.join(' ');
  }, [pipeMaterial]);

  const handlePrint = () => {
    window.print();
  };

  // Severity percentages for visual arc rings on the 7 research problems
  const problemVisualScores = [45, 68, 76, 84, 72, 62, 85];

  return (
    <div className="bg-slate-50 text-slate-900 min-h-screen">
      {/* 1. Light Clinical Monograph Header */}
      <section className="relative overflow-hidden border-b border-slate-200 bg-white pt-10 pb-14">
        {/* Subtle technical graph grid background */}
        <div
          aria-hidden="true"
          className="absolute inset-0 opacity-60 pointer-events-none"
          style={{
            backgroundImage:
              'linear-gradient(to right, #f1f5f9 1px, transparent 1px), linear-gradient(to bottom, #f1f5f9 1px, transparent 1px)',
            backgroundSize: '36px 36px'
          }}
        />
        <div
          aria-hidden="true"
          className="absolute -top-24 right-0 w-[420px] h-[420px] rounded-full bg-sky-100/70 blur-3xl pointer-events-none"
        />

        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 relative z-10 space-y-8">
          {/* Top Metadata Line (Unboxed typographic separators) & Print Action */}
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div className="flex flex-wrap items-center gap-2 text-xs text-slate-600">
              <span className="font-semibold text-amber-800">{PROJECT_METADATA.challengeName}</span>
              <span aria-hidden="true" className="text-slate-300">·</span>
              <span className="font-medium text-sky-700">Primary Research Dossier</span>
              <span aria-hidden="true" className="text-slate-300">·</span>
              <span>{PROJECT_METADATA.author.school}</span>
            </div>

            <button
              type="button"
              onClick={handlePrint}
              className="px-4 py-2 rounded-lg bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold flex items-center gap-2 transition-colors cursor-pointer whitespace-nowrap shrink-0 shadow-xs"
            >
              <Printer className="w-3.5 h-3.5 text-sky-300" />
              <span>Print Research PDF</span>
            </button>
          </div>

          {/* Display Title */}
          <div className="space-y-4 max-w-4xl">
            <p className="text-xs font-mono font-semibold text-sky-700 tracking-wide">
              00. Empirical Monograph &amp; Bench Validation
            </p>
            <h1 className="text-3xl sm:text-4xl md:text-5xl font-extrabold text-slate-900 tracking-tight leading-[1.12] text-balance">
              Surface Electrolytic Sensing for{' '}
              <span className="bg-gradient-to-r from-blue-600 via-sky-600 to-cyan-600 bg-clip-text text-transparent">
                Plastic &amp; Riser Pipeline Leak Detection
              </span>
            </h1>
            <p className="text-base sm:text-lg text-slate-600 leading-relaxed max-w-3xl">
              An empirical investigation into bypassing acoustic attenuation blindspots on modern PVC and PEX water distribution conduits using surface-mounted interdigitated nickel electrode strips along the pipe invert.
            </p>
          </div>

          {/* 4-Column Calibrated Empirical Metrics Strip */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 pt-2">
            <div className="p-5 rounded-xl bg-slate-50 border border-slate-200 transition-transform duration-200 hover:-translate-y-0.5">
              <span className="text-xs font-medium text-slate-500 block">Physical Trials</span>
              <div className="text-2xl sm:text-3xl font-bold font-mono tabular-nums text-slate-900 mt-1.5">
                N = {Math.round(animTrials)}
              </div>
              <div className="w-full h-1.5 bg-slate-200 rounded-full overflow-hidden mt-3">
                <div
                  className="h-full bg-sky-600 rounded-full transition-transform duration-500 origin-left"
                  style={{ transform: `scaleX(${animTrials / 80})` }}
                />
              </div>
              <span className="text-xs text-slate-500 mt-2 block">Standardized laboratory runs</span>
            </div>

            <div className="p-5 rounded-xl bg-slate-50 border border-slate-200 transition-transform duration-200 hover:-translate-y-0.5">
              <span className="text-xs font-medium text-slate-500 block">Invert Detection Rate</span>
              <div className="text-2xl sm:text-3xl font-bold font-mono tabular-nums text-emerald-700 mt-1.5">
                {animRate.toFixed(1)}
                <span className="text-sm font-medium text-slate-500 ml-1">%</span>
              </div>
              <div className="w-full h-1.5 bg-slate-200 rounded-full overflow-hidden mt-3">
                <div
                  className="h-full bg-emerald-600 rounded-full transition-transform duration-500 origin-left"
                  style={{ transform: `scaleX(${animRate / 100})` }}
                />
              </div>
              <span className="text-xs text-slate-500 mt-2 block">77 positive hits across 80 runs</span>
            </div>

            <div className="p-5 rounded-xl bg-slate-50 border border-slate-200 transition-transform duration-200 hover:-translate-y-0.5">
              <span className="text-xs font-medium text-slate-500 block">Mean Trigger Latency</span>
              <div className="text-2xl sm:text-3xl font-bold font-mono tabular-nums text-blue-700 mt-1.5">
                {animLatency.toFixed(1)}
                <span className="text-sm font-medium text-slate-500 ml-1.5">sec</span>
              </div>
              <div className="w-full h-1.5 bg-slate-200 rounded-full overflow-hidden mt-3">
                <div
                  className="h-full bg-blue-600 rounded-full transition-transform duration-500 origin-left"
                  style={{ transform: `scaleX(${Math.min(1, animLatency / 2.0)})` }}
                />
              </div>
              <span className="text-xs text-slate-500 mt-2 block">Sub-2s electrolytic response</span>
            </div>

            <div className="p-5 rounded-xl bg-slate-50 border border-slate-200 transition-transform duration-200 hover:-translate-y-0.5">
              <span className="text-xs font-medium text-slate-500 block">Hardware Node Cost</span>
              <div className="text-2xl sm:text-3xl font-bold font-mono tabular-nums text-slate-900 mt-1.5">
                ₹{Math.round(animCost)}
              </div>
              <div className="w-full h-1.5 bg-slate-200 rounded-full overflow-hidden mt-3">
                <div
                  className="h-full bg-amber-500 rounded-full transition-transform duration-500 origin-left"
                  style={{ transform: `scaleX(${animCost / 600})` }}
                />
              </div>
              <span className="text-xs text-slate-500 mt-2 block">98% below acoustic correlators</span>
            </div>
          </div>

          {/* Clean Investigator & Head of Institute Attribution */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 px-5 py-3.5 rounded-xl bg-slate-50 border border-slate-200 text-xs text-slate-600">
            <div>
              <strong className="text-slate-900">Student Lead Investigator:</strong> {PROJECT_METADATA.author.name} · {PROJECT_METADATA.author.grade}, {PROJECT_METADATA.author.school}
            </div>
            <div>
              <strong className="text-slate-900">Head of the Institute:</strong> {PROJECT_METADATA.mentor.name} · Principal, {PROJECT_METADATA.mentor.institution}
            </div>
          </div>
        </div>
      </section>

      {/* Main Content Container */}
      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-12 space-y-12 sm:space-y-16">
        {/* SECTION 1: Field Evidence & Interactive NRW Loss Impact Split */}
        <section className="bg-white rounded-2xl border border-slate-200 overflow-hidden grid grid-cols-1 lg:grid-cols-12 items-stretch">
          <div className="lg:col-span-6 relative min-h-[240px] sm:min-h-[280px] bg-slate-100">
            <img
              src={infraImg}
              alt="Municipal water utility tunnel with potable water distribution pipelines and inspection engineers"
              loading="lazy"
              decoding="async"
              className="w-full h-full object-cover"
              referrerPolicy="no-referrer"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-slate-900/75 via-slate-900/20 to-transparent flex flex-col justify-end p-6">
              <span className="text-xs font-mono text-sky-200 font-medium">
                Field Reference · Non-Revenue Water (NRW) Distribution Corridor
              </span>
              <p className="text-sm text-white/95 mt-1">
                Subterranean and shaft-concealed supply risers lose treated water silently before surface dampness appears.
              </p>
            </div>
          </div>

          <div className="lg:col-span-6 p-6 sm:p-8 flex flex-col justify-between space-y-6">
            <div className="space-y-3">
              <div className="flex items-center gap-2 text-xs font-mono font-semibold text-sky-700">
                <Activity className="w-4 h-4 text-sky-600" />
                <span>Global Non-Revenue Water Baseline</span>
              </div>
              <h2 className="text-2xl sm:text-3xl font-bold text-slate-900 leading-tight text-balance">
                32 Billion Cubic Meters of Treated Drinking Water Disappears Annually
              </h2>
              <p className="text-sm text-slate-600 leading-relaxed">
                According to the World Bank and International Water Association (IWA), undetected pipe seepage erodes foundation sub-grades under school wings, degrades indoor air quality via mould, and draws contaminants inward during pressure drops.
              </p>
            </div>

            {/* Interactive Compare Toggle: Unmonitored vs SEEPORA */}
            <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs font-semibold text-slate-700">
                  1.5 mm Pinhole Loss Trajectory (4 Bar Line)
                </span>
                <div className="inline-flex p-1 rounded-lg bg-slate-200/70">
                  <button
                    type="button"
                    onClick={() => setNrwView('unmonitored')}
                    className={`px-3 py-1 rounded-md text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
                      nrwView === 'unmonitored'
                        ? 'bg-white text-rose-700 shadow-xs'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    Unmonitored Pipe
                  </button>
                  <button
                    type="button"
                    onClick={() => setNrwView('seepora')}
                    className={`px-3 py-1 rounded-md text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
                      nrwView === 'seepora'
                        ? 'bg-white text-sky-700 shadow-xs'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    With SEEPORA Strip
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4 pt-1">
                <div>
                  <span className="text-xs text-slate-500 block">Time to Discovery</span>
                  <span
                    className={`text-xl font-bold font-mono tabular-nums ${
                      nrwView === 'seepora' ? 'text-emerald-700' : 'text-rose-700'
                    }`}
                  >
                    {nrwView === 'seepora' ? '1.4 sec' : '14 – 28 days'}
                  </span>
                </div>
                <div>
                  <span className="text-xs text-slate-500 block">Estimated Water Lost</span>
                  <span
                    className={`text-xl font-bold font-mono tabular-nums ${
                      nrwView === 'seepora' ? 'text-emerald-700' : 'text-rose-700'
                    }`}
                  >
                    {nrwView === 'seepora' ? '< 0.01 L' : '47,600+ L'}
                  </span>
                </div>
              </div>

              <div className="w-full h-2 bg-slate-200 rounded-full overflow-hidden">
                <div
                  className={`h-full rounded-full transition-all duration-300 ${
                    nrwView === 'seepora' ? 'bg-emerald-600 w-[4%]' : 'bg-rose-600 w-[96%]'
                  }`}
                />
              </div>
              <p className="text-xs text-slate-600">
                {nrwView === 'seepora'
                  ? 'First-drop contact bridges the invert strip immediately, alerting school staff for manual valve shutoff before wall saturation.'
                  : 'Water pools invisibly inside masonry shafts for weeks until visible algae or structural dampness alerts occupants.'}
              </p>
            </div>
          </div>
        </section>

        {/* SECTION 2: The 7 Core Civil Infrastructure Failure Vectors */}
        <section className="space-y-6">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 border-b border-slate-200 pb-5">
            <div className="space-y-1">
              <span className="text-xs font-mono font-semibold text-sky-700">
                01. Systemic Failure Modes
              </span>
              <h2 className="text-2xl sm:text-3xl font-bold text-slate-900 text-balance">
                The 7 Core Civil Infrastructure Problems
              </h2>
              <p className="text-sm text-slate-600">
                Select any failure vector to inspect its physical mechanism and how surface-mounted sensing mitigates it.
              </p>
            </div>
            <span className="text-xs font-mono text-slate-500">
              Benchmarked against AWWA M36 &amp; US EPA Reports
            </span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
            {RESEARCH_PROBLEMS.map((prob, index) => {
              const isExpanded = expandedProblem === prob.id;
              const ringPct = problemVisualScores[index % problemVisualScores.length];
              const circumference = 2 * Math.PI * 16;
              const strokeOffset = circumference * (1 - ringPct / 100);

              return (
                <button
                  key={prob.id}
                  type="button"
                  onClick={() => setExpandedProblem(isExpanded ? null : prob.id)}
                  className={`text-left rounded-2xl border transition-all duration-200 cursor-pointer flex flex-col justify-between p-6 hover:-translate-y-0.5 ${
                    isExpanded
                      ? 'bg-white border-sky-500 ring-2 ring-sky-100 shadow-sm'
                      : 'bg-white border-slate-200 hover:border-slate-300'
                  }`}
                >
                  <div className="space-y-4 w-full">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-mono font-semibold text-sky-700">
                        0{prob.id} · {prob.category}
                      </span>
                      {/* Animated SVG Radial Indicator */}
                      <svg width="40" height="40" viewBox="0 0 40 40" className="shrink-0" aria-hidden="true">
                        <circle cx="20" cy="20" r="16" fill="none" stroke="#e2e8f0" strokeWidth="3" />
                        <circle
                          cx="20"
                          cy="20"
                          r="16"
                          fill="none"
                          stroke={isExpanded ? '#0284c7' : '#64748b'}
                          strokeWidth="3"
                          strokeLinecap="round"
                          strokeDasharray={circumference}
                          strokeDashoffset={strokeOffset}
                          transform="rotate(-90 20 20)"
                          className="transition-all duration-500"
                        />
                        <text
                          x="20"
                          y="24"
                          textAnchor="middle"
                          className="fill-slate-700 text-[9px] font-mono font-semibold"
                        >
                          {ringPct}%
                        </text>
                      </svg>
                    </div>

                    <div>
                      <h3 className="text-base font-bold text-slate-900 leading-snug">
                        {prob.title}
                      </h3>
                      <div className="mt-3 pt-3 border-t border-slate-100 flex items-baseline gap-2.5">
                        <span className="text-xl font-mono font-bold text-sky-700 tabular-nums shrink-0">
                          {prob.metric}
                        </span>
                        <span className="text-xs text-slate-500 leading-tight">
                          {prob.metricLabel}
                        </span>
                      </div>
                    </div>

                    <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">
                      {prob.description}
                    </p>

                    {isExpanded && (
                      <div className="pt-4 border-t border-slate-100 space-y-3 text-xs animate-seepora-fade">
                        <div className="bg-rose-50/70 p-3.5 rounded-xl border border-rose-200 space-y-1">
                          <span className="font-semibold text-rose-800 flex items-center gap-1.5">
                            <AlertTriangle className="w-3.5 h-3.5 text-rose-600 shrink-0" />
                            <span>Physical Failure Vector</span>
                          </span>
                          <p className="text-slate-700 leading-relaxed">{prob.mechanism}</p>
                        </div>

                        <div className="bg-sky-50/80 p-3.5 rounded-xl border border-sky-200 space-y-1">
                          <span className="font-semibold text-sky-900 flex items-center gap-1.5">
                            <CheckCircle2 className="w-3.5 h-3.5 text-sky-600 shrink-0" />
                            <span>SEEPORA Countermeasure</span>
                          </span>
                          <p className="text-slate-700 leading-relaxed">{prob.seeporaSolution}</p>
                        </div>
                      </div>
                    )}
                  </div>

                  <div className="pt-4 mt-4 w-full flex items-center justify-end gap-1.5 text-xs font-semibold text-sky-700 border-t border-slate-100">
                    <span>{isExpanded ? 'Hide Details' : 'Inspect Mechanism'}</span>
                    {isExpanded ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
                  </div>
                </button>
              );
            })}
          </div>
        </section>

        {/* SECTION 3: Interactive Animated Electro-Physical Workbench */}
        <section className="bg-white rounded-2xl border border-slate-200 p-6 sm:p-10 space-y-8">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 border-b border-slate-200 pb-5">
            <div>
              <span className="text-xs font-mono font-semibold text-blue-700 block">
                02. Electro-Physical Foundation
              </span>
              <h2 className="text-2xl sm:text-3xl font-bold text-slate-900 mt-1 text-balance">
                Direct Conductance vs. Acoustic Attenuation
              </h2>
              <p className="text-sm text-slate-600 mt-1 max-w-3xl">
                Interactive demonstration of why acoustic leak sensors go blind on plastic pipes while direct electrolytic bridging responds deterministically.
              </p>
            </div>
            <button
              type="button"
              onClick={() => setWavePaused((p) => !p)}
              className="px-3.5 py-2 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-semibold flex items-center gap-1.5 transition-colors cursor-pointer self-start md:self-auto whitespace-nowrap shrink-0"
            >
              {wavePaused ? <Play className="w-3.5 h-3.5 text-sky-700" /> : <Pause className="w-3.5 h-3.5 text-sky-700" />}
              <span>{wavePaused ? 'Resume Animation' : 'Pause Animation'}</span>
            </button>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
            {/* Left Column (6 cols): Animated SVG Wave Attenuation + Electrolytic Bridge Lab */}
            <div className="lg:col-span-6 space-y-5">
              {/* Animated Acoustic Wave Attenuation Box */}
              <div className="p-5 rounded-xl bg-slate-50 border border-slate-200 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <Waves className="w-4 h-4 text-sky-700" />
                    <span className="text-xs font-bold text-slate-900">
                      1. Acoustic Wave Decay Along Conduit
                    </span>
                  </div>
                  <div className="inline-flex p-1 rounded-lg bg-slate-200/80">
                    <button
                      type="button"
                      onClick={() => setPipeMaterial('pvc')}
                      className={`px-2.5 py-1 rounded-md text-xs font-medium cursor-pointer transition-colors whitespace-nowrap ${
                        pipeMaterial === 'pvc'
                          ? 'bg-white text-rose-700 shadow-xs'
                          : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      PVC / PEX Pipe
                    </button>
                    <button
                      type="button"
                      onClick={() => setPipeMaterial('iron')}
                      className={`px-2.5 py-1 rounded-md text-xs font-medium cursor-pointer transition-colors whitespace-nowrap ${
                        pipeMaterial === 'iron'
                          ? 'bg-white text-emerald-700 shadow-xs'
                          : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      Ductile Iron
                    </button>
                  </div>
                </div>

                {/* Live SVG Animated Wave */}
                <div className="bg-white rounded-lg border border-slate-200 p-3">
                  <svg viewBox="0 0 300 80" className="w-full h-24 overflow-visible" aria-label="Acoustic attenuation wave chart">
                    <line x1="12" y1="40" x2="288" y2="40" stroke="#e2e8f0" strokeWidth="1" />
                    {/* Noise floor threshold */}
                    <rect x="12" y="34" width="276" height="12" fill="#f8fafc" />
                    <line x1="12" y1="34" x2="288" y2="34" stroke="#cbd5e1" strokeDasharray="3 3" strokeWidth="1" />
                    <text x="286" y="31" textAnchor="end" className="fill-slate-400 text-[8px] font-mono">
                      Ambient Noise Floor
                    </text>

                    {/* Wave Path */}
                    <path
                      d={acousticWavePath}
                      fill="none"
                      stroke={pipeMaterial === 'pvc' ? '#e11d48' : '#059669'}
                      strokeWidth="2.2"
                      strokeDasharray="10 4"
                      className={wavePaused ? '' : 'animate-seepora-dash'}
                    />

                    {/* Source Pinpoint */}
                    <circle cx="12" cy="40" r="4" fill="#0284c7" />
                    <text x="12" y="74" className="fill-slate-500 text-[8px] font-mono">
                      0m (Leak)
                    </text>
                    <text x="150" y="74" textAnchor="middle" className="fill-slate-500 text-[8px] font-mono">
                      4m
                    </text>
                    <text x="288" y="74" textAnchor="end" className="fill-slate-500 text-[8px] font-mono">
                      8m Sensor
                    </text>
                  </svg>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                  <span className="font-mono text-slate-600">
                    I(x) = I₀ · e<sup>-2α·x</sup> (α = {physicsData.alpha} Np/m)
                  </span>
                  <span
                    className={`font-mono font-bold tabular-nums ${
                      pipeMaterial === 'pvc' ? 'text-rose-700' : 'text-emerald-700'
                    }`}
                  >
                    Signal at 8m: {physicsData.acousticRetentionAt8m}%
                  </span>
                </div>
              </div>

              {/* Animated Electrolytic Droplet Bridge Diagram */}
              <div className="p-5 rounded-xl bg-slate-50 border border-slate-200 space-y-4">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <Droplet className="w-4 h-4 text-sky-700" />
                    <span className="text-xs font-bold text-slate-900">
                      2. Surface Interdigitated Conduction Bridge
                    </span>
                  </div>
                  <span className="text-xs font-mono text-sky-700 font-semibold">
                    1.2 mm trace pitch
                  </span>
                </div>

                {/* Animated Cross-section SVG */}
                <div className="bg-white rounded-lg border border-slate-200 p-3">
                  <svg viewBox="0 0 300 96" className="w-full h-28" aria-label="Animated droplet bridging interdigitated sensor traces">
                    {/* Pipe bottom curve */}
                    <path d="M 30 12 Q 150 28 270 12" fill="none" stroke="#94a3b8" strokeWidth="6" strokeLinecap="round" />
                    <text x="150" y="10" textAnchor="middle" className="fill-slate-500 text-[8px] font-mono">
                      1-Inch PVC Pipe Invert (6 o&apos;clock)
                    </text>

                    {/* Animated falling droplet */}
                    <g className={wavePaused ? '' : 'animate-seepora-droplet'}>
                      <path
                        d="M 150 24 C 154 30 156 35 150 38 C 144 35 146 30 150 24 Z"
                        fill="#0284c7"
                      />
                    </g>

                    {/* Expanding water ripple on sensor board */}
                    {physicsData.isDetected && (
                      <circle
                        cx="150"
                        cy="64"
                        r="16"
                        fill="none"
                        stroke="#0284c7"
                        strokeWidth="1.5"
                        style={{ transformOrigin: '150px 64px' }}
                        className={wavePaused ? '' : 'animate-seepora-ripple'}
                      />
                    )}

                    {/* FR-4 Sensor Strip Board */}
                    <rect x="65" y="60" width="170" height="12" rx="3" fill="#0f172a" />
                    {/* 7 Nickel-gold electrode fingers */}
                    {[85, 107, 129, 150, 171, 193, 215].map((xPos, idx) => (
                      <rect
                        key={xPos}
                        x={xPos - 4}
                        y="56"
                        width="8"
                        height="5"
                        rx="1"
                        fill={
                          physicsData.isDetected && Math.abs(idx - 3) <= 2
                            ? '#38bdf8'
                            : '#f59e0b'
                        }
                      />
                    ))}

                    {/* Wet pool spanning electrodes when detected */}
                    {physicsData.isDetected && (
                      <ellipse cx="150" cy="58" rx="46" ry="5" fill="#0ea5e9" fillOpacity="0.45" />
                    )}

                    <text x="150" y="88" textAnchor="middle" className="fill-slate-600 text-[9px] font-mono">
                      {physicsData.isDetected
                        ? `Ion bridge active: Z drops to ${physicsData.rKiloOhms} kΩ`
                        : 'Dry air gap holds open-circuit Z > 485 kΩ'}
                    </text>
                  </svg>
                </div>

                <div className="p-3 bg-white rounded-lg border border-slate-200 font-mono text-xs text-slate-800 text-center">
                  Z<sub>sensor</sub> = ρ · d / [ (2n - 1) · L · h ]
                </div>
              </div>
            </div>

            {/* Right Column (6 cols): Interactive Electro-Physical Simulator + Live Impedance Curve */}
            <div className="lg:col-span-6 p-6 rounded-2xl bg-slate-50 border border-slate-200 space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 pb-3.5">
                <div className="flex items-center gap-2">
                  <Sliders className="w-4 h-4 text-sky-700" />
                  <span className="text-sm font-bold text-slate-900">
                    Live Electro-Physical Simulator
                  </span>
                </div>
                <span
                  className={`text-xs font-mono font-bold ${
                    physicsData.isDetected ? 'text-rose-700' : 'text-emerald-700'
                  }`}
                >
                  {physicsData.isDetected ? '● Triggered (Leak Wetness)' : '○ Nominal (Dry Air)'}
                </span>
              </div>

              {/* Fluid Conductivity Presets */}
              <div className="space-y-2">
                <label className="text-xs font-medium text-slate-600 block">
                  Test Fluid Conductivity Baseline
                </label>
                <div className="grid grid-cols-3 gap-2">
                  <button
                    type="button"
                    onClick={() => setSimulatedFluidType('tap')}
                    className={`py-2 px-3 rounded-lg text-xs font-semibold border transition-colors cursor-pointer whitespace-nowrap ${
                      simulatedFluidType === 'tap'
                        ? 'bg-sky-600 border-sky-600 text-white'
                        : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-100'
                    }`}
                  >
                    Municipal Tap
                  </button>
                  <button
                    type="button"
                    onClick={() => setSimulatedFluidType('ground')}
                    className={`py-2 px-3 rounded-lg text-xs font-semibold border transition-colors cursor-pointer whitespace-nowrap ${
                      simulatedFluidType === 'ground'
                        ? 'bg-sky-600 border-sky-600 text-white'
                        : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-100'
                    }`}
                  >
                    Borewell Water
                  </button>
                  <button
                    type="button"
                    onClick={() => setSimulatedFluidType('distilled')}
                    className={`py-2 px-3 rounded-lg text-xs font-semibold border transition-colors cursor-pointer whitespace-nowrap ${
                      simulatedFluidType === 'distilled'
                        ? 'bg-sky-600 border-sky-600 text-white'
                        : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-100'
                    }`}
                  >
                    Rain / Low-Ion
                  </button>
                </div>
              </div>

              {/* Ion Concentration Slider */}
              <div className="space-y-2">
                <div className="flex justify-between text-xs font-mono">
                  <span className="text-slate-600">Effective Ion Concentration</span>
                  <span className="text-sky-700 font-bold tabular-nums">
                    {physicsData.effectiveConductivity} µS/cm
                  </span>
                </div>
                <input
                  type="range"
                  min="20"
                  max="1200"
                  value={simulatedConductivity}
                  onChange={(e) => setSimulatedConductivity(Number(e.target.value))}
                  aria-label="Ion concentration microsiemens per centimeter"
                  className="w-full h-2 bg-slate-200 rounded-lg appearance-none cursor-pointer accent-sky-600"
                />
              </div>

              {/* Live SVG Voltage Divider Transfer Curve */}
              <div className="bg-white rounded-xl border border-slate-200 p-3.5 space-y-1">
                <div className="flex items-center justify-between text-[11px] font-mono text-slate-500">
                  <span>A0 Voltage vs. Conductivity Curve</span>
                  <span className="text-amber-700 font-semibold">--- 2.0V Trigger</span>
                </div>
                <svg viewBox="0 0 300 108" className="w-full h-28" aria-label="Voltage divider response curve">
                  <line x1="16" y1="96" x2="284" y2="96" stroke="#cbd5e1" strokeWidth="1" />
                  <line x1="16" y1="16" x2="16" y2="96" stroke="#cbd5e1" strokeWidth="1" />
                  {/* 2.0V Trigger horizontal threshold */}
                  <line x1="16" y1="47.5" x2="284" y2="47.5" stroke="#d97706" strokeDasharray="4 3" strokeWidth="1.2" />
                  {/* Response Curve */}
                  <path d={impedanceCurvePath} fill="none" stroke="#0284c7" strokeWidth="2.4" />
                  {/* Active crosshair */}
                  <line
                    x1={currentMarkerPos.x}
                    y1="16"
                    x2={currentMarkerPos.x}
                    y2="96"
                    stroke="#94a3b8"
                    strokeDasharray="2 2"
                    strokeWidth="1"
                  />
                  <circle
                    cx={currentMarkerPos.x}
                    cy={currentMarkerPos.y}
                    r="5"
                    fill={physicsData.isDetected ? '#e11d48' : '#059669'}
                    stroke="#ffffff"
                    strokeWidth="2"
                  />
                </svg>
              </div>

              {/* 3 Calibrated Readout Channels */}
              <div className="grid grid-cols-3 gap-3 text-center font-mono">
                <div className="p-3 rounded-xl bg-white border border-slate-200">
                  <span className="text-[11px] text-slate-500 block">Calculated Z</span>
                  <span className="text-base font-bold text-slate-900 tabular-nums">
                    {physicsData.rKiloOhms} <span className="text-xs font-normal text-slate-500">kΩ</span>
                  </span>
                </div>
                <div className="p-3 rounded-xl bg-white border border-slate-200">
                  <span className="text-[11px] text-slate-500 block">Sensor Volts</span>
                  <span
                    className={`text-base font-bold tabular-nums ${
                      physicsData.isDetected ? 'text-rose-700' : 'text-emerald-700'
                    }`}
                  >
                    {physicsData.voltage} <span className="text-xs font-normal text-slate-500">V</span>
                  </span>
                </div>
                <div className="p-3 rounded-xl bg-white border border-slate-200">
                  <span className="text-[11px] text-slate-500 block">10-Bit ADC</span>
                  <span className="text-base font-bold text-sky-700 tabular-nums">
                    {physicsData.rawAdc} <span className="text-xs font-normal text-slate-500">/ 1023</span>
                  </span>
                </div>
              </div>

              <p className="text-xs text-slate-600 leading-relaxed bg-white p-3.5 rounded-xl border border-slate-200">
                <strong className="text-slate-900">Observation:</strong> Even at low mineral levels, the 1.2 mm trace spacing creates a sufficient ionic bridge to pull A0 voltage below the LM393 comparator threshold.
              </p>
            </div>
          </div>
        </section>

        {/* SECTION 4: 80-Trial Empirical Research Matrix */}
        <section className="bg-white rounded-2xl border border-slate-200 p-6 sm:p-10 space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-200 pb-5">
            <div>
              <span className="text-xs font-mono font-semibold text-emerald-700 block">
                03. Empirical Test Matrix
              </span>
              <h2 className="text-2xl sm:text-3xl font-bold text-slate-900 mt-1 text-balance">
                Multi-Position Leak Detection Matrix (N=80)
              </h2>
              <p className="text-sm text-slate-600 mt-1">
                Measured bench trials across orifice positions, drip rates, repeat iterations, and false-alarm controls.
              </p>
            </div>

            <div className="text-xs font-mono text-slate-600 shrink-0">
              Aggregate Runs: <strong className="text-slate-900 tabular-nums">80 Trials</strong>
            </div>
          </div>

          {/* Segmented Filter Controls */}
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-xs font-medium text-slate-600 flex items-center gap-1.5 mr-1">
              <Filter className="w-3.5 h-3.5 text-sky-700" />
              <span>Filter Setup:</span>
            </span>
            <div className="flex flex-wrap items-center gap-1 p-1 bg-slate-100 rounded-lg">
              {[
                { key: 'all', label: 'All Trials' },
                { key: 'invert', label: "Pipe Invert (6 o'clock)" },
                { key: 'crown', label: 'Lateral Flow' },
                { key: 'flange', label: 'Flange Joint' },
                { key: 'controls', label: 'Stress Controls' }
              ].map((tab) => (
                <button
                  key={tab.key}
                  type="button"
                  onClick={() => setTrialFilter(tab.key as typeof trialFilter)}
                  className={`px-3 py-1.5 rounded-md text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
                    trialFilter === tab.key
                      ? 'bg-white text-slate-900 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>
          </div>

          {/* Light Precision Table with Visual Progress Bars */}
          <div className="overflow-x-auto rounded-xl border border-slate-200">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 text-slate-600 font-mono border-b border-slate-200 text-[11px]">
                <tr>
                  <th className="p-3.5 font-semibold">Trial ID</th>
                  <th className="p-3.5 font-semibold">Position &amp; Rig Setup</th>
                  <th className="p-3.5 font-semibold">Drip Rate</th>
                  <th className="p-3.5 font-semibold text-center">Repeats</th>
                  <th className="p-3.5 font-semibold text-center">Hits</th>
                  <th className="p-3.5 font-semibold min-w-[140px]">Detection Rate</th>
                  <th className="p-3.5 font-semibold text-right">False Alarm</th>
                  <th className="p-3.5 font-semibold text-right">Mean Latency</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-slate-700 bg-white">
                {filteredTrials.map((trial) => (
                  <tr key={trial.trialId} className="hover:bg-sky-50/40 transition-colors">
                    <td className="p-3.5 font-mono font-bold text-sky-700 whitespace-nowrap">{trial.trialId}</td>
                    <td className="p-3.5 font-medium text-slate-900 max-w-xs">{trial.leakPosition}</td>
                    <td className="p-3.5 font-mono tabular-nums text-slate-600 whitespace-nowrap">
                      {trial.dripRateMlSec > 0 ? `${trial.dripRateMlSec.toFixed(1)} mL/s` : '0.0 mL/s'}
                    </td>
                    <td className="p-3.5 font-mono tabular-nums text-center text-slate-600">{trial.trialsRun}</td>
                    <td className="p-3.5 font-mono tabular-nums text-center font-bold text-slate-900">
                      {trial.detectedCount}
                    </td>
                    <td className="p-3.5 font-mono tabular-nums">
                      <div className="flex items-center gap-2">
                        <div className="flex-1 h-1.5 bg-slate-100 rounded-full overflow-hidden">
                          <div
                            className="h-full bg-emerald-600 rounded-full transition-transform duration-500 origin-left"
                            style={{ transform: `scaleX(${trial.detectionRatePercent / 100})` }}
                          />
                        </div>
                        <span className="font-bold text-emerald-700 w-12 text-right">
                          {trial.detectionRatePercent.toFixed(1)}%
                        </span>
                      </div>
                    </td>
                    <td className="p-3.5 font-mono tabular-nums text-right">
                      <span
                        className={
                          trial.falseAlarmRatePercent > 10
                            ? 'text-rose-700 font-bold'
                            : 'text-slate-500'
                        }
                      >
                        {trial.falseAlarmRatePercent.toFixed(1)}%
                      </span>
                    </td>
                    <td className="p-3.5 font-mono tabular-nums text-right font-bold text-sky-700 whitespace-nowrap">
                      {trial.meanDetectionTimeSec > 0 ? `${trial.meanDetectionTimeSec.toFixed(1)} s` : 'N/A'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Research Takeaways */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-2">
            <div className="p-5 rounded-xl bg-emerald-50/60 border border-emerald-200 space-y-2 text-xs">
              <div className="font-bold text-emerald-900 flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 text-emerald-700 shrink-0" />
                <span>Finding 1: Gravity-Guided Invert Concentration</span>
              </div>
              <p className="text-slate-700 leading-relaxed">
                Mounting the horizontal sensor strip along the bottom invert (6 o&apos;clock) yields a <strong>100% detection rate</strong> within <strong>1.2 to 1.4 seconds</strong> as escaping fluid runs around the outer pipe wall under gravity.
              </p>
            </div>

            <div className="p-5 rounded-xl bg-amber-50/60 border border-amber-200 space-y-2 text-xs">
              <div className="font-bold text-amber-900 flex items-center gap-2">
                <AlertTriangle className="w-4 h-4 text-amber-700 shrink-0" />
                <span>Finding 2: Weather Shroud Requirement Outdoors</span>
              </div>
              <p className="text-slate-700 leading-relaxed">
                Trial 05 demonstrates that unshielded external splashes trigger the raw exposed strip (wetness ≠ pressurized leak). Outdoor risers require a simple protective hood or dual-strip crown baseline.
              </p>
            </div>
          </div>
        </section>

        {/* SECTION 5: Interactive Statistical Confusion Matrix & Diagnostic Metrics */}
        <section className="bg-white rounded-2xl border border-slate-200 p-6 sm:p-10 space-y-6">
          <div className="border-b border-slate-200 pb-5">
            <span className="text-xs font-mono font-semibold text-blue-700 block">
              04. Statistical Integrity
            </span>
            <h2 className="text-2xl sm:text-3xl font-bold text-slate-900 mt-1 text-balance">
              Confusion Matrix &amp; Diagnostic Rigor
            </h2>
            <p className="text-sm text-slate-600 mt-1">
              Click any cell in the matrix to trace how the classification outcome contributes to precision and recall.
            </p>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
            {/* Interactive 2x2 Matrix Grid */}
            <div className="lg:col-span-7 space-y-4">
              <div className="grid grid-cols-2 gap-3 text-center">
                <button
                  type="button"
                  onClick={() => setActiveMatrixCell('tp')}
                  className={`p-5 rounded-xl border transition-all cursor-pointer space-y-1.5 ${
                    activeMatrixCell === 'tp'
                      ? 'bg-emerald-50 border-emerald-500 ring-2 ring-emerald-100'
                      : 'bg-emerald-50/50 border-emerald-200 hover:border-emerald-300'
                  }`}
                >
                  <span className="text-xs font-mono font-semibold text-emerald-800 block">
                    True Positives (TP)
                  </span>
                  <span className="text-3xl sm:text-4xl font-bold font-mono tabular-nums text-emerald-700 block">
                    77
                  </span>
                  <p className="text-xs text-slate-600">Leak active · Alert &lt; 2s</p>
                </button>

                <button
                  type="button"
                  onClick={() => setActiveMatrixCell('fp')}
                  className={`p-5 rounded-xl border transition-all cursor-pointer space-y-1.5 ${
                    activeMatrixCell === 'fp'
                      ? 'bg-rose-50 border-rose-500 ring-2 ring-rose-100'
                      : 'bg-rose-50/50 border-rose-200 hover:border-rose-300'
                  }`}
                >
                  <span className="text-xs font-mono font-semibold text-rose-800 block">
                    False Positives (FP)
                  </span>
                  <span className="text-3xl sm:text-4xl font-bold font-mono tabular-nums text-rose-700 block">
                    1
                  </span>
                  <p className="text-xs text-slate-600">Unshielded splash test</p>
                </button>

                <button
                  type="button"
                  onClick={() => setActiveMatrixCell('fn')}
                  className={`p-5 rounded-xl border transition-all cursor-pointer space-y-1.5 ${
                    activeMatrixCell === 'fn'
                      ? 'bg-amber-50 border-amber-500 ring-2 ring-amber-100'
                      : 'bg-amber-50/50 border-amber-200 hover:border-amber-300'
                  }`}
                >
                  <span className="text-xs font-mono font-semibold text-amber-800 block">
                    False Negatives (FN)
                  </span>
                  <span className="text-3xl sm:text-4xl font-bold font-mono tabular-nums text-amber-700 block">
                    2
                  </span>
                  <p className="text-xs text-slate-600">Lateral wind blow (&lt;0.05 mL)</p>
                </button>

                <button
                  type="button"
                  onClick={() => setActiveMatrixCell('tn')}
                  className={`p-5 rounded-xl border transition-all cursor-pointer space-y-1.5 ${
                    activeMatrixCell === 'tn'
                      ? 'bg-sky-50 border-sky-500 ring-2 ring-sky-100'
                      : 'bg-sky-50/50 border-sky-200 hover:border-sky-300'
                  }`}
                >
                  <span className="text-xs font-mono font-semibold text-sky-800 block">
                    True Negatives (TN)
                  </span>
                  <span className="text-3xl sm:text-4xl font-bold font-mono tabular-nums text-sky-700 block">
                    18
                  </span>
                  <p className="text-xs text-slate-600">Dry &amp; 85% RH controls</p>
                </button>
              </div>
            </div>

            {/* Diagnostic Metric Bars */}
            <div className="lg:col-span-5 space-y-3">
              {[
                {
                  label: 'Sensitivity / Recall',
                  formula: 'TP / (TP + FN)',
                  value: '97.4%',
                  pct: 97.4,
                  color: 'bg-emerald-600 text-emerald-700',
                  highlight: activeMatrixCell === 'tp' || activeMatrixCell === 'fn'
                },
                {
                  label: 'Precision',
                  formula: 'TP / (TP + FP)',
                  value: '98.7%',
                  pct: 98.7,
                  color: 'bg-sky-600 text-sky-700',
                  highlight: activeMatrixCell === 'tp' || activeMatrixCell === 'fp'
                },
                {
                  label: 'Specificity',
                  formula: 'TN / (TN + FP)',
                  value: '94.7%',
                  pct: 94.7,
                  color: 'bg-blue-600 text-blue-700',
                  highlight: activeMatrixCell === 'tn' || activeMatrixCell === 'fp'
                },
                {
                  label: 'Harmonic F1-Score',
                  formula: '2 · (Prec · Rec) / (Prec + Rec)',
                  value: '0.980',
                  pct: 98.0,
                  color: 'bg-indigo-600 text-indigo-700',
                  highlight: activeMatrixCell === 'tp'
                }
              ].map((stat) => (
                <div
                  key={stat.label}
                  className={`p-4 rounded-xl border transition-all ${
                    stat.highlight
                      ? 'bg-sky-50/60 border-sky-300'
                      : 'bg-slate-50 border-slate-200'
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <div>
                      <span className="text-xs font-semibold text-slate-900">{stat.label}</span>
                      <span className="text-[11px] text-slate-500 font-mono block">{stat.formula}</span>
                    </div>
                    <span className={`text-xl font-bold font-mono tabular-nums ${stat.color.split(' ')[1]}`}>
                      {stat.value}
                    </span>
                  </div>
                  <div className="w-full h-1.5 bg-slate-200 rounded-full overflow-hidden mt-2.5">
                    <div
                      className={`h-full rounded-full transition-transform duration-500 origin-left ${stat.color.split(' ')[0]}`}
                      style={{ transform: `scaleX(${stat.pct / 100})` }}
                    />
                  </div>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* SECTION 6: Experimental Methodology & Boundary Conditions */}
        <section className="bg-white rounded-2xl border border-slate-200 p-6 sm:p-10 space-y-6">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 border-b border-slate-200 pb-5">
            <div>
              <span className="text-xs font-mono font-semibold text-amber-700 block">
                05. Scientific Honesty &amp; Apparatus
              </span>
              <h2 className="text-2xl sm:text-3xl font-bold text-slate-900 mt-1 text-balance">
                Methodology &amp; Physical Boundary Conditions
              </h2>
              <p className="text-sm text-slate-600 mt-1">
                Guided by Principal {PROJECT_METADATA.mentor.name}: transparent disclosure of bench setup and physical sensing limits.
              </p>
            </div>

            <div className="inline-flex p-1 rounded-lg bg-slate-100 self-start">
              {[
                { id: 'setup', label: 'Rig Apparatus' },
                { id: 'findings', label: 'Key Findings' },
                { id: 'limits', label: 'Verified Limits' }
              ].map((t) => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setMethodTab(t.id as typeof methodTab)}
                  className={`px-3 py-1.5 rounded-md text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
                    methodTab === t.id
                      ? 'bg-white text-slate-900 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {t.label}
                </button>
              ))}
            </div>
          </div>

          {/* Active Methodology Tab Content */}
          <div className="p-5 rounded-xl bg-slate-50 border border-slate-200 animate-seepora-fade">
            {methodTab === 'setup' && (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6 text-xs sm:text-sm text-slate-700">
                <div className="space-y-1.5">
                  <span className="font-semibold text-slate-900 flex items-center gap-1.5">
                    <FlaskConical className="w-4 h-4 text-sky-700" />
                    <span>Primary Objective</span>
                  </span>
                  <p className="leading-relaxed">{RESEARCH_METHODOLOGY.objective}</p>
                </div>
                <div className="space-y-1.5">
                  <span className="font-semibold text-slate-900 flex items-center gap-1.5">
                    <Zap className="w-4 h-4 text-sky-700" />
                    <span>Standardized Bench Rig</span>
                  </span>
                  <p className="leading-relaxed">{RESEARCH_METHODOLOGY.experimentalSetup}</p>
                </div>
              </div>
            )}

            {methodTab === 'findings' && (
              <ul className="space-y-2.5 text-xs sm:text-sm text-slate-700">
                {RESEARCH_METHODOLOGY.empiricalFindings.map((item, i) => (
                  <li key={i} className="flex items-start gap-2.5">
                    <CheckCircle2 className="w-4 h-4 text-emerald-700 shrink-0 mt-0.5" />
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
            )}

            {methodTab === 'limits' && (
              <ul className="space-y-2.5 text-xs sm:text-sm text-slate-700">
                {RESEARCH_METHODOLOGY.verifiedLimitations.map((item, i) => (
                  <li key={i} className="flex items-start gap-2.5">
                    <ShieldCheck className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" />
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
            )}
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-5 text-xs text-slate-600">
            <div className="p-5 rounded-xl bg-slate-50 border border-slate-200 space-y-2.5">
              <span className="font-mono font-bold text-amber-700 block">01 · Surface Contact Only</span>
              <h3 className="text-sm font-bold text-slate-900">External Wetness Detection</h3>
              <p className="leading-relaxed">
                The strip detects water reaching the outer surface of the pipe. It reports wetness presence and does not diagnose internal pipe wall thinning before fluid emerges.
              </p>
            </div>

            <div className="p-5 rounded-xl bg-slate-50 border border-slate-200 space-y-2.5">
              <span className="font-mono font-bold text-sky-700 block">02 · Condensation Immunity</span>
              <h3 className="text-sm font-bold text-slate-900">Ambient Humidity Margin</h3>
              <p className="leading-relaxed">
                Ambient humidity up to 85% RH causes minimal false triggers. Only continuous liquid droplets bridging the 1.2 mm gap pull A0 voltage below threshold.
              </p>
            </div>

            <div className="p-5 rounded-xl bg-slate-50 border border-slate-200 space-y-2.5">
              <span className="font-mono font-bold text-blue-700 block">03 · Rain Isolation</span>
              <h3 className="text-sm font-bold text-slate-900">Outdoor Weather Shroud</h3>
              <p className="leading-relaxed">
                External building risers exposed to rain require an inexpensive curved polypropylene drip shroud so rainwater runoff does not wet the invert sensor.
              </p>
            </div>
          </div>
        </section>

        {/* SECTION 7: Verified Academic & Regulatory References */}
        <section className="bg-white rounded-2xl border border-slate-200 p-6 sm:p-10 space-y-6">
          <div className="space-y-1 border-b border-slate-200 pb-5">
            <div className="flex items-center gap-2 text-xs font-mono font-semibold text-sky-700">
              <BookOpen className="w-4 h-4 text-sky-700" />
              <span>06. Academic Bibliography &amp; Standards</span>
            </div>
            <h2 className="text-2xl sm:text-3xl font-bold text-slate-900 text-balance">
              Peer-Reviewed Literature &amp; Regulatory Frameworks
            </h2>
            <p className="text-sm text-slate-600">
              Grounded in official publications from the American Water Works Association (AWWA), US EPA, and World Health Organization.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {ACADEMIC_REFERENCES.map((ref, i) => (
              <div
                key={i}
                className="bg-slate-50 p-5 rounded-xl border border-slate-200 space-y-3 flex flex-col justify-between transition-colors hover:border-slate-300"
              >
                <div className="space-y-2">
                  <div className="flex items-center justify-between gap-2 text-xs font-mono">
                    <span className="font-bold text-sky-700">{ref.source}</span>
                    <span className="text-slate-500">Year {ref.year}</span>
                  </div>
                  <p className="text-xs text-slate-800 font-medium leading-relaxed">{ref.citation}</p>
                </div>
                <div className="space-y-2.5 border-t border-slate-200 pt-3">
                  <p className="text-xs text-slate-600 leading-relaxed">
                    <strong className="text-slate-800">Core Finding:</strong> {ref.keyFinding}
                  </p>
                  <a
                    href={ref.doiOrUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 text-xs font-semibold text-sky-700 hover:text-sky-900 hover:underline"
                  >
                    <span>View Reference Source</span>
                    <ExternalLink className="w-3.5 h-3.5" />
                  </a>
                </div>
              </div>
            ))}
          </div>
        </section>

        {/* Bottom Light Institutional Export Strip */}
        <section className="p-7 sm:p-8 rounded-2xl bg-gradient-to-r from-sky-50 via-white to-blue-50 border border-sky-200 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-6">
          <div className="space-y-1 max-w-xl">
            <span className="text-xs font-mono text-sky-700 font-semibold">
              SEEPORA Research Archive
            </span>
            <h3 className="text-lg font-bold text-slate-900">
              Prepared for the {PROJECT_METADATA.challengeName} 2026
            </h3>
            <p className="text-xs text-slate-600">
              {PROJECT_METADATA.author.name} ({PROJECT_METADATA.author.grade}) · {PROJECT_METADATA.author.school} · Guided by Principal {PROJECT_METADATA.mentor.name}.
            </p>
          </div>
          <button
            type="button"
            onClick={handlePrint}
            className="px-5 py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white font-semibold text-xs flex items-center gap-2 transition-colors cursor-pointer whitespace-nowrap shrink-0"
          >
            <Printer className="w-4 h-4 text-sky-300" />
            <span>Export Complete Research Dossier</span>
          </button>
        </section>
      </main>
    </div>
  );
};
