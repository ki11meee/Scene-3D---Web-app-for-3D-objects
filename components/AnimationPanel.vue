<template>
  <section :class="$style.section">
    <div :class="$style.header">
      <h3 :class="$style.sectionTitle">{{ $t('animations.title') }}</h3>
      <button :class="$style.smallButton" type="button" @click="addAnimation">
        {{ $t('animations.add') }}
      </button>
    </div>

    <p v-if="objectAnimations.length === 0" :class="$style.empty">
      {{ $t('animations.empty') }}
    </p>

    <div
      v-for="animation in objectAnimations"
      :key="animation.id"
      :class="$style.animationItem"
    >
      <div :class="$style.rowBetween">
        <div :class="$style.titleStack">
          <span :class="$style.animationName">
            {{ animation.property }}.{{ animation.axis }}
          </span>
          <span :class="[$style.status, animation.enabled ? $style.playing : $style.stopped]">
            {{ animation.enabled ? $t('animations.playing') : $t('animations.stopped') }}
          </span>
        </div>
        <button
          :class="$style.iconButton"
          type="button"
          :aria-label="$t('common.delete')"
          @click="sceneStore.removeAnimation(animation.id)"
        >
          x
        </button>
      </div>

      <div :class="$style.gridTwo">
        <div :class="$style.inputGroup">
          <label :class="$style.label">{{ $t('animations.property') }}</label>
          <select
            :class="$style.select"
            :value="animation.property"
            @change="updateProperty(animation.id, $event)"
          >
            <option value="position">{{ $t('animationProperties.position') }}</option>
            <option value="rotation">{{ $t('animationProperties.rotation') }}</option>
            <option value="scale">{{ $t('animationProperties.scale') }}</option>
          </select>
        </div>

        <div :class="$style.inputGroup">
          <label :class="$style.label">{{ $t('animations.axis') }}</label>
          <select
            :class="$style.select"
            :value="animation.axis"
            @change="updateAxis(animation.id, $event)"
          >
            <option value="x">X</option>
            <option value="y">Y</option>
            <option value="z">Z</option>
          </select>
        </div>
      </div>

      <div :class="$style.gridTwo">
        <div :class="$style.inputGroup">
          <label :class="$style.label">{{ $t('animations.from') }}</label>
          <input
            :class="$style.input"
            type="number"
            step="0.1"
            :value="animation.from"
            @input="updateNumber(animation.id, 'from', $event)"
          />
        </div>

        <div :class="$style.inputGroup">
          <label :class="$style.label">{{ $t('animations.to') }}</label>
          <input
            :class="$style.input"
            type="number"
            step="0.1"
            :value="animation.to"
            @input="updateNumber(animation.id, 'to', $event)"
          />
        </div>
      </div>

      <div :class="$style.inputGroup">
        <label :class="$style.label">{{ $t('animations.duration') }}</label>
        <input
          :class="$style.input"
          type="number"
          min="100"
          max="60000"
          step="100"
          :value="animation.duration"
          @input="updateDuration(animation.id, $event)"
        />
      </div>

      <div :class="$style.inputGroup">
        <label :class="$style.label">{{ $t('animations.easing') }}</label>
        <select
          :class="$style.select"
          :value="animation.easing"
          @change="updateEasing(animation.id, $event)"
        >
          <option value="linear">{{ $t('animations.linear') }}</option>
          <option value="easeIn">{{ $t('animations.easeIn') }}</option>
          <option value="easeOut">{{ $t('animations.easeOut') }}</option>
          <option value="easeInOut">{{ $t('animations.easeInOut') }}</option>
        </select>
      </div>

      <div :class="$style.flags">
        <label :class="$style.checkboxLabel">
          <input
            type="checkbox"
            :checked="animation.loop"
            @change="updateBoolean(animation.id, 'loop', $event)"
          />
          {{ $t('animations.loop') }}
        </label>

        <label :class="$style.checkboxLabel">
          <input
            type="checkbox"
            :checked="animation.enabled"
            @change="updateEnabled(animation.id, $event)"
          />
          {{ $t('common.enabled') }}
        </label>
      </div>

      <div :class="$style.actions">
        <button
          :class="$style.secondaryButton"
          type="button"
          @click="sceneStore.startAnimation(animation.id)"
        >
          {{ $t('common.start') }}
        </button>
        <button
          :class="$style.secondaryButton"
          type="button"
          @click="sceneStore.stopAnimation(animation.id)"
        >
          {{ $t('common.stop') }}
        </button>
        <button
          :class="$style.secondaryButton"
          type="button"
          @click="resetAnimation(animation)"
        >
          {{ $t('animations.reset') }}
        </button>
      </div>
    </div>
  </section>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import { useSceneStore } from '~/stores/scene'
import type {
  AnimationConfig,
  AnimationEasing,
  AnimationProperty,
  VectorAxis,
} from '~/types/scene'

type NumericAnimationProperty = 'from' | 'to'

const props = defineProps<{
  objectId: string
}>()

const sceneStore = useSceneStore()

const selectedObject = computed(() => {
  return sceneStore.objects.find((object) => object.id === props.objectId) ?? null
})

const objectAnimations = computed(() => {
  return sceneStore.animations.filter((animation) => animation.objectId === props.objectId)
})

function addAnimation() {
  const axis: VectorAxis = 'x'
  const property: AnimationProperty = 'position'
  const from = selectedObject.value?.[property][axis] ?? 0

  sceneStore.addAnimation({
    objectId: props.objectId,
    property,
    axis,
    from,
    to: from + 1,
    duration: 1000,
    easing: 'linear',
    loop: false,
    enabled: false,
  })
}

function updateProperty(id: string, event: Event) {
  const property = (event.target as HTMLSelectElement).value as AnimationProperty
  const animation = findAnimation(id)
  const axis = animation?.axis ?? 'x'
  const from = selectedObject.value?.[property][axis] ?? animation?.from ?? 0

  sceneStore.updateAnimation(id, {
    property,
    from,
    to: property === 'scale' ? Math.max(0.01, from + 1) : from + 1,
  })
}

function updateAxis(id: string, event: Event) {
  const axis = (event.target as HTMLSelectElement).value as VectorAxis
  const animation = findAnimation(id)
  const property = animation?.property ?? 'position'
  const from = selectedObject.value?.[property][axis] ?? animation?.from ?? 0

  sceneStore.updateAnimation(id, {
    axis,
    from,
    to: property === 'scale' ? Math.max(0.01, from + 1) : from + 1,
  })
}

function updateNumber(id: string, property: NumericAnimationProperty, event: Event) {
  const value = readNumber(event, 0)
  sceneStore.updateAnimation(id, { [property]: value } as Partial<AnimationConfig>)
}

function updateDuration(id: string, event: Event) {
  sceneStore.updateAnimation(id, {
    duration: clamp(readNumber(event, 1000), 100, 60000),
  })
}

function updateEasing(id: string, event: Event) {
  sceneStore.updateAnimation(id, {
    easing: (event.target as HTMLSelectElement).value as AnimationEasing,
  })
}

function updateBoolean(id: string, property: 'loop', event: Event) {
  sceneStore.updateAnimation(id, {
    [property]: (event.target as HTMLInputElement).checked,
  } as Pick<AnimationConfig, 'loop'>)
}

function updateEnabled(id: string, event: Event) {
  if ((event.target as HTMLInputElement).checked) {
    sceneStore.startAnimation(id)
    return
  }

  sceneStore.stopAnimation(id)
}

function resetAnimation(animation: AnimationConfig) {
  sceneStore.beginHistoryBatch()
  sceneStore.stopAnimation(animation.id)
  sceneStore.applyAnimationValue(
    animation.objectId,
    animation.property,
    animation.axis,
    animation.from
  )
  sceneStore.endHistoryBatch()
}

function findAnimation(id: string) {
  return sceneStore.animations.find((animation) => animation.id === id) ?? null
}

function readNumber(event: Event, fallback: number) {
  const value = Number((event.target as HTMLInputElement).value)
  return Number.isFinite(value) ? value : fallback
}

function clamp(value: number, min: number, max: number) {
  return Math.min(max, Math.max(min, value))
}
</script>

<style module>
.section {
  margin-bottom: 24px;
  padding-bottom: 16px;
  border-bottom: 1px solid var(--panel-border);
}

.header,
.rowBetween,
.actions,
.flags {
  display: flex;
  align-items: center;
  gap: 8px;
}

.header,
.rowBetween {
  justify-content: space-between;
}

.actions,
.flags {
  flex-wrap: wrap;
}

.sectionTitle {
  font-size: 14px;
  font-weight: 600;
  margin-bottom: 12px;
  color: var(--text-secondary);
}

.header .sectionTitle {
  margin-bottom: 0;
}

.empty {
  color: var(--text-dim);
  font-size: 13px;
  margin: 12px 0 0;
}

.animationItem {
  padding: 10px;
  margin-top: 12px;
  border: 1px solid var(--panel-border);
  border-radius: 6px;
  background: var(--panel-item-bg);
}

.animationName {
  color: var(--text-primary);
  font-size: 13px;
  font-weight: 600;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.titleStack {
  display: flex;
  flex-direction: column;
  min-width: 0;
}

.status {
  font-size: 11px;
  line-height: 1.4;
}

.playing {
  color: var(--axis-x);
}

.stopped {
  color: var(--text-dim);
}

.inputGroup {
  margin-bottom: 12px;
}

.label {
  display: block;
  font-size: 12px;
  color: var(--text-muted);
  margin-bottom: 4px;
  font-weight: 600;
}

.input,
.select {
  width: 100%;
  padding: 8px;
  background: var(--input-bg);
  color: var(--text-primary);
  border: 1px solid var(--input-border);
  border-radius: 4px;
  font-size: 14px;
}

.input:focus,
.select:focus {
  outline: none;
  border-color: var(--input-border-focus);
}

.select {
  cursor: pointer;
}

.gridTwo {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 8px;
}

.checkboxLabel {
  display: flex;
  align-items: center;
  gap: 8px;
  margin-bottom: 12px;
  color: var(--text-secondary);
  font-size: 13px;
  cursor: pointer;
}

.secondaryButton,
.smallButton,
.iconButton {
  background: var(--button-secondary-bg);
  color: var(--text-primary);
  border: 1px solid var(--panel-border-strong);
  border-radius: 4px;
  cursor: pointer;
  font-size: 13px;
}

.secondaryButton {
  flex: 1;
  min-width: 72px;
  padding: 8px;
}

.smallButton {
  padding: 6px 10px;
}

.iconButton {
  width: 28px;
  height: 28px;
  line-height: 1;
  flex: 0 0 auto;
}

.secondaryButton:hover,
.smallButton:hover,
.iconButton:hover {
  background: var(--button-secondary-bg-hover);
}
</style>
