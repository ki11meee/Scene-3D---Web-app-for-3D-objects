import { v4 as uuidv4 } from 'uuid'
import {
  S3D_FORMAT_VERSION,
  type AnimationConfig,
  type CameraConfig,
  type DirectionalLightConfig,
  type EditorSettings,
  type MaterialConfig,
  type SceneData,
  type SceneLightsConfig,
  type SceneObject,
  type SerializedSceneObject,
  type TextureConfig,
  type Vector3,
} from '~/types/scene'

interface SceneStateSnapshot {
  id?: string
  name: string
  objects: SceneObject[]
  camera: CameraConfig
  lights: SceneLightsConfig
  animations: AnimationConfig[]
  editorSettings: EditorSettings
  createdAt?: string
}

const DEFAULT_VECTOR: Vector3 = { x: 0, y: 0, z: 0 }
const DEFAULT_DIRECTIONAL_LIGHT: DirectionalLightConfig = {
  id: 'default-directional-light',
  position: { x: 5, y: 10, z: 5 },
  color: '#ffffff',
  intensity: 0.8,
  shadows: true,
}

export const DEFAULT_CAMERA: CameraConfig = {
  position: { x: 0, y: 2, z: 5 },
  target: { x: 0, y: 0, z: 0 },
  fov: 75,
  near: 0.1,
  far: 1000,
}

export const DEFAULT_LIGHTS: SceneLightsConfig = {
  ambient: {
    color: '#ffffff',
    intensity: 0.5,
  },
  directional: [{ ...DEFAULT_DIRECTIONAL_LIGHT, position: { ...DEFAULT_DIRECTIONAL_LIGHT.position } }],
  point: [],
}

export const DEFAULT_EDITOR_SETTINGS: EditorSettings = {
  theme: 'dark',
  language: 'ru',
  showGrid: true,
  showAxes: true,
  snapToGrid: false,
  gridStep: 1,
  transformMode: 'translate',
  uniformScale: false,
}

function isRecord(value: unknown): value is Record<string, any> {
  return typeof value === 'object' && value !== null
}

function normalizeVector(value: unknown, fallback: Vector3 = DEFAULT_VECTOR): Vector3 {
  if (!isRecord(value)) return { ...fallback }

  return {
    x: Number.isFinite(Number(value.x)) ? Number(value.x) : fallback.x,
    y: Number.isFinite(Number(value.y)) ? Number(value.y) : fallback.y,
    z: Number.isFinite(Number(value.z)) ? Number(value.z) : fallback.z,
  }
}

function normalizeNumber(value: unknown, fallback: number): number {
  return Number.isFinite(Number(value)) ? Number(value) : fallback
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value))
}

function normalizeTexture(value: unknown): TextureConfig | null {
  if (!isRecord(value) || typeof value.src !== 'string' || !value.src) return null

  return {
    src: value.src,
    fileName: typeof value.fileName === 'string' ? value.fileName : undefined,
    repeatU: clamp(normalizeNumber(value.repeatU, 1), 0.1, 100),
    repeatV: clamp(normalizeNumber(value.repeatV, 1), 0.1, 100),
    offsetU: clamp(normalizeNumber(value.offsetU, 0), -1, 1),
    offsetV: clamp(normalizeNumber(value.offsetV, 0), -1, 1),
  }
}

function normalizeMaterial(value: unknown): MaterialConfig {
  const material = isRecord(value) ? value : {}

  return {
    type: ['basic', 'standard', 'phong', 'physical'].includes(material.type)
      ? material.type
      : 'standard',
    color: typeof material.color === 'string' ? material.color : '#ffffff',
    metalness: clamp(normalizeNumber(material.metalness, 0.5), 0, 1),
    roughness: clamp(normalizeNumber(material.roughness, 0.5), 0, 1),
    opacity: clamp(normalizeNumber(material.opacity, 1), 0, 1),
    emissive: typeof material.emissive === 'string' ? material.emissive : undefined,
    emissiveIntensity: clamp(normalizeNumber(material.emissiveIntensity, 0), 0, 1),
    texture: normalizeTexture(material.texture),
  }
}

function normalizeObject(value: unknown): SerializedSceneObject | null {
  if (!isRecord(value)) return null

  const type = [
    'box',
    'sphere',
    'cylinder',
    'cone',
    'plane',
    'torus',
    'pyramid',
    'hemisphere',
    'model',
  ].includes(value.type)
    ? value.type
    : 'box'
  const model = isRecord(value.model)
    ? {
        fileName: typeof value.model.fileName === 'string' ? value.model.fileName : 'Imported model',
        format: value.model.format === 'gltf' ? 'gltf' as const : 'glb' as const,
        missing: Boolean(value.model.missing),
      }
    : undefined
  const normalizedModel =
    type === 'model'
      ? model ?? { fileName: 'Imported model', format: 'glb' as const, missing: true }
      : undefined

  return {
    id: typeof value.id === 'string' ? value.id : uuidv4(),
    type,
    name: typeof value.name === 'string' ? value.name : normalizedModel?.fileName,
    position: normalizeVector(value.position),
    rotation: normalizeVector(value.rotation),
    scale: normalizeVector(value.scale, { x: 1, y: 1, z: 1 }),
    material: normalizeMaterial(value.material),
    model: normalizedModel,
  }
}

function normalizeDirectionalLight(value: unknown): DirectionalLightConfig | null {
  if (!isRecord(value)) return null

  return {
    id: typeof value.id === 'string' ? value.id : uuidv4(),
    position: normalizeVector(value.position, { x: 5, y: 10, z: 5 }),
    color: typeof value.color === 'string' ? value.color : '#ffffff',
    intensity: clamp(normalizeNumber(value.intensity, 0.8), 0, 2),
    shadows: typeof value.shadows === 'boolean' ? value.shadows : true,
  }
}

function normalizeCamera(value: unknown): CameraConfig {
  const camera = isRecord(value) ? value : {}

  return {
    position: normalizeVector(camera.position, DEFAULT_CAMERA.position),
    target: normalizeVector(camera.target, DEFAULT_CAMERA.target),
    fov: Number.isFinite(Number(camera.fov)) ? Number(camera.fov) : DEFAULT_CAMERA.fov,
    near: Number.isFinite(Number(camera.near)) ? Number(camera.near) : DEFAULT_CAMERA.near,
    far: Number.isFinite(Number(camera.far)) ? Number(camera.far) : DEFAULT_CAMERA.far,
  }
}

function normalizeLights(value: unknown, legacySource: Record<string, any>): SceneLightsConfig {
  const lights = isRecord(value) ? value : {}
  const legacyAmbient = isRecord(legacySource.ambientLight) ? legacySource.ambientLight : {}
  const ambient = isRecord(lights.ambient) ? lights.ambient : legacyAmbient

  const directionalSource = Array.isArray(lights.directional)
    ? lights.directional
    : Array.isArray(legacySource.directionalLights)
      ? legacySource.directionalLights
      : DEFAULT_LIGHTS.directional

  const pointSource = Array.isArray(lights.point) ? lights.point : []
  const directional = directionalSource
    .map((light) => normalizeDirectionalLight(light))
    .filter((light): light is DirectionalLightConfig => Boolean(light))

  return {
    ambient: {
      color: typeof ambient.color === 'string' ? ambient.color : DEFAULT_LIGHTS.ambient.color,
      intensity: clamp(normalizeNumber(ambient.intensity, DEFAULT_LIGHTS.ambient.intensity), 0, 2),
    },
    directional: directional.length > 0 ? directional : cloneDefaultDirectionalLights(),
    point: pointSource
      .filter(isRecord)
      .map((light) => ({
        id: typeof light.id === 'string' ? light.id : uuidv4(),
        position: normalizeVector(light.position),
        color: typeof light.color === 'string' ? light.color : '#ffffff',
        intensity: clamp(normalizeNumber(light.intensity, 1), 0, 5),
        distance: clamp(normalizeNumber(light.distance, 0), 0, 500),
        decay: clamp(normalizeNumber(light.decay, 1), 0, 2),
      })),
  }
}

function cloneDefaultDirectionalLights(): DirectionalLightConfig[] {
  return DEFAULT_LIGHTS.directional.map((light) => ({
    ...light,
    position: { ...light.position },
  }))
}

function normalizeAnimations(value: unknown): AnimationConfig[] {
  if (!Array.isArray(value)) return []

  return value.filter(isRecord).map((animation) => ({
    id: typeof animation.id === 'string' ? animation.id : uuidv4(),
    objectId: typeof animation.objectId === 'string' ? animation.objectId : '',
    property: ['position', 'rotation', 'scale'].includes(animation.property)
      ? animation.property
      : 'position',
    axis: ['x', 'y', 'z'].includes(animation.axis) ? animation.axis : 'x',
    from: Number.isFinite(Number(animation.from)) ? Number(animation.from) : 0,
    to: Number.isFinite(Number(animation.to)) ? Number(animation.to) : 0,
    duration: Number.isFinite(Number(animation.duration)) ? Number(animation.duration) : 1000,
    easing: ['linear', 'easeIn', 'easeOut', 'easeInOut'].includes(animation.easing)
      ? animation.easing
      : 'linear',
    loop: Boolean(animation.loop),
    enabled: typeof animation.enabled === 'boolean' ? animation.enabled : true,
  }))
}

function normalizeEditorSettings(value: unknown): EditorSettings {
  const settings = isRecord(value) ? value : {}

  return {
    theme: settings.theme === 'light' ? 'light' : DEFAULT_EDITOR_SETTINGS.theme,
    language: settings.language === 'en' ? 'en' : DEFAULT_EDITOR_SETTINGS.language,
    showGrid:
      typeof settings.showGrid === 'boolean' ? settings.showGrid : DEFAULT_EDITOR_SETTINGS.showGrid,
    showAxes:
      typeof settings.showAxes === 'boolean' ? settings.showAxes : DEFAULT_EDITOR_SETTINGS.showAxes,
    snapToGrid:
      typeof settings.snapToGrid === 'boolean'
        ? settings.snapToGrid
        : DEFAULT_EDITOR_SETTINGS.snapToGrid,
    gridStep: Number.isFinite(Number(settings.gridStep))
      ? Number(settings.gridStep)
      : DEFAULT_EDITOR_SETTINGS.gridStep,
    transformMode: ['translate', 'rotate', 'scale'].includes(settings.transformMode)
      ? settings.transformMode
      : DEFAULT_EDITOR_SETTINGS.transformMode,
    uniformScale:
      typeof settings.uniformScale === 'boolean'
        ? settings.uniformScale
        : DEFAULT_EDITOR_SETTINGS.uniformScale,
  }
}

function stripRuntimeObject(object: SceneObject): SerializedSceneObject {
  const { threeObject, ...serializableObject } = object

  if (serializableObject.type === 'model') {
    return {
      ...serializableObject,
      name: serializableObject.name ?? serializableObject.model?.fileName ?? 'Imported model',
      model: {
        fileName: serializableObject.model?.fileName ?? serializableObject.name ?? 'Imported model',
        format: serializableObject.model?.format ?? 'glb',
      },
    }
  }

  return serializableObject
}

export class SerializationManager {
  static createSceneData(snapshot: SceneStateSnapshot): SceneData {
    const now = new Date().toISOString()
    const createdAt = snapshot.createdAt ?? now
    const objects = snapshot.objects.map(stripRuntimeObject)

    return {
      id: snapshot.id ?? uuidv4(),
      name: snapshot.name,
      metadata: {
        projectName: snapshot.name,
        createdAt,
        updatedAt: now,
        formatVersion: S3D_FORMAT_VERSION,
      },
      objects,
      camera: snapshot.camera,
      lights: snapshot.lights,
      animations: snapshot.animations,
      editorSettings: snapshot.editorSettings,
      ambientLight: snapshot.lights.ambient,
      directionalLights: snapshot.lights.directional,
      createdAt,
      updatedAt: now,
    }
  }

  static normalizeSceneData(rawSceneData: unknown): SceneData {
    const source = isRecord(rawSceneData) ? rawSceneData : {}
    const name =
      typeof source.name === 'string'
        ? source.name
        : isRecord(source.metadata) && typeof source.metadata.projectName === 'string'
          ? source.metadata.projectName
          : 'New scene'

    const createdAt =
      typeof source.createdAt === 'string'
        ? source.createdAt
        : isRecord(source.metadata) && typeof source.metadata.createdAt === 'string'
          ? source.metadata.createdAt
          : new Date().toISOString()

    const updatedAt =
      typeof source.updatedAt === 'string'
        ? source.updatedAt
        : isRecord(source.metadata) && typeof source.metadata.updatedAt === 'string'
          ? source.metadata.updatedAt
          : new Date().toISOString()

    const lights = normalizeLights(source.lights, source)

    return {
      id: typeof source.id === 'string' ? source.id : uuidv4(),
      name,
      metadata: {
        projectName: name,
        createdAt,
        updatedAt,
        formatVersion:
          isRecord(source.metadata) && typeof source.metadata.formatVersion === 'string'
            ? source.metadata.formatVersion
            : S3D_FORMAT_VERSION,
      },
      objects: Array.isArray(source.objects)
        ? source.objects
            .map((object) => normalizeObject(object))
            .filter((object): object is SerializedSceneObject => Boolean(object))
        : [],
      camera: normalizeCamera(source.camera),
      lights,
      animations: normalizeAnimations(source.animations),
      editorSettings: normalizeEditorSettings(source.editorSettings),
      ambientLight: lights.ambient,
      directionalLights: lights.directional,
      createdAt,
      updatedAt,
    }
  }

  static serializeScene(sceneData: SceneData): string {
    return JSON.stringify(sceneData, null, 2)
  }

  static parseScene(serializedScene: string): SceneData {
    return SerializationManager.normalizeSceneData(JSON.parse(serializedScene))
  }

  static createStandaloneHtml(sceneData: SceneData): string {
    const normalizedScene = SerializationManager.normalizeSceneData(sceneData)
    const sceneName = normalizedScene.name || 'scene'
    const sceneDataBase64 = btoa(encodeURIComponent(JSON.stringify(normalizedScene)))

    return [
      '<!DOCTYPE html>',
      '<html lang="ru">',
      '<head>',
      '  <meta charset="UTF-8">',
      '  <meta name="viewport" content="width=device-width, initial-scale=1.0">',
      `  <title>${sceneName}</title>`,
      '  <style>',
      '    * { margin: 0; padding: 0; box-sizing: border-box; }',
      "    body { font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif; background: #1a1a1a; overflow: hidden; }",
      '    #container { width: 100vw; height: 100vh; position: relative; }',
      '  </style>',
      '</head>',
      '<body>',
      '  <div id="container"></div>',
      '  <' + 'script type="importmap">',
      '    { "imports": { "three": "https://cdn.jsdelivr.net/npm/three@0.161.0/build/three.module.js", "three/addons/": "https://cdn.jsdelivr.net/npm/three@0.161.0/examples/jsm/" } }',
      '  <' + '/script>',
      '  <' + 'script type="module">',
      "    import * as THREE from 'three'",
      "    import { OrbitControls } from 'three/addons/controls/OrbitControls.js'",
      '',
      "    const container = document.getElementById('container')",
      `    const sceneData = JSON.parse(decodeURIComponent(atob('${sceneDataBase64}')))`,
      '    const lights = sceneData.lights ?? { ambient: sceneData.ambientLight, directional: sceneData.directionalLights ?? [], point: [] }',
      '',
      '    const scene = new THREE.Scene()',
      '    scene.background = new THREE.Color(0x1a1a1a)',
      '',
      '    const cameraConfig = sceneData.camera ?? {}',
      '    const camera = new THREE.PerspectiveCamera(cameraConfig.fov ?? 75, window.innerWidth / window.innerHeight, cameraConfig.near ?? 0.1, cameraConfig.far ?? 1000)',
      '    camera.position.set(cameraConfig.position?.x ?? 0, cameraConfig.position?.y ?? 2, cameraConfig.position?.z ?? 5)',
      '    const target = cameraConfig.target ?? { x: 0, y: 0, z: 0 }',
      '    camera.lookAt(target.x, target.y, target.z)',
      '',
      '    const renderer = new THREE.WebGLRenderer({ antialias: true })',
      '    renderer.setSize(window.innerWidth, window.innerHeight)',
      '    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2))',
      '    renderer.shadowMap.enabled = true',
      '    renderer.shadowMap.type = THREE.PCFSoftShadowMap',
      '    container.appendChild(renderer.domElement)',
      '',
      '    const controls = new OrbitControls(camera, renderer.domElement)',
      '    controls.enableDamping = true',
      '    controls.dampingFactor = 0.05',
      '    controls.target.set(target.x, target.y, target.z)',
      '    controls.update()',
      '',
      '    function createGeometry(type) {',
      '      switch (type) {',
      "        case 'box': return new THREE.BoxGeometry(1, 1, 1)",
      "        case 'sphere': return new THREE.SphereGeometry(1, 32, 32)",
      "        case 'cylinder': return new THREE.CylinderGeometry(1, 1, 1, 32)",
      "        case 'cone': return new THREE.ConeGeometry(1, 1, 32)",
      "        case 'plane': return new THREE.PlaneGeometry(1, 1)",
      "        case 'torus': return new THREE.TorusGeometry(1, 0.4, 16, 100)",
      "        case 'pyramid': return new THREE.ConeGeometry(1, 1.2, 4)",
      "        case 'hemisphere': return new THREE.SphereGeometry(1, 32, 16, 0, Math.PI * 2, 0, Math.PI / 2)",
      '        default: return new THREE.BoxGeometry(1, 1, 1)',
      '      }',
      '    }',
      '',
      '    function createTexture(config) {',
      '      if (!config?.src) return undefined',
      '      const texture = new THREE.TextureLoader().load(config.src)',
      '      texture.wrapS = THREE.RepeatWrapping',
      '      texture.wrapT = THREE.RepeatWrapping',
      '      texture.repeat.set(config.repeatU ?? 1, config.repeatV ?? 1)',
      '      texture.offset.set(config.offsetU ?? 0, config.offsetV ?? 0)',
      '      texture.colorSpace = THREE.SRGBColorSpace',
      '      return texture',
      '    }',
      '',
      '    function createMaterial(config = {}) {',
      "      const color = new THREE.Color(config.color ?? '#ffffff')",
      "      const emissive = new THREE.Color(config.emissive ?? '#000000')",
      '      const opacity = config.opacity ?? 1',
      '      const commonParams = { color, map: createTexture(config.texture), opacity, transparent: opacity < 1, side: THREE.DoubleSide }',
      '      switch (config.type) {',
      "        case 'basic': return new THREE.MeshBasicMaterial(commonParams)",
      "        case 'phong': return new THREE.MeshPhongMaterial({ ...commonParams, emissive, emissiveIntensity: config.emissiveIntensity ?? 0 })",
      "        case 'physical': return new THREE.MeshPhysicalMaterial({ ...commonParams, metalness: config.metalness ?? 0.5, roughness: config.roughness ?? 0.5, emissive, emissiveIntensity: config.emissiveIntensity ?? 0 })",
      "        default: return new THREE.MeshStandardMaterial({ ...commonParams, metalness: config.metalness ?? 0.5, roughness: config.roughness ?? 0.5, emissive, emissiveIntensity: config.emissiveIntensity ?? 0 })",
      '      }',
      '    }',
      '',
      "    const ambientLightConfig = lights.ambient ?? { color: '#ffffff', intensity: 0.5 }",
      '    scene.add(new THREE.AmbientLight(new THREE.Color(ambientLightConfig.color), ambientLightConfig.intensity))',
      '',
      '    if (lights.directional && lights.directional.length > 0) {',
      '      lights.directional.forEach(lightData => {',
      '        const light = new THREE.DirectionalLight(new THREE.Color(lightData.color), lightData.intensity)',
      '        light.position.set(lightData.position.x, lightData.position.y, lightData.position.z)',
      '        light.castShadow = lightData.shadows ?? true',
      '        scene.add(light)',
      '      })',
      '    } else {',
      '      const dirLight = new THREE.DirectionalLight(0xffffff, 0.8)',
      '      dirLight.position.set(5, 10, 5)',
      '      dirLight.castShadow = true',
      '      scene.add(dirLight)',
      '    }',
      '',
      '    ;(lights.point ?? []).forEach(lightData => {',
      '      const light = new THREE.PointLight(new THREE.Color(lightData.color), lightData.intensity, lightData.distance, lightData.decay)',
      '      light.position.set(lightData.position.x, lightData.position.y, lightData.position.z)',
      '      scene.add(light)',
      '    })',
      '',
      '    ;(sceneData.objects ?? []).forEach(objData => {',
      '      const mesh = new THREE.Mesh(createGeometry(objData.type), createMaterial(objData.material))',
      '      mesh.position.set(objData.position?.x ?? 0, objData.position?.y ?? 0, objData.position?.z ?? 0)',
      '      mesh.rotation.set(THREE.MathUtils.degToRad(objData.rotation?.x ?? 0), THREE.MathUtils.degToRad(objData.rotation?.y ?? 0), THREE.MathUtils.degToRad(objData.rotation?.z ?? 0))',
      '      mesh.scale.set(objData.scale?.x ?? 1, objData.scale?.y ?? 1, objData.scale?.z ?? 1)',
      '      mesh.castShadow = true',
      '      mesh.receiveShadow = true',
      '      scene.add(mesh)',
      '    })',
      '',
      "    window.addEventListener('resize', () => {",
      '      camera.aspect = window.innerWidth / window.innerHeight',
      '      camera.updateProjectionMatrix()',
      '      renderer.setSize(window.innerWidth, window.innerHeight)',
      '    })',
      '',
      '    function animate() {',
      '      requestAnimationFrame(animate)',
      '      controls.update()',
      '      renderer.render(scene, camera)',
      '    }',
      '    animate()',
      '  <' + '/script>',
      '<' + '/body>',
      '<' + '/html>',
    ].join('\n')
  }

  static createEmbedInstructionHtml(fileName: string, language: 'ru' | 'en' = 'en'): string {
    const text =
      language === 'ru'
        ? {
            title: 'Инструкция для встраивания 3D-сцены',
            heading: '3D-сцена готова',
            fileReady: 'Файл',
            fileGenerated: 'создан. Разместите его рядом со страницей, на которую нужно встроить сцену.',
            copy: 'Копировать',
            copied: 'Скопировано',
          }
        : {
            title: '3D scene embed instructions',
            heading: '3D scene is ready',
            fileReady: 'File',
            fileGenerated: 'was generated. Put it next to the page where you want to embed the scene.',
            copy: 'Copy',
            copied: 'Copied',
          }
    const iframeCode = `<iframe src="${fileName}" style="width:100%;height:600px;border:none;"></iframe>`
    const escapedIframeCode = iframeCode.replace(/</g, '&lt;').replace(/>/g, '&gt;')
    const escapedIframeCodeForJS = iframeCode.replace(/`/g, '\\`').replace(/\$/g, '\\$')

    return [
      '<!DOCTYPE html>',
      `<html lang="${language}">`,
      '<head>',
      '  <meta charset="UTF-8">',
      '  <meta name="viewport" content="width=device-width, initial-scale=1.0">',
      `  <title>${text.title}</title>`,
      '  <style>',
      '    * { margin: 0; padding: 0; box-sizing: border-box; }',
      "    body { font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif; background: #f3f4f6; color: #222; padding: 40px 20px; min-height: 100vh; display: flex; align-items: center; justify-content: center; }",
      '    .container { background: #fff; border-radius: 8px; padding: 32px; max-width: 760px; box-shadow: 0 10px 40px rgba(0, 0, 0, 0.15); }',
      '    h1 { margin-bottom: 20px; font-size: 26px; }',
      '    p { margin-bottom: 16px; line-height: 1.5; }',
      '    .code-block { background: #1a1a1a; color: #4ade80; padding: 20px; border-radius: 8px; margin: 20px 0; font-family: Consolas, monospace; font-size: 14px; overflow-x: auto; position: relative; }',
      '    .copy-btn { position: absolute; top: 10px; right: 10px; background: #2563eb; color: white; border: 0; padding: 8px 14px; border-radius: 6px; cursor: pointer; }',
      '  </style>',
      '</head>',
      '<body>',
      '  <div class="container">',
      `    <h1>${text.heading}</h1>`,
      `    <p>${text.fileReady} <strong>${fileName}</strong> ${text.fileGenerated}</p>`,
      '    <div class="code-block" id="codeBlock">',
      `      ${escapedIframeCode}`,
      `      <button class="copy-btn" onclick="copyCode(event)">${text.copy}</button>`,
      '    </div>',
      '  </div>',
      '  <' + 'script>',
      '    function copyCode(event) {',
      `      const code = \`${escapedIframeCodeForJS}\``,
      '      navigator.clipboard.writeText(code).then(() => {',
      `        event.target.textContent = "${text.copied}"`,
      '      })',
      '    }',
      '  <' + '/script>',
      '<' + '/body>',
      '<' + '/html>',
    ].join('\n')
  }
}
