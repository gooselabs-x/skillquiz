// Optional 8 × 8 spring sheets for interactive previews. Autoplay images are built by loops.mjs.
import { createRequire } from 'node:module'
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { chromium } from '@playwright/test'
import sharp from 'sharp'
import { springPose } from './poses.ts'
import { names } from './icons.mjs'
import { restFrame } from '../../lib/spring-frames.ts'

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
const pack = '.cache/3d/pack'
const assets = JSON.parse(readFileSync(dir + '/models.json', 'utf8'))
mkdirSync(pack + '/Springs', { recursive: true })
const size = 192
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
	for (const id of names) {
		if (process.argv.length > 2 && !process.argv.slice(2).includes(id)) continue
		const model = {
			...assets[id],
			buffer: readFileSync(dir + '/' + id + '.gz', 'base64')
		}
		const png = await page.evaluate(
			async ({ model, id, size, poses }) => {
				const { scene, canvas } = window.stage
				await scene.load(model)
				const sheet = document.createElement('canvas')
				sheet.width = sheet.height = size * 8
				const ctx = sheet.getContext('2d')
				ctx.imageSmoothingQuality = 'high'
				for (let frame = 0; frame < 64; frame++) {
					scene.draw({
						...poses[frame],
						depth: 100,
						style: 0,
						zoom: id === 'target' ? 1.04 : 1.19
					})
					ctx.drawImage(
						canvas,
						(frame % 8) * size,
						Math.floor(frame / 8) * size,
						size,
						size
					)
				}
				return sheet.toDataURL().split(',')[1]
			},
			{
				model,
				id,
				size,
				poses: Array.from({ length: 64 }, (_, i) =>
					springPose(id, (i - restFrame) / 125)
				)
			}
		)
		const sheet = Buffer.from(png, 'base64')
		const sheetName = id + '-spring.webp'
		const webp = await sharp(sheet).webp({ quality: 86, effort: 3 }).toBuffer()
		writeFileSync(pack + '/Springs/' + sheetName, webp)
		console.log(id, webp.length)
	}
} finally {
	await browser.close()
}
