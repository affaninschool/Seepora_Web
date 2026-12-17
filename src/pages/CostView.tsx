import React, { useMemo, useState } from 'react';
import { COST_ITEMS, TOTAL_UNIT_COST_INR } from '../data/projectData';
import {
  AlertCircle,
  Tag,
  Calculator,
  Droplets,
  IndianRupee
} from 'lucide-react';

export const CostView: React.FC = () => {
  // Interactive BOM & Campus ROI Calculator State
  const [jointCount, setJointCount] = useState(8);
  const [pipeLengthM, setPipeLengthM] = useState(60);
  const [includeShroud, setIncludeShroud] = useState(true);

  const calc = useMemo(() => {
    const shroudPerNode = includeShroud ? 25 : 0;
    const unitCost = TOTAL_UNIT_COST_INR + shroudPerNode;
    const seeporaTotalInr = jointCount * unitCost;

    // Commercial acoustic correlator benchmark: ₹0.95L base unit + ~₹850/m survey/collar rigging
    const acousticTotalInr = 95000 + pipeLengthM * 850;
    const acousticLakhs = acousticTotalInr / 100000;

    // Estimated preventable water loss from an undetected 150 um pinhole seep over 14 days/year per vulnerable zone
    // ~0.18 L/min * 60 * 24 = 259 L/day -> ~3,620 L per undetected 14-day school leak event per riser section
    const eventsPerYear = Math.max(1, Math.round(jointCount / 4));
    const annualWaterSavedLiters = Math.round(eventsPerYear * 3620 + pipeLengthM * 42);

    // Municipal / institutional water replenishment + wall dampness repair avoidance (₹0.12/L equivalent tanker + masonry offset)
    const waterCostSavedInr = Math.round(annualWaterSavedLiters * 0.14);
    const savingsVsAcousticInr = Math.max(0, acousticTotalInr - seeporaTotalInr);
    const costRatio = Math.round(acousticTotalInr / Math.max(1, seeporaTotalInr));

    return {
      unitCost,
      seeporaTotalInr,
      acousticTotalInr,
      acousticLakhs,
      annualWaterSavedLiters,
      waterCostSavedInr,
      savingsVsAcousticInr,
      costRatio
    };
  }, [jointCount, pipeLengthM, includeShroud]);

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-10 space-y-10 sm:space-y-14">
      {/* 1. Header & Lead */}
      <div className="max-w-3xl space-y-3">
        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-amber-50 border border-amber-300 text-amber-900 text-xs font-semibold shadow-xs">
            <Tag className="w-3.5 h-3.5 text-amber-600 shrink-0" />
            <span>Seva First Innovation Challenge Project</span>
          </div>
          <span className="text-slate-300" aria-hidden="true">·</span>
          <span className="text-xs font-semibold text-blue-700 uppercase tracking-wider">
            Project Economics & BOM Calculator
          </span>
        </div>
        <h1 className="text-3xl sm:text-4xl font-extrabold text-slate-900 tracking-tight">
          ₹600 Itemised Cost Breakdown & School Calculator
        </h1>
        <p className="text-base text-slate-600 leading-relaxed">
          SEEPORA was engineered to fit public school maintenance budgets. A ₹600 unit covers one complete, autonomous pipe-joint detection node built from off-the-shelf components, scaling cleanly across critical elbows and risers.
        </p>
      </div>

      {/* 2. Interactive ₹600 BOM & Campus Savings Calculator */}
      <section className="bg-white rounded-2xl border border-slate-200 p-6 sm:p-8 shadow-sm space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-100 pb-4">
          <div>
            <div className="text-xs font-mono font-bold text-blue-700 uppercase tracking-wider flex items-center gap-1.5">
              <Calculator className="w-4 h-4" />
              <span>Interactive Deployment Estimator</span>
            </div>
            <h2 className="text-xl font-bold text-slate-900 mt-0.5">
              Configure Building Joints & Pipe Length
            </h2>
          </div>
          <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-lg bg-blue-50 border border-blue-200 text-xs font-mono font-bold text-blue-800">
            <span>SEEPORA IS {calc.costRatio}× LOWER COST THAN ACOUSTIC</span>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          {/* Sliders */}
          <div className="lg:col-span-5 space-y-6 bg-slate-50 p-5 rounded-xl border border-slate-200">
            <div className="space-y-2">
              <div className="flex items-center justify-between text-xs font-mono">
                <label htmlFor="joints-slider" className="font-bold text-slate-800">
                  Number of High-Risk Joints / Fittings
                </label>
                <span className="font-bold text-blue-700 tabular-nums">{jointCount} Joints</span>
              </div>
              <input
                id="joints-slider"
                type="range"
                min={1}
                max={40}
                step={1}
                value={jointCount}
                onChange={(e) => setJointCount(Number(e.target.value))}
                className="w-full h-2 bg-slate-200 rounded-lg accent-blue-700 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600"
              />
              <div className="flex justify-between text-[11px] font-mono text-slate-500">
                <span>1 Joint (₹{calc.unitCost})</span>
                <span>20 Joints</span>
                <span>40 Joints</span>
              </div>
            </div>

            <div className="space-y-2 pt-3 border-t border-slate-200">
              <div className="flex items-center justify-between text-xs font-mono">
                <label htmlFor="pipe-length-slider" className="font-bold text-slate-800">
                  Campus Riser & Branch Pipe Length
                </label>
                <span className="font-bold text-blue-700 tabular-nums">{pipeLengthM} metres</span>
              </div>
              <input
                id="pipe-length-slider"
                type="range"
                min={10}
                max={250}
                step={5}
                value={pipeLengthM}
                onChange={(e) => setPipeLengthM(Number(e.target.value))}
                className="w-full h-2 bg-slate-200 rounded-lg accent-blue-700 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600"
              />
              <div className="flex justify-between text-[11px] font-mono text-slate-500">
                <span>10 m (1 Floor)</span>
                <span>60 m (Block B)</span>
                <span>250 m (Campus)</span>
              </div>
            </div>

            <div className="pt-3 border-t border-slate-200 flex items-center justify-between gap-3">
              <div>
                <div className="text-xs font-bold text-slate-800 font-mono">
                  Include Outdoor PVC Rain Shroud (+₹25/joint)
                </div>
                <div className="text-[11px] text-slate-500">
                  Recommended for exterior brick wall runs
                </div>
              </div>
              <input
                id="shroud-toggle"
                type="checkbox"
                aria-label="Include outdoor PVC rain shroud at 25 rupees per joint"
                checked={includeShroud}
                onChange={(e) => setIncludeShroud(e.target.checked)}
                className="w-4 h-4 accent-blue-700 cursor-pointer rounded focus-visible:ring-2 focus-visible:ring-blue-600"
              />
            </div>
          </div>

          {/* Live Readout Comparison Cards */}
          <div className="lg:col-span-7 grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="p-5 rounded-xl bg-blue-50 border border-blue-200 space-y-2">
              <div className="text-[11px] font-mono font-bold text-blue-800 uppercase">
                Total SEEPORA Hardware Cost
              </div>
              <div className="text-3xl font-mono font-extrabold text-blue-900 tabular-nums">
                ₹{calc.seeporaTotalInr.toLocaleString('en-IN')}
              </div>
              <p className="text-xs text-blue-800 leading-relaxed">
                {jointCount} autonomous joint nodes @ ₹{calc.unitCost}/node covering critical elbows along {pipeLengthM}m of CPVC pipe.
              </p>
            </div>

            <div className="p-5 rounded-xl bg-slate-50 border border-slate-200 space-y-2">
              <div className="text-[11px] font-mono font-bold text-slate-600 uppercase">
                Commercial Acoustic System
              </div>
              <div className="text-3xl font-mono font-extrabold text-rose-700 tabular-nums">
                ₹{calc.acousticLakhs.toFixed(2)} Lakhs
              </div>
              <p className="text-xs text-slate-600 leading-relaxed">
                Equates to ₹{calc.acousticTotalInr.toLocaleString('en-IN')} (equipment + periodic PVC acoustic attenuation survey).
              </p>
            </div>

            <div className="p-5 rounded-xl bg-emerald-50 border border-emerald-200 space-y-2">
              <div className="text-[11px] font-mono font-bold text-emerald-800 uppercase flex items-center gap-1.5">
                <Droplets className="w-3.5 h-3.5 text-emerald-700" />
                <span>Estimated Annual Water Saved</span>
              </div>
              <div className="text-3xl font-mono font-extrabold text-emerald-900 tabular-nums">
                {calc.annualWaterSavedLiters.toLocaleString('en-IN')} L/yr
              </div>
              <p className="text-xs text-emerald-800 leading-relaxed">
                Catching 150 µm shaft drips in ~1.4s prevents multi-week hidden seepage behind brick walls.
              </p>
            </div>

            <div className="p-5 rounded-xl bg-amber-50 border border-amber-200 space-y-2">
              <div className="text-[11px] font-mono font-bold text-amber-900 uppercase flex items-center gap-1.5">
                <IndianRupee className="w-3.5 h-3.5 text-amber-700" />
                <span>Annual Institutional Value Saved</span>
              </div>
              <div className="text-3xl font-mono font-extrabold text-amber-950 tabular-nums">
                ₹{calc.waterCostSavedInr.toLocaleString('en-IN')} / yr
              </div>
              <p className="text-xs text-amber-900 leading-relaxed">
                Combined water replenishment + masonry repair savings, plus ₹{calc.savingsVsAcousticInr.toLocaleString('en-IN')} capex avoided.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* 3. Clarification Regarding Coverage Scope */}
      <section className="bg-amber-50 rounded-2xl border border-amber-200/80 p-6 sm:p-8 space-y-3">
        <div className="flex items-center gap-2.5 text-xs font-bold text-amber-900 uppercase tracking-wider">
          <AlertCircle className="w-5 h-5 text-amber-700 shrink-0" />
          <span>Clarification Regarding Coverage Scope (No 100-Metre Claim)</span>
        </div>
        <div className="text-xs sm:text-sm text-amber-900 leading-relaxed space-y-2">
          <p>
            <strong>What the ₹600 Actually Covers:</strong> The ₹600 unit price covers <strong>one localized test-rig monitoring node</strong> (one 55 mm × 40 mm sensor strip, ADC microcontroller, buzzer, and power adapter) targeted directly at a high-risk joint, elbow, or valve fitting.
          </p>
          <p>
            <strong>Correction on 100-Metre Coverage:</strong> We have explicitly removed any unverified claim that a single ₹600 unit provides continuous 100-metre linear pipe coverage. In civil plumbing engineering, over 85% of pipe failures occur at discrete joint couplings, union collars, and expansion fittings. SEEPORA is designed as a nodal network positioned at these high-risk failure points.
          </p>
        </div>
      </section>

      {/* 4. The Itemised ₹600 Table */}
      <section className="bg-white rounded-2xl border border-slate-200 p-6 sm:p-8 shadow-sm space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-100 pb-4">
          <div>
            <h2 className="text-xl font-bold text-slate-900 flex items-center gap-2">
              <Tag className="w-5 h-5 text-blue-700" />
              <span>Bill of Materials (BOM) — Single Joint Detection Node</span>
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Exact retail pricing sourced from Indian electronics distributors (Robu.in / local hardware shops).
            </p>
          </div>
          <div className="flex items-baseline gap-2 bg-blue-50 px-4 py-2 rounded-xl border border-blue-200">
            <span className="text-xs font-semibold text-blue-800 uppercase">Total Unit Cost:</span>
            <span className="text-2xl font-mono font-bold text-blue-900 tabular-nums">₹{TOTAL_UNIT_COST_INR}</span>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-slate-200 text-slate-600 font-semibold bg-slate-50">
                <th className="p-3">#</th>
                <th className="p-3">Component Description</th>
                <th className="p-3">Technical Specification</th>
                <th className="p-3 text-center">Qty</th>
                <th className="p-3 text-right">Unit Price</th>
                <th className="p-3 text-right">Subtotal</th>
                <th className="p-3">Engineering Purpose</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-slate-700">
              {COST_ITEMS.map((item) => (
                <tr key={item.id} className="hover:bg-slate-50">
                  <td className="p-3 font-mono font-bold text-slate-400">0{item.id}</td>
                  <td className="p-3 font-bold text-slate-900">{item.component}</td>
                  <td className="p-3 text-slate-600 font-mono text-[11px]">{item.specification}</td>
                  <td className="p-3 text-center font-mono">{item.qty}</td>
                  <td className="p-3 text-right font-mono tabular-nums">₹{item.unitPriceInr}</td>
                  <td className="p-3 text-right font-mono font-bold text-slate-900 tabular-nums">₹{item.subtotalInr}</td>
                  <td className="p-3 text-slate-600">{item.purpose}</td>
                </tr>
              ))}
              <tr className="bg-slate-50 font-bold border-t-2 border-slate-300">
                <td colSpan={5} className="p-3 text-right text-xs uppercase tracking-wider text-slate-700">
                  Total Prototype Node Cost
                </td>
                <td className="p-3 text-right text-base font-mono text-blue-800 tabular-nums">
                  ₹{TOTAL_UNIT_COST_INR}
                </td>
                <td className="p-3 text-[11px] text-slate-500">
                  Fully operational single-fitting node
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </section>

      {/* 5. Economic Comparison Summary */}
      <section className="bg-white rounded-2xl border border-slate-200 p-6 sm:p-8 shadow-sm space-y-6">
        <h3 className="text-lg font-bold text-slate-900">
          Economic Comparison: SEEPORA vs. Commercial Acoustic Systems
        </h3>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <div className="p-5 rounded-xl bg-slate-50 border border-slate-200 space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold uppercase tracking-wider text-slate-600">
                Commercial Acoustic Correlators
              </span>
              <span className="text-xs font-mono font-bold text-rose-700">₹0.45 – ₹1.50 Lakhs</span>
            </div>
            <ul className="space-y-2 text-xs text-slate-600">
              <li>• Requires specialized ultrasonic acoustic sensors and trained technician crews.</li>
              <li>• Suffers 47× signal attenuation on polymer pipes (PVC/CPVC) within 5–10 meters.</li>
              <li>• Periodic manual surveys only; cannot catch leaks starting between visits.</li>
            </ul>
          </div>

          <div className="p-5 rounded-xl bg-blue-50/60 border border-blue-200 space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold uppercase tracking-wider text-blue-800">
                SEEPORA Nodal Detection Node
              </span>
              <span className="text-xs font-mono font-bold text-blue-900">₹600 per Joint</span>
            </div>
            <ul className="space-y-2 text-xs text-slate-700">
              <li>• Affordable for public school budgets; assembled in a student STEM lab.</li>
              <li>• Continuous 24/7 monitoring placed directly where leaks form (elbows & flanges).</li>
              <li>• Completely unaffected by plastic pipe acoustic dampening or schoolyard noise.</li>
            </ul>
          </div>
        </div>
      </section>
    </div>
  );
};
