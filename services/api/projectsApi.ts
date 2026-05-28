import type { SceneData } from '~/types/scene'
import { apiRequest, isLocalDemoApi } from './http'
import {
  localCreateProjectRequest,
  localDeleteProjectRequest,
  localGetProjectRequest,
  localListProjectsRequest,
  localUpdateProjectRequest,
} from './localDemoApi'

export interface ProjectDto {
  id: string
  name: string
  sceneData: SceneData
  createdAt: string
  updatedAt: string
}

export function listProjectsRequest() {
  if (isLocalDemoApi()) {
    return Promise.resolve(localListProjectsRequest())
  }

  return apiRequest<{ projects: ProjectDto[] }>('/projects')
}

export function createProjectRequest(payload: { name: string; sceneData: SceneData }) {
  if (isLocalDemoApi()) {
    return Promise.resolve(localCreateProjectRequest(payload))
  }

  return apiRequest<{ project: ProjectDto }>('/projects', {
    method: 'POST',
    body: JSON.stringify(payload),
  })
}

export function getProjectRequest(id: string) {
  if (isLocalDemoApi()) {
    return Promise.resolve(localGetProjectRequest(id))
  }

  return apiRequest<{ project: ProjectDto }>(`/projects/${id}`)
}

export function updateProjectRequest(id: string, payload: { name: string; sceneData: SceneData }) {
  if (isLocalDemoApi()) {
    return Promise.resolve(localUpdateProjectRequest(id, payload))
  }

  return apiRequest<{ project: ProjectDto }>(`/projects/${id}`, {
    method: 'PUT',
    body: JSON.stringify(payload),
  })
}

export function deleteProjectRequest(id: string) {
  if (isLocalDemoApi()) {
    return Promise.resolve(localDeleteProjectRequest(id))
  }

  return apiRequest<void>(`/projects/${id}`, {
    method: 'DELETE',
  })
}
