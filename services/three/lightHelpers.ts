import * as THREE from 'three'
import type { AmbientLightConfig, DirectionalLightConfig, PointLightConfig } from '~/types/scene'

export function createAmbientLight(config: AmbientLightConfig): THREE.AmbientLight {
  return new THREE.AmbientLight(new THREE.Color(config.color), config.intensity)
}

export function updateAmbientLight(light: THREE.AmbientLight, config: AmbientLightConfig) {
  light.color.set(config.color)
  light.intensity = config.intensity
}

export function createDirectionalLight(config: DirectionalLightConfig): THREE.DirectionalLight {
  const light = new THREE.DirectionalLight(config.color, config.intensity)
  updateDirectionalLight(light, config)
  return light
}

export function updateDirectionalLight(
  light: THREE.DirectionalLight,
  config: DirectionalLightConfig
) {
  light.color.set(config.color)
  light.intensity = config.intensity
  light.position.set(config.position.x, config.position.y, config.position.z)
  light.castShadow = config.shadows
}

export function createPointLight(config: PointLightConfig): THREE.PointLight {
  const light = new THREE.PointLight(config.color, config.intensity, config.distance, config.decay)
  updatePointLight(light, config)
  return light
}

export function updatePointLight(light: THREE.PointLight, config: PointLightConfig) {
  light.color.set(config.color)
  light.intensity = config.intensity
  light.distance = config.distance
  light.decay = config.decay
  light.position.set(config.position.x, config.position.y, config.position.z)
}
