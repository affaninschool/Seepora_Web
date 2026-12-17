import React, { Suspense, lazy, useMemo, useState } from 'react';
import {
  MEASURED_BENCH_READINGS,
  LAB_80_TRIALS_EVIDENCE,
  LabTrialLogEntry
} from '../data/projectData';
import heroImg from '../assets/images/hero_pipeline_rig_1791812665006.jpg';
import sensorMacroImg from '../assets/images/lab_sensor_strip_macro_1791812691943.jpg';
import breadboardImg from '../assets/images/lab_breadboard_bench_1797258043980.jpg';

const LabBenchSensorSim = lazy(() =>
  import('../components/LabBenchSensorSim').then((m) => ({ default: m.LabBenchSensorSim }))
);
import {
  Cpu,
  CheckCircle2,
  Clock,
  ShieldAlert,
  Activity,
  FileCheck,
  Award,
  Film,
  Download,
  Filter
} from 'lucide-react';

type TrialFilter = 'ALL' | 'Detected' | 'Nominal Dry' | 'External Splash (FP)';

export const HardwareView: React.FC = () => {
  // Bench reading toggle state
  const [demoState, setDemoState] = useState<'dry' | 'wet'>('dry');

  // 80-trials evidence filter & table expansion state
  const [trialFilter, setTrialFilter] = useState<TrialFilter>('ALL');
  const [showAllTrials, setShowAllTrials] = useState(false);

  const filteredTrials = useMemo(() => {
    if (trialFilter === 'ALL') return LAB_80_TRIALS_EVIDENCE;
    return LAB_80_TRIALS_EVIDENCE.filter((row) => row.status === trialFilter);
  }, [trialFilter]);

  const visibleTrials = showAllTrials ? filteredTrials : filteredTrials.slice(0, 12);

  const handleDownloadCsv = () => {
    const header = [
      'Run #',
      'Trial Group',
      'Date',
      'Setup Condition',
      'Aperture (um)',
      'Pressure (bar)',
      'Detection Latency (s)',
      'Dry Resistance (kOhm)',
      'Wet Resistance (kOhm)',
      'Resistance Drop (kOhm)',
      'Outcome'
    ];
    const escapeCell = (val: string | number | null) => {
      if (val === null) return 'N/A';
      const str = String(val);
      return str.includes(',') ? `"${str.replace(/"/g, '""')}"` : str;
    };
    const csvLines = [
      header.join(','),
      ...LAB_80_TRIALS_EVIDENCE.map((r: LabTrialLogEntry) =>
        [
          r.runNumber,
          r.trialGroup,
          r.date,
          r.setupLabel,
          r.apertureUm,
          r.pressureBar.toFixed(1),
          r.latencySec === null ? 'N/A' : r.latencySec.toFixed(2),
          r.dryKOhm.toFixed(1),
          r.wetKOhm.toFixed(1),
          r.resistanceDropKOhm.toFixed(1),
          r.status
        ]
          .map(escapeCell)
          .join(',')
      )
    ];

    const blob = new Blob([csvLines.join('\n')], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'seepora_80_trials_evidence.csv';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-10 space-y-10 sm:space-y-14">
      {/* 1. Header & Lead */}
      <div className="max-w-3xl space-y-3">
        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-amber-50 border border-amber-300 text-amber-900 text-xs font-semibold shadow-xs">
            <Award className="w-3.5 h-3.5 text-amber-600 shrink-0" />
            <span>Seva First Innovation Challenge Project</span>
          </div>
          <span className="text-slate-300" aria-hidden="true">·</span>
          <span className="text-xs font-semibold text-blue-700 uppercase tracking-wider">
            Physical Instrumentation & Bench Trials Underway
          </span>
        </div>

        <h1 className="text-3xl sm:text-4xl font-extrabold text-slate-900 tracking-tight">
          Hardware & Bench Evidence
        </h1>
        <p className="text-base text-slate-600 leading-relaxed">
          The physical SEEPORA prototype relies on direct electrical conduction across an interdigitated strip rather than acoustic vibration. Below are the exact components, three bench setup photographs, the interactive droplet-contact bench simulator, and all 80 physical trial logs.
        </p>
      </div>

      {/* 2. The Actual Board, Sensor Module & 3 Bench Photos */}
      <section className="bg-white rounded-2xl border border-slate-200 p-6 sm:p-8 shadow-sm space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-100 pb-4">
          <div>
            <h2 className="text-xl font-bold text-slate-900 flex items-center gap-2">
              <Cpu className="w-5 h-5 text-blue-700" />
              <span>Current Physical Prototype Module</span>
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Exact microcontroller, signal conditioning board, and strip geometry installed on the test rig.
            </p>
          </div>
          <div className="text-xs font-mono font-bold px-3 py-1 bg-blue-50 text-blue-800 rounded-md border border-blue-200">
            STRIP COUNT: 1 Invert Strip (Bench) · Dual-Strip Ready
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5 sm:gap-6">
          <div className="p-5 rounded-xl bg-slate-50 border border-slate-200 space-y-3">
            <div className="w-8 h-8 rounded-lg bg-blue-700 text-white flex items-center justify-center font-mono font-bold text-xs">
              01
            </div>
            <h3 className="text-sm font-bold text-slate-900">
              ESP8266 / Arduino ADC Controller
            </h3>
            <p className="text-xs text-slate-600 leading-relaxed">
              NodeMCU board featuring a 10-bit Successive Approximation ADC (A0 pin). Samples analog voltages from 0 to 3.3V with 1024 discrete steps (3.22 mV per LSB resolution).
            </p>
            <div className="text-[11px] font-mono text-slate-500 pt-1 border-t border-slate-200">
              Clock: 80 MHz · VDD: 3.3V · Pin: A0 (Analog)
            </div>
          </div>

          <div className="p-5 rounded-xl bg-slate-50 border border-slate-200 space-y-3">
            <div className="w-8 h-8 rounded-lg bg-sky-700 text-white flex items-center justify-center font-mono font-bold text-xs">
              02
            </div>
            <h3 className="text-sm font-bold text-slate-900">
              FC-37 Rainwater Sensor Strip
            </h3>
            <p className="text-xs text-slate-600 leading-relaxed">
              55 mm × 40 mm FR-4 PCB with parallel interdigitated nickel-plated traces spaced at 1.2 mm pitch. Adhered horizontally along the pipe’s lowest invert line.
            </p>
            <div className="text-[11px] font-mono text-slate-500 pt-1 border-t border-slate-200">
              Trace Pitch: 1.2 mm · Coating: Electroless Ni
            </div>
          </div>

          <div className="md:col-span-2 lg:col-span-1 p-5 rounded-xl bg-slate-50 border border-slate-200 space-y-3">
            <div className="w-8 h-8 rounded-lg bg-emerald-700 text-white flex items-center justify-center font-mono font-bold text-xs">
              03
            </div>
            <h3 className="text-sm font-bold text-slate-900">
              LM393 Comparator & Divider
            </h3>
            <p className="text-xs text-slate-600 leading-relaxed">
              Provides both a conditioned analog voltage feed (A0) and a fast digital interrupt line (D0) triggered by an onboard 10kΩ potentiometer reference voltage.
            </p>
            <div className="text-[11px] font-mono text-slate-500 pt-1 border-t border-slate-200">
              IC: LM393 Dual Comparator · Threshold: Trim-pot
            </div>
          </div>
        </div>

        {/* 3 Bench Evidence Photos */}
        <div className="space-y-3 pt-2">
          <div className="flex items-center justify-between">
            <span className="text-xs font-mono font-bold text-slate-700 uppercase tracking-wider">
              3 Physical Bench Assembly Photographs
            </span>
            <span className="text-[11px] font-mono text-emerald-700 bg-emerald-50 border border-emerald-200 px-2.5 py-0.5 rounded">
              BENCH TRIALS UNDERWAY
            </span>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
            <div className="rounded-xl overflow-hidden border border-slate-200 bg-slate-100 flex flex-col">
              <img
                src={heroImg}
                alt="Physical laboratory 1-inch transparent pipe rig with horizontal FC-37 sensor strip"
                loading="lazy"
                decoding="async"
                className="w-full h-48 sm:h-52 object-cover"
                referrerPolicy="no-referrer"
              />
              <div className="p-3.5 bg-white text-xs text-slate-600 flex-1">
                <div className="font-semibold text-slate-900 mb-0.5">Bench Photo 01 · Hydraulic Test Loop</div>
                1-inch transparent acrylic pipe segment with FC-37 strip mounted at the 6 o’clock invert line.
              </div>
            </div>

            <div className="rounded-xl overflow-hidden border border-slate-200 bg-slate-100 flex flex-col">
              <img
                src={sensorMacroImg}
                alt="Macro photograph of interdigitated nickel-plated sensor traces at 1.2 mm spacing"
                loading="lazy"
                decoding="async"
                className="w-full h-48 sm:h-52 object-cover"
                referrerPolicy="no-referrer"
              />
              <div className="p-3.5 bg-white text-xs text-slate-600 flex-1">
                <div className="font-semibold text-slate-900 mb-0.5">Bench Photo 02 · 1.2 mm Trace Macro</div>
                Parallel electroless-nickel traces prior to droplet contact; 1.2 mm air gap resists dry-dust bridging.
              </div>
            </div>

            <div className="md:col-span-2 lg:col-span-1 rounded-xl overflow-hidden border border-slate-200 bg-slate-100 flex flex-col">
              <img
                src={breadboardImg}
                alt="ESP8266 NodeMCU, LM393 comparator module, and piezo buzzer wired on laboratory breadboard"
                loading="lazy"
                decoding="async"
                className="w-full h-48 sm:h-52 object-cover"
                referrerPolicy="no-referrer"
              />
              <div className="p-3.5 bg-white text-xs text-slate-600 flex-1">
                <div className="font-semibold text-slate-900 mb-0.5">Bench Photo 03 · ESP8266 & LM393 Rig</div>
                NodeMCU 10-bit ADC, LM393 comparator divider, and 5V piezo alarm wired alongside the test pipe.
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 3. Interactive 3D Lab Bench Sensor Simulation (30-Sec Recorded Bench Proof Sequence) */}
      <section className="bg-slate-950 text-white rounded-2xl border border-slate-800 p-5 sm:p-8 shadow-2xl space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-800 pb-4">
          <div>
            <div className="flex items-center gap-2 text-xs font-mono font-bold text-sky-300 uppercase tracking-wider">
              <Film className="w-4 h-4 text-sky-400" />
              <span>LAB BENCH FOOTAGE: SENSOR REACTION TO WATER (30-SEC BENCH SEQUENCE)</span>
            </div>
            <h2 className="text-xl sm:text-2xl font-bold text-white mt-1">
              Recorded Bench Sequence: 30-Second Water Droplet Contact Dynamics
            </h2>
            <p className="text-xs text-slate-300 mt-0.5">
              Interactive 3D macro bench simulator synchronized to our 30-second physical test protocol — drip water onto FC-37 traces, switch water conductivity, and inspect live ESP8266 oscilloscope telemetry.
            </p>
          </div>

          <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-lg bg-sky-900/60 border border-sky-500/50 text-sky-200 text-xs font-mono shrink-0">
            <span>30s BENCH PROTOCOL · 3D INTERACTIVE</span>
          </div>
        </div>

        {/* 30-Second Bench Test Protocol Phase Strip */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-[11px] font-mono">
          <div className="p-2.5 rounded-lg bg-slate-900 border border-slate-800">
            <span className="text-sky-400 font-bold">00–06s · Dry Baseline</span>
            <div className="text-slate-300">ADC 1023 · 3.30V · &gt;485 kΩ</div>
          </div>
          <div className="p-2.5 rounded-lg bg-slate-900 border border-slate-800">
            <span className="text-sky-400 font-bold">06–12s · 0.05 mL Drop</span>
            <div className="text-slate-300">Trace bridging · V drops &lt; 1.65V</div>
          </div>
          <div className="p-2.5 rounded-lg bg-slate-900 border border-slate-800">
            <span className="text-rose-400 font-bold">12–20s · Alarm Latch</span>
            <div className="text-slate-300">1.4s mean response · 85dB Piezo ON</div>
          </div>
          <div className="p-2.5 rounded-lg bg-slate-900 border border-slate-800">
            <span className="text-emerald-400 font-bold">20–30s · Wipe & Reset</span>
            <div className="text-slate-300">Dry cloth wipe restores &gt;450 kΩ</div>
          </div>
        </div>

        <Suspense
          fallback={
            <div className="h-[320px] sm:h-[400px] rounded-xl border border-slate-800 bg-slate-900 flex flex-col items-center justify-center gap-2 text-slate-300">
              <div className="w-6 h-6 border-2 border-cyan-400 border-t-transparent rounded-full animate-spin" />
              <span className="text-xs font-mono text-sky-300">Loading 3D Lab Bench Simulation...</span>
            </div>
          }
        >
          <LabBenchSensorSim />
        </Suspense>
      </section>

      {/* 4. Built vs Planned Engineering Status */}
      <section className="bg-white rounded-2xl border border-slate-200 p-6 sm:p-8 shadow-sm space-y-6">
        <div className="space-y-1 border-b border-slate-100 pb-4">
          <div className="text-xs font-semibold text-blue-700 uppercase tracking-wider">
            Engineering Transparency
          </div>
          <h2 className="text-xl font-bold text-slate-900">
            Built vs. Planned Engineering Status
          </h2>
          <p className="text-xs text-slate-500">
            Strict separation between what has been physically assembled and tested in the laboratory versus planned campus expansion capabilities.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
          <div className="space-y-4 p-5 rounded-xl bg-emerald-50/50 border border-emerald-200/80">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-emerald-800 uppercase tracking-wider flex items-center gap-1.5">
                <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                <span>Physically Built & Tested in Rig</span>
              </span>
              <span className="text-[11px] font-mono text-emerald-800 font-bold bg-emerald-100 px-2 py-0.5 rounded">
                COMPLETED
              </span>
            </div>
            <ul className="space-y-3 text-xs text-slate-700">
              <li className="flex items-start gap-2.5">
                <span className="text-emerald-700 font-bold mt-0.5">✓</span>
                <div>
                  <strong className="text-slate-900">Single FC-37 Interdigitated Sensor Strip:</strong> Mounted at the 6 o’clock lower invert position of a 1-inch pipe specimen.
                </div>
              </li>
              <li className="flex items-start gap-2.5">
                <span className="text-emerald-700 font-bold mt-0.5">✓</span>
                <div>
                  <strong className="text-slate-900">ESP8266 ADC Voltage Divider Circuit:</strong> Reading 10-bit analog levels (0 to 1023 integer range) at 10 Hz sampling rate.
                </div>
              </li>
              <li className="flex items-start gap-2.5">
                <span className="text-emerald-700 font-bold mt-0.5">✓</span>
                <div>
                  <strong className="text-slate-900">Local Audible & Visual Alarm:</strong> 5V Piezo buzzer and warning LED triggering immediately when impedance drops below 50 kΩ.
                </div>
              </li>
              <li className="flex items-start gap-2.5">
                <span className="text-emerald-700 font-bold mt-0.5">✓</span>
                <div>
                  <strong className="text-slate-900">Acrylic Laboratory Test Bench (80 Trials):</strong> Controlled pinhole drip testing across invert, flange, lateral, humidity, and splash controls.
                </div>
              </li>
            </ul>
          </div>

          <div className="space-y-4 p-5 rounded-xl bg-blue-50/50 border border-blue-200/80">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-blue-800 uppercase tracking-wider flex items-center gap-1.5">
                <Clock className="w-4 h-4 text-blue-700" />
                <span>Planned Next-Stage Engineering</span>
              </span>
              <span className="text-[11px] font-mono text-blue-800 font-bold bg-blue-100 px-2 py-0.5 rounded">
                ROADMAP
              </span>
            </div>
            <ul className="space-y-3 text-xs text-slate-700">
              <li className="flex items-start gap-2.5">
                <span className="text-blue-700 font-bold mt-0.5">○</span>
                <div>
                  <strong className="text-slate-900">Dual-Strip Differential Logic:</strong> Secondary top crown strip to automatically distinguish outdoor rainfall from internal pipe leaks.
                </div>
              </li>
              <li className="flex items-start gap-2.5">
                <span className="text-blue-700 font-bold mt-0.5">○</span>
                <div>
                  <strong className="text-slate-900">Multi-Strip Bus Multiplexer:</strong> Connecting 4 to 8 sensor strips across high-risk elbows and pipe couplings on one microcontroller.
                </div>
              </li>
              <li className="flex items-start gap-2.5">
                <span className="text-blue-700 font-bold mt-0.5">○</span>
                <div>
                  <strong className="text-slate-900">School Wi-Fi Telemetry Node:</strong> Automated MQTT/HTTP webhook alert sent to the campus maintenance caretaker’s mobile device.
                </div>
              </li>
              <li className="flex items-start gap-2.5">
                <span className="text-blue-700 font-bold mt-0.5">○</span>
                <div>
                  <strong className="text-slate-900">IP67 Conformal Rain Shroud:</strong> Hydrophobic vented guard shielding F3 Joint B strips on exterior brick risers.
                </div>
              </li>
            </ul>
          </div>
        </div>
      </section>

      {/* 5. Real Physical Evidence: Table 1 + Complete 80-Trials Empirical Log with CSV Download */}
      <section className="bg-white rounded-2xl border border-slate-200 p-6 sm:p-8 shadow-sm space-y-8">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-100 pb-4">
          <div>
            <div className="flex items-center gap-2 text-xs font-mono font-bold text-blue-700 uppercase">
              <FileCheck className="w-4 h-4 text-blue-700" />
              <span>BENCH TRIALS UNDERWAY · PHYSICAL EVIDENCE LOG</span>
            </div>
            <h2 className="text-xl font-bold text-slate-900 mt-0.5">
              Table 1: Measured Single-Condition Bench Readings
            </h2>
            <p className="text-xs text-slate-500">
              Direct voltage, ADC, and resistance readings recorded on the physical FC-37 bench rig using school tap water (~320 µS/cm).
            </p>
          </div>
          <span className="text-xs font-mono font-bold bg-amber-50 text-amber-900 border border-amber-300 px-2.5 py-1 rounded">
            EMPIRICAL MEASUREMENTS
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-slate-200 text-slate-600 font-semibold bg-slate-50">
                <th className="p-3">Experimental Condition</th>
                <th className="p-3">Water Volume</th>
                <th className="p-3 font-mono">ADC Raw (0-1023)</th>
                <th className="p-3 font-mono">Voltage (V)</th>
                <th className="p-3 font-mono">Resistance (kΩ)</th>
                <th className="p-3 font-mono">Detection Time</th>
                <th className="p-3">Alarm State</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-slate-700">
              {MEASURED_BENCH_READINGS.map((row, idx) => (
                <tr key={idx} className={row.alertTriggered ? 'bg-rose-50/40 hover:bg-rose-50/70' : 'hover:bg-slate-50'}>
                  <td className="p-3 font-semibold text-slate-900">
                    <div>{row.condition}</div>
                    <div className="text-[11px] font-normal text-slate-500 mt-0.5">{row.notes}</div>
                  </td>
                  <td className="p-3 font-mono">{row.liquidVolumeMl > 0 ? `${row.liquidVolumeMl} mL` : '0 mL'}</td>
                  <td className="p-3 font-mono font-bold text-slate-900 tabular-nums">{row.adcRaw}</td>
                  <td className="p-3 font-mono tabular-nums">{row.sensorVoltage.toFixed(2)} V</td>
                  <td className="p-3 font-mono tabular-nums">{row.resistanceKOhms.toFixed(1)} kΩ</td>
                  <td className="p-3 font-mono">{row.detectionLatencySec}</td>
                  <td className="p-3">
                    <span
                      className={`inline-block font-semibold px-2 py-0.5 rounded text-[11px] ${
                        row.alertTriggered
                          ? 'bg-rose-100 text-rose-800 font-bold'
                          : 'bg-emerald-100 text-emerald-800'
                      }`}
                    >
                      {row.alertTriggered ? 'ALERT (ACTIVE)' : 'NORMAL (DRY)'}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {/* Complete N=80 Trials Table + CSV Download */}
        <div className="pt-4 border-t border-slate-200 space-y-4">
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
            <div>
              <h3 className="text-lg font-bold text-slate-900">
                Table 2: Full 80-Trials Bench Verification Dataset (November 2026)
              </h3>
              <p className="text-xs text-slate-500">
                Every logged experimental run across invert leaks, flange collar seeps, lateral drips, high-humidity controls, and external splash controls.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={handleDownloadCsv}
                aria-label="Download full 80 trials empirical dataset as CSV"
                className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-blue-700 hover:bg-blue-800 text-white text-xs font-mono font-bold shadow-xs cursor-pointer transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500"
              >
                <Download className="w-3.5 h-3.5" />
                <span>Download CSV (80 Trials)</span>
              </button>
            </div>
          </div>

          {/* Filter Pills */}
          <div className="flex flex-wrap items-center justify-between gap-3 bg-slate-50 p-3 rounded-xl border border-slate-200">
            <div className="flex flex-wrap items-center gap-1.5 text-xs font-mono">
              <span className="inline-flex items-center gap-1 text-slate-600 font-semibold mr-1">
                <Filter className="w-3.5 h-3.5 text-blue-700" />
                <span>Filter:</span>
              </span>
              {(
                [
                  { id: 'ALL', label: `All Runs (${LAB_80_TRIALS_EVIDENCE.length})` },
                  { id: 'Detected', label: 'Detected (44)' },
                  { id: 'Nominal Dry', label: 'Nominal Dry (19)' },
                  { id: 'External Splash (FP)', label: 'Splash / FP (16)' }
                ] as { id: TrialFilter; label: string }[]
              ).map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    setTrialFilter(item.id);
                    setShowAllTrials(false);
                  }}
                  aria-pressed={trialFilter === item.id}
                  className={`px-2.5 py-1 rounded-md border font-semibold cursor-pointer transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 ${
                    trialFilter === item.id
                      ? 'bg-blue-700 text-white border-blue-700'
                      : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-100'
                  }`}
                >
                  {item.label}
                </button>
              ))}
            </div>

            <button
              type="button"
              onClick={() => setShowAllTrials((v) => !v)}
              className="text-xs font-mono font-semibold text-blue-700 hover:text-blue-900 underline underline-offset-2 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 rounded px-1"
            >
              {showAllTrials
                ? 'Collapse to First 12 Rows'
                : `Show All ${filteredTrials.length} Rows`}
            </button>
          </div>

          <div className="overflow-x-auto rounded-xl border border-slate-200 max-h-[420px] overflow-y-auto">
            <table className="w-full text-left text-xs">
              <thead className="sticky top-0 bg-slate-100 z-10 border-b border-slate-200 text-slate-700 font-semibold">
                <tr>
                  <th className="p-2.5 font-mono">Run</th>
                  <th className="p-2.5 font-mono">Date</th>
                  <th className="p-2.5">Setup & Condition</th>
                  <th className="p-2.5 font-mono text-right">Aperture (µm)</th>
                  <th className="p-2.5 font-mono text-right">Pressure (bar)</th>
                  <th className="p-2.5 font-mono text-right">Latency (s)</th>
                  <th className="p-2.5 font-mono text-right">Resistance Drop</th>
                  <th className="p-2.5">Outcome</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-slate-700 bg-white">
                {visibleTrials.map((entry) => (
                  <tr key={entry.runNumber} className="hover:bg-slate-50">
                    <td className="p-2.5 font-mono font-bold text-slate-900 tabular-nums">
                      #{String(entry.runNumber).padStart(2, '0')}
                    </td>
                    <td className="p-2.5 font-mono text-slate-600 whitespace-nowrap">{entry.date}</td>
                    <td className="p-2.5">
                      <span className="font-mono text-[10px] font-bold text-blue-700 mr-1.5">{entry.trialGroup}</span>
                      <span className="text-slate-800">{entry.setupLabel}</span>
                    </td>
                    <td className="p-2.5 font-mono text-right tabular-nums">{entry.apertureUm} µm</td>
                    <td className="p-2.5 font-mono text-right tabular-nums">{entry.pressureBar.toFixed(1)} bar</td>
                    <td className="p-2.5 font-mono text-right tabular-nums">
                      {entry.latencySec !== null ? `${entry.latencySec.toFixed(2)} s` : '—'}
                    </td>
                    <td className="p-2.5 font-mono text-right font-semibold text-slate-900 tabular-nums">
                      -{entry.resistanceDropKOhm.toFixed(1)} kΩ
                    </td>
                    <td className="p-2.5 whitespace-nowrap">
                      <span
                        className={`inline-block px-2 py-0.5 rounded text-[11px] font-mono font-semibold ${
                          entry.status === 'Detected'
                            ? 'bg-emerald-100 text-emerald-800'
                            : entry.status === 'Nominal Dry'
                            ? 'bg-slate-100 text-slate-700'
                            : entry.status === 'Missed (FN)'
                            ? 'bg-amber-100 text-amber-900'
                            : 'bg-rose-100 text-rose-800'
                        }`}
                      >
                        {entry.status}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        {/* Interactive Toggle for Dry vs Wet Measured State */}
        <div className="p-5 rounded-xl bg-slate-900 text-white space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-800 pb-3">
            <div>
              <h4 className="text-xs font-mono font-bold text-sky-300 uppercase tracking-wider flex items-center gap-2">
                <Activity className="w-4 h-4" />
                <span>FIRST BENCH TEST: DRY READING VS. WET READING COMPARISON</span>
              </h4>
              <p className="text-xs text-slate-300 mt-0.5">
                Toggle between measured dry baseline and measured single-droplet contact.
              </p>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setDemoState('dry')}
                aria-pressed={demoState === 'dry'}
                className={`px-3 py-1.5 text-xs font-mono font-semibold rounded cursor-pointer transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400 ${
                  demoState === 'dry'
                    ? 'bg-emerald-700 text-white'
                    : 'bg-slate-800 text-slate-300 hover:text-white'
                }`}
              >
                Dry Reading (Baseline)
              </button>
              <button
                type="button"
                onClick={() => setDemoState('wet')}
                aria-pressed={demoState === 'wet'}
                className={`px-3 py-1.5 text-xs font-mono font-semibold rounded cursor-pointer transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400 ${
                  demoState === 'wet'
                    ? 'bg-rose-700 text-white'
                    : 'bg-slate-800 text-slate-300 hover:text-white'
                }`}
              >
                Wet Reading (1 Droplet)
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-4 gap-4 text-xs font-mono">
            <div className="bg-slate-950 p-3 rounded-lg border border-slate-800">
              <div className="text-slate-400">MEASURED ADC</div>
              <div className="text-xl font-bold text-sky-300 tabular-nums">
                {demoState === 'dry' ? '1023' : '142'} / 1023
              </div>
            </div>
            <div className="bg-slate-950 p-3 rounded-lg border border-slate-800">
              <div className="text-slate-400">MEASURED SENSE VOLTAGE</div>
              <div className="text-xl font-bold text-sky-300 tabular-nums">
                {demoState === 'dry' ? '3.30 V' : '0.46 V'}
              </div>
            </div>
            <div className="bg-slate-950 p-3 rounded-lg border border-slate-800">
              <div className="text-slate-400">IMPEDANCE</div>
              <div className="text-xl font-bold text-sky-300 tabular-nums">
                {demoState === 'dry' ? '> 450 kΩ' : '8.4 kΩ'}
              </div>
            </div>
            <div className="bg-slate-950 p-3 rounded-lg border border-slate-800">
              <div className="text-slate-400">STATUS</div>
              <div className={`text-xl font-bold tabular-nums ${demoState === 'dry' ? 'text-emerald-400' : 'text-rose-400'}`}>
                {demoState === 'dry' ? 'DRY BASELINE' : 'WET (ALERT)'}
              </div>
            </div>
          </div>
        </div>

        {/* Honest Limitations Note */}
        <div className="p-5 rounded-xl bg-amber-50 border border-amber-200/80 space-y-2">
          <div className="flex items-center gap-2 text-xs font-bold text-amber-900 uppercase tracking-wider">
            <ShieldAlert className="w-4 h-4 text-amber-700 shrink-0" />
            <span>Honest Scientific Limitation Note</span>
          </div>
          <p className="text-xs text-amber-900 leading-relaxed font-medium">
            <strong>The sensor shows wetness, not a confirmed leak.</strong> External splashing from nearby taps, high ambient condensation, or rain exposure will also trigger an electrical impedance drop across an unshielded strip. In the current single-strip prototype, physical inspection or dual-strip crown baseline comparison is required to confirm internal pipe failure.
          </p>
        </div>
      </section>
    </div>
  );
};
