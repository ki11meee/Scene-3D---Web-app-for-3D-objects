import * as THREE from 'three'
import { GLTFExporter } from 'three/examples/jsm/exporters/GLTFExporter.js'
import { createMaterial } from '~/services/three/materialHelpers'
import type { PrimitiveType, SceneObject } from '~/types/scene'

export type GLTFExportFormat = 'gltf' | 'glb'

interface GLTFExportSnapshot {
  name: string
  objects: SceneObject[]
}

const exporter = new GLTFExporter()

export class GLTFExportManager {
  static async exportScene(sceneData: GLTFExportSnapshot, format: GLTFExportFormat): Promise<Blob> {
    const exportScene = new THREE.Scene()
    exportScene.name = sceneData.name || 'Scene'

    try {
      sceneData.objects.forEach((object) => {
        const exportObject = createExportObject(object)
        if (exportObject) {
          exportScene.add(exportObject)
        }
      })

      const result = await parseScene(exportScene, format)

      if (format === 'glb') {
        return new Blob([result as ArrayBuffer], { type: 'model/gltf-binary' })
      }

      return new Blob([JSON.stringify(result, null, 2)], {
        type: 'model/gltf+json',
      })
    } finally {
      disposeExportScene(exportScene)
    }
  }
}

function parseScene(scene: THREE.Scene, format: GLTFExportFormat) {
  return new Promise<ArrayBuffer | Record<string, unknown>>((resolve, reject) => {
    exporter.parse(
      scene,
      (result) => resolve(result as ArrayBuffer | Record<string, unknown>),
      (error) => reject(error),
      {
        binary: format === 'glb',
        trs: true,
        onlyVisible: true,
      }
    )
  })
}

function createExportObject(object: SceneObject) {
  const exportObject =
    object.type === 'model'
      ? createModelExportObject(object)
      : createPrimitiveExportObject(object.type, object)

  if (!exportObject) return null

  exportObject.name = object.name || object.model?.fileName || object.type
  exportObject.position.set(object.position.x, object.position.y, object.position.z)
  exportObject.rotation.set(
    THREE.MathUtils.degToRad(object.rotation.x),
    THREE.MathUtils.degToRad(object.rotation.y),
    THREE.MathUtils.degToRad(object.rotation.z)
  )
  exportObject.scale.set(object.scale.x, object.scale.y, object.scale.z)
  exportObject.updateMatrixWorld(true)

  return exportObject
}

function createPrimitiveExportObject(type: PrimitiveType, object: SceneObject) {
  const geometry = createGeometry(type)
  const material = createMaterial(object.material)
  const mesh = new THREE.Mesh(geometry, material)

  mesh.castShadow = true
  mesh.receiveShadow = true

  return mesh
}

function createModelExportObject(object: SceneObject) {
  if (!object.threeObject || object.model?.missing) {
    return createMissingModelPlaceholder(object)
  }

  return cloneObject3D(object.threeObject)
}

function createMissingModelPlaceholder(object: SceneObject) {
  const geometry = new THREE.BoxGeometry(1, 1, 1)
  const material = new THREE.MeshStandardMaterial({
    color: 0x475569,
    roughness: 0.75,
    metalness: 0.05,
    transparent: true,
    opacity: 0.65,
  })
  const placeholder = new THREE.Mesh(geometry, material)
  placeholder.name = `${object.model?.fileName ?? 'model'} missing`

  return placeholder
}

function cloneObject3D(source: THREE.Object3D) {
  const clone = source.clone(true)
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

function cloneMaterialList(material: THREE.Material | THREE.Material[]) {
  return Array.isArray(material)
    ? material.map((item) => cloneMaterial(item))
    : cloneMaterial(material)
}

function cloneMaterial(material: THREE.Material) {
  const clonedMaterial = material.clone()
  const materialWithMap = clonedMaterial as THREE.Material & { map?: THREE.Texture | null }

  if (materialWithMap.map) {
    materialWithMap.map = materialWithMap.map.clone()
    materialWithMap.map.needsUpdate = true
  }

  return clonedMaterial
}

function createGeometry(type: PrimitiveType) {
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

function disposeExportScene(scene: THREE.Scene) {
  scene.traverse((child) => {
    if (child instanceof THREE.Mesh) {
      child.geometry.dispose()
      disposeMaterialList(child.material)
    }
  })

  scene.clear()
}

function disposeMaterialList(material: THREE.Material | THREE.Material[]) {
  if (Array.isArray(material)) {
    material.forEach(disposeMaterial)
    return
  }

  disposeMaterial(material)
}

function disposeMaterial(material: THREE.Material) {
  const materialWithTextures = material as THREE.Material & {
    map?: THREE.Texture | null
    emissiveMap?: THREE.Texture | null
    normalMap?: THREE.Texture | null
    roughnessMap?: THREE.Texture | null
    metalnessMap?: THREE.Texture | null
    alphaMap?: THREE.Texture | null
    aoMap?: THREE.Texture | null
  }
  const textures = [
    materialWithTextures.map,
    materialWithTextures.emissiveMap,
    materialWithTextures.normalMap,
    materialWithTextures.roughnessMap,
    materialWithTextures.metalnessMap,
    materialWithTextures.alphaMap,
    materialWithTextures.aoMap,
  ]

  textures.forEach((texture) => texture?.dispose())
  material.dispose()
}
