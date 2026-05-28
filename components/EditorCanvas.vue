<template>
  <div
    ref="containerRef"
    :class="$style.canvas"
    @mousedown="handleMouseDown"
    @click="handleCanvasClick"
    @dblclick="handleCanvasDoubleClick"
  ></div>
</template>

<script setup lang="ts">
import { ref, watch, onMounted, onUnmounted, nextTick } from 'vue'
import { useSceneStore } from '~/stores/scene'
import { useUiStore } from '~/stores/ui'
import { useThreeScene } from '~/composables/useThreeScene'

const containerRef = ref<HTMLElement | null>(null)
const sceneStore = useSceneStore()
const uiStore = useUiStore()

const threeSceneRef = useThreeScene(containerRef)
const threeSceneInitialized = ref(false)
const mouseDownPosition = ref<{ x: number; y: number } | null>(null)

onMounted(async () => {
  if (!process.client) return

  await nextTick()

  if (containerRef.value) {
    threeSceneRef.initialize()
    threeSceneInitialized.value = true

    await nextTick()
    sceneStore.objects.forEach((obj) => {
      threeSceneRef.addObjectToScene(obj)
    })
    threeSceneRef.setTheme(sceneStore.editorSettings.theme)
    threeSceneRef.setTransformMode(sceneStore.editorSettings.transformMode)
    threeSceneRef.setUniformScale(sceneStore.editorSettings.uniformScale)
    threeSceneRef.updateLights(sceneStore.lights)
    threeSceneRef.setAnimations(sceneStore.animations)
    threeSceneRef.attachTransformControls(sceneStore.selectedObjectId)
    threeSceneRef.onTransformChange(({ id, position, rotation, scale }) => {
      sceneStore.updateObjectPosition(id, position)
      sceneStore.updateObjectRotation(id, rotation)
      sceneStore.updateObjectScale(id, scale)
    })
    threeSceneRef.onTransformDragChange((isDragging) => {
      if (isDragging) {
        sceneStore.beginHistoryBatch()
      } else {
        sceneStore.endHistoryBatch()
      }
    })
    threeSceneRef.onAnimationComplete((animationIds) => {
      sceneStore.runWithoutHistory(() => {
        animationIds.forEach((animationId) => {
          const animation = sceneStore.animations.find((item) => item.id === animationId)
          if (animation) {
            sceneStore.applyAnimationValue(
              animation.objectId,
              animation.property,
              animation.axis,
              animation.to
            )
          }
          sceneStore.stopAnimation(animationId)
        })
      })
    })
  }
})

onUnmounted(() => {
  if (threeSceneInitialized.value) {
    threeSceneRef.onTransformChange(null)
    threeSceneRef.onTransformDragChange(null)
    threeSceneRef.onAnimationComplete(null)
    threeSceneRef.cleanup()
  }
})

watch(
  () => sceneStore.objects.map((o) => o.id).join(','),
  () => {
    if (!threeSceneInitialized.value) return
    syncObjects()
  },
  { immediate: false }
)

watch(
  () => sceneStore.objects.length,
  () => {
    if (!threeSceneInitialized.value) return
    syncObjects()
  },
  { immediate: false }
)

watch(
  () =>
    sceneStore.objects
      .filter((object) => object.type === 'model')
      .map((object) => [
        object.id,
        object.model?.fileName ?? '',
        object.model?.format ?? '',
        object.model?.missing ? 'missing' : 'ready',
        object.threeObject ? 'runtime' : 'no-runtime',
      ].join(':'))
      .join('|'),
  () => {
    if (!threeSceneInitialized.value) return

    sceneStore.objects.forEach((obj) => {
      if (obj.type === 'model' && threeSceneRef.objectMap.value.has(obj.id)) {
        threeSceneRef.replaceObjectInScene(obj)
      }
    })

    threeSceneRef.highlightObject(sceneStore.selectedObjectId)
    threeSceneRef.attachTransformControls(sceneStore.selectedObjectId)
  },
  { immediate: false }
)

function syncObjects() {
  if (!threeSceneInitialized.value) return

  const objectMap = threeSceneRef.objectMap
  const sceneObjectIds = new Set(Array.from(objectMap.value.keys()))
  const storeObjectIds = new Set(sceneStore.objects.map((o) => o.id))

  sceneObjectIds.forEach((id) => {
    if (!storeObjectIds.has(id)) {
      threeSceneRef.removeObjectFromScene(id)
    }
  })

  sceneStore.objects.forEach((obj) => {
    if (!sceneObjectIds.has(obj.id)) {
      threeSceneRef.addObjectToScene(obj)
    }
  })

  threeSceneRef.attachTransformControls(sceneStore.selectedObjectId)
}

watch(
  () =>
    sceneStore.objects.map((o) => ({
      id: o.id,
      position: o.position,
      rotation: o.rotation,
      scale: o.scale,
    })),
  () => {
    if (!threeSceneInitialized.value) return
    sceneStore.objects.forEach((obj) => {
      threeSceneRef.updateObjectTransform(obj.id, obj)
    })
  },
  { deep: true }
)

watch(
  () => sceneStore.selectedObjectId,
  (selectedId) => {
    if (!threeSceneInitialized.value) return
    threeSceneRef.highlightObject(selectedId)
    threeSceneRef.attachTransformControls(selectedId)
  }
)

watch(
  () => sceneStore.editorSettings.transformMode,
  (mode) => {
    if (!threeSceneInitialized.value) return
    threeSceneRef.setTransformMode(mode)
  }
)

watch(
  () => sceneStore.editorSettings.uniformScale,
  (enabled) => {
    if (!threeSceneInitialized.value) return
    threeSceneRef.setUniformScale(enabled)
  }
)

watch(
  () => sceneStore.editorSettings.theme,
  (theme) => {
    if (!threeSceneInitialized.value) return
    threeSceneRef.setTheme(theme)
  }
)

watch(
  () => sceneStore.objects.map((o) => ({ id: o.id, material: o.material })),
  (materials) => {
    if (!threeSceneInitialized.value) return
    materials.forEach(({ id, material }) => {
      threeSceneRef.updateObjectMaterial(id, material)
    })
  },
  { deep: true }
)

watch(
  () => sceneStore.lights,
  (lights) => {
    if (!threeSceneInitialized.value) return
    threeSceneRef.updateLights(lights)
  },
  { deep: true }
)

watch(
  () => sceneStore.animations,
  (animations) => {
    if (!threeSceneInitialized.value) return
    threeSceneRef.setAnimations(animations)
  },
  { deep: true }
)

function handleMouseDown(event: MouseEvent) {
  if (!threeSceneInitialized.value) return
  mouseDownPosition.value = { x: event.clientX, y: event.clientY }
}

function handleCanvasClick(event: MouseEvent) {
  if (!threeSceneInitialized.value) return
  if (threeSceneRef.consumeTransformClickSuppression()) return

  if (mouseDownPosition.value) {
    const dx = Math.abs(event.clientX - mouseDownPosition.value.x)
    const dy = Math.abs(event.clientY - mouseDownPosition.value.y)
    mouseDownPosition.value = null
    if (dx > 5 || dy > 5) {
      return
    }
  }

  const intersected = threeSceneRef.getIntersectedObject(event)

  if (intersected && intersected.userData.sceneObjectId) {
    sceneStore.selectObject(intersected.userData.sceneObjectId)
    uiStore.openPendingObjectPanel()
  } else {
    sceneStore.selectObject(null)
    uiStore.closeTransformPanel()
  }
}

function handleCanvasDoubleClick(event: MouseEvent) {
  if (!threeSceneInitialized.value) return

  const intersected = threeSceneRef.getIntersectedObject(event)

  if (intersected && intersected.userData.sceneObjectId) {
    sceneStore.selectObject(intersected.userData.sceneObjectId)
    uiStore.openPanel('transform')
  }
}
</script>

<style module>
.canvas {
  position: absolute;
  top: 0;
  left: 0;
  right: 0;
  bottom: 0;
  overflow: hidden;
  background: var(--scene-bg);
  width: 100%;
  height: 100%;
}

.canvas canvas {
  display: block;
  width: 100% !important;
  height: 100% !important;
}
</style>
