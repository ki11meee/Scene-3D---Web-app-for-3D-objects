import type {
  AnimationConfig,
  AnimationEasing,
  AnimationProperty,
  VectorAxis,
} from '~/types/scene'

interface AnimationRuntimeState {
  startedAt: number
  signature: string
}

export interface AnimationRuntimeUpdate {
  animationId: string
  objectId: string
  property: AnimationProperty
  axis: VectorAxis
  value: number
}

export interface AnimationRuntimeTickResult {
  updates: AnimationRuntimeUpdate[]
  completedAnimationIds: string[]
}

export class AnimationManager {
  private animations = new Map<string, AnimationConfig>()
  private runtimeState = new Map<string, AnimationRuntimeState>()

  setAnimations(animations: AnimationConfig[]) {
    const nextAnimationIds = new Set(animations.map((animation) => animation.id))

    this.animations.forEach((_, animationId) => {
      if (!nextAnimationIds.has(animationId)) {
        this.animations.delete(animationId)
        this.runtimeState.delete(animationId)
      }
    })

    animations.forEach((animation) => {
      const signature = this.createAnimationSignature(animation)
      const previousState = this.runtimeState.get(animation.id)

      this.animations.set(animation.id, { ...animation })

      if (!animation.enabled) {
        this.runtimeState.delete(animation.id)
        return
      }

      if (previousState && previousState.signature !== signature) {
        this.runtimeState.delete(animation.id)
      }
    })
  }

  tick(timestamp: number): AnimationRuntimeTickResult {
    const updates: AnimationRuntimeUpdate[] = []
    const completedAnimationIds: string[] = []

    this.animations.forEach((animation) => {
      if (!animation.enabled) return

      const duration = Math.max(1, animation.duration)
      const signature = this.createAnimationSignature(animation)
      let state = this.runtimeState.get(animation.id)

      if (!state) {
        state = { startedAt: timestamp, signature }
        this.runtimeState.set(animation.id, state)
      }

      const elapsed = Math.max(0, timestamp - state.startedAt)
      const rawProgress = elapsed / duration
      const progress = animation.loop ? rawProgress % 1 : Math.min(rawProgress, 1)
      const easedProgress = ease(progress, animation.easing)
      const value = animation.from + (animation.to - animation.from) * easedProgress

      updates.push({
        animationId: animation.id,
        objectId: animation.objectId,
        property: animation.property,
        axis: animation.axis,
        value,
      })

      if (!animation.loop && rawProgress >= 1) {
        completedAnimationIds.push(animation.id)
        this.runtimeState.delete(animation.id)
        this.animations.set(animation.id, { ...animation, enabled: false })
      }
    })

    return { updates, completedAnimationIds }
  }

  reset() {
    this.animations.clear()
    this.runtimeState.clear()
  }

  private createAnimationSignature(animation: AnimationConfig) {
    return JSON.stringify({
      objectId: animation.objectId,
      property: animation.property,
      axis: animation.axis,
      from: animation.from,
      to: animation.to,
      duration: animation.duration,
      easing: animation.easing,
      loop: animation.loop,
      enabled: animation.enabled,
    })
  }
}

function ease(progress: number, easing: AnimationEasing) {
  switch (easing) {
    case 'easeIn':
      return progress * progress
    case 'easeOut':
      return 1 - Math.pow(1 - progress, 2)
    case 'easeInOut':
      return progress < 0.5
        ? 2 * progress * progress
        : 1 - Math.pow(-2 * progress + 2, 2) / 2
    case 'linear':
    default:
      return progress
  }
}
