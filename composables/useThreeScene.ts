import { ref, markRaw, shallowRef, type Ref } from 'vue'
import * as THREE from 'three'
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js'
import { TransformControls } from 'three/examples/jsm/controls/TransformControls.js'
import {
  createMaterial,
  createMaterialSignature,
  disposeMaterial,
} from '~/services/three/materialHelpers'
import {
  createAmbientLight,
  createDirectionalLight,
  createPointLight,
  updateAmbientLight,
  updateDirectionalLight,
  updatePointLight,
} from '~/services/three/lightHelpers'
import {
  AnimationManager,
  type AnimationRuntimeUpdate,
} from '~/services/three/AnimationManager'
import type {
  AnimationConfig,
  EditorTheme,
  PrimitiveType,
  SceneLightsConfig,
  SceneObject,
  TransformMode,
  Vector3,
} from '~/types/scene'

interface TransformChangePayload {
  id: string
  position: Vector3
  rotation: Vector3
  scale: Vector3
}

type TransformChangeHandler = (payload: TransformChangePayload) => void
type TransformDragHandler = (isDragging: boolean) => void
type AnimationUpdateHandler = (payload: AnimationRuntimeUpdate) => void
type AnimationCompleteHandler = (animationIds: string[]) => void

interface ThreeThemeColors {
  background: number
  gridCenter: number
  grid: number
  axisX: number
  axisY: number
  axisZ: number
  axisOpacity: number
}

const THREE_THEME_COLORS: Record<EditorTheme, ThreeThemeColors> = {
  dark: {
    background: 0x1a1a1a,
    gridCenter: 0x444444,
    grid: 0x222222,
    axisX: 0x4ade80,
    axisY: 0xf87171,
    axisZ: 0x60a5fa,
    axisOpacity: 0.6,
  },
  light: {
    background: 0xd2dbe4,
    gridCenter: 0x8f9ead,
    grid: 0xb8c4d0,
    axisX: 0x15803d,
    axisY: 0xb91c1c,
    axisZ: 0x2f5fa8,
    axisOpacity: 0.8,
  },
}

const toRadians = THREE.MathUtils.degToRad
const toDegrees = THREE.MathUtils.radToDeg

function disposeObject3D(object: THREE.Object3D) {
  object.traverse((child) => {
    const mesh = child as THREE.Mesh
    if (mesh.geometry) {
      mesh.geometry.dispose()
    }
    if (Array.isArray(mesh.material)) {
      mesh.material.forEach((material) => disposeMaterial(material))
    } else if (mesh.material) {
      disposeMaterial(mesh.material)
    }
  })
}

function cloneMaterial(material: THREE.Material): THREE.Material {
  const clonedMaterial = material.clone()
  const materialWithMap = clonedMaterial as THREE.Material & { map?: THREE.Texture | null }

  if (materialWithMap.map) {
    materialWithMap.map = materialWithMap.map.clone()
    materialWithMap.map.needsUpdate = true
  }

  return clonedMaterial
}

function cloneMaterialList(material: THREE.Material | THREE.Material[]) {
  return Array.isArray(material)
    ? material.map((item) => cloneMaterial(item))
    : cloneMaterial(material)
}

function cloneObject3D(source: THREE.Object3D) {
  const clone = markRaw(source.clone(true))
  const sourceMeshes: THREE.Mesh[] = []
  const cloneMeshes: THREE.Mesh[] = []

  source.traverse((child) => {
    if (child instanceof THREE.Mesh) {
      sourceMeshes.push(child)
    }
  })

  clone.traverse((child) => {
    if (child instanceof THREE.Mesh) {
      cloneMeshes.push(child)
    }
  })

  cloneMeshes.forEach((mesh, index) => {
    const sourceMesh = sourceMeshes[index]
    if (!sourceMesh) return

    mesh.geometry = sourceMesh.geometry.clone()
    mesh.material = cloneMaterialList(sourceMesh.material)
  })

  return clone
}

function createMissingModelPlaceholder(fileName: string) {
  const root = markRaw(new THREE.Group())
  const geometry = new THREE.BoxGeometry(1, 1, 1)
  const material = new THREE.MeshStandardMaterial({
    color: 0x475569,
    roughness: 0.75,
    metalness: 0.05,
    transparent: true,
    opacity: 0.85,
  })
  const box = markRaw(new THREE.Mesh(geometry, material))
  const edges = markRaw(
    new THREE.LineSegments(
      new THREE.EdgesGeometry(geometry),
      new THREE.LineBasicMaterial({ color: 0xf97316 })
    )
  )
  const label = createPlaceholderLabel(fileName)

  box.castShadow = true
  box.receiveShadow = true
  label.position.set(0, 0.8, 0)
  root.name = fileName
  root.add(box)
  root.add(edges)
  root.add(label)

  return root
}

function createPlaceholderLabel(fileName: string) {
  const canvas = document.createElement('canvas')
  const width = 512
  const height = 160
  canvas.width = width
  canvas.height = height

  const context = canvas.getContext('2d')
  if (context) {
    context.fillStyle = 'rgba(15, 23, 42, 0.88)'
    context.fillRect(0, 0, width, height)
    context.strokeStyle = '#f97316'
    context.lineWidth = 6
    context.strokeRect(3, 3, width - 6, height - 6)
    context.fillStyle = '#ffffff'
    context.font = '700 30px Arial, sans-serif'
    context.textAlign = 'center'
    context.textBaseline = 'middle'
    context.fillText('Model missing', width / 2, 58)
    context.font = '22px Arial, sans-serif'
    context.fillText(truncateLabel(fileName), width / 2, 105)
  }

  const texture = new THREE.CanvasTexture(canvas)
  texture.colorSpace = THREE.SRGBColorSpace

  const material = new THREE.SpriteMaterial({
    map: texture,
    transparent: true,
    depthTest: false,
  })
  const sprite = markRaw(new THREE.Sprite(material))
  sprite.scale.set(2.2, 0.7, 1)
  sprite.renderOrder = 10

  return sprite
}

function truncateLabel(value: string) {
  return value.length > 32 ? `${value.slice(0, 29)}...` : value
}

export function useThreeScene(containerRef: Ref<HTMLElement | null>) {
  const scene = shallowRef<THREE.Scene | null>(null)
  const camera = shallowRef<THREE.PerspectiveCamera | null>(null)
  const renderer = shallowRef<THREE.WebGLRenderer | null>(null)
  const raycaster = shallowRef<THREE.Raycaster | null>(null)
  const mouse = shallowRef<THREE.Vector2 | null>(null)
  const controls = shallowRef<OrbitControls | null>(null)
  const transformControls = shallowRef<TransformControls | null>(null)
  const objectMap = ref<Map<string, THREE.Object3D>>(new Map())
  const animationFrameId = ref<number | null>(null)
  const isInitialized = ref(false)
  const isTransformDragging = ref(false)
  const suppressNextClick = ref(false)
  const transformMode = ref<TransformMode>('translate')
  const uniformScale = ref(false)
  const editorTheme = ref<EditorTheme>('dark')
  const transformChangeHandler = ref<TransformChangeHandler | null>(null)
  const transformDragHandler = ref<TransformDragHandler | null>(null)
  const transformStartScale = shallowRef<THREE.Vector3 | null>(null)
  const selectionBox = shallowRef<THREE.BoxHelper | null>(null)
  const gridHelper = shallowRef<THREE.GridHelper | null>(null)
  const axisMaterials = shallowRef<{
    x: THREE.LineBasicMaterial | null
    y: THREE.LineBasicMaterial | null
    z: THREE.LineBasicMaterial | null
  }>({ x: null, y: null, z: null })
  const ambientLight = shallowRef<THREE.AmbientLight | null>(null)
  const directionalLights = ref<Map<string, THREE.DirectionalLight>>(new Map())
  const pointLights = ref<Map<string, THREE.PointLight>>(new Map())
  const materialSignatures = ref<Map<string, string>>(new Map())
  const animationManager = markRaw(new AnimationManager())
  const animationUpdateHandler = ref<AnimationUpdateHandler | null>(null)
  const animationCompleteHandler = ref<AnimationCompleteHandler | null>(null)

  function initScene() {
    if (isInitialized.value) {
      console.log('Scene already initialized, skipping initScene')
      return
    }
    if (!containerRef.value) {
      console.error('Container ref is null, cannot initialize scene')
      return
    }
    if (!process.client) {
      console.error('Not in client environment, cannot initialize scene')
      return
    }

    const renderWidth = containerRef.value.clientWidth || window.innerWidth
    const renderHeight = containerRef.value.clientHeight || window.innerHeight || 600
    const aspect = renderWidth / renderHeight

    scene.value = markRaw(new THREE.Scene())
    scene.value.background = new THREE.Color(getThemeColors().background)

    camera.value = markRaw(new THREE.PerspectiveCamera(75, aspect, 0.1, 1000))
    camera.value.position.set(0, 2, 5)
    camera.value.lookAt(0, 0, 0)

    renderer.value = markRaw(new THREE.WebGLRenderer({ antialias: true, alpha: false }))
    renderer.value.setSize(renderWidth, renderHeight)
    renderer.value.shadowMap.enabled = true
    renderer.value.shadowMap.type = THREE.PCFSoftShadowMap
    renderer.value.setPixelRatio(Math.min(window.devicePixelRatio, 2))
    containerRef.value.appendChild(renderer.value.domElement)

    raycaster.value = markRaw(new THREE.Raycaster())
    mouse.value = markRaw(new THREE.Vector2())

    controls.value = markRaw(new OrbitControls(camera.value, renderer.value.domElement))
    controls.value.enableDamping = true
    controls.value.dampingFactor = 0.05
    controls.value.enableZoom = true
    controls.value.enablePan = true
    controls.value.target.set(0, 0, 0)
    controls.value.update()

    transformControls.value = markRaw(
      new TransformControls(camera.value, renderer.value.domElement)
    )
    transformControls.value.setMode(transformMode.value)
    transformControls.value.addEventListener('dragging-changed', (event) => {
      const dragging = Boolean(event.value)
      isTransformDragging.value = dragging

      if (controls.value) {
        controls.value.enabled = !dragging
      }

      transformDragHandler.value?.(dragging)

      if (dragging) {
        transformStartScale.value = transformControls.value?.object?.scale.clone() ?? null
      } else {
        transformStartScale.value = null
        suppressNextClick.value = true
      }
    })
    transformControls.value.addEventListener('objectChange', handleTransformObjectChange)
    scene.value.add(transformControls.value)

    gridHelper.value = createThemedGridHelper()
    scene.value.add(gridHelper.value)

    const axesMaterialX = markRaw(
      new THREE.LineBasicMaterial({
        color: getThemeColors().axisX,
        transparent: true,
        opacity: getThemeColors().axisOpacity,
        depthTest: false,
        depthWrite: false,
      })
    )
    const axesMaterialY = markRaw(
      new THREE.LineBasicMaterial({
        color: getThemeColors().axisY,
        transparent: true,
        opacity: getThemeColors().axisOpacity,
        depthTest: false,
        depthWrite: false,
      })
    )
    const axesMaterialZ = markRaw(
      new THREE.LineBasicMaterial({
        color: getThemeColors().axisZ,
        transparent: true,
        opacity: getThemeColors().axisOpacity,
        depthTest: false,
        depthWrite: false,
      })
    )
    axisMaterials.value = { x: axesMaterialX, y: axesMaterialY, z: axesMaterialZ }

    const offsetY = 0.01
    scene.value.add(
      markRaw(
        new THREE.Line(
          new THREE.BufferGeometry().setFromPoints([
            new THREE.Vector3(0, offsetY, 0),
            new THREE.Vector3(5, offsetY, 0),
          ]),
          axesMaterialX
        )
      )
    )
    scene.value.add(
      markRaw(
        new THREE.Line(
          new THREE.BufferGeometry().setFromPoints([
            new THREE.Vector3(0, 0, 0),
            new THREE.Vector3(0, 5, 0),
          ]),
          axesMaterialY
        )
      )
    )
    scene.value.add(
      markRaw(
        new THREE.Line(
          new THREE.BufferGeometry().setFromPoints([
            new THREE.Vector3(0, offsetY, 0),
            new THREE.Vector3(0, offsetY, 5),
          ]),
          axesMaterialZ
        )
      )
    )

    isInitialized.value = true
    console.log('Three.js scene initialized')
  }

  function handleResize() {
    if (!containerRef.value || !camera.value || !renderer.value) return
    const width = containerRef.value.clientWidth || window.innerWidth
    const height = containerRef.value.clientHeight || window.innerHeight
    if (width > 0 && height > 0) {
      camera.value.aspect = width / height
      camera.value.updateProjectionMatrix()
      renderer.value.setSize(width, height)
    }
  }

  function getThemeColors(theme: EditorTheme = editorTheme.value) {
    return THREE_THEME_COLORS[theme]
  }

  function createThemedGridHelper() {
    const colors = getThemeColors()
    return markRaw(new THREE.GridHelper(20, 20, colors.gridCenter, colors.grid))
  }

  function disposeGridHelper(helper: THREE.GridHelper) {
    helper.geometry.dispose()
    const materials = Array.isArray(helper.material) ? helper.material : [helper.material]
    materials.forEach((material) => material.dispose())
  }

  function setTheme(theme: EditorTheme) {
    editorTheme.value = theme
    const colors = getThemeColors(theme)

    if (scene.value) {
      scene.value.background = new THREE.Color(colors.background)

      if (gridHelper.value) {
        scene.value.remove(gridHelper.value)
        disposeGridHelper(gridHelper.value)
      }

      gridHelper.value = createThemedGridHelper()
      scene.value.add(gridHelper.value)
    }

    if (axisMaterials.value.x && axisMaterials.value.y && axisMaterials.value.z) {
      axisMaterials.value.x.color.setHex(colors.axisX)
      axisMaterials.value.y.color.setHex(colors.axisY)
      axisMaterials.value.z.color.setHex(colors.axisZ)
      axisMaterials.value.x.opacity = colors.axisOpacity
      axisMaterials.value.y.opacity = colors.axisOpacity
      axisMaterials.value.z.opacity = colors.axisOpacity
      axisMaterials.value.x.needsUpdate = true
      axisMaterials.value.y.needsUpdate = true
      axisMaterials.value.z.needsUpdate = true
    }
  }

  function createGeometry(type: PrimitiveType): THREE.BufferGeometry {
    switch (type) {
      case 'box':
        return new THREE.BoxGeometry(1, 1, 1)
      case 'sphere':
        return new THREE.SphereGeometry(1, 32, 32)
      case 'cylinder':
        return new THREE.CylinderGeometry(1, 1, 1, 32)
      case 'cone':
        return new THREE.ConeGeometry(1, 1, 32)
      case 'plane':
        return new THREE.PlaneGeometry(1, 1)
      case 'torus':
        return new THREE.TorusGeometry(1, 0.4, 16, 100)
      case 'pyramid':
        return new THREE.ConeGeometry(1, 1.2, 4)
      case 'hemisphere':
        return new THREE.SphereGeometry(1, 32, 16, 0, Math.PI * 2, 0, Math.PI / 2)
      default:
        return new THREE.BoxGeometry(1, 1, 1)
    }
  }

  function addObjectToScene(obj: SceneObject) {
    if (!scene.value) {
      console.warn('Scene not initialized, cannot add object', obj.type)
      return null
    }

    if (objectMap.value.has(obj.id)) {
      return objectMap.value.get(obj.id) || null
    }

    try {
      if (obj.type === 'model' && obj.threeObject) {
        const importedObject = cloneObject3D(obj.threeObject)

        applyTransformToObject(importedObject, obj)
        assignSceneObjectId(importedObject, obj.id)

        scene.value.add(importedObject)
        objectMap.value.set(obj.id, importedObject)
        return importedObject
      }

      if (obj.type === 'model') {
        const placeholder = markRaw(
          createMissingModelPlaceholder(obj.model?.fileName ?? obj.name ?? 'Imported model')
        )

        applyTransformToObject(placeholder, obj)
        assignSceneObjectId(placeholder, obj.id)

        scene.value.add(placeholder)
        objectMap.value.set(obj.id, placeholder)
        return placeholder
      }

      const geometry = createGeometry(obj.type)
      const material = createMaterial(obj.material)
      const mesh = markRaw(new THREE.Mesh(geometry, material))

      applyTransformToObject(mesh, obj)
      mesh.castShadow = true
      mesh.receiveShadow = true
      mesh.userData.sceneObjectId = obj.id

      scene.value.add(mesh)
      objectMap.value.set(obj.id, mesh)
      materialSignatures.value.set(obj.id, createMaterialSignature(obj.material))
      return mesh
    } catch (error) {
      console.error('Error adding object to scene:', error, obj)
      return null
    }
  }

  function assignSceneObjectId(object: THREE.Object3D, id: string) {
    object.userData.sceneObjectId = id
    object.traverse((child) => {
      child.userData.sceneObjectId = id
    })
  }

  function removeObjectFromScene(id: string) {
    const obj = objectMap.value.get(id)
    if (obj && scene.value) {
      if (transformControls.value?.object === obj) {
        transformControls.value.detach()
      }
      if (selectionBox.value?.userData.sceneObjectId === id) {
        scene.value.remove(selectionBox.value)
        selectionBox.value.dispose()
        selectionBox.value = null
      }
      scene.value.remove(obj)
      disposeObject3D(obj)
      objectMap.value.delete(id)
      materialSignatures.value.delete(id)
    }
  }

  function replaceObjectInScene(obj: SceneObject) {
    removeObjectFromScene(obj.id)
    return addObjectToScene(obj)
  }

  function applyTransformToObject(object: THREE.Object3D, obj: SceneObject) {
    object.position.set(obj.position.x, obj.position.y, obj.position.z)
    object.rotation.set(toRadians(obj.rotation.x), toRadians(obj.rotation.y), toRadians(obj.rotation.z))
    object.scale.set(obj.scale.x, obj.scale.y, obj.scale.z)
  }

  function updateObjectTransform(id: string, obj: SceneObject) {
    const mesh = objectMap.value.get(id)
    if (mesh) {
      applyTransformToObject(mesh, obj)
    }
  }

  function setTransformMode(mode: TransformMode) {
    transformMode.value = mode
    transformControls.value?.setMode(mode)
  }

  function setUniformScale(enabled: boolean) {
    uniformScale.value = enabled
  }

  function attachTransformControls(id: string | null) {
    if (!transformControls.value) return

    if (!id) {
      transformControls.value.detach()
      return
    }

    const object = objectMap.value.get(id)
    if (object) {
      transformControls.value.attach(object)
      transformControls.value.setMode(transformMode.value)
    } else {
      transformControls.value.detach()
    }
  }

  function onTransformChange(handler: TransformChangeHandler | null) {
    transformChangeHandler.value = handler
  }

  function onTransformDragChange(handler: TransformDragHandler | null) {
    transformDragHandler.value = handler
  }

  function setAnimations(animations: AnimationConfig[]) {
    animationManager.setAnimations(animations)
  }

  function onAnimationUpdate(handler: AnimationUpdateHandler | null) {
    animationUpdateHandler.value = handler
  }

  function onAnimationComplete(handler: AnimationCompleteHandler | null) {
    animationCompleteHandler.value = handler
  }

  function handleTransformObjectChange() {
    const object = transformControls.value?.object
    const id = object?.userData.sceneObjectId
    if (!object || typeof id !== 'string') return

    if (uniformScale.value && transformMode.value === 'scale') {
      applyUniformScale(object)
    }

    transformChangeHandler.value?.({
      id,
      position: {
        x: object.position.x,
        y: object.position.y,
        z: object.position.z,
      },
      rotation: {
        x: toDegrees(object.rotation.x),
        y: toDegrees(object.rotation.y),
        z: toDegrees(object.rotation.z),
      },
      scale: {
        x: object.scale.x,
        y: object.scale.y,
        z: object.scale.z,
      },
    })
  }

  function applyUniformScale(object: THREE.Object3D) {
    const startScale = transformStartScale.value
    if (!startScale) {
      const value = object.scale.x
      object.scale.set(value, value, value)
      return
    }

    const ratios = [
      startScale.x !== 0 ? object.scale.x / startScale.x : 1,
      startScale.y !== 0 ? object.scale.y / startScale.y : 1,
      startScale.z !== 0 ? object.scale.z / startScale.z : 1,
    ]
    const dominantRatio = ratios.reduce((current, next) =>
      Math.abs(next - 1) > Math.abs(current - 1) ? next : current
    )
    const value = Math.max(0.01, startScale.x * dominantRatio)
    object.scale.set(value, value, value)
  }

  function consumeTransformClickSuppression() {
    const shouldSuppress = suppressNextClick.value
    suppressNextClick.value = false
    return shouldSuppress
  }

  function highlightObject(id: string | null) {
    if (!scene.value) return

    if (selectionBox.value) {
      scene.value.remove(selectionBox.value)
      selectionBox.value.dispose()
      selectionBox.value = null
    }

    if (id) {
      const object = objectMap.value.get(id)
      if (object) {
        const box = markRaw(new THREE.BoxHelper(object, 0x60a5fa))
        box.userData.sceneObjectId = id
        selectionBox.value = box
        scene.value.add(box)
      }
    }
  }

  function updateObjectMaterial(id: string, materialConfig: SceneObject['material']) {
    const mesh = objectMap.value.get(id) as THREE.Mesh | undefined
    if (mesh) {
      if (!(mesh instanceof THREE.Mesh)) {
        return
      }

      const nextSignature = createMaterialSignature(materialConfig)
      if (materialSignatures.value.get(id) === nextSignature) {
        return
      }

      const oldMaterial = mesh.material
      mesh.material = createMaterial(materialConfig)
      materialSignatures.value.set(id, nextSignature)

      if (Array.isArray(oldMaterial)) {
        oldMaterial.forEach((material) => disposeMaterial(material))
      } else {
        disposeMaterial(oldMaterial)
      }
    }
  }

  function updateLights(lightsConfig: SceneLightsConfig) {
    if (!scene.value) return

    syncAmbientLight(lightsConfig)
    syncDirectionalLights(lightsConfig)
    syncPointLights(lightsConfig)
  }

  function syncAmbientLight(lightsConfig: SceneLightsConfig) {
    if (!scene.value) return

    if (!ambientLight.value) {
      ambientLight.value = markRaw(createAmbientLight(lightsConfig.ambient))
      scene.value.add(ambientLight.value)
      return
    }

    updateAmbientLight(ambientLight.value, lightsConfig.ambient)
  }

  function syncDirectionalLights(lightsConfig: SceneLightsConfig) {
    if (!scene.value) return

    const nextIds = new Set(lightsConfig.directional.map((light) => light.id))
    directionalLights.value.forEach((light, id) => {
      if (!nextIds.has(id)) {
        scene.value?.remove(light)
        directionalLights.value.delete(id)
      }
    })

    lightsConfig.directional.forEach((lightConfig) => {
      let light = directionalLights.value.get(lightConfig.id)

      if (!light) {
        light = markRaw(createDirectionalLight(lightConfig))
        directionalLights.value.set(lightConfig.id, light)
        scene.value?.add(light)
      }

      updateDirectionalLight(light, lightConfig)
    })
  }

  function syncPointLights(lightsConfig: SceneLightsConfig) {
    if (!scene.value) return

    const nextIds = new Set(lightsConfig.point.map((light) => light.id))
    pointLights.value.forEach((light, id) => {
      if (!nextIds.has(id)) {
        scene.value?.remove(light)
        pointLights.value.delete(id)
      }
    })

    lightsConfig.point.forEach((lightConfig) => {
      let light = pointLights.value.get(lightConfig.id)

      if (!light) {
        light = markRaw(createPointLight(lightConfig))
        pointLights.value.set(lightConfig.id, light)
        scene.value?.add(light)
      }

      updatePointLight(light, lightConfig)
    })
  }

  function render() {
    if (!scene.value || !camera.value || !renderer.value) {
      return
    }
    controls.value?.update()
    renderer.value.render(scene.value, camera.value)
  }

  function updateAnimations(timestamp: number) {
    const { updates, completedAnimationIds } = animationManager.tick(timestamp)

    updates.forEach((update) => {
      applyAnimationUpdateToObject(update)
      animationUpdateHandler.value?.(update)
    })

    if (completedAnimationIds.length > 0) {
      animationCompleteHandler.value?.(completedAnimationIds)
    }
  }

  function applyAnimationUpdateToObject(update: AnimationRuntimeUpdate) {
    const object = objectMap.value.get(update.objectId)
    if (!object) return

    if (update.property === 'position') {
      object.position[update.axis] = update.value
      return
    }

    if (update.property === 'rotation') {
      object.rotation[update.axis] = toRadians(update.value)
      return
    }

    object.scale[update.axis] = Math.max(0.01, update.value)
  }

  function animate() {
    if (animationFrameId.value !== null) {
      cancelAnimationFrame(animationFrameId.value)
      animationFrameId.value = null
    }
    const loop = (timestamp: number) => {
      if (scene.value && camera.value && renderer.value) {
        updateAnimations(timestamp)
        selectionBox.value?.update()
        render()
      }
      animationFrameId.value = requestAnimationFrame(loop)
    }
    animationFrameId.value = requestAnimationFrame(loop)
  }

  function getIntersectedObject(event: MouseEvent): THREE.Object3D | null {
    if (!raycaster.value || !mouse.value || !camera.value || !scene.value || !renderer.value) {
      return null
    }

    const rect = renderer.value.domElement.getBoundingClientRect()
    mouse.value.x = ((event.clientX - rect.left) / rect.width) * 2 - 1
    mouse.value.y = -((event.clientY - rect.top) / rect.height) * 2 + 1

    raycaster.value.setFromCamera(mouse.value, camera.value)

    const selectableObjects = Array.from(objectMap.value.values())
    const intersects = raycaster.value.intersectObjects(selectableObjects, true)
    return intersects.length > 0 ? intersects[0].object : null
  }

  function cleanup() {
    if (animationFrameId.value !== null) {
      cancelAnimationFrame(animationFrameId.value)
    }
    if (process.client) {
      window.removeEventListener('resize', handleResize)
    }
    if (transformControls.value) {
      transformControls.value.removeEventListener('objectChange', handleTransformObjectChange)
      transformControls.value.dispose()
      transformControls.value = null
    }
    if (selectionBox.value && scene.value) {
      scene.value.remove(selectionBox.value)
      selectionBox.value.dispose()
      selectionBox.value = null
    }
    if (gridHelper.value && scene.value) {
      scene.value.remove(gridHelper.value)
      disposeGridHelper(gridHelper.value)
      gridHelper.value = null
    }
    axisMaterials.value.x?.dispose()
    axisMaterials.value.y?.dispose()
    axisMaterials.value.z?.dispose()
    axisMaterials.value = { x: null, y: null, z: null }
    if (controls.value) {
      controls.value.dispose()
      controls.value = null
    }
    if (renderer.value && containerRef.value && renderer.value.domElement.parentNode) {
      containerRef.value.removeChild(renderer.value.domElement)
    }
    objectMap.value.forEach((obj) => {
      disposeObject3D(obj)
    })
    objectMap.value.clear()
    materialSignatures.value.clear()
    animationManager.reset()
    animationUpdateHandler.value = null
    animationCompleteHandler.value = null
    ambientLight.value = null
    directionalLights.value.clear()
    pointLights.value.clear()
    isInitialized.value = false
  }

  function initialize() {
    if (isInitialized.value) {
      console.warn('Scene already initialized')
      return
    }

    if (!process.client) {
      console.warn('Not in client environment')
      return
    }

    initScene()

    if (!isInitialized.value) {
      console.error('Scene initialization failed')
      return
    }

    window.addEventListener('resize', handleResize)
    animate()
  }

  return {
    scene,
    camera,
    renderer,
    objectMap,
    isTransformDragging,
    initialize,
    cleanup,
    addObjectToScene,
    replaceObjectInScene,
    removeObjectFromScene,
    updateObjectTransform,
    updateObjectMaterial,
    updateLights,
    render,
    getIntersectedObject,
    highlightObject,
    attachTransformControls,
    setTransformMode,
    setUniformScale,
    setTheme,
    onTransformChange,
    onTransformDragChange,
    setAnimations,
    onAnimationUpdate,
    onAnimationComplete,
    consumeTransformClickSuppression,
  }
}
