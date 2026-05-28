import { computed, ref } from 'vue'
import { defineStore } from 'pinia'

export type ObjectPanelType = 'color' | 'material' | 'texture'
export type EditorPanelType =
  | 'primitive'
  | 'objectList'
  | ObjectPanelType
  | 'light'
  | 'animation'
  | 'transform'
  | 'export'
  | 'settings'
  | 'auth'
  | 'projectLoad'

const objectPanelTypes: ObjectPanelType[] = ['color', 'material', 'texture']

export const useUiStore = defineStore('ui', () => {
  const activePanel = ref<EditorPanelType | null>(null)
  const pendingObjectPanel = ref<ObjectPanelType | null>(null)

  const isObjectToolPending = computed(() => pendingObjectPanel.value !== null)

  function isObjectPanel(panel: EditorPanelType): panel is ObjectPanelType {
    return objectPanelTypes.includes(panel as ObjectPanelType)
  }

  function togglePanel(panel: EditorPanelType) {
    if (activePanel.value === panel || pendingObjectPanel.value === panel) {
      closePanel()
      return
    }

    if (isObjectPanel(panel)) {
      activePanel.value = null
      pendingObjectPanel.value = panel
      return
    }

    pendingObjectPanel.value = null
    activePanel.value = panel
  }

  function openPanel(panel: EditorPanelType) {
    pendingObjectPanel.value = null
    activePanel.value = panel
  }

  function openPendingObjectPanel() {
    if (!pendingObjectPanel.value) return

    activePanel.value = pendingObjectPanel.value
    pendingObjectPanel.value = null
  }

  function closePanel() {
    activePanel.value = null
    pendingObjectPanel.value = null
  }

  function closeTransformPanel() {
    if (activePanel.value === 'transform') {
      closePanel()
    }
  }

  return {
    activePanel,
    pendingObjectPanel,
    isObjectToolPending,
    togglePanel,
    openPanel,
    openPendingObjectPanel,
    closePanel,
    closeTransformPanel,
  }
})
