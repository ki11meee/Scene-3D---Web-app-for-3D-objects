<template>
  <div ref="containerRef" :class="$style.viewer"></div>
</template>

<script setup lang="ts">
import { ref, onMounted, nextTick } from 'vue'
import * as THREE from 'three'
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js'
import type { SceneData } from '~/types/scene'

const route = useRoute()
const containerRef = ref<HTMLElement | null>(null)

let scene: THREE.Scene | null = null
let camera: THREE.PerspectiveCamera | null = null
let renderer: THREE.WebGLRenderer | null = null
let controls: OrbitControls | null = null
let animationFrameId: number | null = null

function createGeometry(type: SceneData['objects'][0]['type']): THREE.BufferGeometry {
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
    default:
      return new THREE.BoxGeometry(1, 1, 1)
  }
}

function createMaterial(materialConfig: SceneData['objects'][0]['material']): THREE.Material {
  const color = new THREE.Color(materialConfig.color)

  switch (materialConfig.type) {
    case 'basic':
      return new THREE.MeshBasicMaterial({ color })
    case 'standard':
      return new THREE.MeshStandardMaterial({
        color,
        metalness: materialConfig.metalness ?? 0.5,
        roughness: materialConfig.roughness ?? 0.5,
      })
    case 'phong':
      return new THREE.MeshPhongMaterial({
        color,
        emissive: materialConfig.emissive ? new THREE.Color(materialConfig.emissive) : undefined,
        emissiveIntensity: materialConfig.emissiveIntensity ?? 0,
      })
    case 'physical':
      return new THREE.MeshPhysicalMaterial({
        color,
        metalness: materialConfig.metalness ?? 0.5,
        roughness: materialConfig.roughness ?? 0.5,
      })
    default:
      return new THREE.MeshStandardMaterial({ color })
  }
}

async function initScene(sceneData: SceneData) {
  if (!containerRef.value || !process.client) {
    console.error('Container ref is null or not in client')
    return
  }

  await nextTick()
  
  console.log('Initializing scene with data:', sceneData)

  // Scene
  scene = new THREE.Scene()
  scene.background = new THREE.Color(0x1a1a1a)

  // Camera
  const width = containerRef.value.clientWidth || window.innerWidth
  const height = containerRef.value.clientHeight || window.innerHeight
  const aspect = width / height || 1

  camera = new THREE.PerspectiveCamera(75, aspect, 0.1, 1000)
  camera.position.set(
    sceneData.camera?.position?.x ?? 0,
    sceneData.camera?.position?.y ?? 2,
    sceneData.camera?.position?.z ?? 5
  )
  
  const target = sceneData.camera?.target ?? { x: 0, y: 0, z: 0 }
  camera.lookAt(target.x, target.y, target.z)

  // Renderer
  renderer = new THREE.WebGLRenderer({ antialias: true })
  renderer.setSize(width, height)
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2))
  renderer.shadowMap.enabled = true
  renderer.shadowMap.type = THREE.PCFSoftShadowMap
  containerRef.value.appendChild(renderer.domElement)
  
  console.log('Renderer created and added to DOM')

  // OrbitControls для навигации
  controls = new OrbitControls(camera, renderer.domElement)
  controls.enableDamping = true
  controls.dampingFactor = 0.05
  controls.enableZoom = true
  controls.enablePan = true
  controls.target.set(target.x, target.y, target.z)
  controls.update()

  // Lights
  const ambientLightConfig = sceneData.ambientLight ?? { color: '#ffffff', intensity: 0.5 }
  const ambientLight = new THREE.AmbientLight(
    new THREE.Color(ambientLightConfig.color),
    ambientLightConfig.intensity
  )
  scene.add(ambientLight)

  // Directional lights
  if (sceneData.directionalLights && sceneData.directionalLights.length > 0) {
    sceneData.directionalLights.forEach((lightData) => {
      const light = new THREE.DirectionalLight(new THREE.Color(lightData.color), lightData.intensity)
      light.position.set(lightData.position.x, lightData.position.y, lightData.position.z)
      light.castShadow = true
      scene.add(light)
    })
  } else {
    // Добавляем свет по умолчанию
    const directionalLight = new THREE.DirectionalLight(0xffffff, 0.8)
    directionalLight.position.set(5, 10, 5)
    directionalLight.castShadow = true
    scene.add(directionalLight)
  }

  // Objects
  if (sceneData.objects && sceneData.objects.length > 0) {
    console.log(`Adding ${sceneData.objects.length} objects to scene`)
    sceneData.objects.forEach((objData) => {
      const geometry = createGeometry(objData.type)
      const material = createMaterial(objData.material)
      const mesh = new THREE.Mesh(geometry, material)

      mesh.position.set(
        objData.position?.x ?? 0,
        objData.position?.y ?? 0,
        objData.position?.z ?? 0
      )
      mesh.rotation.set(
        objData.rotation?.x ?? 0,
        objData.rotation?.y ?? 0,
        objData.rotation?.z ?? 0
      )
      mesh.scale.set(
        objData.scale?.x ?? 1,
        objData.scale?.y ?? 1,
        objData.scale?.z ?? 1
      )
      mesh.castShadow = true
      mesh.receiveShadow = true

      scene.add(mesh)
    })
  } else {
    console.warn('No objects in scene data')
  }

  // Handle resize
  const handleResize = () => {
    if (!containerRef.value || !camera || !renderer) return
    const width = containerRef.value.clientWidth || window.innerWidth
    const height = containerRef.value.clientHeight || window.innerHeight
    if (width > 0 && height > 0) {
      camera.aspect = width / height
      camera.updateProjectionMatrix()
      renderer.setSize(width, height)
    }
  }
  window.addEventListener('resize', handleResize)

  // Animation loop
  function animate() {
    if (animationFrameId !== null) {
      cancelAnimationFrame(animationFrameId)
    }
    const loop = () => {
      if (controls) {
        controls.update()
      }
      if (scene && camera && renderer) {
        renderer.render(scene, camera)
      }
      animationFrameId = requestAnimationFrame(loop)
    }
    loop()
  }
  animate()
  
  console.log('Scene initialization complete')
}

onMounted(async () => {
  if (!process.client) return

  await nextTick()

  // Загружаем сцену из sessionStorage, затем из localStorage, затем из URL параметра
  const sceneId = route.query.id as string
  console.log('Export page mounted, sceneId:', sceneId)
  
  let sceneData: SceneData | null = null

  // Сначала пробуем sessionStorage (работает если открыто в той же вкладке)
  if (sceneId) {
    const sceneDataStr = sessionStorage.getItem(`scene_${sceneId}`)
    if (sceneDataStr) {
      try {
        sceneData = JSON.parse(sceneDataStr) as SceneData
        console.log('Loaded scene from sessionStorage')
      } catch (error) {
        console.error('Ошибка парсинга сцены из sessionStorage:', error)
      }
    }
  }

  // Если не найдено, пробуем localStorage (работает для всех вкладок того же origin)
  if (!sceneData) {
    const fallbackScene = localStorage.getItem('scene')
    if (fallbackScene) {
      try {
        sceneData = JSON.parse(fallbackScene) as SceneData
        console.log('Loaded scene from localStorage')
      } catch (error) {
        console.error('Ошибка парсинга сцены из localStorage:', error)
      }
    }
  }

  // Если всё ещё не найдено, пробуем загрузить через API (если будет реализовано)
  if (!sceneData && sceneId) {
    try {
      const response = await $fetch(`/api/scenes/${sceneId}`).catch(() => null)
      if (response && (response as any).scene) {
        sceneData = (response as any).scene as SceneData
        console.log('Loaded scene from API')
      }
    } catch (error) {
      console.error('Ошибка загрузки сцены через API:', error)
    }
  }

  if (sceneData) {
    await initScene(sceneData)
  } else {
    console.error('Сцена не найдена. Убедитесь, что вы экспортировали сцену в редакторе.')
    // Показываем сообщение пользователю
    if (containerRef.value) {
      containerRef.value.innerHTML = '<div style="display: flex; align-items: center; justify-content: center; height: 100%; color: #888; font-size: 18px;">Сцена не найдена. Пожалуйста, экспортируйте сцену в редакторе.</div>'
    }
  }
})
</script>

<style module>
.viewer {
  width: 100vw;
  height: 100vh;
  margin: 0;
  padding: 0;
  overflow: hidden;
  background: #1a1a1a;
}
</style>
