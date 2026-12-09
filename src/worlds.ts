import type { ComponentType } from 'react'
import { prepareAmbientAssets, type AmbientAnimal } from './animals'
import { ForegroundFerns, OceanLife, SceneLife } from './SceneLife'
import type { WorldId } from './animalSpecs'

export type GroundGeometry = {
  horizontalInset: number
  laneTolerance: number
  top: number
  bottom: number
  leftBlocks: { side: 'above' | 'below'; y: number; x: number }[]
  rightBlocks: { side: 'above' | 'below'; y: number; x: number }[]
  phoneLaneOffsets: number[]
  phoneBottomOffset: number
  desktopLaneOffsets: [number, number]
  targetTopInset: number
  targetBottomInset: number
  initialX: number[]
  initialY: number[]
  createdStartX: number
  createdStepX: number
  createdXCount: number
  createdStartY: number
  createdStepY: number
  createdYCount: number
  defaultStartX: number
  defaultStartY: number
}

export type SkyGeometry = {
  horizontalInset: number
  top: number
  bottom: number
  spacing: number
  initialStartX: number
  initialStepX: number
  initialStartY: number
  initialStepY: number
  createdStartX: number
  createdStepX: number
  createdXCount: number
  createdStartY: number
  createdStepY: number
  createdYCount: number
}

export type WorldConfig = {
  id: WorldId
  name: string
  intro: string
  sceneBackground: string
  sceneDescription: string
  sceneLife: ComponentType
  sceneForeground: ComponentType
  ambient: AmbientAnimal[]
  groundLimit: number
  skyLimit: number
  viewWidth: number
  viewHeight: number
  ground: GroundGeometry
  sky: SkyGeometry
}

const EmptySceneOverlay = () => null

export const WORLD_CONFIGS: Record<WorldId, WorldConfig> = {
  valley: {
    id: 'valley',
    name: 'Dinosaur Valley',
    intro: 'A sunny place for your new dino friends.',
    sceneBackground: 'scenes/dinosaur-valley.webp',
    sceneDescription: 'A lush prehistoric valley with cliffs, a waterfall, meadow, and flying pteranodons',
    sceneLife: SceneLife,
    sceneForeground: ForegroundFerns,
    ambient: prepareAmbientAssets(true),
    groundLimit: 5,
    skyLimit: 3,
    viewWidth: 1000,
    viewHeight: 560,
    ground: {
      horizontalInset: 40,
      laneTolerance: 60,
      top: 400,
      bottom: 520,
      leftBlocks: [{ side: 'above', y: 420, x: 260 }, { side: 'below', y: 490, x: 190 }],
      rightBlocks: [],
      phoneLaneOffsets: [2, 40, 80],
      phoneBottomOffset: 2,
      desktopLaneOffsets: [2, -2],
      targetTopInset: 8,
      targetBottomInset: 4,
      initialX: [250, 500, 750, 650],
      initialY: [440, 475, 505, 465],
      createdStartX: 400,
      createdStepX: 48,
      createdXCount: 4,
      createdStartY: 430,
      createdStepY: 24,
      createdYCount: 3,
      defaultStartX: 500,
      defaultStartY: 450,
    },
    sky: {
      horizontalInset: 12,
      top: 40,
      bottom: 230,
      spacing: 0.9,
      initialStartX: 330,
      initialStepX: 260,
      initialStartY: 90,
      initialStepY: 65,
      createdStartX: 400,
      createdStepX: 70,
      createdXCount: 3,
      createdStartY: 95,
      createdStepY: 35,
      createdYCount: 3,
    },
  },
  ocean: {
    id: 'ocean',
    name: 'Ocean',
    intro: 'A calm blue world beneath the waves.',
    sceneBackground: 'scenes/ocean.webp',
    sceneDescription: 'A blue ocean with a sandy sea floor',
    sceneLife: OceanLife,
    sceneForeground: EmptySceneOverlay,
    ambient: prepareAmbientAssets(true, 'ocean'),
    groundLimit: 3,
    skyLimit: 4,
    viewWidth: 1000,
    viewHeight: 560,
    ground: {
      horizontalInset: 40,
      laneTolerance: 60,
      top: 450,
      bottom: 530,
      leftBlocks: [{ side: 'above', y: 480, x: 300 }],
      rightBlocks: [{ side: 'above', y: 560, x: 865 }],
      phoneLaneOffsets: [6, 34],
      phoneBottomOffset: 5,
      desktopLaneOffsets: [-2, 2],
      targetTopInset: 4,
      targetBottomInset: 4,
      initialX: [480],
      initialY: [498],
      createdStartX: 460,
      createdStepX: 70,
      createdXCount: 3,
      createdStartY: 495,
      createdStepY: 22,
      createdYCount: 2,
      defaultStartX: 480,
      defaultStartY: 500,
    },
    sky: {
      horizontalInset: 12,
      top: 60,
      bottom: 380,
      spacing: 1.1,
      initialStartX: 500,
      initialStepX: 240,
      initialStartY: 220,
      initialStepY: 0,
      createdStartX: 450,
      createdStepX: 85,
      createdXCount: 4,
      createdStartY: 220,
      createdStepY: 55,
      createdYCount: 3,
    },
  },
}

export const WORLD_LIST = Object.values(WORLD_CONFIGS)
