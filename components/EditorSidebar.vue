<template>
  <div :class="$style.sidebar">
    <div :class="$style.toolRail" :aria-label="$t('editor.tools')">
      <div :class="[$style.toolGroup, $style.topGroup]">
        <button
          v-for="tool in primaryTools"
          :key="tool.id"
          :class="[$style.toolButton, { [$style.active]: isToolActive(tool) }]"
          type="button"
          :title="$t(tool.labelKey)"
          :aria-label="$t(tool.labelKey)"
          @click="handleToolClick(tool)"
        >
          <SvgIcon :path="tool.path" />
        </button>
      </div>

      <div :class="$style.middleGroup">
        <div :class="$style.toolGroup">
          <button
            v-for="tool in transformTools"
            :key="tool.id"
            :class="[$style.toolButton, { [$style.active]: sceneStore.editorSettings.transformMode === tool.mode }]"
            type="button"
            :title="$t(tool.labelKey)"
            :aria-label="$t(tool.labelKey)"
            @click="sceneStore.setTransformMode(tool.mode)"
          >
            <SvgIcon :path="tool.path" />
          </button>
        </div>

        <div :class="$style.toolGroup">
          <button
            v-for="tool in objectTools"
            :key="tool.id"
            :class="[$style.toolButton, { [$style.active]: isToolActive(tool) }]"
            type="button"
            :title="$t(tool.labelKey)"
            :aria-label="$t(tool.labelKey)"
            @click="handleToolClick(tool)"
          >
            <SvgIcon :path="tool.path" />
          </button>
        </div>
      </div>

      <div :class="[$style.toolGroup, $style.bottomGroup]">
        <button
          v-for="tool in bottomTools"
          :key="tool.id"
          :class="[$style.toolButton, { [$style.active]: isToolActive(tool) }]"
          type="button"
          :disabled="isToolDisabled(tool)"
          :title="$t(tool.labelKey)"
          :aria-label="$t(tool.labelKey)"
          @click="handleToolClick(tool)"
        >
          <SvgIcon :path="tool.path" />
        </button>
      </div>
    </div>

    <section
      v-if="uiStore.activePanel === 'primitive'"
      :class="$style.panel"
      :aria-label="$t('panels.addPrimitive')"
    >
      <div :class="$style.header">
        <h2 :class="$style.title">{{ $t('panels.addPrimitive') }}</h2>
        <button
          :class="$style.closeButton"
          type="button"
          :aria-label="$t('common.close')"
          @click="uiStore.closePanel()"
        >
          x
        </button>
      </div>
      <div :class="$style.primitiveGrid">
        <button
          v-for="primitive in primitives"
          :key="primitive.type"
          :class="$style.primitiveItem"
          type="button"
          @click="addPrimitive(primitive.type)"
        >
          <span :class="$style.primitiveIcon">{{ primitive.icon }}</span>
          <span :class="$style.label">{{ $t(`primitives.${primitive.type}`) }}</span>
        </button>
      </div>
    </section>

    <section
      v-if="uiStore.activePanel === 'objectList'"
      :class="$style.panel"
      :aria-label="$t('panels.objects')"
    >
      <div :class="$style.header">
        <h2 :class="$style.title">{{ $t('panels.objects') }}</h2>
        <button
          :class="$style.closeButton"
          type="button"
          :aria-label="$t('common.close')"
          @click="uiStore.closePanel()"
        >
          x
        </button>
      </div>
      <p v-if="sceneStore.objects.length === 0" :class="$style.empty">
        {{ $t('panels.noObjects') }}
      </p>
      <div
        v-for="obj in sceneStore.objects"
        :key="obj.id"
        :class="[$style.objectItem, { [$style.selected]: sceneStore.selectedObjectId === obj.id }]"
        @click="sceneStore.selectObject(obj.id)"
      >
        <span :class="$style.objectLabel">{{ getObjectLabel(obj) }}</span>
        <button
          :class="$style.deleteButton"
          type="button"
          :aria-label="$t('common.delete')"
          @click.stop="sceneStore.removeObject(obj.id)"
        >
          x
        </button>
      </div>
    </section>
  </div>
</template>

<script setup lang="ts">
import { defineComponent, h } from 'vue'
import { useSceneStore } from '~/stores/scene'
import {
  useUiStore,
  type EditorPanelType,
  type ObjectPanelType,
} from '~/stores/ui'
import type { PrimitiveType, SceneObject, TransformMode } from '~/types/scene'

type ToolConfig =
  | {
      id: string
      type: 'panel'
      panel: EditorPanelType
      labelKey: string
      path: string
    }
  | {
      id: string
      type: 'objectPanel'
      panel: ObjectPanelType
      labelKey: string
      path: string
    }
  | {
      id: string
      type: 'action'
      action: 'delete'
      labelKey: string
      path: string
    }

const sceneStore = useSceneStore()
const uiStore = useUiStore()
const { t } = useI18n()

const paths = {
  plus: 'M11 5h2v6h6v2h-6v6h-2v-6H5v-2h6z',
  list: 'M4 6h3v3H4zM9 6h11v2H9zM4 11h3v3H4zM9 11h11v2H9zM4 16h3v3H4zM9 16h11v2H9z',
  move: 'M13 2l4 4h-3v5h5V8l4 4-4 4v-3h-5v5h3l-4 4-4-4h3v-5H7v3l-4-4 4-4v3h5V6H9z',
  rotate: 'M12 5a7 7 0 0 1 6.32 4H16l3.5 4L23 9h-2.56A9 9 0 1 0 21 15h-2.2A7 7 0 1 1 12 5z',
  scale: 'M4 4h7v2H7.41l4.3 4.29-1.42 1.42L6 7.41V11H4zM19.99 20h-7v-2h3.59l-4.3-4.29 1.42-1.42L18 16.59V13h1.99z',
  color: 'M12 3a9 9 0 0 0 0 18h1.2a2.3 2.3 0 0 0 1.63-3.93 1.15 1.15 0 0 1 .82-1.96H17a4 4 0 0 0 4-4C21 6.58 16.97 3 12 3zM7.5 11A1.5 1.5 0 1 1 7.5 8a1.5 1.5 0 0 1 0 3zm3-3A1.5 1.5 0 1 1 10.5 5a1.5 1.5 0 0 1 0 3zm4 0A1.5 1.5 0 1 1 14.5 5a1.5 1.5 0 0 1 0 3zm2 3A1.5 1.5 0 1 1 16.5 8a1.5 1.5 0 0 1 0 3z',
  material: 'M12 2 3 7v10l9 5 9-5V7zm0 2.29L17.92 7 12 9.71 6.08 7zm-7 4.3 6 3.33v7.49l-6-3.33zm8 10.82v-7.49l6-3.33v7.49z',
  texture: 'M4 4h16v16H4zm2 2v4l4-4zm0 12h4l-4-4zm12 0v-4l-4 4zm0-12h-4l4 4zm-6 2.83L8.83 12 12 15.17 15.17 12z',
  light: 'M11 2h2v3h-2zM4.22 5.64l1.42-1.42 2.12 2.12-1.42 1.42zM2 11h3v2H2zm2.22 7.36 2.12-2.12 1.42 1.42-2.12 2.12zM11 19h2v3h-2zm5.24-1.34 1.42-1.42 2.12 2.12-1.42 1.42zM19 11h3v2h-3zm-2.76-4.66 2.12-2.12 1.42 1.42-2.12 2.12zM12 7a5 5 0 1 0 0 10 5 5 0 0 0 0-10z',
  animation: 'M8 5v14l11-7zM5 5h2v14H5z',
  export: 'M5 20h14v-2H5zm7-18 5 5h-3v7h-4V7H7z',
  trash: 'M8 4h8l1 2h4v2H3V6h4zm-2 6h12l-1 10H7z',
  settings: 'M19.43 12.98c.04-.32.07-.65.07-.98s-.02-.66-.07-.98l2.11-1.65-2-3.46-2.49 1a7.1 7.1 0 0 0-1.7-.98L15 3h-4l-.35 2.93c-.6.23-1.17.56-1.7.98l-2.49-1-2 3.46 2.11 1.65c-.04.32-.07.65-.07.98s.02.66.07.98l-2.11 1.65 2 3.46 2.49-1c.53.41 1.1.74 1.7.98L11 21h4l.35-2.93c.6-.23 1.17-.56 1.7-.98l2.49 1 2-3.46zm-7.43 2.52A3.5 3.5 0 1 1 12 8a3.5 3.5 0 0 1 0 7z',
} as const

const primaryTools: ToolConfig[] = [
  { id: 'primitive', type: 'panel', panel: 'primitive', labelKey: 'panels.addPrimitive', path: paths.plus },
  { id: 'objectList', type: 'panel', panel: 'objectList', labelKey: 'panels.objects', path: paths.list },
]

const transformTools: Array<{
  id: string
  mode: TransformMode
  labelKey: string
  path: string
}> = [
  { id: 'move', mode: 'translate', labelKey: 'transform.move', path: paths.move },
  { id: 'rotate', mode: 'rotate', labelKey: 'transform.rotate', path: paths.rotate },
  { id: 'scale', mode: 'scale', labelKey: 'transform.scale', path: paths.scale },
]

const objectTools: ToolConfig[] = [
  { id: 'color', type: 'objectPanel', panel: 'color', labelKey: 'panels.color', path: paths.color },
  { id: 'material', type: 'objectPanel', panel: 'material', labelKey: 'panels.material', path: paths.material },
  { id: 'texture', type: 'objectPanel', panel: 'texture', labelKey: 'panels.texture', path: paths.texture },
  { id: 'light', type: 'panel', panel: 'light', labelKey: 'panels.lights', path: paths.light },
  { id: 'animation', type: 'panel', panel: 'animation', labelKey: 'panels.animations', path: paths.animation },
]

const bottomTools: ToolConfig[] = [
  { id: 'export', type: 'panel', panel: 'export', labelKey: 'panels.export', path: paths.export },
  { id: 'delete', type: 'action', action: 'delete', labelKey: 'common.delete', path: paths.trash },
  { id: 'settings', type: 'panel', panel: 'settings', labelKey: 'panels.settings', path: paths.settings },
]

const primitives: Array<{ type: PrimitiveType; icon: string }> = [
  { type: 'box', icon: 'Box' },
  { type: 'sphere', icon: 'Sph' },
  { type: 'cylinder', icon: 'Cyl' },
  { type: 'cone', icon: 'Con' },
  { type: 'plane', icon: 'Pln' },
  { type: 'torus', icon: 'Tor' },
  { type: 'pyramid', icon: 'Pyr' },
  { type: 'hemisphere', icon: 'Hem' },
]

const SvgIcon = defineComponent({
  props: {
    path: {
      type: String,
      required: true,
    },
  },
  setup(props) {
    return () =>
      h(
        'svg',
        {
          viewBox: '0 0 24 24',
          width: '20',
          height: '20',
          fill: 'currentColor',
          ariaHidden: 'true',
        },
        [h('path', { d: props.path })]
      )
  },
})

function handleToolClick(tool: ToolConfig) {
  if (tool.type === 'action') {
    if (tool.action === 'delete' && sceneStore.selectedObjectId) {
      sceneStore.removeObject(sceneStore.selectedObjectId)
    }
    return
  }

  uiStore.togglePanel(tool.panel)
}

function addPrimitive(type: PrimitiveType) {
  sceneStore.addObject(type)
  uiStore.closePanel()
}

function isToolActive(tool: ToolConfig) {
  if (tool.type === 'action') return false

  return uiStore.activePanel === tool.panel || uiStore.pendingObjectPanel === tool.panel
}

function isToolDisabled(tool: ToolConfig) {
  return tool.type === 'action' && tool.action === 'delete' && !sceneStore.selectedObjectId
}

function getObjectLabel(object: SceneObject) {
  if (object.type === 'model') {
    return object.name || object.model?.fileName || t('models.importedModel')
  }

  return t(`primitives.${object.type}`)
}
</script>

<style module>
.sidebar {
  position: absolute;
  top: 72px;
  bottom: 16px;
  left: 16px;
  z-index: 20;
  display: flex;
  align-items: flex-start;
  gap: 10px;
  max-height: calc(100vh - 88px);
}

.toolRail {
  display: flex;
  flex-direction: column;
  width: 52px;
  height: 100%;
  min-height: 0;
  padding: 8px;
  overflow: hidden;
  background: var(--panel-bg);
  border: 1px solid var(--panel-border);
  border-radius: 8px;
  box-shadow: var(--shadow-panel);
  backdrop-filter: blur(10px);
}

.middleGroup {
  display: flex;
  flex: 1 1 auto;
  min-height: 0;
  flex-direction: column;
  gap: 10px;
  overflow-y: auto;
  overflow-x: hidden;
  margin: 10px 0;
  padding-right: 2px;
  scrollbar-width: thin;
}

.toolGroup {
  display: flex;
  flex: 0 0 auto;
  flex-direction: column;
  gap: 6px;
  padding-bottom: 10px;
  border-bottom: 1px solid var(--panel-border);
}

.topGroup {
  padding-bottom: 10px;
}

.middleGroup .toolGroup:last-child {
  padding-bottom: 0;
  border-bottom: none;
}

.bottomGroup {
  flex: 0 0 auto;
  padding-top: 10px;
  padding-bottom: 0;
  border-top: 1px solid var(--panel-border);
  border-bottom: none;
}

.toolButton {
  display: grid;
  width: 36px;
  height: 36px;
  place-items: center;
  border: 1px solid transparent;
  border-radius: 6px;
  background: transparent;
  color: var(--text-secondary);
  cursor: pointer;
  transition: background 0.2s, border-color 0.2s, color 0.2s;
}

.toolButton:hover {
  background: var(--button-bg-hover);
  color: var(--text-primary);
}

.toolButton.active {
  background: var(--accent-bg);
  border-color: var(--accent-border);
  color: #ffffff;
}

.toolButton:disabled {
  cursor: not-allowed;
  opacity: 0.35;
}

.panel {
  width: 260px;
  max-height: calc(100vh - 96px);
  overflow-y: auto;
  padding: 14px;
  background: var(--panel-bg);
  border: 1px solid var(--panel-border);
  border-radius: 8px;
  box-shadow: var(--shadow-panel);
  backdrop-filter: blur(10px);
}

.header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  margin-bottom: 12px;
}

.title {
  color: var(--text-primary);
  font-size: 15px;
  font-weight: 600;
}

.closeButton,
.deleteButton {
  border: none;
  background: transparent;
  color: var(--text-muted);
  cursor: pointer;
  border-radius: 4px;
}

.closeButton {
  width: 28px;
  height: 28px;
  font-size: 18px;
}

.closeButton:hover,
.deleteButton:hover {
  color: var(--danger);
  background: var(--danger-bg);
}

.primitiveGrid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 8px;
}

.primitiveItem {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 4px;
  padding: 12px 8px;
  background: var(--panel-item-bg);
  border: 1px solid var(--panel-border);
  border-radius: 6px;
  cursor: pointer;
  transition: background 0.2s, border-color 0.2s;
}

.primitiveItem:hover {
  background: var(--panel-item-bg-hover);
  border-color: var(--panel-border-strong);
}

.primitiveIcon {
  color: var(--text-primary);
  font-size: 12px;
  font-weight: 700;
}

.label {
  color: var(--text-secondary);
  font-size: 12px;
  text-align: center;
}

.empty {
  color: var(--text-dim);
  font-size: 13px;
}

.objectItem {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  padding: 8px 10px;
  margin-bottom: 6px;
  background: var(--panel-item-bg);
  border: 1px solid transparent;
  border-radius: 6px;
  cursor: pointer;
  transition: background 0.2s, border-color 0.2s;
}

.objectItem:hover {
  background: var(--panel-item-bg-hover);
}

.objectItem.selected {
  background: var(--accent-bg);
  border-color: var(--accent-border);
}

.objectLabel {
  min-width: 0;
  overflow: hidden;
  color: var(--text-primary);
  font-size: 13px;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.deleteButton {
  width: 24px;
  height: 24px;
  flex: 0 0 auto;
  font-size: 15px;
}
</style>
