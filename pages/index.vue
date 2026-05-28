<template>
  <div :class="$style.editorContainer">
    <EditorToolbar />
    <div :class="$style.editorMain">
      <ClientOnly>
        <EditorCanvas />
        <EditorSidebar />
        <EditorProperties />
        <template #fallback>
          <div :class="$style.editorFallback"></div>
        </template>
      </ClientOnly>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted, onUnmounted, watch } from 'vue'
import { useEditorHistoryShortcuts } from '~/composables/useEditorHistoryShortcuts'
import { useAuthStore } from '~/stores/auth'
import { useSceneStore } from '~/stores/scene'
import { useUiStore } from '~/stores/ui'

useEditorHistoryShortcuts()

const sceneStore = useSceneStore()
const uiStore = useUiStore()
const authStore = useAuthStore()
const { setLocale } = useI18n()
const activeTheme = computed(() => sceneStore.editorSettings.theme)
const activeLanguage = computed(() => sceneStore.editorSettings.language)

watch(
  activeTheme,
  (theme) => {
    if (!process.client) return
    document.documentElement.dataset.theme = theme
  },
  { immediate: true }
)

watch(
  activeLanguage,
  (language) => {
    setLocale(language)
  },
  { immediate: true }
)

onMounted(() => {
  authStore.init()
  window.addEventListener('keydown', handleKeydown)
})

onUnmounted(() => {
  window.removeEventListener('keydown', handleKeydown)
})

function handleKeydown(event: KeyboardEvent) {
  if (event.key !== 'Escape') return

  uiStore.closePanel()
}

useHead({
  title: '3D Scene Constructor',
})
</script>

<style module>
.editorContainer {
  display: flex;
  flex-direction: column;
  height: 100vh;
  width: 100vw;
  background: var(--app-bg);
  color: var(--text-primary);
  position: fixed;
  top: 0;
  left: 0;
  right: 0;
  bottom: 0;
}

.editorMain {
  position: relative;
  flex: 1;
  overflow: hidden;
  min-height: 0;
}

.editorFallback {
  position: absolute;
  inset: 0;
  background: var(--scene-bg);
}
</style>

