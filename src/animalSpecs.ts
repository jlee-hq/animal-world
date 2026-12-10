export type CutRegion = {
  cut: [[number, number], [number, number]]
  side: 1 | -1
  bbox?: [number, number, number, number]
  overlap?: number
  seed?: [number, number]
  clip?: [number, number][]
  clipBleed?: number
}
export type PartRegion = [number, number][] | CutRegion
export type IdleMotion = {
  amplitude: number
  period: number
  pattern: 'tailSwish' | 'headBump' | 'stretch'
}
export type BendSpec = {
  steps: number
  width: number
  sliceOverlap?: number
}
export type PartSpec = {
  id: string
  region: PartRegion
  pivot: { x: number; y: number }
  motion: 'leg' | 'wing' | 'idle'
  phase: number
  layer: 'behind' | 'front'
  idle?: IdleMotion
  bend?: BendSpec
  overlap?: number
  rootOverlap?: number
  motionAmplitude?: number
  motionRate?: number
}

export type AnimalId = 'triceratops' | 'stegosaurus' | 'brachiosaurus' | 'velociraptor' | 'trex' | 'pteranodon' | 'seaturtle' | 'crab' | 'shark' | 'whale' | 'octopus' | 'jellyfish'
export type WorldId = 'valley' | 'ocean'
export type AnimalSpec = {
  id: AnimalId
  world: WorldId
  name: string
  width: 1536
  height: 1024
  baseColor: '#ffffff'
  habitat: 'ground' | 'sky'
  scale: number
  walkSpeed: number
  biped: boolean
  parts: PartSpec[]
  flatRegions?: [number, number][][]
  canMirror?: boolean
  legAmplitude?: number
  legRate?: number
  skySpeed?: [number, number]
  bodyBobAmplitude?: number
  bodyBobRate?: number
}

export const TRICERATOPS: AnimalSpec = {
  id: 'triceratops',
  world: 'valley',
  name: 'Triceratops',
  width: 1536,
  height: 1024,
  baseColor: '#ffffff',
  habitat: 'ground',
  scale: 1,
  walkSpeed: 1,
  biped: false,
  parts: [
    {
      id: 'head',
      region: {
        cut: [[1000, 540], [1180, 620]],
        side: 1,
        bbox: [0, 0, 1535, 1024],
        overlap: 40,
        clipBleed: 3,
        clip: [
          [1000, 540],
          [982, 515],
          [958, 490],
          [940, 455],
          [925, 420],
          [925, -100],
          [1700, -100],
          [1700, 851],
          [1180, 620],
        ],
      },
      pivot: { x: 950, y: 320 },
      motion: 'idle',
      phase: 0,
      layer: 'front',
      idle: { amplitude: 8, period: 1.4, pattern: 'headBump' },
      bend: { steps: 8, width: 180 },
    },
    { id: 'legFarBack', region: [[300, 692], [457, 692], [457, 1024], [300, 1024]], pivot: { x: 394.5, y: 716 }, motion: 'leg', phase: 0, layer: 'behind', overlap: 24 },
    { id: 'legFarFront', region: [[979, 692], [1156, 692], [1156, 1024], [979, 1024]], pivot: { x: 1035, y: 716 }, motion: 'leg', phase: Math.PI, layer: 'behind', overlap: 24 },
    { id: 'legNearBack', region: [[457, 692], [613, 692], [613, 1024], [457, 1024]], pivot: { x: 526.5, y: 716 }, motion: 'leg', phase: Math.PI, layer: 'behind', overlap: 24 },
    { id: 'legNearFront', region: [[815, 692], [974, 692], [974, 1024], [815, 1024]], pivot: { x: 877, y: 716 }, motion: 'leg', phase: 0, layer: 'behind', overlap: 24 },
  ],
}

export const PTERANODON: AnimalSpec = {
  id: 'pteranodon',
  world: 'valley',
  name: 'Pteranodon',
  width: 1536,
  height: 1024,
  baseColor: '#ffffff',
  habitat: 'sky',
  scale: 1,
  walkSpeed: 1,
  biped: false,
  parts: [
    {
      id: 'wingFar',
      region: { cut: [[745, 405], [855, 595]], side: -1, bbox: [80, 20, 920, 740] },
      pivot: { x: 800, y: 500 },
      motion: 'wing',
      phase: 0,
      layer: 'behind',
    },
    {
      id: 'wingNear',
      region: { cut: [[955, 516], [813, 684]], side: 1, bbox: [740, 520, 1450, 1024] },
      pivot: { x: 884, y: 600 },
      motion: 'wing',
      phase: Math.PI,
      layer: 'front',
    },
  ],
}

export const STEGOSAURUS: AnimalSpec = {
  id: 'stegosaurus',
  world: 'valley',
  name: 'Stegosaurus',
  width: 1536,
  height: 1024,
  baseColor: '#ffffff',
  habitat: 'ground',
  scale: 1,
  walkSpeed: 1,
  biped: false,
  parts: [
    {
      id: 'tail',
      region: {
        cut: [[650, 300], [340, 650]],
        side: -1,
        bbox: [0, 0, 1535, 1024],
        overlap: 40,
        clipBleed: 10,
        clip: [
          [650, 300],
          [620, 280],
          [600, 250],
          [600, 220],
          [610, 190],
          [630, 160],
          [700, 145],
          [760, 110],
          [900, -100],
          [0, -100],
          [0, 1100],
          [340, 650],
        ],
      },
      pivot: { x: 600, y: 356 },
      motion: 'idle',
      phase: 0,
      layer: 'behind',
      idle: { amplitude: 6, period: 2.4, pattern: 'tailSwish' },
      bend: { steps: 8, width: 240 },
    },
    { id: 'legFarBack', region: [[346, 716], [495, 716], [495, 1024], [346, 1024]], pivot: { x: 423.5, y: 740 }, motion: 'leg', phase: 0, layer: 'behind', overlap: 24 },
    { id: 'legNearBack', region: [[521, 716], [685, 716], [685, 1024], [521, 1024]], pivot: { x: 589.5, y: 740 }, motion: 'leg', phase: Math.PI, layer: 'behind', overlap: 24 },
    { id: 'legNearFront', region: [[855, 716], [1011, 716], [1011, 1024], [855, 1024]], pivot: { x: 921, y: 740 }, motion: 'leg', phase: 0, layer: 'behind', overlap: 24 },
    { id: 'legFarFront', region: [[1016, 716], [1178, 716], [1178, 1024], [1016, 1024]], pivot: { x: 1068.5, y: 740 }, motion: 'leg', phase: Math.PI, layer: 'behind', overlap: 24 },
  ],
}

export const BRACHIOSAURUS: AnimalSpec = {
  id: 'brachiosaurus',
  world: 'valley',
  name: 'Brachiosaurus',
  width: 1536,
  height: 1024,
  baseColor: '#ffffff',
  habitat: 'ground',
  scale: 1.15,
  walkSpeed: 0.8,
  biped: false,
  parts: [
    {
      id: 'neck',
      region: { cut: [[980, 480], [1170, 680]], side: 1, bbox: [0, 0, 1535, 1024], overlap: 40 },
      pivot: { x: 1075, y: 580 },
      motion: 'idle',
      phase: 0,
      layer: 'behind',
      idle: { amplitude: 4, period: 9, pattern: 'stretch' },
      bend: { steps: 8, width: 220 },
    },
    { id: 'legFarBack', region: [[362, 816], [512, 816], [512, 1024], [362, 1024]], pivot: { x: 454, y: 840 }, motion: 'leg', phase: 0, layer: 'behind', overlap: 24 },
    { id: 'legNearBack', region: [[515, 816], [664, 816], [664, 1024], [515, 1024]], pivot: { x: 586.5, y: 840 }, motion: 'leg', phase: Math.PI, layer: 'behind', overlap: 24 },
    { id: 'legNearFront', region: [[878, 816], [1005, 816], [1005, 1024], [878, 1024]], pivot: { x: 938, y: 840 }, motion: 'leg', phase: 0, layer: 'behind', overlap: 24 },
    { id: 'legFarFront', region: [[1020, 816], [1144, 816], [1144, 1024], [1020, 1024]], pivot: { x: 1060, y: 840 }, motion: 'leg', phase: Math.PI, layer: 'behind', overlap: 24 },
  ],
}

export const VELOCIRAPTOR: AnimalSpec = {
  id: 'velociraptor',
  world: 'valley',
  name: 'Velociraptor',
  width: 1536,
  height: 1024,
  baseColor: '#ffffff',
  habitat: 'ground',
  scale: 0.72,
  walkSpeed: 1.4,
  biped: true,
  flatRegions: [
    [[836, 622], [846, 614], [870, 606], [901, 595], [927, 586], [938, 584], [947, 594], [948, 642], [868, 642], [846, 638]],
    [[1040, 190], [1063, 166], [1102, 146], [1144, 135], [1185, 147], [1170, 162], [1138, 161], [1105, 178], [1077, 208], [1050, 235]],
    [[1038, 221], [1052, 199], [1082, 183], [1122, 173], [1150, 181], [1126, 201], [1094, 217], [1065, 243], [1045, 267]],
    [[1045, 266], [1061, 244], [1090, 226], [1120, 211], [1102, 239], [1078, 263], [1060, 285], [1044, 280]],
    [[1147, 106], [1182, 99], [1224, 108], [1244, 118], [1225, 126], [1195, 126], [1165, 117]],
    [[1063, 147], [1091, 135], [1128, 132], [1162, 139], [1194, 150], [1173, 158], [1145, 153], [1115, 157], [1083, 166]],
    [[934, 214], [956, 184], [991, 171], [1032, 163], [1048, 174], [1028, 195], [1001, 216], [973, 242], [950, 259]],
    [[945, 260], [961, 238], [988, 218], [1018, 200], [1040, 205], [1025, 229], [1002, 253], [979, 278], [957, 286]],
    [[951, 520], [965, 500], [991, 483], [1013, 478], [1000, 506], [982, 528], [957, 540]],
    [[966, 551], [975, 527], [1003, 505], [1033, 488], [1053, 490], [1035, 518], [1021, 548], [1000, 579], [980, 586]],
    [[1000, 600], [1009, 573], [1032, 544], [1062, 520], [1085, 515], [1073, 550], [1061, 585], [1041, 614], [1020, 619]],
    [[1041, 630], [1051, 606], [1071, 578], [1099, 548], [1120, 542], [1114, 570], [1100, 600], [1078, 628], [1057, 642]],
    [[930, 523], [940, 489], [969, 459], [1008, 433], [1032, 435], [1020, 466], [999, 494], [973, 528], [950, 548]],
    [[951, 566], [968, 537], [994, 508], [1028, 484], [1058, 479], [1048, 512], [1033, 545], [1010, 577], [985, 600], [968, 585]],
    [[928, 210], [946, 183], [975, 168], [1008, 153], [1040, 139], [1074, 123], [1105, 107], [1140, 96], [1180, 96], [1220, 107], [1248, 117], [1244, 132], [1215, 142], [1188, 155], [1172, 174], [1155, 198], [1140, 226], [1120, 255], [1095, 283], [1070, 300], [1046, 300], [1015, 286], [987, 267], [962, 244], [942, 226]],
    [[935, 526], [948, 495], [978, 467], [1007, 442], [1035, 439], [1048, 454], [1034, 481], [1064, 468], [1080, 482], [1067, 508], [1102, 500], [1116, 514], [1098, 543], [1128, 549], [1132, 570], [1115, 598], [1090, 627], [1060, 645], [1038, 638], [1013, 618], [991, 596], [973, 574], [956, 551]],
    [[1087, 238], [1097, 229], [1120, 227], [1148, 232], [1153, 245], [1147, 265], [1148, 286], [1152, 302], [1142, 317], [1123, 314], [1110, 299], [1100, 281], [1090, 261]],
    [[1226, 116], [1250, 115], [1278, 125], [1275, 139], [1248, 143], [1227, 132]],
    [[1140, 193], [1154, 191], [1174, 201], [1173, 218], [1158, 222], [1143, 212]],
    [[1170, 153], [1185, 153], [1199, 161], [1196, 176], [1177, 178], [1168, 166]],
    [[967, 584], [982, 587], [989, 602], [982, 610], [967, 604]],
    [[991, 600], [1005, 600], [1018, 617], [1012, 630], [997, 624], [989, 612]],
  ],
  parts: [
    { id: 'legFar', region: [[560, 672], [680, 672], [650, 700], [615, 720], [594, 740], [582, 760], [574, 780], [720, 780], [720, 1024], [420, 1024], [420, 880], [430, 850], [450, 824], [462, 798], [470, 770], [480, 740], [485, 700], [500, 680]], pivot: { x: 620, y: 700 }, motion: 'leg', phase: 0, layer: 'behind', overlap: 28 },
    { id: 'legNear', region: [[824, 642], [1079, 642], [1079, 1024], [824, 1024]], pivot: { x: 910.5, y: 670 }, motion: 'leg', phase: Math.PI, layer: 'behind', overlap: 28 },
  ],
}

export const TREX: AnimalSpec = {
  id: 'trex',
  world: 'valley',
  name: 'T. rex',
  width: 1536,
  height: 1024,
  baseColor: '#ffffff',
  habitat: 'ground',
  scale: 1,
  walkSpeed: 1,
  biped: true,
  flatRegions: [
    [[1095, 420], [1234, 420], [1240, 470], [1225, 518], [1200, 535], [1175, 522], [1150, 492], [1115, 488], [1088, 475]],
    [[557, 842], [577, 838], [597, 847], [604, 858], [598, 870], [578, 867], [560, 859]],
  ],
  parts: [
    { id: 'legFar', region: [[429, 662], [558, 662], [570, 653], [584, 638], [597, 619], [605, 610], [598, 629], [586, 646], [568, 664], [547, 680], [524, 695], [504, 714], [489, 735], [479, 757], [474, 779], [475, 798], [486, 812], [700, 812], [700, 1024], [429, 1024]], pivot: { x: 566, y: 662 }, motion: 'leg', phase: 0, layer: 'behind', overlap: 28 },
    { id: 'legNear', region: [[852, 662], [1136, 662], [1136, 1024], [852, 1024]], pivot: { x: 942.5, y: 690 }, motion: 'leg', phase: Math.PI, layer: 'behind', overlap: 28 },
  ],
}

export const SEATURTLE: AnimalSpec = {
  id: 'seaturtle',
  world: 'ocean',
  name: 'Sea Turtle',
  width: 1536,
  height: 1024,
  baseColor: '#ffffff',
  habitat: 'sky',
  scale: 1.0525,
  walkSpeed: 0.7,
  biped: false,
  skySpeed: [24, 42],
  bodyBobAmplitude: 3.4,
  bodyBobRate: 1.1,
  parts: [
    {
      id: 'rearFlipper',
      region: {
        cut: [[85, 570], [360, 600]],
        side: -1,
        bbox: [85, 540, 360, 770],
        overlap: 40,
        seed: [230, 680],
      },
      pivot: { x: 310, y: 620 },
      motion: 'wing',
      phase: 0.15,
      layer: 'behind',
      motionAmplitude: 10,
      motionRate: 0.55,
    },
    {
      id: 'frontFlipper',
      region: {
      cut: [[640, 712], [1070, 680]],
      side: -1,
      bbox: [640, 560, 1070, 930],
        overlap: 120,
        seed: [860, 790],
      },
      pivot: { x: 1004, y: 650 },
      motion: 'wing',
      phase: 1.25,
      layer: 'behind',
      motionAmplitude: 24,
      motionRate: 1.05,
      overlap: 48,
      rootOverlap: 60,
    },
  ],
}

export const CRAB: AnimalSpec = {
  id: 'crab',
  world: 'ocean',
  name: 'Crab',
  width: 1536,
  height: 1024,
  baseColor: '#ffffff',
  habitat: 'ground',
  scale: 0.6899,
  walkSpeed: 1.25,
  biped: false,
  canMirror: false,
  legAmplitude: 14,
  legRate: 1,
  parts: [
    { id: 'legLeft1', region: { cut: [[170, 650], [330, 650]], side: -1, bbox: [170, 620, 330, 920], overlap: 110, seed: [225, 790] }, pivot: { x: 300, y: 650 }, motion: 'leg', phase: 0, layer: 'behind', overlap: 48, motionAmplitude: 5, rootOverlap: 60 },
    { id: 'legLeft2', region: { cut: [[300, 645], [450, 645]], side: -1, bbox: [300, 620, 450, 920], overlap: 110, seed: [370, 840] }, pivot: { x: 405, y: 645 }, motion: 'leg', phase: Math.PI, layer: 'behind', overlap: 48, motionAmplitude: 5, rootOverlap: 60 },
    { id: 'legLeft3', region: { cut: [[430, 650], [570, 650]], side: -1, bbox: [430, 620, 570, 920], overlap: 110, seed: [540, 840] }, pivot: { x: 500, y: 650 }, motion: 'leg', phase: 0, layer: 'behind', overlap: 48, motionAmplitude: 5, rootOverlap: 60 },
    { id: 'legRight1', region: { cut: [[1206, 650], [1346, 650]], side: -1, bbox: [1206, 620, 1346, 936], overlap: 110, seed: [1306, 840] }, pivot: { x: 1236, y: 650 }, motion: 'leg', phase: Math.PI, layer: 'behind', overlap: 48, motionAmplitude: 5, rootOverlap: 60 },
    { id: 'legRight2', region: { cut: [[1072, 660], [1208, 660]], side: -1, bbox: [1072, 640, 1208, 936], overlap: 110, seed: [1160, 860] }, pivot: { x: 1131, y: 660 }, motion: 'leg', phase: 0, layer: 'behind', overlap: 48, motionAmplitude: 5, rootOverlap: 60 },
    { id: 'legRight3', region: { cut: [[928, 700], [1072, 700]], side: -1, bbox: [928, 630, 1072, 936], overlap: 110, seed: [996, 840] }, pivot: { x: 1036, y: 700 }, motion: 'leg', phase: Math.PI, layer: 'behind', overlap: 48, motionAmplitude: 5, rootOverlap: 60 },
  ],
}

export const SHARK: AnimalSpec = {
  id: 'shark', world: 'ocean', name: 'Shark', width: 1536, height: 1024, baseColor: '#ffffff',
  habitat: 'sky', scale: 1.3753, walkSpeed: 1.5, biped: false, skySpeed: [40, 58], bodyBobAmplitude: 2, bodyBobRate: 1.4,
  parts: [
    { id: 'tail', region: { cut: [[390, 520], [390, 620]], side: -1, bbox: [70, 300, 500, 780], overlap: 54, seed: [210, 540] }, pivot: { x: 420, y: 570 }, motion: 'wing', phase: 0, layer: 'behind', motionAmplitude: 12, motionRate: 1.4, bend: { steps: 24, width: 240, sliceOverlap: 3 }, rootOverlap: 60 },
  ],
}

export const WHALE: AnimalSpec = {
  id: 'whale', world: 'ocean', name: 'Whale', width: 1536, height: 1024, baseColor: '#ffffff',
  habitat: 'sky', scale: 2.4805, walkSpeed: 0.5, biped: false, skySpeed: [15, 26], bodyBobAmplitude: 2.5, bodyBobRate: 0.6,
  parts: [],
}

export const OCTOPUS: AnimalSpec = {
  id: 'octopus', world: 'ocean', name: 'Octopus', width: 1536, height: 1024, baseColor: '#ffffff',
  habitat: 'ground', scale: 0.9702, walkSpeed: 1.05, biped: false, canMirror: false,
  parts: [],
}

export const JELLYFISH: AnimalSpec = {
  id: 'jellyfish', world: 'ocean', name: 'Jellyfish', width: 1536, height: 1024, baseColor: '#ffffff',
  habitat: 'sky', scale: 1.1530, walkSpeed: 0.45, biped: false, canMirror: false, skySpeed: [10, 16],
  parts: [
    { id: 'bell', region: { cut: [[400, 470], [1140, 470]], side: 1, bbox: [370, 45, 1165, 525], overlap: 44, seed: [760, 250] }, pivot: { x: 768, y: 450 }, motion: 'wing', phase: 0, layer: 'front', motionAmplitude: 0, motionRate: 0.75 },
    { id: 'tentacles', region: { cut: [[410, 455], [1130, 455]], side: -1, bbox: [360, 430, 1175, 1000], overlap: 36, seed: [600, 650] }, pivot: { x: 768, y: 475 }, motion: 'wing', phase: Math.PI / 3, layer: 'behind', motionAmplitude: 9, motionRate: 0.75, rootOverlap: 40, bend: { steps: 24, width: 360, sliceOverlap: 3 } },
  ],
}

export const ANIMAL_SPECS: AnimalSpec[] = [
  TRICERATOPS,
  STEGOSAURUS,
  BRACHIOSAURUS,
  VELOCIRAPTOR,
  TREX,
  PTERANODON,
  SEATURTLE,
  CRAB,
  SHARK,
  WHALE,
  OCTOPUS,
  JELLYFISH,
]
