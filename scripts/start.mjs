import { cp, access } from 'node:fs/promises'
import { createRequire } from 'node:module'
import { fileURLToPath } from 'node:url'
import { parseArgs } from 'node:util'

const root = new URL('../', import.meta.url)
const server = new URL('.next/standalone/server.js', root)
const { values } = parseArgs({
	options: {
		port: { type: 'string', short: 'p' },
		hostname: { type: 'string', short: 'H' }
	}
})

try {
	await access(server)
} catch {
	console.error('Нет standalone-сборки. Сначала выполните pnpm build.')
	process.exit(1)
}

// Те же env-файлы, которые загружал next start, без вывода их значений.
const require = createRequire(import.meta.url)
const nextRequire = createRequire(require.resolve('next/package.json'))
nextRequire('@next/env').loadEnvConfig(fileURLToPath(root), false)
if (values.port) process.env.PORT = values.port
process.env.HOSTNAME = values.hostname ?? '0.0.0.0'

// Те же файлы, что и в Dockerfile. Сервер читает статьи и схему БД из standalone.
for (const path of ['public', '.next/static', '_posts', 'lib/db/schema.sql']) {
	await cp(new URL(path, root), new URL(path, server), { recursive: true })
}
await import(server.href)
