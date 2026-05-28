import { env } from './config/env.js'
import { createApp } from './app.js'
import { prisma } from './prisma.js'

const app = createApp()

const server = app.listen(env.port, () => {
  console.log(`Backend listening on port ${env.port}`)
})

async function shutdown() {
  server.close()
  await prisma.$disconnect()
  process.exit(0)
}

process.on('SIGINT', shutdown)
process.on('SIGTERM', shutdown)
