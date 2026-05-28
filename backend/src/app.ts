import cors from 'cors'
import express from 'express'
import { env } from './config/env.js'
import { errorMiddleware } from './middleware/errorMiddleware.js'
import { authRouter } from './modules/auth/auth.controller.js'
import { projectsRouter } from './modules/projects/projects.controller.js'

export function createApp() {
  const app = express()

  app.use(cors({ origin: env.corsOrigin }))
  app.use(express.json({ limit: '10mb' }))

  app.get('/health', (_req, res) => {
    res.json({ ok: true })
  })

  app.use('/auth', authRouter)
  app.use('/projects', projectsRouter)
  app.use(errorMiddleware)

  return app
}
