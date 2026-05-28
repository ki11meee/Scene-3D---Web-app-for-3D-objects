import { computed, ref } from 'vue'
import { defineStore } from 'pinia'
import {
  createProjectRequest,
  deleteProjectRequest,
  getProjectRequest,
  listProjectsRequest,
  updateProjectRequest,
  type ProjectDto,
} from '~/services/api/projectsApi'
import { useSceneStore } from '~/stores/scene'
import { useUiStore } from '~/stores/ui'

export const useProjectStore = defineStore('project', () => {
  const projects = ref<ProjectDto[]>([])
  const selectedProjectId = ref<string | null>(null)
  const loading = ref(false)
  const error = ref<string | null>(null)

  const selectedProject = computed(() => {
    if (!selectedProjectId.value) return null
    return projects.value.find((project) => project.id === selectedProjectId.value) ?? null
  })

  async function loadProjects() {
    loading.value = true
    error.value = null

    try {
      const response = await listProjectsRequest()
      projects.value = response.projects
    } catch (requestError) {
      error.value = requestError instanceof Error ? requestError.message : 'Could not load projects'
      throw requestError
    } finally {
      loading.value = false
    }
  }

  async function saveCurrentProject() {
    const sceneStore = useSceneStore()
    const sceneData = sceneStore.exportScene()
    const name = sceneData.name || sceneStore.sceneName || 'Untitled project'

    loading.value = true
    error.value = null

    try {
      const response = selectedProjectId.value
        ? await updateProjectRequest(selectedProjectId.value, { name, sceneData })
        : await createProjectRequest({ name, sceneData })

      selectedProjectId.value = response.project.id
      upsertProject(response.project)
      return response.project
    } catch (requestError) {
      error.value = requestError instanceof Error ? requestError.message : 'Could not save project'
      throw requestError
    } finally {
      loading.value = false
    }
  }

  async function openProject(id: string) {
    loading.value = true
    error.value = null

    try {
      const response = await getProjectRequest(id)
      useSceneStore().importScene(response.project.sceneData)
      selectedProjectId.value = response.project.id
      upsertProject(response.project)
      useUiStore().closePanel()
      return response.project
    } catch (requestError) {
      error.value = requestError instanceof Error ? requestError.message : 'Could not open project'
      throw requestError
    } finally {
      loading.value = false
    }
  }

  async function deleteProject(id: string) {
    loading.value = true
    error.value = null

    try {
      await deleteProjectRequest(id)
      projects.value = projects.value.filter((project) => project.id !== id)
      if (selectedProjectId.value === id) {
        selectedProjectId.value = null
      }
    } catch (requestError) {
      error.value = requestError instanceof Error ? requestError.message : 'Could not delete project'
      throw requestError
    } finally {
      loading.value = false
    }
  }

  function clearSelectedProject() {
    selectedProjectId.value = null
  }

  function upsertProject(project: ProjectDto) {
    const index = projects.value.findIndex((item) => item.id === project.id)
    if (index === -1) {
      projects.value.unshift(project)
      return
    }

    projects.value[index] = project
  }

  return {
    projects,
    selectedProjectId,
    selectedProject,
    loading,
    error,
    loadProjects,
    saveCurrentProject,
    openProject,
    deleteProject,
    clearSelectedProject,
  }
})
