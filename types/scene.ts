import type { Object3D } from 'three'

export const S3D_FORMAT_VERSION = '1.0.0'

export interface Vector3 {
  x: number
  y: number
  z: number
}

export type PrimitiveType =
  | 'box'
  | 'sphere'
  | 'cylinder'
  | 'cone'
  | 'plane'
  | 'torus'
  | 'pyramid'
  | 'hemisphere'
export type SceneObjectType = PrimitiveType | 'model'
export type MaterialType = 'basic' | 'standard' | 'phong' | 'physical'
export type AnimationProperty = 'position' | 'rotation' | 'scale'
export type VectorAxis = 'x' | 'y' | 'z'
export type AnimationEasing = 'linear' | 'easeIn' | 'easeOut' | 'easeInOut'
export type EditorTheme = 'dark' | 'light'
export type EditorLanguage = 'ru' | 'en'
export type TransformMode = 'translate' | 'rotate' | 'scale'

export interface SceneObject {
  id: string
  type: SceneObjectType
  name?: string
  position: Vector3
  rotation: Vector3
  scale: Vector3
  material: MaterialConfig
  model?: ImportedModelConfig
  threeObject?: Object3D
}

export type SerializedSceneObject = Omit<SceneObject, 'threeObject'>

export interface ImportedModelConfig {
  fileName: string
  format: 'gltf' | 'glb'
  missing?: boolean
}

export interface MaterialConfig {
  type: MaterialType
  color: string
  metalness?: number
  roughness?: number
  opacity?: number
  emissive?: string
  emissiveIntensity?: number
  texture?: TextureConfig | null
}

export interface TextureConfig {
  src: string
  fileName?: string
  repeatU: number
  repeatV: number
  offsetU: number
  offsetV: number
}

export interface SceneMetadata {
  projectName: string
  createdAt: string
  updatedAt: string
  formatVersion: string
}

export interface CameraConfig {
  position: Vector3
  target: Vector3
  fov: number
  near: number
  far: number
}

export interface AmbientLightConfig {
  color: string
  intensity: number
}

export interface DirectionalLightConfig {
  id: string
  position: Vector3
  color: string
  intensity: number
  shadows: boolean
}

export interface PointLightConfig {
  id: string
  position: Vector3
  color: string
  intensity: number
  distance: number
  decay: number
}

export interface SceneLightsConfig {
  ambient: AmbientLightConfig
  directional: DirectionalLightConfig[]
  point: PointLightConfig[]
}

export interface AnimationConfig {
  id: string
  objectId: string
  property: AnimationProperty
  axis: VectorAxis
  from: number
  to: number
  duration: number
  easing: AnimationEasing
  loop: boolean
  enabled: boolean
}

export interface EditorSettings {
  theme: EditorTheme
  language: EditorLanguage
  showGrid: boolean
  showAxes: boolean
  snapToGrid: boolean
  gridStep: number
  transformMode: TransformMode
  uniformScale: boolean
}

export interface SceneData {
  id: string
  name: string
  metadata: SceneMetadata
  objects: SerializedSceneObject[]
  camera: CameraConfig
  lights: SceneLightsConfig
  animations: AnimationConfig[]
  editorSettings: EditorSettings
  /**
   * Legacy fields are kept for old viewers/exports while the app moves to .s3d.
   * New code should prefer lights.ambient and lights.directional.
   */
  ambientLight: AmbientLightConfig
  directionalLights: DirectionalLightConfig[]
  createdAt: string
  updatedAt: string
}
