import type { SceneData } from '~/types/scene'
import type { AuthResponseDto, UserDto } from './authApi'
import { ApiError } from './http'
import type { ProjectDto } from './projectsApi'

interface LocalDemoUser extends UserDto {
  password: string
}

interface LocalDemoState {
  users: LocalDemoUser[]
  projectsByUserId: Record<string, ProjectDto[]>
}

const DEMO_STATE_KEY = 'local_demo_api_state'
const AUTH_TOKEN_KEY = 'auth_token'
const DEMO_USER_ID = 'demo-user-1'
const DEMO_NOW = '2026-05-18T09:00:00.000Z'

export const demoCredentials = {
  email: 'demo@example.com',
  password: 'demo123',
}

function createSceneData(
  id: string,
  name: string,
  objects: SceneData['objects'],
  updatedAt: string
): SceneData {
  return {
    id,
    name,
    metadata: {
      projectName: name,
      createdAt: DEMO_NOW,
      updatedAt,
      formatVersion: '1.0.0',
    },
    objects,
    camera: {
      position: { x: 5, y: 4, z: 7 },
      target: { x: 0, y: 0, z: 0 },
      fov: 60,
      near: 0.1,
      far: 1000,
    },
    lights: {
      ambient: { color: '#ffffff', intensity: 0.7 },
      directional: [
        {
          id: 'demo-directional-light',
          position: { x: 5, y: 7, z: 4 },
          color: '#ffffff',
          intensity: 1,
          shadows: true,
        },
      ],
      point: [],
    },
    animations: [],
    editorSettings: {
      theme: 'dark',
      language: 'ru',
      showGrid: true,
      showAxes: true,
      snapToGrid: false,
      gridStep: 1,
      transformMode: 'translate',
      uniformScale: true,
    },
    ambientLight: { color: '#ffffff', intensity: 0.7 },
    directionalLights: [
      {
        id: 'demo-directional-light',
        position: { x: 5, y: 7, z: 4 },
        color: '#ffffff',
        intensity: 1,
        shadows: true,
      },
    ],
    createdAt: DEMO_NOW,
    updatedAt,
  }
}

function createDemoState(): LocalDemoState {
  const updatedAt = '2026-05-18T10:30:00.000Z'

  return {
    users: [
      {
        id: DEMO_USER_ID,
        email: demoCredentials.email,
        password: demoCredentials.password,
        createdAt: DEMO_NOW,
        updatedAt: DEMO_NOW,
      },
    ],
    projectsByUserId: {
      [DEMO_USER_ID]: [
        {
          id: 'demo-project-showroom',
          name: 'Демо-сцена: витрина',
          createdAt: DEMO_NOW,
          updatedAt,
          sceneData: createSceneData(
            'demo-scene-showroom',
            'Демо-сцена: витрина',
            [
              {
                id: 'demo-floor',
                type: 'plane',
                name: 'Платформа',
                position: { x: 0, y: -0.5, z: 0 },
                rotation: { x: -1.5708, y: 0, z: 0 },
                scale: { x: 5, y: 5, z: 1 },
                material: {
                  type: 'standard',
                  color: '#e8edf2',
                  metalness: 0.1,
                  roughness: 0.65,
                  opacity: 1,
                  emissive: '#000000',
                  emissiveIntensity: 0,
                  texture: null,
                },
              },
              {
                id: 'demo-box',
                type: 'box',
                name: 'Сохраненный куб',
                position: { x: -1.2, y: 0.15, z: 0 },
                rotation: { x: 0, y: 0.35, z: 0 },
                scale: { x: 1.1, y: 1.3, z: 1.1 },
                material: {
                  type: 'physical',
                  color: '#3b82f6',
                  metalness: 0.35,
                  roughness: 0.28,
                  opacity: 1,
                  emissive: '#0b1220',
                  emissiveIntensity: 0.08,
                  texture: null,
                },
              },
              {
                id: 'demo-sphere',
                type: 'sphere',
                name: 'Сохраненная сфера',
                position: { x: 1.2, y: 0.15, z: 0.15 },
                rotation: { x: 0, y: 0, z: 0 },
                scale: { x: 0.9, y: 0.9, z: 0.9 },
                material: {
                  type: 'standard',
                  color: '#f59e0b',
                  metalness: 0.2,
                  roughness: 0.38,
                  opacity: 1,
                  emissive: '#000000',
                  emissiveIntensity: 0,
                  texture: null,
                },
              },
            ],
            updatedAt
          ),
        },
      ],
    },
  }
}

function readState() {
  const rawState = localStorage.getItem(DEMO_STATE_KEY)
  if (!rawState) {
    const demoState = createDemoState()
    writeState(demoState)
    return demoState
  }

  try {
    return JSON.parse(rawState) as LocalDemoState
  } catch {
    const demoState = createDemoState()
    writeState(demoState)
    return demoState
  }
}

function writeState(state: LocalDemoState) {
  localStorage.setItem(DEMO_STATE_KEY, JSON.stringify(state))
}

function createToken(userId: string) {
  return `local-demo:${userId}:${Date.now()}`
}

function getUserIdFromToken(token = localStorage.getItem(AUTH_TOKEN_KEY)) {
  const [, userId] = token?.split(':') ?? []
  return userId || null
}

function publicUser(user: LocalDemoUser): UserDto {
  const { password: _password, ...dto } = user
  return dto
}

function requireUser() {
  const state = readState()
  const userId = getUserIdFromToken()
  const user = state.users.find((item) => item.id === userId)

  if (!user) {
    throw new ApiError(401, 'unauthorized', 'Unauthorized')
  }

  return { state, user }
}

export function localRegisterRequest(email: string, password: string): AuthResponseDto {
  const normalizedEmail = email.trim().toLowerCase()

  if (!normalizedEmail.includes('@')) {
    throw new ApiError(400, 'invalid_email', 'Invalid email')
  }

  if (password.length < 6) {
    throw new ApiError(400, 'invalid_password', 'Password must contain at least 6 characters')
  }

  const state = readState()
  if (state.users.some((user) => user.email === normalizedEmail)) {
    throw new ApiError(409, 'user_already_exists', 'User already exists')
  }

  const now = new Date().toISOString()
  const user: LocalDemoUser = {
    id: `local-user-${Date.now()}`,
    email: normalizedEmail,
    password,
    createdAt: now,
    updatedAt: now,
  }

  state.users.push(user)
  state.projectsByUserId[user.id] = []
  writeState(state)

  return {
    user: publicUser(user),
    token: createToken(user.id),
  }
}

export function localLoginRequest(email: string, password: string): AuthResponseDto {
  const state = readState()
  const normalizedEmail = email.trim().toLowerCase()
  const user = state.users.find((item) => item.email === normalizedEmail && item.password === password)

  if (!user) {
    throw new ApiError(401, 'wrong_password', 'Wrong email or password')
  }

  return {
    user: publicUser(user),
    token: createToken(user.id),
  }
}

export function localMeRequest() {
  return {
    user: publicUser(requireUser().user),
  }
}

export function localLogoutRequest() {
  return undefined
}

export function localListProjectsRequest() {
  const { state, user } = requireUser()
  return {
    projects: [...(state.projectsByUserId[user.id] ?? [])].sort((a, b) => b.updatedAt.localeCompare(a.updatedAt)),
  }
}

export function localCreateProjectRequest(payload: { name: string; sceneData: SceneData }) {
  const { state, user } = requireUser()
  const now = new Date().toISOString()
  const project: ProjectDto = {
    id: `local-project-${Date.now()}`,
    name: payload.name,
    sceneData: {
      ...payload.sceneData,
      name: payload.name,
      updatedAt: now,
      metadata: {
        ...payload.sceneData.metadata,
        projectName: payload.name,
        updatedAt: now,
      },
    },
    createdAt: now,
    updatedAt: now,
  }

  state.projectsByUserId[user.id] = [project, ...(state.projectsByUserId[user.id] ?? [])]
  writeState(state)

  return { project }
}

export function localGetProjectRequest(id: string) {
  const { state, user } = requireUser()
  const project = state.projectsByUserId[user.id]?.find((item) => item.id === id)

  if (!project) {
    throw new ApiError(404, 'project_not_found', 'Project not found')
  }

  return { project }
}

export function localUpdateProjectRequest(id: string, payload: { name: string; sceneData: SceneData }) {
  const { state, user } = requireUser()
  const projects = state.projectsByUserId[user.id] ?? []
  const index = projects.findIndex((project) => project.id === id)

  if (index === -1) {
    throw new ApiError(404, 'project_not_found', 'Project not found')
  }

  const now = new Date().toISOString()
  const project: ProjectDto = {
    ...projects[index],
    name: payload.name,
    sceneData: {
      ...payload.sceneData,
      name: payload.name,
      updatedAt: now,
      metadata: {
        ...payload.sceneData.metadata,
        projectName: payload.name,
        updatedAt: now,
      },
    },
    updatedAt: now,
  }

  projects[index] = project
  state.projectsByUserId[user.id] = projects
  writeState(state)

  return { project }
}

export function localDeleteProjectRequest(id: string) {
  const { state, user } = requireUser()
  state.projectsByUserId[user.id] = (state.projectsByUserId[user.id] ?? []).filter((project) => project.id !== id)
  writeState(state)
}
