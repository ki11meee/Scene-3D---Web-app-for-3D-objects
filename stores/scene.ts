import { defineStore } from 'pinia'
import { ref, computed, markRaw } from 'vue'
import type { Object3D } from 'three'
import { v4 as uuidv4 } from 'uuid'
import {
  DEFAULT_CAMERA,
  DEFAULT_EDITOR_SETTINGS,
  DEFAULT_LIGHTS,
  SerializationManager,
} from '~/services/three/SerializationManager'
import type {
  AmbientLightConfig,
  AnimationConfig,
  AnimationProperty,
  CameraConfig,
  DirectionalLightConfig,
  EditorSettings,
  EditorLanguage,
  EditorTheme,
  MaterialConfig,
  PointLightConfig,
  PrimitiveType,
  SceneData,
  SceneLightsConfig,
  SceneObject,
  TransformMode,
  VectorAxis,
  Vector3,
} from '~/types/scene'

function cloneCamera(camera: CameraConfig): CameraConfig {
  return {
    position: { ...camera.position },
    target: { ...camera.target },
    fov: camera.fov,
    near: camera.near,
    far: camera.far,
  }
}

function cloneLights(lights: SceneLightsConfig): SceneLightsConfig {
  return {
    ambient: { ...lights.ambient },
    directional: lights.directional.map((light) => ({
      ...light,
      position: { ...light.position },
    })),
    point: lights.point.map((light) => ({
      ...light,
      position: { ...light.position },
    })),
  }
}

function cloneEditorSettings(settings: EditorSettings): EditorSettings {
  return { ...settings }
}

function createAnimationTargetKey(animation: Pick<AnimationConfig, 'objectId' | 'property' | 'axis'>) {
  return `${animation.objectId}:${animation.property}:${animation.axis}`
}

const HISTORY_LIMIT = 50

interface SceneHistorySnapshot {
  objects: SceneObject[]
  animations: AnimationConfig[]
  selectedObjectId: string | null
}

function cloneMaterialConfig(material: MaterialConfig): MaterialConfig {
  return {
    ...material,
    texture: material.texture ? { ...material.texture } : null,
  }
}

function cloneSceneObject(object: SceneObject): SceneObject {
  return {
    ...object,
    position: { ...object.position },
    rotation: { ...object.rotation },
    scale: { ...object.scale },
    material: cloneMaterialConfig(object.material),
    model: object.model ? { ...object.model } : undefined,
    threeObject: object.threeObject ? markRaw(object.threeObject) : undefined,
  }
}

function cloneAnimation(animation: AnimationConfig): AnimationConfig {
  return { ...animation }
}

export const useSceneStore = defineStore('scene', () => {
  const objects = ref<SceneObject[]>([])
  const selectedObjectId = ref<string | null>(null)
  const sceneId = ref<string>(uuidv4())
  const sceneName = ref<string>('New scene')
  const createdAt = ref<string>(new Date().toISOString())
  const camera = ref<CameraConfig>(cloneCamera(DEFAULT_CAMERA))
  const lights = ref<SceneLightsConfig>(cloneLights(DEFAULT_LIGHTS))
  const animations = ref<AnimationConfig[]>([])
  const editorSettings = ref<EditorSettings>(cloneEditorSettings(DEFAULT_EDITOR_SETTINGS))
  const undoStack = ref<SceneHistorySnapshot[]>([])
  const redoStack = ref<SceneHistorySnapshot[]>([])
  const isApplyingHistory = ref(false)
  const isHistoryMuted = ref(false)
  const historyBatchDepth = ref(0)

  const selectedObject = computed(() => {
    if (!selectedObjectId.value) return null
    return objects.value.find((obj) => obj.id === selectedObjectId.value) || null
  })

  const canUndo = computed(() => undoStack.value.length > 0)
  const canRedo = computed(() => redoStack.value.length > 0)

  function createHistorySnapshot(): SceneHistorySnapshot {
    return {
      objects: objects.value.map(cloneSceneObject),
      animations: animations.value.map(cloneAnimation),
      selectedObjectId: selectedObjectId.value,
    }
  }

  function restoreHistorySnapshot(snapshot: SceneHistorySnapshot) {
    objects.value = snapshot.objects.map(cloneSceneObject)
    animations.value = snapshot.animations.map(cloneAnimation)
    selectedObjectId.value = snapshot.selectedObjectId
  }

  function pushUndoSnapshot(snapshot: SceneHistorySnapshot) {
    undoStack.value.push(snapshot)

    if (undoStack.value.length > HISTORY_LIMIT) {
      undoStack.value.shift()
    }
  }

  function recordHistory() {
    if (isApplyingHistory.value || isHistoryMuted.value || historyBatchDepth.value > 0) return

    pushUndoSnapshot(createHistorySnapshot())
    redoStack.value = []
  }

  function beginHistoryBatch() {
    if (isApplyingHistory.value) return

    if (historyBatchDepth.value === 0) {
      pushUndoSnapshot(createHistorySnapshot())
      redoStack.value = []
    }

    historyBatchDepth.value += 1
  }

  function endHistoryBatch() {
    historyBatchDepth.value = Math.max(0, historyBatchDepth.value - 1)
  }

  function undo() {
    const snapshot = undoStack.value.pop()
    if (!snapshot) return

    isApplyingHistory.value = true
    redoStack.value.push(createHistorySnapshot())
    restoreHistorySnapshot(snapshot)
    isApplyingHistory.value = false
  }

  function redo() {
    const snapshot = redoStack.value.pop()
    if (!snapshot) return

    isApplyingHistory.value = true
    pushUndoSnapshot(createHistorySnapshot())
    restoreHistorySnapshot(snapshot)
    isApplyingHistory.value = false
  }

  function clearHistory() {
    undoStack.value = []
    redoStack.value = []
    historyBatchDepth.value = 0
  }

  function runWithoutHistory(callback: () => void) {
    const previousValue = isHistoryMuted.value
    isHistoryMuted.value = true

    try {
      callback()
    } finally {
      isHistoryMuted.value = previousValue
    }
  }

  function addObject(type: PrimitiveType) {
    recordHistory()

    const newObject: SceneObject = {
      id: uuidv4(),
      type,
      position: { x: 0, y: 0, z: 0 },
      rotation: { x: 0, y: 0, z: 0 },
      scale: { x: 1, y: 1, z: 1 },
      material: {
        type: 'standard',
        color: '#ffffff',
        metalness: 0.5,
        roughness: 0.5,
        opacity: 1,
        emissive: '#000000',
        emissiveIntensity: 0,
        texture: null,
      },
    }
    objects.value.push(newObject)
    selectedObjectId.value = newObject.id
    return newObject
  }

  function addImportedModel(params: {
    fileName: string
    format: 'gltf' | 'glb'
    threeObject: Object3D
  }) {
    recordHistory()

    const newObject: SceneObject = {
      id: uuidv4(),
      type: 'model',
      name: params.fileName,
      position: { x: 0, y: 0, z: 0 },
      rotation: { x: 0, y: 0, z: 0 },
      scale: { x: 1, y: 1, z: 1 },
      material: {
        type: 'standard',
        color: '#ffffff',
        metalness: 0.5,
        roughness: 0.5,
        opacity: 1,
        emissive: '#000000',
        emissiveIntensity: 0,
        texture: null,
      },
      model: {
        fileName: params.fileName,
        format: params.format,
      },
      threeObject: markRaw(params.threeObject),
    }

    objects.value.push(newObject)
    selectedObjectId.value = newObject.id
    return newObject
  }

  function replaceModelObject(
    id: string,
    params: {
      fileName: string
      format: 'gltf' | 'glb'
      threeObject: Object3D
    }
  ) {
    const index = objects.value.findIndex((object) => object.id === id)
    if (index === -1 || objects.value[index].type !== 'model') return null

    recordHistory()

    const currentObject = objects.value[index]
    const nextObject: SceneObject = {
      ...currentObject,
      type: 'model',
      name: params.fileName,
      model: {
        fileName: params.fileName,
        format: params.format,
        missing: false,
      },
      threeObject: markRaw(params.threeObject),
    }

    objects.value[index] = nextObject
    selectedObjectId.value = id
    return nextObject
  }

  function removeObject(id: string) {
    const index = objects.value.findIndex((obj) => obj.id === id)
    if (index !== -1) {
      recordHistory()

      objects.value.splice(index, 1)
      animations.value = animations.value.filter((animation) => animation.objectId !== id)
      if (selectedObjectId.value === id) {
        selectedObjectId.value = null
      }
    }
  }

  function selectObject(id: string | null) {
    selectedObjectId.value = id
  }

  function updateObjectPosition(id: string, position: Partial<Vector3>) {
    const obj = objects.value.find((o) => o.id === id)
    if (obj) {
      recordHistory()
      obj.position = { ...obj.position, ...position }
    }
  }

  function updateObjectRotation(id: string, rotation: Partial<Vector3>) {
    const obj = objects.value.find((o) => o.id === id)
    if (obj) {
      recordHistory()
      obj.rotation = { ...obj.rotation, ...rotation }
    }
  }

  function updateObjectScale(id: string, scale: Partial<Vector3>) {
    const obj = objects.value.find((o) => o.id === id)
    if (obj) {
      recordHistory()

      if (editorSettings.value.uniformScale) {
        const uniformValue = scale.x ?? scale.y ?? scale.z ?? obj.scale.x
        obj.scale = { x: uniformValue, y: uniformValue, z: uniformValue }
      } else {
        obj.scale = { ...obj.scale, ...scale }
      }
    }
  }

  function setTransformMode(mode: TransformMode) {
    editorSettings.value.transformMode = mode
  }

  function setUniformScale(enabled: boolean) {
    editorSettings.value.uniformScale = enabled
  }

  function setTheme(theme: EditorTheme) {
    editorSettings.value.theme = theme
  }

  function setLanguage(language: EditorLanguage) {
    editorSettings.value.language = language
  }

  function updateObjectMaterial(id: string, material: Partial<MaterialConfig>) {
    const obj = objects.value.find((o) => o.id === id)
    if (obj) {
      recordHistory()
      obj.material = { ...obj.material, ...material }
    }
  }

  function updateAmbientLight(light: Partial<AmbientLightConfig>) {
    lights.value.ambient = { ...lights.value.ambient, ...light }
  }

  function updateDirectionalLight(
    id: string,
    light: Partial<Omit<DirectionalLightConfig, 'position'>> & { position?: Partial<Vector3> }
  ) {
    const index = lights.value.directional.findIndex((item) => item.id === id)
    if (index === -1) return

    lights.value.directional[index] = {
      ...lights.value.directional[index],
      ...light,
      position: light.position
        ? { ...lights.value.directional[index].position, ...light.position }
        : lights.value.directional[index].position,
    }
  }

  function addPointLight() {
    const light: PointLightConfig = {
      id: uuidv4(),
      position: { x: 0, y: 3, z: 0 },
      color: '#ffffff',
      intensity: 1,
      distance: 10,
      decay: 1,
    }

    lights.value.point.push(light)
    return light
  }

  function updatePointLight(
    id: string,
    light: Partial<Omit<PointLightConfig, 'position'>> & { position?: Partial<Vector3> }
  ) {
    const index = lights.value.point.findIndex((item) => item.id === id)
    if (index === -1) return

    lights.value.point[index] = {
      ...lights.value.point[index],
      ...light,
      position: light.position
        ? { ...lights.value.point[index].position, ...light.position }
        : lights.value.point[index].position,
    }
  }

  function removePointLight(id: string) {
    lights.value.point = lights.value.point.filter((light) => light.id !== id)
  }

  function addAnimation(animation: Omit<AnimationConfig, 'id'> & { id?: string }) {
    recordHistory()

    const newAnimation: AnimationConfig = {
      ...animation,
      id: animation.id ?? uuidv4(),
    }

    disableConflictingAnimations(newAnimation, newAnimation.id)
    animations.value.push(newAnimation)
    return newAnimation
  }

  function updateAnimation(id: string, animation: Partial<AnimationConfig>) {
    const index = animations.value.findIndex((item) => item.id === id)
    if (index === -1) return

    recordHistory()

    const nextAnimation = {
      ...animations.value[index],
      ...animation,
      id,
    }

    if (nextAnimation.enabled) {
      disableConflictingAnimations(nextAnimation, id)
    }

    animations.value[index] = nextAnimation
  }

  function removeAnimation(id: string) {
    if (!animations.value.some((animation) => animation.id === id)) return

    recordHistory()
    animations.value = animations.value.filter((animation) => animation.id !== id)
  }

  function startAnimation(id: string) {
    updateAnimation(id, { enabled: true })
  }

  function stopAnimation(id: string) {
    updateAnimation(id, { enabled: false })
  }

  function startAllAnimations() {
    const activeTargets = new Set<string>()

    animations.value = animations.value.map((animation) => {
      const targetKey = createAnimationTargetKey(animation)

      if (activeTargets.has(targetKey)) {
        return { ...animation, enabled: false }
      }

      activeTargets.add(targetKey)
      return { ...animation, enabled: true }
    })
  }

  function stopAllAnimations() {
    animations.value = animations.value.map((animation) => ({
      ...animation,
      enabled: false,
    }))
  }

  function applyAnimationValue(
    objectId: string,
    property: AnimationProperty,
    axis: VectorAxis,
    value: number
  ) {
    const obj = objects.value.find((object) => object.id === objectId)
    if (!obj) return

    recordHistory()

    if (property === 'position') {
      obj.position = { ...obj.position, [axis]: value }
      return
    }

    if (property === 'rotation') {
      obj.rotation = { ...obj.rotation, [axis]: value }
      return
    }

    obj.scale = { ...obj.scale, [axis]: Math.max(0.01, value) }
  }

  function disableConflictingAnimations(
    target: Pick<AnimationConfig, 'objectId' | 'property' | 'axis'>,
    exceptId?: string
  ) {
    const targetKey = createAnimationTargetKey(target)

    animations.value = animations.value.map((animation) => {
      if (
        animation.enabled &&
        animation.id !== exceptId &&
        createAnimationTargetKey(animation) === targetKey
      ) {
        return { ...animation, enabled: false }
      }

      return animation
    })
  }

  function clearScene() {
    recordHistory()

    objects.value = []
    animations.value = []
    selectedObjectId.value = null
  }

  function exportScene(): SceneData {
    return SerializationManager.createSceneData({
      id: sceneId.value,
      name: sceneName.value,
      objects: objects.value,
      camera: camera.value,
      lights: lights.value,
      animations: animations.value,
      editorSettings: editorSettings.value,
      createdAt: createdAt.value,
    })
  }

  function importScene(rawSceneData: unknown) {
    const sceneData = SerializationManager.normalizeSceneData(rawSceneData)

    sceneId.value = sceneData.id
    sceneName.value = sceneData.name
    createdAt.value = sceneData.createdAt
    objects.value = sceneData.objects.map((object) => {
      if (object.type !== 'model') {
        return { ...object }
      }

      return {
        ...object,
        model: object.model
          ? { ...object.model, missing: true }
          : { fileName: object.name ?? 'Imported model', format: 'glb' as const, missing: true },
      }
    })
    camera.value = cloneCamera(sceneData.camera)
    lights.value = cloneLights(sceneData.lights)
    animations.value = sceneData.animations.map((animation) => ({ ...animation }))
    editorSettings.value = cloneEditorSettings(sceneData.editorSettings)
    selectedObjectId.value = null
    clearHistory()
  }

  return {
    objects,
    selectedObjectId,
    selectedObject,
    sceneId,
    sceneName,
    createdAt,
    camera,
    lights,
    animations,
    editorSettings,
    canUndo,
    canRedo,
    addObject,
    addImportedModel,
    replaceModelObject,
    removeObject,
    selectObject,
    updateObjectPosition,
    updateObjectRotation,
    updateObjectScale,
    updateObjectMaterial,
    updateAmbientLight,
    updateDirectionalLight,
    addPointLight,
    updatePointLight,
    removePointLight,
    addAnimation,
    updateAnimation,
    removeAnimation,
    startAnimation,
    stopAnimation,
    startAllAnimations,
    stopAllAnimations,
    applyAnimationValue,
    setTransformMode,
    setUniformScale,
    setTheme,
    setLanguage,
    beginHistoryBatch,
    endHistoryBatch,
    runWithoutHistory,
    undo,
    redo,
    clearHistory,
    clearScene,
    exportScene,
    importScene,
  }
})
