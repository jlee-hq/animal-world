export type CutRegion = {
  cut: [[number, number], [number, number]]
  side: 1 | -1
  bbox?: [number, number, number, number]
}
export type PartRegion = [number, number][] | CutRegion
export type PartSpec = {
  id: string
  region: PartRegion
  pivot: { x: number; y: number }
  motion: 'leg' | 'wing'
  phase: number
  layer: 'behind' | 'front'
  overlap?: number
}

export type AnimalId = 'triceratops' | 'stegosaurus' | 'brachiosaurus' | 'velociraptor' | 'trex' | 'pteranodon'
export type AnimalSpec = {
  id: AnimalId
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
}

export const TRICERATOPS: AnimalSpec = {
  id: 'triceratops',
  name: 'Triceratops',
  width: 1536,
  height: 1024,
  baseColor: '#ffffff',
  habitat: 'ground',
  scale: 1,
  walkSpeed: 1,
  biped: false,
  parts: [
    { id: 'legFarBack', region: [[300, 692], [457, 692], [457, 1024], [300, 1024]], pivot: { x: 394.5, y: 716 }, motion: 'leg', phase: 0, layer: 'behind' },
    { id: 'legFarFront', region: [[979, 692], [1156, 692], [1156, 1024], [979, 1024]], pivot: { x: 1035, y: 716 }, motion: 'leg', phase: Math.PI, layer: 'behind' },
    { id: 'legNearBack', region: [[457, 692], [613, 692], [613, 1024], [457, 1024]], pivot: { x: 526.5, y: 716 }, motion: 'leg', phase: Math.PI, layer: 'behind' },
    { id: 'legNearFront', region: [[815, 692], [974, 692], [974, 1024], [815, 1024]], pivot: { x: 877, y: 716 }, motion: 'leg', phase: 0, layer: 'behind' },
  ],
}

export const PTERANODON: AnimalSpec = {
  id: 'pteranodon',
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
  name: 'Stegosaurus',
  width: 1536,
  height: 1024,
  baseColor: '#ffffff',
  habitat: 'ground',
  scale: 1,
  walkSpeed: 1,
  biped: false,
  parts: [
    { id: 'legFarBack', region: [[346, 716], [495, 716], [495, 1024], [346, 1024]], pivot: { x: 423.5, y: 740 }, motion: 'leg', phase: 0, layer: 'behind', overlap: 24 },
    { id: 'legNearBack', region: [[521, 716], [685, 716], [685, 1024], [521, 1024]], pivot: { x: 589.5, y: 740 }, motion: 'leg', phase: Math.PI, layer: 'behind', overlap: 24 },
    { id: 'legNearFront', region: [[855, 716], [1011, 716], [1011, 1024], [855, 1024]], pivot: { x: 921, y: 740 }, motion: 'leg', phase: 0, layer: 'behind', overlap: 24 },
    { id: 'legFarFront', region: [[1016, 716], [1178, 716], [1178, 1024], [1016, 1024]], pivot: { x: 1068.5, y: 740 }, motion: 'leg', phase: Math.PI, layer: 'behind', overlap: 24 },
  ],
}

export const BRACHIOSAURUS: AnimalSpec = {
  id: 'brachiosaurus',
  name: 'Brachiosaurus',
  width: 1536,
  height: 1024,
  baseColor: '#ffffff',
  habitat: 'ground',
  scale: 1.15,
  walkSpeed: 0.8,
  biped: false,
  parts: [
    { id: 'legFarBack', region: [[362, 816], [512, 816], [512, 1024], [362, 1024]], pivot: { x: 454, y: 840 }, motion: 'leg', phase: 0, layer: 'behind', overlap: 24 },
    { id: 'legNearBack', region: [[515, 816], [664, 816], [664, 1024], [515, 1024]], pivot: { x: 586.5, y: 840 }, motion: 'leg', phase: Math.PI, layer: 'behind', overlap: 24 },
    { id: 'legNearFront', region: [[878, 816], [1005, 816], [1005, 1024], [878, 1024]], pivot: { x: 938, y: 840 }, motion: 'leg', phase: 0, layer: 'behind', overlap: 24 },
    { id: 'legFarFront', region: [[1020, 816], [1144, 816], [1144, 1024], [1020, 1024]], pivot: { x: 1060, y: 840 }, motion: 'leg', phase: Math.PI, layer: 'behind', overlap: 24 },
  ],
}

export const VELOCIRAPTOR: AnimalSpec = {
  id: 'velociraptor',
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
  ],
  parts: [
    { id: 'legFar', region: [[560, 672], [680, 672], [650, 700], [615, 720], [594, 740], [582, 760], [574, 780], [720, 780], [720, 1024], [420, 1024], [420, 880], [430, 850], [450, 824], [462, 798], [470, 770], [480, 740], [485, 700], [500, 680]], pivot: { x: 620, y: 700 }, motion: 'leg', phase: 0, layer: 'behind', overlap: 28 },
    { id: 'legNear', region: [[824, 642], [1079, 642], [1079, 1024], [824, 1024]], pivot: { x: 910.5, y: 670 }, motion: 'leg', phase: Math.PI, layer: 'behind', overlap: 28 },
  ],
}

export const TREX: AnimalSpec = {
  id: 'trex',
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
  ],
  parts: [
    { id: 'legFar', region: [[429, 662], [558, 662], [570, 653], [584, 638], [597, 619], [605, 610], [598, 629], [586, 646], [568, 664], [547, 680], [524, 695], [504, 714], [489, 735], [479, 757], [474, 779], [475, 798], [486, 812], [700, 812], [700, 1024], [429, 1024]], pivot: { x: 566, y: 662 }, motion: 'leg', phase: 0, layer: 'behind', overlap: 28 },
    { id: 'legNear', region: [[852, 662], [1136, 662], [1136, 1024], [852, 1024]], pivot: { x: 942.5, y: 690 }, motion: 'leg', phase: Math.PI, layer: 'behind', overlap: 28 },
  ],
}

export const ANIMAL_SPECS: AnimalSpec[] = [
  TRICERATOPS,
  STEGOSAURUS,
  BRACHIOSAURUS,
  VELOCIRAPTOR,
  TREX,
  PTERANODON,
]
