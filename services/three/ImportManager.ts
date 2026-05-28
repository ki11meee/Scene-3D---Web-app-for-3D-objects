import { markRaw } from 'vue'
import * as THREE from 'three'
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js'

export interface ImportedModelResult {
  object: THREE.Object3D
  fileName: string
  format: 'gltf' | 'glb'
}

const gltfLoader = new GLTFLoader()
const MIN_IMPORTED_MODEL_SIZE = 1
const MAX_IMPORTED_MODEL_SIZE = 5
const TARGET_IMPORTED_MODEL_SIZE = 2.5

export class ImportManager {
  static async importGltfOrGlb(file: File): Promise<ImportedModelResult> {
    const format = getModelFormat(file)
    const arrayBuffer = await file.arrayBuffer()
    const gltf = await gltfLoader.parseAsync(arrayBuffer, '')
    const object = normalizeImportedObject(gltf.scene || new THREE.Group(), file.name)

    return {
      object,
      fileName: file.name,
      format,
    }
  }
}

function getModelFormat(file: File): 'gltf' | 'glb' {
  const extension = file.name.split('.').pop()?.toLowerCase()

  if (extension === 'gltf' || extension === 'glb') {
    return extension
  }

  throw new Error('Unsupported model format')
}

function prepareImportedObject(object: THREE.Object3D) {
  object.traverse((child) => {
    child.castShadow = true
    child.receiveShadow = true
  })
}

function normalizeImportedObject(source: THREE.Object3D, fileName: string) {
  const pivot = markRaw(new THREE.Group())
  pivot.name = fileName

  prepareImportedObject(source)
  source.updateMatrixWorld(true)

  const box = new THREE.Box3().setFromObject(source)
  if (box.isEmpty()) {
    pivot.add(markRaw(source))
    return pivot
  }

  const center = box.getCenter(new THREE.Vector3())
  const size = box.getSize(new THREE.Vector3())
  const maxDimension = Math.max(size.x, size.y, size.z)
  const scaleFactor = getNormalizeScaleFactor(maxDimension)
  const content = markRaw(new THREE.Group())

  source.position.sub(center)
  content.name = `${fileName}-content`
  content.scale.setScalar(scaleFactor)
  content.add(markRaw(source))
  pivot.add(content)

  return pivot
}

function getNormalizeScaleFactor(maxDimension: number) {
  if (!Number.isFinite(maxDimension) || maxDimension <= 0) {
    return 1
  }

  if (maxDimension < MIN_IMPORTED_MODEL_SIZE || maxDimension > MAX_IMPORTED_MODEL_SIZE) {
    return TARGET_IMPORTED_MODEL_SIZE / maxDimension
  }

  return 1
}
