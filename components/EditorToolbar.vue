<template>
  <div :class="$style.toolbar">
    <div :class="$style.left">
      <h1 :class="$style.title">{{ $t('editor.title') }}</h1>
    </div>

    <div :class="$style.center">
      <label :class="$style.nameLabel">
        {{ $t('editor.scene') }}
        <input
          v-model="sceneName"
          :class="$style.nameInput"
          type="text"
          :placeholder="$t('editor.scene')"
        />
      </label>
    </div>

    <div :class="$style.right">
      <button :class="$style.button" type="button" @click="handleSave">
        {{ $t('common.save') }}
      </button>
      <button :class="$style.button" type="button" @click="handleLoad">
        {{ $t('common.load') }}
      </button>
      <button
        :class="$style.button"
        type="button"
        :disabled="isImportingModel"
        @click="handleImportModel"
      >
        {{ isImportingModel ? $t('editor.importing') : $t('editor.importModel') }}
      </button>
      <div :class="$style.authArea">
        <span v-if="authStore.currentUser" :class="$style.userEmail">
          {{ authStore.currentUser.email }}
        </span>
        <button
          v-if="authStore.currentUser"
          :class="$style.button"
          type="button"
          @click="logout"
        >
          {{ $t('auth.logout') }}
        </button>
        <button
          v-else
          :class="$style.button"
          type="button"
          @click="openAuthPanel"
        >
          {{ $t('auth.loginRegister') }}
        </button>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed, ref } from 'vue'
import { useSceneStore } from '~/stores/scene'
import { useAuthStore } from '~/stores/auth'
import { useProjectStore } from '~/stores/project'
import { useUiStore } from '~/stores/ui'

const sceneStore = useSceneStore()
const authStore = useAuthStore()
const projectStore = useProjectStore()
const uiStore = useUiStore()
const { t } = useI18n()
const isImportingModel = ref(false)

const sceneName = computed({
  get: () => sceneStore.sceneName,
  set: (value) => {
    sceneStore.sceneName = value
  },
})

async function handleSave() {
  if (!authStore.requireAuth(() => handleSave())) return

  try {
    await projectStore.saveCurrentProject()
  } catch (error) {
    console.error('Project save error:', error)
    alert(t('alerts.saveProjectError'))
  }
}

async function handleLoad() {
  if (!authStore.requireAuth(() => handleLoad())) return

  try {
    await projectStore.loadProjects()
    uiStore.openPanel('projectLoad')
  } catch (error) {
    console.error('Project load error:', error)
    alert(t('alerts.loadProjectError'))
  }
}

function handleImportModel() {
  if (!process.client || isImportingModel.value) return

  const input = document.createElement('input')
  input.type = 'file'
  input.accept = '.gltf,.glb,model/gltf+json,model/gltf-binary'
  input.onchange = async (event) => {
    const file = (event.target as HTMLInputElement).files?.[0]
    if (!file) return

    isImportingModel.value = true
    try {
      const { ImportManager } = await import('~/services/three/ImportManager')
      const importedModel = await ImportManager.importGltfOrGlb(file)
      sceneStore.addImportedModel({
        fileName: importedModel.fileName,
        format: importedModel.format,
        threeObject: importedModel.object,
      })
    } catch (error) {
      console.error('Model import error:', error)
      alert(t('alerts.importModelError'))
    } finally {
      isImportingModel.value = false
    }
  }
  input.click()
}

function openAuthPanel() {
  uiStore.openPanel('auth')
}

async function logout() {
  await authStore.logout()
  projectStore.clearSelectedProject()
}
</script>

<style module>
.toolbar {
  position: relative;
  z-index: 100;
  display: grid;
  grid-template-columns: auto minmax(220px, 1fr) auto;
  align-items: center;
  gap: 16px;
  height: 56px;
  padding: 10px 16px;
  flex-shrink: 0;
  background: var(--toolbar-bg);
  border-bottom: 1px solid var(--panel-border);
}

.left,
.center,
.right {
  display: flex;
  align-items: center;
  min-width: 0;
}

.center {
  justify-content: center;
}

.right {
  justify-content: flex-end;
  gap: 8px;
  overflow-x: auto;
  scrollbar-width: thin;
}

.title {
  color: var(--text-primary);
  font-size: 18px;
  font-weight: 600;
  white-space: nowrap;
}

.nameLabel {
  display: flex;
  align-items: center;
  gap: 8px;
  min-width: 0;
  color: var(--text-secondary);
  font-size: 13px;
  white-space: nowrap;
}

.nameInput {
  width: min(320px, 34vw);
  min-width: 160px;
  padding: 8px 12px;
  background: var(--input-bg);
  color: var(--text-primary);
  border: 1px solid var(--input-border);
  border-radius: 4px;
  font-size: 14px;
}

.nameInput:focus {
  outline: none;
  border-color: var(--input-border-focus);
}

.button {
  padding: 8px 14px;
  background: var(--button-bg);
  color: var(--text-primary);
  border: 1px solid var(--panel-border-strong);
  border-radius: 4px;
  font-size: 14px;
  white-space: nowrap;
  cursor: pointer;
  transition: background 0.2s;
}

.button:hover {
  background: var(--button-bg-hover);
}

.button:disabled {
  cursor: wait;
  opacity: 0.65;
}

.authArea {
  display: flex;
  align-items: center;
  gap: 8px;
  padding-left: 8px;
  border-left: 1px solid var(--panel-border);
}

.userEmail {
  max-width: 180px;
  overflow: hidden;
  color: var(--text-secondary);
  font-size: 13px;
  text-overflow: ellipsis;
  white-space: nowrap;
}
</style>
