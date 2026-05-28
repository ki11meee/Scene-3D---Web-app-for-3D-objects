import { Router } from 'express'
import { authMiddleware } from '../../middleware/authMiddleware.js'
import { asyncHandler } from '../../utils/asyncHandler.js'
import { loginUser, registerUser } from './auth.service.js'

export const authRouter = Router()

authRouter.post(
  '/register',
  asyncHandler(async (req, res) => {
    res.status(201).json(await registerUser(req.body))
  })
)

authRouter.post(
  '/login',
  asyncHandler(async (req, res) => {
    res.json(await loginUser(req.body))
  })
)

authRouter.get('/me', authMiddleware, (req, res) => {
  res.json({ user: req.user })
})

authRouter.post('/logout', authMiddleware, (_req, res) => {
  res.status(204).send()
})
