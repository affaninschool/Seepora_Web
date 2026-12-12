export type HeroViewMode = 'building' | 'plumbing';

export type PipelineSectionId = 'all' | 'riser' | 'branches' | 'sensors';

export interface CinematicStage {
  id: number;
  code: string;
  title: string;
  subtitle: string;
  phaseLabel: string;
  durationSec: number;
  cameraPos: [number, number, number];
  targetPos: [number, number, number];
  recommendedView: HeroViewMode;
  recommendedFloor: number | null; // null = All Floors
  leakTriggered: boolean;
  sensorActive: boolean;
  signalTravelling: boolean;
}

export interface FloorMetadata {
  floor: number;
  label: string;
  wingName: string;
  slabTopY: number;
  pipeCenterY: number;
  branchSummary: string;
}

export const FLOOR_HEIGHT = 1.65;
export const PODIUM_TOP_Y = 0.55;

export const BUILDING_FLOORS: FloorMetadata[] = [
  {
    floor: 1,
    label: 'Floor 1 · Lobby',
    wingName: 'Public Reception & Ground Cooler Bank',
    slabTopY: PODIUM_TOP_Y,
    pipeCenterY: PODIUM_TOP_Y + 1.18,
    branchSummary: 'Ground East/West Header · Main Entrance Supply'
  },
  {
    floor: 2,
    label: 'Floor 2 · Admin',
    wingName: 'Administrative Records & Washroom Wing',
    slabTopY: PODIUM_TOP_Y + FLOOR_HEIGHT,
    pipeCenterY: PODIUM_TOP_Y + FLOOR_HEIGHT + 1.18,
    branchSummary: '2nd Floor Corridor Loop · 2 Joint Sensors'
  },
  {
    floor: 3,
    label: 'Floor 3 · Target Wing',
    wingName: 'East Corridor Riser & Drinking Station',
    slabTopY: PODIUM_TOP_Y + FLOOR_HEIGHT * 2,
    pipeCenterY: PODIUM_TOP_Y + FLOOR_HEIGHT * 2 + 1.18,
    branchSummary: 'Monitored T-Junction B · Primary SEEPORA Strip'
  },
  {
    floor: 4,
    label: 'Floor 4 · Operations',
    wingName: 'Secretariat & Utility Manifold Wing',
    slabTopY: PODIUM_TOP_Y + FLOOR_HEIGHT * 3,
    pipeCenterY: PODIUM_TOP_Y + FLOOR_HEIGHT * 3 + 1.18,
    branchSummary: '4th Floor Header · Wall-Mounted PVC Line'
  },
  {
    floor: 5,
    label: 'Floor 5 · Secretariat',
    wingName: 'Executive Chambers & Restroom Core',
    slabTopY: PODIUM_TOP_Y + FLOOR_HEIGHT * 4,
    pipeCenterY: PODIUM_TOP_Y + FLOOR_HEIGHT * 4 + 1.18,
    branchSummary: '5th Floor Distribution · Pressurized Branch'
  },
  {
    floor: 6,
    label: 'Floor 6 · Top Deck',
    wingName: 'Upper Mechanical Gallery & Roof Riser Drop',
    slabTopY: PODIUM_TOP_Y + FLOOR_HEIGHT * 5,
    pipeCenterY: PODIUM_TOP_Y + FLOOR_HEIGHT * 5 + 1.18,
    branchSummary: 'High-Pressure Roof Tank Takeoff & Manifold'
  }
];

export const TARGET_LEAK_POS: [number, number, number] = [
  1.15,
  PODIUM_TOP_Y + FLOOR_HEIGHT * 2 + 1.18, // 5.03
  1.35
];

export const TARGET_SLAB_Y = PODIUM_TOP_Y + FLOOR_HEIGHT * 2; // 3.85

export const CINEMATIC_STAGES: CinematicStage[] = [
  {
    id: 1,
    code: '01/09',
    title: 'Wide Aerial Approach',
    subtitle: 'Nabanna-inspired multi-storey administrative complex with rooftop gravity tanks',
    phaseLabel: 'BUILDING',
    durationSec: 4.5,
    cameraPos: [14.5, 11.2, 16.5],
    targetPos: [0, 5.2, 0],
    recommendedView: 'building',
    recommendedFloor: null,
    leakTriggered: false,
    sensorActive: false,
    signalTravelling: false
  },
  {
    id: 2,
    code: '02/09',
    title: 'Administrative Entrance',
    subtitle: 'Approaching the grand front portico, glazed curtain facade, and concrete piers',
    phaseLabel: 'BUILDING',
    durationSec: 3.8,
    cameraPos: [3.2, 3.1, 10.2],
    targetPos: [0, 3.6, 1.5],
    recommendedView: 'building',
    recommendedFloor: null,
    leakTriggered: false,
    sensorActive: false,
    signalTravelling: false
  },
  {
    id: 3,
    code: '03/09',
    title: 'Exterior Wall Cutaway',
    subtitle: 'Architectural glass & facade transition to expose structural floor plates',
    phaseLabel: 'BUILDING → NETWORK',
    durationSec: 3.8,
    cameraPos: [5.4, 5.4, 8.6],
    targetPos: [-0.2, 5.0, 1.0],
    recommendedView: 'plumbing',
    recommendedFloor: null,
    leakTriggered: false,
    sensorActive: false,
    signalTravelling: false
  },
  {
    id: 4,
    code: '04/09',
    title: 'Internal Plumbing Reveal',
    subtitle: 'Rooftop tanks feed the vertical main riser and 6 floor-wise distribution loops',
    phaseLabel: 'WATER PIPELINE NETWORK',
    durationSec: 4.2,
    cameraPos: [-3.2, 6.4, 7.6],
    targetPos: [0.4, 5.4, 1.2],
    recommendedView: 'plumbing',
    recommendedFloor: null,
    leakTriggered: false,
    sensorActive: false,
    signalTravelling: false
  },
  {
    id: 5,
    code: '05/09',
    title: 'Floor 3 Pipeline Close-Up',
    subtitle: 'Tracking into Floor 3 East Corridor T-junction, elbows, and wall brackets',
    phaseLabel: 'WATER PIPELINE NETWORK',
    durationSec: 3.8,
    cameraPos: [2.25, 5.45, 4.35],
    targetPos: [1.05, 4.95, 1.35],
    recommendedView: 'plumbing',
    recommendedFloor: 3,
    leakTriggered: false,
    sensorActive: false,
    signalTravelling: false
  },
  {
    id: 6,
    code: '06/09',
    title: 'Active Water Flow',
    subtitle: 'Pressurized water flowing continuously through transparent inspection pipe section',
    phaseLabel: 'WATER FLOW',
    durationSec: 3.6,
    cameraPos: [0.85, 5.18, 2.38],
    targetPos: [0.75, 5.03, 1.35],
    recommendedView: 'plumbing',
    recommendedFloor: 3,
    leakTriggered: false,
    sensorActive: false,
    signalTravelling: false
  },
  {
    id: 7,
    code: '07/09',
    title: 'Localized Joint Seepage',
    subtitle: 'Hairline seepage emerges at Joint B flange; gravity pulls droplets downward',
    phaseLabel: 'LOCALIZED LEAK',
    durationSec: 4.2,
    cameraPos: [1.52, 4.86, 2.52],
    targetPos: [1.15, 4.68, 1.35],
    recommendedView: 'plumbing',
    recommendedFloor: 3,
    leakTriggered: true,
    sensorActive: false,
    signalTravelling: false
  },
  {
    id: 8,
    code: '08/09',
    title: 'SEEPORA Strip Detection',
    subtitle: 'Surface-mounted invert sensor strip bridges electrolytically as droplets contact',
    phaseLabel: 'SEEPORA SENSOR DETECTION',
    durationSec: 4.4,
    cameraPos: [1.38, 4.88, 2.24],
    targetPos: [1.15, 4.95, 1.35],
    recommendedView: 'plumbing',
    recommendedFloor: 3,
    leakTriggered: true,
    sensorActive: true,
    signalTravelling: false
  },
  {
    id: 9,
    code: '09/09',
    title: 'Telemetry Signal & Alert',
    subtitle: 'Detection signal travels along micro-wire to ESP8266 node; HUD flags Floor 3 Joint B',
    phaseLabel: 'DIGITAL ALERT',
    durationSec: 5.0,
    cameraPos: [2.05, 5.22, 2.68],
    targetPos: [1.55, 5.03, 1.35],
    recommendedView: 'plumbing',
    recommendedFloor: 3,
    leakTriggered: true,
    sensorActive: true,
    signalTravelling: true
  }
];
