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
  recommendedFloor: number | null;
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
}

export const FLOOR_HEIGHT = 1.65;
export const PODIUM_TOP_Y = 0.55;

export const BUILDING_FLOORS: FloorMetadata[] = [
  {
    floor: 1,
    label: 'F1 · Ground',
    wingName: 'Lobby & Ground Cooler Bank',
    slabTopY: PODIUM_TOP_Y,
    pipeCenterY: PODIUM_TOP_Y + 1.18
  },
  {
    floor: 2,
    label: 'F2 · Admin',
    wingName: 'Administrative Wing',
    slabTopY: PODIUM_TOP_Y + FLOOR_HEIGHT,
    pipeCenterY: PODIUM_TOP_Y + FLOOR_HEIGHT + 1.18
  },
  {
    floor: 3,
    label: 'F3 · Target',
    wingName: 'East Corridor Joint B',
    slabTopY: PODIUM_TOP_Y + FLOOR_HEIGHT * 2,
    pipeCenterY: PODIUM_TOP_Y + FLOOR_HEIGHT * 2 + 1.18
  },
  {
    floor: 4,
    label: 'F4 · Ops',
    wingName: 'Operations Header',
    slabTopY: PODIUM_TOP_Y + FLOOR_HEIGHT * 3,
    pipeCenterY: PODIUM_TOP_Y + FLOOR_HEIGHT * 3 + 1.18
  },
  {
    floor: 5,
    label: 'F5 · Exec',
    wingName: 'Secretariat Branch',
    slabTopY: PODIUM_TOP_Y + FLOOR_HEIGHT * 4,
    pipeCenterY: PODIUM_TOP_Y + FLOOR_HEIGHT * 4 + 1.18
  },
  {
    floor: 6,
    label: 'F6 · Upper',
    wingName: 'Upper Riser Takeoff',
    slabTopY: PODIUM_TOP_Y + FLOOR_HEIGHT * 5,
    pipeCenterY: PODIUM_TOP_Y + FLOOR_HEIGHT * 5 + 1.18
  }
];

export const TARGET_LEAK_POS: [number, number, number] = [
  1.15,
  PODIUM_TOP_Y + FLOOR_HEIGHT * 2 + 1.18, // 5.03
  1.35
];

export const TARGET_SLAB_Y = PODIUM_TOP_Y + FLOOR_HEIGHT * 2; // 3.85

// Clean, focused 5-stage narrative flow
export const CINEMATIC_STAGES: CinematicStage[] = [
  {
    id: 1,
    code: '01/05',
    title: 'Nabanna Building',
    subtitle: 'Nabanna Bhavan administrative tower, approach roads & rooftop tanks',
    phaseLabel: 'BUILDING',
    durationSec: 5.0,
    cameraPos: [14.2, 8.4, 17.5],
    targetPos: [0, 5.1, 0.5],
    recommendedView: 'building',
    recommendedFloor: null,
    leakTriggered: false,
    sensorActive: false,
    signalTravelling: false
  },
  {
    id: 2,
    code: '02/05',
    title: 'Pipe X-Ray Network',
    subtitle: 'X-Ray cutaway reveals main riser & 6-floor distribution network',
    phaseLabel: 'PIPE NETWORK',
    durationSec: 4.5,
    cameraPos: [5.8, 6.2, 10.6],
    targetPos: [0.1, 5.2, 1.1],
    recommendedView: 'plumbing',
    recommendedFloor: null,
    leakTriggered: false,
    sensorActive: false,
    signalTravelling: false
  },
  {
    id: 3,
    code: '03/05',
    title: 'Active Water Flow',
    subtitle: 'Pressurized water moving inside Floor 3 inspection sleeve',
    phaseLabel: 'WATER FLOW',
    durationSec: 4.0,
    cameraPos: [0.85, 5.18, 2.45],
    targetPos: [0.75, 5.03, 1.35],
    recommendedView: 'plumbing',
    recommendedFloor: 3,
    leakTriggered: false,
    sensorActive: false,
    signalTravelling: false
  },
  {
    id: 4,
    code: '04/05',
    title: 'Localized Joint Leak',
    subtitle: 'Seepage droplets escape Joint B onto Floor 3 corridor slab',
    phaseLabel: 'LOCALIZED LEAK',
    durationSec: 4.2,
    cameraPos: [1.52, 4.86, 2.52],
    targetPos: [1.15, 4.72, 1.35],
    recommendedView: 'plumbing',
    recommendedFloor: 3,
    leakTriggered: true,
    sensorActive: false,
    signalTravelling: false
  },
  {
    id: 5,
    code: '05/05',
    title: 'SEEPORA Sensor Alert',
    subtitle: 'Surface invert strip detects moisture & transmits alert to ESP8266',
    phaseLabel: 'SENSOR ALERT',
    durationSec: 5.0,
    cameraPos: [2.05, 5.22, 2.7],
    targetPos: [1.55, 5.03, 1.35],
    recommendedView: 'plumbing',
    recommendedFloor: 3,
    leakTriggered: true,
    sensorActive: true,
    signalTravelling: true
  }
];
