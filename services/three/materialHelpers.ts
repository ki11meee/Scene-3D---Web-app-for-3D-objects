import * as THREE from 'three'
import type { MaterialConfig, TextureConfig } from '~/types/scene'

type MaterialWithMap = THREE.Material & { map?: THREE.Texture | null }

export function disposeMaterial(material: THREE.Material) {
  const materialWithMap = material as MaterialWithMap
  if (materialWithMap.map) {
    materialWithMap.map.dispose()
  }
  material.dispose()
}

export function applyTexture(config?: TextureConfig | null): THREE.Texture | undefined {
  if (!config?.src) return undefined

  const texture = new THREE.TextureLoader().load(config.src)
  texture.wrapS = THREE.RepeatWrapping
  texture.wrapT = THREE.RepeatWrapping
  texture.repeat.set(config.repeatU, config.repeatV)
  texture.offset.set(config.offsetU, config.offsetV)
  texture.colorSpace = THREE.SRGBColorSpace
  texture.needsUpdate = true

  return texture
}

export function createMaterial(config: MaterialConfig): THREE.Material {
  const color = new THREE.Color(config.color)
  const emissive = new THREE.Color(config.emissive ?? '#000000')
  const opacity = config.opacity ?? 1
  const commonParams = {
    color,
    map: applyTexture(config.texture),
    opacity,
    transparent: opacity < 1,
    side: THREE.DoubleSide,
  }

  switch (config.type) {
    case 'basic':
      return new THREE.MeshBasicMaterial(commonParams)
    case 'standard':
      return new THREE.MeshStandardMaterial({
        ...commonParams,
        metalness: config.metalness ?? 0.5,
        roughness: config.roughness ?? 0.5,
        emissive,
        emissiveIntensity: config.emissiveIntensity ?? 0,
      })
    case 'phong':
      return new THREE.MeshPhongMaterial({
        ...commonParams,
        emissive,
        emissiveIntensity: config.emissiveIntensity ?? 0,
      })
    case 'physical':
      return new THREE.MeshPhysicalMaterial({
        ...commonParams,
        metalness: config.metalness ?? 0.5,
        roughness: config.roughness ?? 0.5,
        emissive,
        emissiveIntensity: config.emissiveIntensity ?? 0,
      })
    default:
      return new THREE.MeshStandardMaterial(commonParams)
  }
}

export function createMaterialSignature(materialConfig: MaterialConfig) {
  return JSON.stringify({
    type: materialConfig.type,
    color: materialConfig.color,
    metalness: materialConfig.metalness ?? null,
    roughness: materialConfig.roughness ?? null,
    opacity: materialConfig.opacity ?? null,
    emissive: materialConfig.emissive ?? null,
    emissiveIntensity: materialConfig.emissiveIntensity ?? null,
    texture: materialConfig.texture
      ? {
          src: materialConfig.texture.src,
          repeatU: materialConfig.texture.repeatU,
          repeatV: materialConfig.texture.repeatV,
          offsetU: materialConfig.texture.offsetU,
          offsetV: materialConfig.texture.offsetV,
        }
      : null,
  })
}
