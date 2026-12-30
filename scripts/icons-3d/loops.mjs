// Bake the same five-second loop as the viewer into transparent, standalone images.
import { createRequire } from 'node:module'
import { existsSync, mkdirSync, readFileSync, copyFileSync } from 'node:fs'
import { execFileSync } from 'node:child_process'
import { chromium } from '@playwright/test'
import sharp from 'sharp'
import { loopPose } from './poses.ts'
import { names } from './icons.mjs'

const esbuild = createRequire(import.meta.resolve('tsx/package.json'))(
	'esbuild'
)
const js = esbuild.buildSync({
	entryPoints: ['scripts/icons-3d/scene.ts'],
	bundle: true,
	globalName: 'Studio',
	write: false
}).outputFiles[0].text
const dir = '.cache/3d/viewer/full'
const dest = '.cache/3d/pack/Motion'
mkdirSync(dest, { recursive: true })
mkdirSync('public/images/result-icons', { recursive: true })

const size = 192,
	count = 150
const delay = Array.from(
	{ length: count },
	(_, i) => Math.round(((i + 1) * 1000) / 30) - Math.round((i * 1000) / 30)
)
const chrome = '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'
const browser = await chromium.launch({
	executablePath: existsSync(chrome) ? chrome : undefined
})
try {
	const page = await browser.newPage()
	await page.addScriptTag({ content: js })
	await page.evaluate(size => {
		const canvas = document.createElement('canvas')
		canvas.width = canvas.height = size * 2
		window.stage = { canvas, scene: window.Studio.createScene(canvas) }
	}, size)
	for (const [index, id] of [...names, 'warning'].entries()) {
		const folder = id === 'warning' ? dir + '/warning' : dir
		if (
			!existsSync(folder + '/models.json') &&
			process.argv.length <= 2 &&
			id === 'warning'
		)
			continue
		if (process.argv.length > 2 && !process.argv.slice(2).includes(id)) continue
		const assets = JSON.parse(readFileSync(folder + '/models.json', 'utf8'))
		const model = {
			...assets[id],
			buffer: readFileSync(folder + '/' + id + '.gz', 'base64')
		}
		const poses = Array.from({ length: count }, (_, i) =>
			loopPose(id, index, i / count)
		)
		const frames = await page.evaluate(
			async ({ model, id, size, poses }) => {
				const { scene, canvas } = window.stage
				await scene.load(model)
				const strip = document.createElement('canvas')
				strip.width = size
				strip.height = size * 10
				const ctx = strip.getContext('2d', { willReadFrequently: true })
				ctx.imageSmoothingQuality = 'high'
				const chunks = []
				for (const [i, pose] of poses.entries()) {
					scene.draw({
						...pose,
						depth: 100,
						style: 0,
						zoom: id === 'target' ? 1.04 : 1.13
					})
					ctx.drawImage(canvas, 0, (i % 10) * size, size, size)
					if (i % 10 === 9) {
						const data = ctx.getImageData(0, 0, size, strip.height).data
						for (let k = 3; k < data.length; k += 4) {
							if (data[k] < 16) continue
							const x = (k >> 2) % size,
								y = Math.floor(k / 4 / size) % size
							if (Math.min(x, y, size - 1 - x, size - 1 - y) < 1)
								throw Error(id + ' clipped at ' + i)
						}
						chunks.push(strip.toDataURL().split(',')[1])
						ctx.clearRect(0, 0, size, strip.height)
					}
				}
				return chunks
			},
			{ model, id, size, poses }
		)
		const pixels = Buffer.concat(
			await Promise.all(
				frames.map(data =>
					sharp(Buffer.from(data, 'base64')).ensureAlpha().raw().toBuffer()
				)
			)
		)
		if (id === 'warning') {
			await sharp('.cache/3d/warning/warning.png')
				.resize(512)
				.webp({ quality: 94 })
				.toFile('public/images/result-icons/warning.webp')
		}
		const file = dest + '/' + id
		await sharp(pixels, {
			raw: { width: size, height: size * count, pageHeight: size, channels: 4 }
		})
			.webp({ delay, loop: 0, quality: 84, effort: 3 })
			.toFile(file + '.webp')
		execFileSync(
			'python3',
			['scripts/icons-3d/avif.py', file + '.avif', String(size), String(count)],
			{ input: pixels }
		)
		for (const ext of ['webp', 'avif']) {
			copyFileSync(
				file + '.' + ext,
				'public/images/result-icons/' + id + '-loop.' + ext
			)
		}
		console.log(id, 'done')
	}
} finally {
	await browser.close()
}
