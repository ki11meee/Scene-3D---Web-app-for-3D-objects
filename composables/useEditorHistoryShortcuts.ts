import { onMounted, onUnmounted } from 'vue'
import { useSceneStore } from '~/stores/scene'

const shortcutListenerOptions = { capture: true }

function isKeyboardKey(event: KeyboardEvent, key: string, code: string) {
  return event.key.toLowerCase() === key || event.code === code
}

function isUndoShortcut(event: KeyboardEvent) {
  return (event.ctrlKey || event.metaKey) && !event.shiftKey && isKeyboardKey(event, 'z', 'KeyZ')
}

function isRedoShortcut(event: KeyboardEvent) {
  return (
    ((event.ctrlKey || event.metaKey) && event.shiftKey && isKeyboardKey(event, 'z', 'KeyZ')) ||
    ((event.ctrlKey || event.metaKey) && isKeyboardKey(event, 'y', 'KeyY'))
  )
}

export function useEditorHistoryShortcuts() {
  const sceneStore = useSceneStore()

  function handleKeyDown(event: KeyboardEvent) {
    if (event.defaultPrevented) return

    if (isUndoShortcut(event)) {
      event.preventDefault()
      sceneStore.undo()
      return
    }

    if (isRedoShortcut(event)) {
      event.preventDefault()
      sceneStore.redo()
    }
  }

  onMounted(() => {
    if (!process.client) return
    window.addEventListener('keydown', handleKeyDown, shortcutListenerOptions)
    document.addEventListener('keydown', handleKeyDown, shortcutListenerOptions)
  })

  onUnmounted(() => {
    if (!process.client) return
    window.removeEventListener('keydown', handleKeyDown, shortcutListenerOptions)
    document.removeEventListener('keydown', handleKeyDown, shortcutListenerOptions)
  })
}
