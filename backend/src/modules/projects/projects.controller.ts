import { Router } from 'express'
import { authMiddleware } from '../../middleware/authMiddleware.js'
import { asyncHandler } from '../../utils/asyncHandler.js'
import { HttpError } from '../../utils/httpError.js'
import {
  createProject,
  deleteProject,
  getProject,
  listProjects,
  updateProject,
} from './projects.service.js'

export const projectsRouter = Router()

projectsRouter.use(authMiddleware)

projectsRouter.get(
  '/',
  asyncHandler(async (req, res) => {
    if (!req.user) throw new HttpError(401, 'unauthorized', 'Unauthorized')
    res.json({ projects: await listProjects(req.user.id) })
  })
)

projectsRouter.post(
  '/',
  asyncHandler(async (req, res) => {
    if (!req.user) throw new HttpError(401, 'unauthorized', 'Unauthorized')
    res.status(201).json({ project: await createProject(req.user.id, req.body) })
  })
)

projectsRouter.get(
  '/:id',
  asyncHandler(async (req, res) => {
    if (!req.user) throw new HttpError(401, 'unauthorized', 'Unauthorized')
    res.json({ project: await getProject(req.user.id, req.params.id) })
  })
)

projectsRouter.put(
  '/:id',
  asyncHandler(async (req, res) => {
    if (!req.user) throw new HttpError(401, 'unauthorized', 'Unauthorized')
    res.json({ project: await updateProject(req.user.id, req.params.id, req.body) })
  })
)

projectsRouter.delete(
  '/:id',
  asyncHandler(async (req, res) => {
    if (!req.user) throw new HttpError(401, 'unauthorized', 'Unauthorized')
    await deleteProject(req.user.id, req.params.id)
    res.status(204).send()
  })
)
