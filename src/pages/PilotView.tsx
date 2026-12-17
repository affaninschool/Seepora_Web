import React, { useState } from 'react';
import { PILOT_DEPLOYMENT_PLAN } from '../data/projectData';
import {
  Users,
  Building,
  Droplet,
  Calendar,
  MapPin,
  CheckCircle2
} from 'lucide-react';

interface DeploymentWeek {
  week: number;
  title: string;
  phase: string;
  deliverable: string;
  tasks: string[];
}

const PILOT_WEEKS: DeploymentWeek[] = [
  {
    week: 1,
    title: 'Week 1 · Riser Mapping & Baseline Audit',
    phase: 'Site Preparation',
    deliverable: 'Shaft inspection log & dry baseline profile',
    tasks: [
      'Inspect Block B external East brick shaft from 5,000L rooftop tank to ground floor washrooms.',
      'Mark F3 Joint B (3rd floor riser union elbow, 8.4m elevation) as primary monitoring point.',
      'Verify 850 students + 45 staff headcount across recess water cooler traffic.'
    ]
  },
  {
    week: 2,
    title: 'Week 2 · ₹600 Node Assembly & Bench Calibration',
    phase: 'Hardware Prep',
    deliverable: 'Calibrated ESP8266 + LM393 node',
    tasks: [
      'Solder NodeMCU A0 voltage divider and calibrate LM393 10kΩ trim-pot threshold (1.65V).',
      'Coat PCB edges with clear silicone RTV while keeping 1.2 mm nickel traces exposed.',
      'Burn-test 85dB piezo alarm and run final 0.05 mL droplet response check (~1.4s).'
    ]
  },
  {
    week: 3,
    title: 'Week 3 · F3 Joint B Installation & Shroud Fitment',
    phase: 'Physical Deployment',
    deliverable: 'Live strip mounted at F3 Joint B',
    tasks: [
      'Strap FC-37 sensor strip cleanly at the 6 o’clock invert underside immediately downstream of F3 Joint B.',
      'Install vented hydrophobic PVC rain shroud above the fitting to block monsoon runoff.',
      'Route shielded 3-wire harness to the interior corridor junction box.'
    ]
  },
  {
    week: 4,
    title: 'Week 4 · Caretaker Alert Drill & Field Sign-off',
    phase: 'Verification',
    deliverable: 'Operational school monitor & zero false alarms',
    tasks: [
      'Run controlled wet-cotton swab test at F3 Joint B and verify corridor buzzer response.',
      'Monitor 7 consecutive days across morning recess peak demand (zero false positives).',
      'Brief Principal Sandip Dutta and school maintenance caretaker on wipe-dry reset.'
    ]
  }
];

export const PilotView: React.FC = () => {
  const [selectedJointInspect, setSelectedJointInspect] = useState<'F3_JOINT_B' | 'COOLER_TEE' | 'ROOF_VALVE'>('F3_JOINT_B');
  const [activeWeek, setActiveWeek] = useState(3);

  const currentWeek = PILOT_WEEKS.find((w) => w.week === activeWeek) || PILOT_WEEKS[2];

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-10 space-y-10 sm:space-y-14">
      {/* 1. Header & Lead */}
      <div className="max-w-3xl space-y-3">
        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-amber-50 border border-amber-300 text-amber-900 text-xs font-semibold shadow-xs">
            <Building className="w-3.5 h-3.5 text-amber-600 shrink-0" />
            <span>Seva First Innovation Challenge Pilot Blueprint</span>
          </div>
          <span className="text-slate-300" aria-hidden="true">·</span>
          <span className="text-xs font-semibold text-blue-700 uppercase tracking-wider">
            {PILOT_DEPLOYMENT_PLAN.schoolName}
          </span>
        </div>
        <h1 className="text-3xl sm:text-4xl font-extrabold text-slate-900 tracking-tight">
          School Pilot Blueprint: Riser Map, 895 Beneficiaries & Week 1–4 Rollout
        </h1>
        <p className="text-base text-slate-600 leading-relaxed">
          Grounding SEEPORA in Affan Adil’s campus at PM Shri Jawahar Navodaya Vidyalaya: the exact 1-inch CPVC riser schematic marking <strong className="text-slate-900">F3 Joint B</strong>, the itemized 895 beneficiaries breakdown, and our 4-week deployment schedule.
        </p>
      </div>

      {/* 2. Key Metrics Bar */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-6">
        <div className="bg-white p-6 rounded-xl border border-slate-200 shadow-sm space-y-1">
          <div className="text-xs font-semibold text-slate-500 uppercase tracking-wider flex items-center gap-1.5">
            <MapPin className="w-4 h-4 text-blue-700" />
            <span>Primary Sensor Target</span>
          </div>
          <div className="text-xl font-bold text-slate-900">
            F3 Joint B · Block B Riser
          </div>
          <p className="text-xs text-slate-500">
            1-inch CPVC concealed East brick shaft (2.1 bar)
          </p>
        </div>

        <div className="bg-white p-6 rounded-xl border border-slate-200 shadow-sm space-y-1">
          <div className="text-xs font-semibold text-slate-500 uppercase tracking-wider flex items-center gap-1.5">
            <Users className="w-4 h-4 text-emerald-700" />
            <span>Campus Beneficiaries</span>
          </div>
          <div className="text-3xl font-mono font-bold text-slate-900 tabular-nums">
            {PILOT_DEPLOYMENT_PLAN.beneficiaryCount}
          </div>
          <p className="text-xs text-slate-500">
            850 Students + 38 Teachers + 7 Support Staff
          </p>
        </div>

        <div className="bg-white p-6 rounded-xl border border-slate-200 shadow-sm space-y-1">
          <div className="text-xs font-semibold text-slate-500 uppercase tracking-wider flex items-center gap-1.5">
            <Droplet className="w-4 h-4 text-sky-700" />
            <span>Critical Endpoints Served</span>
          </div>
          <div className="text-xl font-bold text-slate-900">
            4-Tap Cooler & Sanitation
          </div>
          <p className="text-xs text-slate-500">
            438 observed morning recess visits/day
          </p>
        </div>
      </div>

      {/* 3. Interactive SVG Blueprint of School Riser Pipe + F3 Joint B Marker */}
      <section className="bg-white rounded-2xl border border-slate-200 p-6 sm:p-8 shadow-sm space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-100 pb-4">
          <div>
            <div className="text-xs font-semibold text-blue-700 uppercase tracking-wider">
              Interactive Elevation Blueprint
            </div>
            <h2 className="text-xl font-bold text-slate-900">
              Block B Riser Schematic & F3 Joint B Marker
            </h2>
          </div>
          <div className="flex flex-wrap gap-1.5 text-xs font-mono">
            {(
              [
                { id: 'F3_JOINT_B', label: 'F3 Joint B (Target)' },
                { id: 'ROOF_VALVE', label: 'Tank Isolation Valve' },
                { id: 'COOLER_TEE', label: '1F Cooler Tee' }
              ] as const
            ).map((btn) => (
              <button
                key={btn.id}
                type="button"
                onClick={() => setSelectedJointInspect(btn.id)}
                aria-pressed={selectedJointInspect === btn.id}
                className={`px-3 py-1.5 rounded-lg border font-semibold cursor-pointer transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 ${
                  selectedJointInspect === btn.id
                    ? 'bg-blue-700 border-blue-700 text-white'
                    : 'bg-slate-50 border-slate-200 text-slate-700 hover:bg-slate-100'
                }`}
              >
                {btn.label}
              </button>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
          {/* Interactive Clean Architectural SVG Map */}
          <div className="lg:col-span-7 bg-slate-950 p-5 rounded-xl border border-slate-800 text-slate-200 space-y-3">
            <div className="text-xs font-mono font-bold text-sky-300 uppercase flex items-center justify-between">
              <span>SCHEMATIC: EAST WALL RISER ELEVATION</span>
              <span>TARGET: F3 JOINT B</span>
            </div>

            <svg
              viewBox="0 0 560 320"
              role="img"
              aria-label="Block B vertical riser pipe schematic showing rooftop tank, F3 Joint B sensor marker, First Floor water cooler, and Ground Floor washrooms"
              className="w-full h-auto select-none bg-[#071020] rounded-lg border border-slate-800"
            >
              {/* Subtle Floor Elevation Datum Lines */}
              <line x1="20" y1="78" x2="540" y2="78" stroke="#1e293b" strokeDasharray="4 4" />
              <text x="26" y="72" fill="#94a3b8" fontSize="10" fontFamily="monospace">ROOF SLAB (+11.2m)</text>

              <line x1="20" y1="145" x2="540" y2="145" stroke="#1e293b" strokeDasharray="4 4" />
              <text x="26" y="139" fill="#f59e0b" fontSize="10" fontFamily="monospace" fontWeight="bold">FLOOR 3 · F3 JOINT B (+8.4m)</text>

              <line x1="20" y1="215" x2="540" y2="215" stroke="#1e293b" strokeDasharray="4 4" />
              <text x="26" y="209" fill="#94a3b8" fontSize="10" fontFamily="monospace">FLOOR 1 · COOLER (+4.0m)</text>

              <line x1="20" y1="282" x2="540" y2="282" stroke="#334155" />
              <text x="26" y="276" fill="#94a3b8" fontSize="10" fontFamily="monospace">GROUND · SANITATION (+0.0m)</text>

              {/* Rooftop 5,000L Gravity Tank */}
              <rect x="75" y="22" width="110" height="50" rx="5" fill="#0369a1" stroke="#38bdf8" strokeWidth="2" />
              <text x="130" y="45" fill="#ffffff" fontSize="11" fontFamily="monospace" fontWeight="bold" textAnchor="middle">5,000L TANK</text>
              <text x="130" y="60" fill="#bae6fd" fontSize="9" fontFamily="monospace" textAnchor="middle">Gravity Head</text>

              {/* Main 1-inch CPVC Riser Pipe */}
              <path d="M 185 48 L 285 48 L 285 280" fill="none" stroke="#cbd5e1" strokeWidth="10" strokeLinecap="round" strokeLinejoin="round" />
              <path d="M 185 48 L 285 48 L 285 280" fill="none" stroke="#38bdf8" strokeWidth="3" strokeDasharray="8 6" className="seepora-flow-dash" />

              {/* Roof Valve Node */}
              <g onClick={() => setSelectedJointInspect('ROOF_VALVE')} className="cursor-pointer">
                <circle
                  cx="235"
                  cy="48"
                  r={selectedJointInspect === 'ROOF_VALVE' ? 11 : 8}
                  fill="#0284c7"
                  stroke="#ffffff"
                  strokeWidth="2"
                />
                <text x="235" y="31" fill="#bae6fd" fontSize="9" fontFamily="monospace" textAnchor="middle">VALVE V1</text>
              </g>

              {/* F3 Joint B Primary Target Node + SEEPORA Invert Strip */}
              <g onClick={() => setSelectedJointInspect('F3_JOINT_B')} className="cursor-pointer">
                <rect x="273" y="132" width="24" height="30" rx="3" fill="#b45309" stroke="#fbbf24" strokeWidth="2" />
                <circle
                  cx="285"
                  cy="147"
                  r="20"
                  fill="none"
                  stroke={selectedJointInspect === 'F3_JOINT_B' ? '#fb7185' : '#fbbf24'}
                  strokeWidth="2"
                  strokeDasharray="3 3"
                />
                {/* Callout box */}
                <rect x="318" y="122" width="196" height="48" rx="6" fill="#0f172a" stroke="#fbbf24" strokeWidth="1.5" />
                <text x="330" y="140" fill="#fbbf24" fontSize="11" fontFamily="monospace" fontWeight="bold">◄ F3 JOINT B · NODE 01</text>
                <text x="330" y="156" fill="#e2e8f0" fontSize="9.5" fontFamily="monospace">FC-37 Strip · 1.4s Response</text>
              </g>

              {/* Floor 1 Water Cooler Branch */}
              <line x1="285" y1="215" x2="390" y2="215" stroke="#cbd5e1" strokeWidth="7" />
              <g onClick={() => setSelectedJointInspect('COOLER_TEE')} className="cursor-pointer">
                <circle
                  cx="285"
                  cy="215"
                  r={selectedJointInspect === 'COOLER_TEE' ? 10 : 7}
                  fill="#0ea5e9"
                  stroke="#ffffff"
                  strokeWidth="2"
                />
              </g>
              <rect x="390" y="195" width="130" height="40" rx="5" fill="#1e293b" stroke="#38bdf8" strokeWidth="1.5" />
              <text x="455" y="213" fill="#7dd3fc" fontSize="10" fontFamily="monospace" fontWeight="bold" textAnchor="middle">4-TAP WATER COOLER</text>
              <text x="455" y="226" fill="#cbd5e1" fontSize="9" fontFamily="monospace" textAnchor="middle">438 Recess Visits/day</text>

              {/* Ground Floor Washroom Branch */}
              <line x1="285" y1="280" x2="390" y2="280" stroke="#cbd5e1" strokeWidth="7" />
              <rect x="390" y="262" width="130" height="36" rx="5" fill="#1e293b" stroke="#64748b" strokeWidth="1.5" />
              <text x="455" y="284" fill="#cbd5e1" fontSize="10" fontFamily="monospace" fontWeight="bold" textAnchor="middle">BOYS & GIRLS WASHROOMS</text>
            </svg>
          </div>

          {/* Right: Node Specification Card */}
          <div className="lg:col-span-5 space-y-4">
            <div className="p-5 rounded-xl bg-blue-50 border border-blue-200 space-y-2">
              <div className="text-xs font-mono font-bold text-blue-800 uppercase">
                {selectedJointInspect === 'F3_JOINT_B'
                  ? 'Inspecting: F3 Joint B (Primary Target)'
                  : selectedJointInspect === 'ROOF_VALVE'
                  ? 'Inspecting: Rooftop Valve V1'
                  : 'Inspecting: Floor 1 Cooler Tee'}
              </div>
              <p className="text-xs sm:text-sm text-slate-700 leading-relaxed">
                {selectedJointInspect === 'F3_JOINT_B'
                  ? 'Positioned 8.4 m above ground at the Third-Floor brick shaft transition collar. Hydrostatic pressure sits at ~2.1 bar; any hairline solvent-weld weep settles straight onto the 6 o’clock invert strip within 1.4s.'
                  : selectedJointInspect === 'ROOF_VALVE'
                  ? '1-inch brass gate valve isolating the 5,000L overhead storage tank during Block B plumbing maintenance.'
                  : 'Tee coupling supplying four high-flow push taps serving ~438 student visits during the morning recess.'}
              </p>
            </div>

            <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 text-xs text-slate-700 leading-relaxed space-y-2">
              <p>
                <strong>Exact Pipeline Identity:</strong> {PILOT_DEPLOYMENT_PLAN.specificPipeDescription}
              </p>
              <p className="text-slate-600">
                <strong>Why This Pipe:</strong> {PILOT_DEPLOYMENT_PLAN.whyThisPipeWasChosen}
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* 4. 895 Beneficiaries Visual Breakdown & 3-Point Audit */}
      <section className="bg-white rounded-2xl border border-slate-200 p-6 sm:p-8 shadow-sm space-y-6">
        <div className="space-y-1 border-b border-slate-100 pb-4">
          <div className="text-xs font-semibold text-blue-700 uppercase tracking-wider">
            Verified Campus Impact
          </div>
          <h2 className="text-xl font-bold text-slate-900">
            895 Campus Beneficiaries Breakdown & Headcount Audit
          </h2>
          <p className="text-xs text-slate-500">
            Documented headcounts derived from school registers and 3-day morning recess observation at PM Shri Jawahar Navodaya Vidyalaya.
          </p>
        </div>

        {/* Stacked Proportional Bar */}
        <div className="space-y-3">
          <div className="w-full h-5 rounded-full overflow-hidden flex border border-slate-200 bg-slate-100">
            <div
              className="bg-blue-700 h-full"
              style={{ width: '94.97%' }}
              title="850 Students (95.0%)"
            />
            <div
              className="bg-emerald-600 h-full"
              style={{ width: '4.25%' }}
              title="38 Teaching Faculty (4.2%)"
            />
            <div
              className="bg-amber-500 h-full"
              style={{ width: '0.78%' }}
              title="7 Support Staff (0.8%)"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 text-xs">
            <div className="p-4 rounded-xl bg-blue-50 border border-blue-200 flex items-center justify-between">
              <div>
                <div className="font-bold text-blue-900">850 Students</div>
                <div className="text-blue-700">Classes 6 to 10 (22 sections)</div>
              </div>
              <span className="font-mono font-bold text-lg text-blue-800 tabular-nums">95.0%</span>
            </div>

            <div className="p-4 rounded-xl bg-emerald-50 border border-emerald-200 flex items-center justify-between">
              <div>
                <div className="font-bold text-emerald-900">38 Teaching Faculty</div>
                <div className="text-emerald-700">Block B academic wing</div>
              </div>
              <span className="font-mono font-bold text-lg text-emerald-800 tabular-nums">4.2%</span>
            </div>

            <div className="p-4 rounded-xl bg-amber-50 border border-amber-200 flex items-center justify-between">
              <div>
                <div className="font-bold text-amber-950">7 Support Staff</div>
                <div className="text-amber-800">Sanitation & caretaker team</div>
              </div>
              <span className="font-mono font-bold text-lg text-amber-900 tabular-nums">0.8%</span>
            </div>
          </div>
        </div>

        {/* 3-Point Audit Cards */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 pt-2">
          {PILOT_DEPLOYMENT_PLAN.countingMethodology.map((step, idx) => (
            <div key={idx} className="p-5 rounded-xl bg-slate-50 border border-slate-200 space-y-2">
              <div className="flex items-center gap-2">
                <span className="w-6 h-6 rounded-full bg-blue-700 text-white flex items-center justify-center font-mono font-bold text-xs">
                  {idx + 1}
                </span>
                <span className="text-xs font-bold text-slate-900">
                  {idx === 0 ? 'Enrollment Audit' : idx === 1 ? 'Faculty Roster' : 'Physical Recess Tally'}
                </span>
              </div>
              <p className="text-xs text-slate-600 leading-relaxed pt-1">
                {step}
              </p>
            </div>
          ))}
        </div>
      </section>

      {/* 5. Week 1–4 Pilot Deployment Timeline */}
      <section className="bg-white rounded-2xl border border-slate-200 p-6 sm:p-8 shadow-sm space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-100 pb-4">
          <div>
            <div className="text-xs font-mono font-bold text-blue-700 uppercase tracking-wider flex items-center gap-1.5">
              <Calendar className="w-4 h-4" />
              <span>4-Week Rollout Schedule</span>
            </div>
            <h2 className="text-xl font-bold text-slate-900 mt-0.5">
              Pilot Deployment Timeline (Week 1 – Week 4)
            </h2>
          </div>

          <div className="flex flex-wrap gap-1.5">
            {PILOT_WEEKS.map((w) => (
              <button
                key={w.week}
                type="button"
                onClick={() => setActiveWeek(w.week)}
                aria-pressed={activeWeek === w.week}
                className={`px-3 py-1.5 rounded-lg text-xs font-mono font-bold border cursor-pointer transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 ${
                  activeWeek === w.week
                    ? 'bg-blue-700 border-blue-700 text-white'
                    : 'bg-slate-50 border-slate-200 text-slate-700 hover:bg-slate-100'
                }`}
              >
                Week {w.week}
              </button>
            ))}
          </div>
        </div>

        {/* 4-Step Interactive Cards */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {PILOT_WEEKS.map((w) => {
            const isSelected = w.week === activeWeek;
            return (
              <button
                key={w.week}
                type="button"
                onClick={() => setActiveWeek(w.week)}
                className={`text-left p-4 rounded-xl border transition-all cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 ${
                  isSelected
                    ? 'bg-blue-50 border-blue-600 shadow-xs'
                    : 'bg-slate-50 border-slate-200 hover:bg-white'
                }`}
              >
                <div className="flex items-center justify-between text-[11px] font-mono mb-1">
                  <span className={isSelected ? 'text-blue-800 font-bold' : 'text-slate-500 font-semibold'}>
                    WEEK 0{w.week}
                  </span>
                  <span className="text-slate-500">{w.phase}</span>
                </div>
                <div className="text-xs font-bold text-slate-900">{w.title.replace(/^Week \d · /, '')}</div>
              </button>
            );
          })}
        </div>

        {/* Active Week Detailed Action Plan */}
        <div className="p-5 rounded-xl bg-slate-50 border border-slate-200 space-y-3">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <h3 className="text-sm font-bold text-slate-900">{currentWeek.title}</h3>
            <span className="text-xs font-mono font-semibold text-emerald-800 bg-emerald-100 px-2.5 py-0.5 rounded">
              Deliverable: {currentWeek.deliverable}
            </span>
          </div>
          <ul className="space-y-2 text-xs text-slate-700">
            {currentWeek.tasks.map((task, idx) => (
              <li key={idx} className="flex items-start gap-2">
                <CheckCircle2 className="w-4 h-4 text-blue-700 shrink-0 mt-0.5" />
                <span>{task}</span>
              </li>
            ))}
          </ul>
        </div>
      </section>
    </div>
  );
};
