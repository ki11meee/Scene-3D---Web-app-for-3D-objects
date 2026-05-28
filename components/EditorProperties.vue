<template>
  <aside
    v-if="visiblePanel"
    :class="[$style.properties, { [$style.transformPanel]: uiStore.activePanel === 'transform' }]"
  >
    <div :class="$style.header">
      <h2 :class="$style.title">{{ panelTitle }}</h2>
      <button
        :class="$style.closeButton"
        type="button"
        :aria-label="$t('common.close')"
        @click="uiStore.closePanel()"
      >
        x
      </button>
    </div>

    <div v-if="requiresObject && !selectedObject" :class="$style.empty">
      <p>{{ $t('panels.selectObject') }}</p>
    </div>

    <div v-else-if="selectedObject && uiStore.activePanel === 'transform'" :class="$style.content">
      <div v-if="selectedMissingModel" :class="$style.section">
        <h3 :class="$style.sectionTitle">{{ $t('properties.missingModel') }}</h3>
        <p :class="$style.helpText">
          {{ selectedMissingModel.model?.fileName || $t('models.importedModel') }}
        </p>
        <button
          :class="$style.secondaryButton"
          type="button"
          :disabled="isReplacingModel"
          @click="replaceMissingModel"
        >
          {{ isReplacingModel ? $t('common.loading') : $t('properties.replaceModel') }}
        </button>
      </div>

      <TransformSection
        :object="selectedObject"
        :uniform-scale="sceneStore.editorSettings.uniformScale"
        @position="updatePosition"
        @rotation="updateRotation"
        @scale="updateScale"
        @uniform-scale="updateUniformScale"
      />
    </div>

    <div v-else-if="selectedObject && uiStore.activePanel === 'color'" :class="$style.content">
      <section :class="$style.section">
        <div :class="$style.inputGroup">
          <label :class="$style.label">{{ $t('properties.color') }}</label>
          <div :class="$style.colorRow">
            <input
              :class="$style.colorInput"
              type="color"
              :value="normalizedMaterialColor"
              @input="updateMaterialColor($event)"
            />
            <input
              :class="$style.input"
              type="text"
              maxlength="7"
              :value="hexDraft"
              @focus="startMaterialHexEdit"
              @input="updateMaterialHex($event)"
              @blur="commitMaterialHex($event)"
            />
          </div>
        </div>

        <div :class="$style.rgbGrid">
          <NumberInput label="R" :value="materialRgb.r" @input="updateMaterialRgb('r', $event)" />
          <NumberInput label="G" :value="materialRgb.g" @input="updateMaterialRgb('g', $event)" />
          <NumberInput label="B" :value="materialRgb.b" @input="updateMaterialRgb('b', $event)" />
        </div>
      </section>
    </div>

    <div v-else-if="selectedObject && uiStore.activePanel === 'material'" :class="$style.content">
      <section :class="$style.section">
        <div :class="$style.inputGroup">
          <label :class="$style.label">{{ $t('properties.materialType') }}</label>
          <select
            :class="$style.select"
            :value="selectedObject.material.type"
            @change="updateMaterialType($event)"
          >
            <option value="basic">{{ $t('materials.basic') }}</option>
            <option value="standard">{{ $t('materials.standard') }}</option>
            <option value="phong">{{ $t('materials.phong') }}</option>
            <option value="physical">{{ $t('materials.physical') }}</option>
          </select>
        </div>

        <div v-if="selectedObject.material.type === 'standard' || selectedObject.material.type === 'physical'">
          <RangeNumber
            :label="$t('properties.metalness')"
            :value="selectedObject.material.metalness ?? 0.5"
            :min="0"
            :max="1"
            :step="0.01"
            @input="updateMaterialProperty('metalness', $event)"
          />
          <RangeNumber
            :label="$t('properties.roughness')"
            :value="selectedObject.material.roughness ?? 0.5"
            :min="0"
            :max="1"
            :step="0.01"
            @input="updateMaterialProperty('roughness', $event)"
          />
        </div>

        <RangeNumber
          :label="$t('properties.opacity')"
          :value="selectedObject.material.opacity ?? 1"
          :min="0"
          :max="1"
          :step="0.01"
          @input="updateMaterialProperty('opacity', $event)"
        />

        <div :class="$style.inputGroup">
          <label :class="$style.label">{{ $t('properties.emissiveColor') }}</label>
          <input
            :class="$style.colorInput"
            type="color"
            :value="selectedObject.material.emissive ?? '#000000'"
            @input="updateMaterialEmissive($event)"
          />
        </div>

        <RangeNumber
          :label="$t('properties.emissiveIntensity')"
          :value="selectedObject.material.emissiveIntensity ?? 0"
          :min="0"
          :max="1"
          :step="0.01"
          @input="updateMaterialProperty('emissiveIntensity', $event)"
        />
      </section>
    </div>

    <div v-else-if="selectedObject && uiStore.activePanel === 'texture'" :class="$style.content">
      <section :class="$style.section">
        <div :class="$style.inputGroup">
          <label :class="$style.label">{{ $t('properties.textureFile') }}</label>
          <input
            :class="$style.fileInput"
            type="file"
            accept="image/png,image/jpeg,image/webp"
            @change="uploadTexture($event)"
          />
        </div>

        <div v-if="selectedObject.material.texture" :class="$style.textureDetails">
          <img
            v-if="selectedObject.material.texture.src"
            :class="$style.texturePreview"
            :src="selectedObject.material.texture.src"
            alt=""
          />
          <div :class="$style.fileName">{{ selectedObject.material.texture.fileName }}</div>
          <div :class="$style.gridTwo">
            <RangeNumber
              :label="$t('texture.repeatU')"
              :value="selectedObject.material.texture.repeatU"
              :min="0.1"
              :max="100"
              :step="0.1"
              @input="updateTextureProperty('repeatU', $event)"
            />
            <RangeNumber
              :label="$t('texture.repeatV')"
              :value="selectedObject.material.texture.repeatV"
              :min="0.1"
              :max="100"
              :step="0.1"
              @input="updateTextureProperty('repeatV', $event)"
            />
            <RangeNumber
              :label="$t('texture.offsetU')"
              :value="selectedObject.material.texture.offsetU"
              :min="-1"
              :max="1"
              :step="0.01"
              @input="updateTextureProperty('offsetU', $event)"
            />
            <RangeNumber
              :label="$t('texture.offsetV')"
              :value="selectedObject.material.texture.offsetV"
              :min="-1"
              :max="1"
              :step="0.01"
              @input="updateTextureProperty('offsetV', $event)"
            />
          </div>
          <button :class="$style.secondaryButton" type="button" @click="clearTexture">
            {{ $t('texture.remove') }}
          </button>
        </div>
      </section>
    </div>

    <div v-else-if="uiStore.activePanel === 'light'" :class="$style.content">
      <section :class="$style.section">
        <h3 :class="$style.sectionTitle">{{ $t('properties.ambient') }}</h3>
        <div :class="$style.inputGroup">
          <label :class="$style.label">{{ $t('properties.color') }}</label>
          <input
            :class="$style.colorInput"
            type="color"
            :value="sceneStore.lights.ambient.color"
            @input="updateAmbientColor($event)"
          />
        </div>
        <RangeNumber
          :label="$t('properties.intensity')"
          :value="sceneStore.lights.ambient.intensity"
          :min="0"
          :max="2"
          :step="0.01"
          @input="updateAmbientIntensity($event)"
        />
      </section>

      <section v-if="directionalLight" :class="$style.section">
        <h3 :class="$style.sectionTitle">{{ $t('properties.directional') }}</h3>
        <div :class="$style.gridThree">
          <AxisInput axis="x" :value="directionalLight.position.x" @input="updateDirectionalPosition('x', $event)" />
          <AxisInput axis="y" :value="directionalLight.position.y" @input="updateDirectionalPosition('y', $event)" />
          <AxisInput axis="z" :value="directionalLight.position.z" @input="updateDirectionalPosition('z', $event)" />
        </div>
        <div :class="$style.inputGroup">
          <label :class="$style.label">{{ $t('properties.color') }}</label>
          <input
            :class="$style.colorInput"
            type="color"
            :value="directionalLight.color"
            @input="updateDirectionalColor($event)"
          />
        </div>
        <RangeNumber
          :label="$t('properties.intensity')"
          :value="directionalLight.intensity"
          :min="0"
          :max="2"
          :step="0.01"
          @input="updateDirectionalIntensity($event)"
        />
        <label :class="$style.checkboxLabel">
          <input
            type="checkbox"
            :checked="directionalLight.shadows"
            @change="updateDirectionalShadows($event)"
          />
          {{ $t('properties.shadows') }}
        </label>
      </section>

      <section :class="$style.section">
        <div :class="$style.rowBetween">
          <h3 :class="$style.sectionTitle">{{ $t('properties.pointLights') }}</h3>
          <button :class="$style.smallButton" type="button" @click="sceneStore.addPointLight">
            {{ $t('common.add') }}
          </button>
        </div>

        <div v-for="light in sceneStore.lights.point" :key="light.id" :class="$style.pointLight">
          <div :class="$style.rowBetween">
            <span :class="$style.fileName">{{ light.id.slice(0, 8) }}</span>
            <button :class="$style.iconButton" type="button" @click="sceneStore.removePointLight(light.id)">
              x
            </button>
          </div>

          <div :class="$style.gridThree">
            <AxisInput axis="x" :value="light.position.x" @input="updatePointPosition(light.id, 'x', $event)" />
            <AxisInput axis="y" :value="light.position.y" @input="updatePointPosition(light.id, 'y', $event)" />
            <AxisInput axis="z" :value="light.position.z" @input="updatePointPosition(light.id, 'z', $event)" />
          </div>

          <div :class="$style.inputGroup">
            <label :class="$style.label">{{ $t('properties.color') }}</label>
            <input
              :class="$style.colorInput"
              type="color"
              :value="light.color"
              @input="updatePointColor(light.id, $event)"
            />
          </div>
          <div :class="$style.gridTwo">
            <RangeNumber
              :label="$t('properties.intensity')"
              :value="light.intensity"
              :min="0"
              :max="5"
              :step="0.01"
              @input="updatePointNumber(light.id, 'intensity', $event)"
            />
            <RangeNumber
              :label="$t('properties.distance')"
              :value="light.distance"
              :min="0"
              :max="500"
              :step="0.1"
              @input="updatePointNumber(light.id, 'distance', $event)"
            />
            <RangeNumber
              :label="$t('properties.decay')"
              :value="light.decay"
              :min="0"
              :max="2"
              :step="0.01"
              @input="updatePointNumber(light.id, 'decay', $event)"
            />
          </div>
        </div>
      </section>
    </div>

    <AnimationPanel
      v-else-if="selectedObject && uiStore.activePanel === 'animation'"
      :object-id="selectedObject.id"
    />

    <div v-else-if="uiStore.activePanel === 'export'" :class="$style.content">
      <section :class="$style.section">
        <button :class="$style.menuButton" type="button" @click="handleExportHtml">
          {{ $t('export.html') }}
        </button>
        <button
          :class="$style.menuButton"
          type="button"
          :disabled="isExportingGltf"
          @click="handleExportGltf('glb')"
        >
          {{ isExportingGltf ? $t('editor.exporting') : $t('export.glb') }}
        </button>
        <button
          :class="$style.menuButton"
          type="button"
          :disabled="isExportingGltf"
          @click="handleExportGltf('gltf')"
        >
          {{ $t('export.gltf') }}
        </button>
      </section>
    </div>

    <div v-else-if="uiStore.activePanel === 'settings'" :class="$style.content">
      <section :class="$style.section">
        <div :class="$style.inputGroup">
          <label :class="$style.label">{{ $t('common.theme') }}</label>
          <select
            :class="$style.select"
            :value="sceneStore.editorSettings.theme"
            @change="updateTheme($event)"
          >
            <option value="dark">{{ $t('theme.dark') }}</option>
            <option value="light">{{ $t('theme.light') }}</option>
          </select>
        </div>

        <div :class="$style.inputGroup">
          <label :class="$style.label">{{ $t('common.language') }}</label>
          <select
            :class="$style.select"
            :value="sceneStore.editorSettings.language"
            @change="updateLanguage($event)"
          >
            <option value="ru">{{ $t('language.ru') }}</option>
            <option value="en">{{ $t('language.en') }}</option>
          </select>
        </div>

        <label :class="$style.checkboxLabel">
          <input
            type="checkbox"
            :checked="sceneStore.editorSettings.showGrid"
            @change="updateBooleanSetting('showGrid', $event)"
          />
          {{ $t('settings.showGrid') }}
        </label>

        <label :class="$style.checkboxLabel">
          <input
            type="checkbox"
            :checked="sceneStore.editorSettings.showAxes"
            @change="updateBooleanSetting('showAxes', $event)"
          />
          {{ $t('settings.showAxes') }}
        </label>

        <label :class="$style.checkboxLabel">
          <input
            type="checkbox"
            :checked="sceneStore.editorSettings.snapToGrid"
            @change="updateBooleanSetting('snapToGrid', $event)"
          />
          {{ $t('settings.snapToGrid') }}
        </label>

        <RangeNumber
          :label="$t('settings.gridStep')"
          :value="sceneStore.editorSettings.gridStep"
          :min="0.1"
          :max="100"
          :step="0.1"
          @input="updateGridStep($event)"
        />
      </section>
    </div>

    <div v-else-if="uiStore.activePanel === 'auth'" :class="$style.content">
      <section :class="$style.section">
        <div :class="$style.segmented">
          <button
            :class="[$style.segmentButton, { [$style.segmentActive]: authMode === 'login' }]"
            type="button"
            @click="authMode = 'login'"
          >
            {{ $t('auth.login') }}
          </button>
          <button
            :class="[$style.segmentButton, { [$style.segmentActive]: authMode === 'register' }]"
            type="button"
            @click="authMode = 'register'"
          >
            {{ $t('auth.register') }}
          </button>
        </div>

        <form :class="$style.authForm" @submit.prevent="submitAuth">
          <div :class="$style.inputGroup">
            <label :class="$style.label">{{ $t('auth.email') }}</label>
            <input
              v-model="authEmail"
              :class="$style.input"
              type="email"
              autocomplete="email"
              required
            />
          </div>

          <div :class="$style.inputGroup">
            <label :class="$style.label">{{ $t('auth.password') }}</label>
            <input
              v-model="authPassword"
              :class="$style.input"
              type="password"
              autocomplete="current-password"
              required
              minlength="6"
            />
          </div>

          <p v-if="authStore.error" :class="$style.errorText">
            {{ authStore.error }}
          </p>

          <button :class="$style.secondaryButton" type="submit" :disabled="authStore.loading">
            {{ authStore.loading ? $t('common.loading') : authSubmitLabel }}
          </button>
        </form>
      </section>
    </div>

    <div v-else-if="uiStore.activePanel === 'projectLoad'" :class="$style.content">
      <section :class="$style.section">
        <p v-if="projectStore.loading" :class="$style.helpText">{{ $t('common.loading') }}</p>
        <p v-else-if="projectStore.projects.length === 0" :class="$style.helpText">
          {{ $t('projects.empty') }}
        </p>

        <div
          v-for="project in projectStore.projects"
          :key="project.id"
          :class="[
            $style.projectItem,
            { [$style.projectSelected]: projectStore.selectedProjectId === project.id },
          ]"
        >
          <button :class="$style.projectButton" type="button" @click="openProject(project.id)">
            <span :class="$style.projectName">{{ project.name }}</span>
            <span :class="$style.projectDate">{{ formatProjectDate(project.updatedAt) }}</span>
          </button>
          <button
            :class="$style.iconButton"
            type="button"
            :aria-label="$t('common.delete')"
            @click="deleteProject(project.id)"
          >
            x
          </button>
        </div>

        <p v-if="projectStore.error" :class="$style.errorText">{{ projectStore.error }}</p>
      </section>
    </div>
  </aside>
</template>

<script setup lang="ts">
import { computed, defineComponent, h, ref, watch } from 'vue'
import AnimationPanel from '~/components/AnimationPanel.vue'
import { useAuthStore } from '~/stores/auth'
import { useProjectStore } from '~/stores/project'
import { useSceneStore } from '~/stores/scene'
import { useUiStore } from '~/stores/ui'
import {
  GLTFExportManager,
  type GLTFExportFormat,
} from '~/services/three/GLTFExportManager'
import { ImportManager } from '~/services/three/ImportManager'
import { SerializationManager } from '~/services/three/SerializationManager'
import type {
  EditorLanguage,
  EditorSettings,
  EditorTheme,
  MaterialType,
  SceneObject,
  TextureConfig,
  VectorAxis,
} from '~/types/scene'

type RgbChannel = 'r' | 'g' | 'b'
type RgbColor = Record<RgbChannel, number>
type MaterialNumberProperty = 'metalness' | 'roughness' | 'opacity' | 'emissiveIntensity'
type TextureNumberProperty = 'repeatU' | 'repeatV' | 'offsetU' | 'offsetV'
type PointNumberProperty = 'intensity' | 'distance' | 'decay'
type BooleanEditorSetting = Extract<keyof EditorSettings, 'showGrid' | 'showAxes' | 'snapToGrid'>

const sceneStore = useSceneStore()
const uiStore = useUiStore()
const authStore = useAuthStore()
const projectStore = useProjectStore()
const { t } = useI18n()
const selectedObject = computed(() => sceneStore.selectedObject)
const directionalLight = computed(() => sceneStore.lights.directional[0] ?? null)
const hexDraft = ref('#ffffff')
const isEditingHex = ref(false)
const textureReadToken = ref(0)
const isReplacingModel = ref(false)
const isExportingGltf = ref(false)
const authMode = ref<'login' | 'register'>('login')
const authEmail = ref('')
const authPassword = ref('')

const visiblePanel = computed(() => {
  return ['color', 'material', 'texture', 'light', 'animation', 'transform', 'export', 'settings', 'auth', 'projectLoad'].includes(
    uiStore.activePanel ?? ''
  )
})

const requiresObject = computed(() => {
  return ['color', 'material', 'texture', 'animation', 'transform'].includes(uiStore.activePanel ?? '')
})

const panelTitle = computed(() => {
  switch (uiStore.activePanel) {
    case 'color':
      return t('panels.color')
    case 'material':
      return t('panels.material')
    case 'texture':
      return t('panels.texture')
    case 'light':
      return t('panels.lights')
    case 'animation':
      return t('panels.animations')
    case 'transform':
      return t('panels.transform')
    case 'export':
      return t('panels.export')
    case 'settings':
      return t('panels.settings')
    case 'auth':
      return authMode.value === 'login' ? t('auth.login') : t('auth.register')
    case 'projectLoad':
      return t('projects.loadProject')
    default:
      return t('editor.properties')
  }
})
const authSubmitLabel = computed(() => {
  return authMode.value === 'login' ? t('auth.login') : t('auth.register')
})

const normalizedMaterialColor = computed(() => normalizeHex(selectedObject.value?.material.color ?? '#ffffff'))
const materialRgb = computed(() => hexToRgb(normalizedMaterialColor.value))
const selectedMissingModel = computed(() => {
  if (selectedObject.value?.type !== 'model' || !selectedObject.value.model?.missing) {
    return null
  }

  return selectedObject.value
})

const NumberInput = defineComponent({
  props: {
    label: { type: String, required: true },
    value: { type: Number, required: true },
  },
  emits: ['input'],
  setup(props, { emit }) {
    return () =>
      h('div', { class: 'inputGroup' }, [
        h('label', { class: 'label' }, props.label),
        h('input', {
          class: 'input',
          type: 'number',
          min: 0,
          max: 255,
          step: 1,
          value: props.value,
          onInput: (event: Event) => emit('input', event),
        }),
      ])
  },
})

const RangeNumber = defineComponent({
  props: {
    label: { type: String, required: true },
    value: { type: Number, required: true },
    min: { type: Number, required: true },
    max: { type: Number, required: true },
    step: { type: Number, required: true },
  },
  emits: ['input'],
  setup(props, { emit }) {
    return () =>
      h('div', { class: 'inputGroup' }, [
        h('label', { class: 'label' }, props.label),
        h('input', {
          class: 'input',
          type: 'number',
          min: props.min,
          max: props.max,
          step: props.step,
          value: props.value,
          onInput: (event: Event) => emit('input', event),
        }),
      ])
  },
})

const AxisInput = defineComponent({
  props: {
    axis: { type: String, required: true },
    value: { type: Number, required: true },
  },
  emits: ['input'],
  setup(props, { emit }) {
    return () =>
      h('div', { class: 'inputGroup' }, [
        h('label', { class: ['label', `label${props.axis.toUpperCase()}`] }, props.axis.toUpperCase()),
        h('input', {
          class: 'input',
          type: 'number',
          step: 0.1,
          value: props.value,
          onInput: (event: Event) => emit('input', event),
        }),
      ])
  },
})

const TransformSection = defineComponent({
  props: {
    object: { type: Object as () => SceneObject, required: true },
    uniformScale: { type: Boolean, required: true },
  },
  emits: ['position', 'rotation', 'scale', 'uniformScale'],
  setup(props, { emit }) {
    const axisInput = (group: 'position' | 'rotation' | 'scale', axis: VectorAxis) =>
      h('div', { class: 'inputGroup' }, [
        h('label', { class: ['label', `label${axis.toUpperCase()}`] }, axis.toUpperCase()),
        h('input', {
          class: 'input',
          type: 'number',
          step: 0.1,
          value: props.object[group][axis],
          onInput: (event: Event) => emit(group, axis, event),
        }),
      ])

    return () =>
      h('div', [
        h('section', { class: 'section' }, [
          h('h3', { class: 'sectionTitle' }, t('properties.position')),
          h('div', { class: 'gridThree' }, ['x', 'y', 'z'].map((axis) => axisInput('position', axis as VectorAxis))),
        ]),
        h('section', { class: 'section' }, [
          h('h3', { class: 'sectionTitle' }, t('properties.rotation')),
          h('div', { class: 'gridThree' }, ['x', 'y', 'z'].map((axis) => axisInput('rotation', axis as VectorAxis))),
        ]),
        h('section', { class: 'section' }, [
          h('h3', { class: 'sectionTitle' }, t('properties.scale')),
          h('label', { class: 'checkboxLabel' }, [
            h('input', {
              type: 'checkbox',
              checked: props.uniformScale,
              onChange: (event: Event) => emit('uniformScale', event),
            }),
            t('properties.uniformScale'),
          ]),
          h('div', { class: 'gridThree' }, ['x', 'y', 'z'].map((axis) => axisInput('scale', axis as VectorAxis))),
        ]),
      ])
  },
})

watch(
  normalizedMaterialColor,
  (color) => {
    if (!isEditingHex.value) {
      hexDraft.value = color
    }
  },
  { immediate: true }
)

function updatePosition(axis: VectorAxis, event: Event) {
  if (!selectedObject.value) return
  sceneStore.updateObjectPosition(selectedObject.value.id, { [axis]: readNumber(event, 0) })
}

function updateRotation(axis: VectorAxis, event: Event) {
  if (!selectedObject.value) return
  sceneStore.updateObjectRotation(selectedObject.value.id, { [axis]: readNumber(event, 0) })
}

function updateScale(axis: VectorAxis, event: Event) {
  if (!selectedObject.value) return
  sceneStore.updateObjectScale(selectedObject.value.id, { [axis]: readNumber(event, 0) })
}

function updateUniformScale(event: Event) {
  sceneStore.setUniformScale((event.target as HTMLInputElement).checked)
}

function replaceMissingModel() {
  if (!process.client || !selectedMissingModel.value || isReplacingModel.value) return

  const targetObject = selectedMissingModel.value
  const expectedFileName = targetObject.model?.fileName
  const input = document.createElement('input')
  input.type = 'file'
  input.accept = '.gltf,.glb,model/gltf+json,model/gltf-binary'
  input.onchange = async (event) => {
    const file = (event.target as HTMLInputElement).files?.[0]
    if (!file) return

    if (
      expectedFileName &&
      file.name !== expectedFileName &&
      !confirm(t('alerts.replaceModelConfirm', { expected: expectedFileName, actual: file.name }))
    ) {
      return
    }

    isReplacingModel.value = true

    try {
      const importedModel = await ImportManager.importGltfOrGlb(file)
      sceneStore.replaceModelObject(targetObject.id, {
        fileName: importedModel.fileName,
        format: importedModel.format,
        threeObject: importedModel.object,
      })
    } catch (error) {
      console.error('Model replace error:', error)
      alert(t('alerts.replaceModelError'))
    } finally {
      isReplacingModel.value = false
    }
  }
  input.click()
}

function updateMaterialColor(event: Event) {
  if (!selectedObject.value) return
  const color = normalizeHex((event.target as HTMLInputElement).value)
  hexDraft.value = color
  sceneStore.updateObjectMaterial(selectedObject.value.id, { color })
}

function updateMaterialHex(event: Event) {
  if (!selectedObject.value) return
  hexDraft.value = (event.target as HTMLInputElement).value

  if (isValidHex(hexDraft.value)) {
    sceneStore.updateObjectMaterial(selectedObject.value.id, { color: normalizeHex(hexDraft.value) })
  }
}

function commitMaterialHex(event: Event) {
  if (!selectedObject.value) return
  const input = event.target as HTMLInputElement
  const color = isValidHex(input.value) ? normalizeHex(input.value) : normalizedMaterialColor.value
  isEditingHex.value = false
  hexDraft.value = color
  input.value = color
  sceneStore.updateObjectMaterial(selectedObject.value.id, { color })
}

function startMaterialHexEdit() {
  isEditingHex.value = true
  hexDraft.value = normalizedMaterialColor.value
}

function updateMaterialRgb(channel: RgbChannel, event: Event) {
  if (!selectedObject.value) return
  const nextRgb = { ...materialRgb.value, [channel]: clamp(readNumber(event, 0), 0, 255) }
  const color = rgbToHex(nextRgb)
  hexDraft.value = color
  sceneStore.updateObjectMaterial(selectedObject.value.id, { color })
}

function updateMaterialType(event: Event) {
  if (!selectedObject.value) return
  sceneStore.updateObjectMaterial(selectedObject.value.id, {
    type: (event.target as HTMLSelectElement).value as MaterialType,
  })
}

function updateMaterialProperty(property: MaterialNumberProperty, event: Event) {
  if (!selectedObject.value) return
  sceneStore.updateObjectMaterial(selectedObject.value.id, {
    [property]: clamp(readNumber(event, property === 'opacity' ? 1 : 0), 0, 1),
  })
}

function updateMaterialEmissive(event: Event) {
  if (!selectedObject.value) return
  sceneStore.updateObjectMaterial(selectedObject.value.id, {
    emissive: normalizeHex((event.target as HTMLInputElement).value),
  })
}

function uploadTexture(event: Event) {
  if (!selectedObject.value) return

  const input = event.target as HTMLInputElement
  const file = input.files?.[0]
  if (!file) return

  const objectId = selectedObject.value.id
  const readToken = textureReadToken.value + 1
  textureReadToken.value = readToken

  const reader = new FileReader()
  reader.onload = () => {
    const currentObject = sceneStore.objects.find((object) => object.id === objectId)
    if (!currentObject || textureReadToken.value !== readToken || typeof reader.result !== 'string') {
      return
    }

    const currentTexture = currentObject.material.texture
    const texture: TextureConfig = {
      src: reader.result,
      fileName: file.name,
      repeatU: currentTexture?.repeatU ?? 1,
      repeatV: currentTexture?.repeatV ?? 1,
      offsetU: currentTexture?.offsetU ?? 0,
      offsetV: currentTexture?.offsetV ?? 0,
    }
    sceneStore.updateObjectMaterial(objectId, { texture })
  }
  reader.readAsDataURL(file)
}

function updateTextureProperty(property: TextureNumberProperty, event: Event) {
  if (!selectedObject.value?.material.texture) return

  const min = property.startsWith('repeat') ? 0.1 : -1
  const max = property.startsWith('repeat') ? 100 : 1
  const texture = {
    ...selectedObject.value.material.texture,
    [property]: clamp(readNumber(event, 0), min, max),
  }
  sceneStore.updateObjectMaterial(selectedObject.value.id, { texture })
}

function clearTexture() {
  if (!selectedObject.value) return
  sceneStore.updateObjectMaterial(selectedObject.value.id, { texture: null })
}

function updateAmbientColor(event: Event) {
  sceneStore.updateAmbientLight({ color: normalizeHex((event.target as HTMLInputElement).value) })
}

function updateAmbientIntensity(event: Event) {
  sceneStore.updateAmbientLight({ intensity: clamp(readNumber(event, 0.5), 0, 2) })
}

function updateDirectionalPosition(axis: VectorAxis, event: Event) {
  if (!directionalLight.value) return
  sceneStore.updateDirectionalLight(directionalLight.value.id, {
    position: { [axis]: clamp(readNumber(event, 0), -100, 100) },
  })
}

function updateDirectionalColor(event: Event) {
  if (!directionalLight.value) return
  sceneStore.updateDirectionalLight(directionalLight.value.id, {
    color: normalizeHex((event.target as HTMLInputElement).value),
  })
}

function updateDirectionalIntensity(event: Event) {
  if (!directionalLight.value) return
  sceneStore.updateDirectionalLight(directionalLight.value.id, {
    intensity: clamp(readNumber(event, 0.8), 0, 2),
  })
}

function updateDirectionalShadows(event: Event) {
  if (!directionalLight.value) return
  sceneStore.updateDirectionalLight(directionalLight.value.id, {
    shadows: (event.target as HTMLInputElement).checked,
  })
}

function updatePointPosition(id: string, axis: VectorAxis, event: Event) {
  sceneStore.updatePointLight(id, {
    position: { [axis]: clamp(readNumber(event, 0), -100, 100) },
  })
}

function updatePointColor(id: string, event: Event) {
  sceneStore.updatePointLight(id, { color: normalizeHex((event.target as HTMLInputElement).value) })
}

function updatePointNumber(id: string, property: PointNumberProperty, event: Event) {
  const max = property === 'intensity' ? 5 : property === 'distance' ? 500 : 2
  sceneStore.updatePointLight(id, {
    [property]: clamp(readNumber(event, 0), 0, max),
  })
}

async function submitAuth() {
  try {
    if (authMode.value === 'login') {
      await authStore.login(authEmail.value, authPassword.value)
    } else {
      await authStore.register(authEmail.value, authPassword.value)
    }

    authPassword.value = ''
  } catch {
    // The store exposes a readable error for the panel.
  }
}

async function openProject(id: string) {
  try {
    await projectStore.openProject(id)
  } catch (error) {
    console.error('Project open error:', error)
  }
}

async function deleteProject(id: string) {
  try {
    await projectStore.deleteProject(id)
  } catch (error) {
    console.error('Project delete error:', error)
  }
}

function formatProjectDate(value: string) {
  return new Intl.DateTimeFormat(undefined, {
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
  }).format(new Date(value))
}

function updateTheme(event: Event) {
  sceneStore.setTheme((event.target as HTMLSelectElement).value as EditorTheme)
}

function updateLanguage(event: Event) {
  sceneStore.setLanguage((event.target as HTMLSelectElement).value as EditorLanguage)
}

function updateBooleanSetting(setting: BooleanEditorSetting, event: Event) {
  sceneStore.editorSettings[setting] = (event.target as HTMLInputElement).checked
}

function updateGridStep(event: Event) {
  sceneStore.editorSettings.gridStep = clamp(readNumber(event, 1), 0.1, 100)
}

function downloadFile(content: string, fileName: string, type: string) {
  const blob = new Blob([content], { type })
  downloadBlob(blob, fileName)
}

function downloadBlob(blob: Blob, fileName: string) {
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = fileName
  link.click()
  URL.revokeObjectURL(url)
}

function handleExportHtml() {
  if (!process.client) return
  if (!authStore.requireAuth(() => handleExportHtml())) return

  const sceneData = sceneStore.exportScene()
  const fileName = `${sceneData.name || 'scene'}.html`

  downloadFile(SerializationManager.createStandaloneHtml(sceneData), fileName, 'text/html')

  const instructionBlob = new Blob([
    SerializationManager.createEmbedInstructionHtml(fileName, sceneStore.editorSettings.language),
  ], {
    type: 'text/html',
  })
  const instructionUrl = URL.createObjectURL(instructionBlob)
  window.open(instructionUrl, '_blank')

  setTimeout(() => {
    URL.revokeObjectURL(instructionUrl)
  }, 10000)

  const iframeCode = `<iframe src="${fileName}" style="width:100%;height:600px;border:none;"></iframe>`
  if (navigator.clipboard) {
    navigator.clipboard.writeText(iframeCode).catch((error) => {
      console.error('Copy iframe code error:', error)
    })
  }
}

async function handleExportGltf(format: GLTFExportFormat) {
  if (!process.client || isExportingGltf.value) return

  if (hasMissingModels() && !confirm(t('alerts.missingModelsExport'))) {
    return
  }

  isExportingGltf.value = true

  try {
    const blob = await GLTFExportManager.exportScene(
      {
        name: sceneStore.sceneName,
        objects: sceneStore.objects,
      },
      format
    )
    downloadBlob(blob, `${sceneStore.sceneName || 'scene'}.${format}`)
  } catch (error) {
    console.error('GLTF export error:', error)
    alert(t('alerts.exportGltfError'))
  } finally {
    isExportingGltf.value = false
  }
}

function hasMissingModels() {
  return sceneStore.objects.some((object) => object.type === 'model' && object.model?.missing)
}

function readNumber(event: Event, fallback: number) {
  const value = Number((event.target as HTMLInputElement).value)
  return Number.isFinite(value) ? value : fallback
}

function clamp(value: number, min: number, max: number) {
  return Math.min(max, Math.max(min, value))
}

function isValidHex(value: string) {
  return /^#?[0-9a-fA-F]{6}$/.test(value)
}

function normalizeHex(value: string) {
  if (!isValidHex(value)) return '#ffffff'
  return value.startsWith('#') ? value.toLowerCase() : `#${value.toLowerCase()}`
}

function hexToRgb(hex: string): RgbColor {
  const normalized = normalizeHex(hex).slice(1)
  return {
    r: parseInt(normalized.slice(0, 2), 16),
    g: parseInt(normalized.slice(2, 4), 16),
    b: parseInt(normalized.slice(4, 6), 16),
  }
}

function rgbToHex(rgb: RgbColor) {
  return `#${toHexChannel(rgb.r)}${toHexChannel(rgb.g)}${toHexChannel(rgb.b)}`
}

function toHexChannel(value: number) {
  return clamp(Math.round(value), 0, 255).toString(16).padStart(2, '0')
}
</script>

<style module>
.properties {
  position: absolute;
  top: 72px;
  right: 16px;
  z-index: 20;
  display: flex;
  width: 340px;
  max-height: calc(100vh - 96px);
  flex-direction: column;
  overflow-y: auto;
  padding: 16px;
  background: var(--panel-bg);
  border: 1px solid var(--panel-border);
  border-radius: 8px;
  box-shadow: var(--shadow-panel);
  backdrop-filter: blur(10px);
}

.transformPanel {
  width: 300px;
}

.header,
.rowBetween {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
}

.header {
  margin-bottom: 14px;
}

.title {
  color: var(--text-primary);
  font-size: 16px;
  font-weight: 600;
}

.closeButton {
  width: 28px;
  height: 28px;
  border: none;
  border-radius: 4px;
  background: transparent;
  color: var(--text-muted);
  font-size: 18px;
  cursor: pointer;
}

.closeButton:hover {
  color: var(--danger);
  background: var(--danger-bg);
}

.content {
  flex: 1;
}

.empty {
  display: flex;
  align-items: center;
  justify-content: center;
  min-height: 80px;
  color: var(--text-dim);
  text-align: center;
}

.section {
  margin-bottom: 22px;
  padding-bottom: 16px;
  border-bottom: 1px solid var(--panel-border);
}

.section:last-child {
  border-bottom: none;
}

.sectionTitle {
  margin-bottom: 12px;
  color: var(--text-secondary);
  font-size: 14px;
  font-weight: 600;
}

.inputGroup {
  margin-bottom: 12px;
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

.label {
  display: block;
  margin-bottom: 4px;
  color: var(--text-muted);
  font-size: 12px;
  font-weight: 600;
}

.labelX {
  color: var(--axis-x);
}

.labelY {
  color: var(--axis-y);
}

.labelZ {
  color: var(--axis-z);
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

.colorRow {
  display: grid;
  grid-template-columns: 52px minmax(0, 1fr);
  gap: 8px;
}

.colorInput {
  width: 100%;
  height: 40px;
  padding: 0;
  background: transparent;
  border: 1px solid var(--input-border);
  border-radius: 4px;
  cursor: pointer;
}

.fileInput {
  width: 100%;
  padding: 8px;
  background: var(--input-bg);
  color: var(--text-secondary);
  border: 1px solid var(--input-border);
  border-radius: 4px;
  font-size: 12px;
}

.rgbGrid,
.gridThree {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 8px;
}

.gridTwo {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 8px;
}

.textureDetails {
  margin-top: 12px;
}

.texturePreview {
  display: block;
  width: 100%;
  aspect-ratio: 16 / 9;
  margin-bottom: 10px;
  object-fit: contain;
  background: var(--panel-item-bg);
  border: 1px solid var(--panel-border);
  border-radius: 6px;
}

.fileName {
  margin-bottom: 10px;
  overflow: hidden;
  color: var(--text-muted);
  font-size: 12px;
  text-overflow: ellipsis;
  white-space: nowrap;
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
  width: 100%;
  padding: 8px;
}

.secondaryButton:disabled {
  cursor: wait;
  opacity: 0.65;
}

.helpText {
  margin-bottom: 12px;
  color: var(--text-muted);
  font-size: 12px;
  line-height: 1.4;
  overflow-wrap: anywhere;
}

.smallButton {
  padding: 6px 10px;
}

.iconButton {
  width: 28px;
  height: 28px;
  line-height: 1;
}

.secondaryButton:hover,
.smallButton:hover,
.iconButton:hover {
  background: var(--button-secondary-bg-hover);
}

.menuButton {
  display: flex;
  width: 100%;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 10px;
  padding: 10px 12px;
  background: var(--button-bg);
  color: var(--text-primary);
  border: 1px solid var(--panel-border-strong);
  border-radius: 6px;
  font-size: 14px;
  cursor: pointer;
  transition: background 0.2s;
}

.menuButton:hover {
  background: var(--button-bg-hover);
}

.menuButton:disabled {
  cursor: wait;
  opacity: 0.65;
}

.pointLight {
  padding: 10px;
  margin-bottom: 12px;
  border: 1px solid var(--panel-border);
  border-radius: 6px;
  background: var(--panel-item-bg);
}

.segmented {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 6px;
  margin-bottom: 14px;
  padding: 4px;
  background: var(--panel-item-bg);
  border: 1px solid var(--panel-border);
  border-radius: 6px;
}

.segmentButton {
  padding: 8px;
  background: transparent;
  color: var(--text-secondary);
  border: none;
  border-radius: 4px;
  cursor: pointer;
}

.segmentActive {
  background: var(--accent-bg);
  color: #ffffff;
}

.authForm {
  display: block;
}

.errorText {
  margin-bottom: 12px;
  color: var(--danger);
  font-size: 13px;
  line-height: 1.4;
}

.projectItem {
  display: grid;
  grid-template-columns: minmax(0, 1fr) 32px;
  gap: 8px;
  align-items: center;
  margin-bottom: 8px;
  padding: 8px;
  background: var(--panel-item-bg);
  border: 1px solid var(--panel-border);
  border-radius: 6px;
}

.projectSelected {
  border-color: var(--accent-border);
  background: var(--accent-bg);
}

.projectButton {
  display: flex;
  min-width: 0;
  flex-direction: column;
  gap: 3px;
  background: transparent;
  border: none;
  color: var(--text-primary);
  text-align: left;
  cursor: pointer;
}

.projectName,
.projectDate {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.projectName {
  font-size: 13px;
  font-weight: 600;
}

.projectDate {
  color: var(--text-muted);
  font-size: 11px;
}

:global(.section) {
  margin-bottom: 22px;
  padding-bottom: 16px;
  border-bottom: 1px solid var(--panel-border);
}

:global(.section:last-child) {
  border-bottom: none;
}

:global(.sectionTitle) {
  margin-bottom: 12px;
  color: var(--text-secondary);
  font-size: 14px;
  font-weight: 600;
}

:global(.inputGroup) {
  margin-bottom: 12px;
}

:global(.checkboxLabel) {
  display: flex;
  align-items: center;
  gap: 8px;
  margin-bottom: 12px;
  color: var(--text-secondary);
  font-size: 13px;
  cursor: pointer;
}

:global(.label) {
  display: block;
  margin-bottom: 4px;
  color: var(--text-muted);
  font-size: 12px;
  font-weight: 600;
}

:global(.labelX) {
  color: var(--axis-x);
}

:global(.labelY) {
  color: var(--axis-y);
}

:global(.labelZ) {
  color: var(--axis-z);
}

:global(.input) {
  width: 100%;
  padding: 8px;
  background: var(--input-bg);
  color: var(--text-primary);
  border: 1px solid var(--input-border);
  border-radius: 4px;
  font-size: 14px;
}

:global(.input:focus) {
  outline: none;
  border-color: var(--input-border-focus);
}

:global(.gridThree) {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 8px;
}
</style>
