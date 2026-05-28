import type { Prisma } from '@prisma/client'
import { prisma } from '../../prisma.js'
import { HttpError } from '../../utils/httpError.js'
import { assertNonEmptyString } from '../../utils/validation.js'
import type { ProjectDto } from './projects.types.js'

function toProjectDto(project: {
  id: string
  name: string
  sceneData: Prisma.JsonValue
  createdAt: Date
  updatedAt: Date
}): ProjectDto {
  return {
    id: project.id,
    name: project.name,
    sceneData: project.sceneData,
    createdAt: project.createdAt.toISOString(),
    updatedAt: project.updatedAt.toISOString(),
  }
}

function assertSceneData(value: unknown): asserts value is Prisma.InputJsonValue {
  if (!value || typeof value !== 'object' || Array.isArray(value)) {
    throw new HttpError(400, 'invalid_scene_data', 'Invalid scene data')
  }

  const scene = value as { metadata?: unknown; objects?: unknown }
  if (!scene.metadata || !Array.isArray(scene.objects)) {
    throw new HttpError(400, 'invalid_scene_data', 'Invalid scene data')
  }
}

export async function listProjects(userId: string): Promise<ProjectDto[]> {
  const projects = await prisma.project.findMany({
    where: { userId },
    orderBy: { updatedAt: 'desc' },
  })

  return projects.map(toProjectDto)
}

export async function createProject(userId: string, body: unknown): Promise<ProjectDto> {
  const payload = body as { name?: unknown; sceneData?: unknown }
  assertNonEmptyString(payload.name, 'invalid_project_name', 'Project name is required')
  assertSceneData(payload.sceneData)

  const project = await prisma.project.create({
    data: {
      userId,
      name: payload.name.trim(),
      sceneData: payload.sceneData,
    },
  })

  return toProjectDto(project)
}

export async function getProject(userId: string, id: string): Promise<ProjectDto> {
  const project = await prisma.project.findFirst({
    where: { id, userId },
  })

  if (!project) {
    throw new HttpError(404, 'project_not_found', 'Project not found')
  }

  return toProjectDto(project)
}

export async function updateProject(userId: string, id: string, body: unknown): Promise<ProjectDto> {
  await getProject(userId, id)

  const payload = body as { name?: unknown; sceneData?: unknown }
  const data: { name?: string; sceneData?: Prisma.InputJsonValue } = {}

  if (payload.name !== undefined) {
    assertNonEmptyString(payload.name, 'invalid_project_name', 'Project name is required')
    data.name = payload.name.trim()
  }

  if (payload.sceneData !== undefined) {
    assertSceneData(payload.sceneData)
    data.sceneData = payload.sceneData
  }

  const project = await prisma.project.update({
    where: { id },
    data,
  })

  return toProjectDto(project)
}

export async function deleteProject(userId: string, id: string): Promise<void> {
  await getProject(userId, id)
  await prisma.project.delete({ where: { id } })
}
