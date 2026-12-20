import { connection, initializeDatabase } from './db.js'
import { createApp } from './index.js'

await initializeDatabase()

const port = Number(process.env.PORT ?? 8787)
const frontendURL = process.env.FRONTEND_URL ?? 'http://localhost:5173'
const app = createApp({ frontendURL })

const server = app.listen(port, '0.0.0.0', () => {
  console.log(`API listening on 0.0.0.0:${port}`)
})

for (const signal of ['SIGINT', 'SIGTERM']) {
  process.once(signal, () => {
    server.close(() => {
      void connection.close()
    })
  })
}
