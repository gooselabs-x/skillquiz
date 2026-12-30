// Run from the repository root after rendering with render.py.
import { copyFile, mkdir, rm } from 'node:fs/promises'
import { execFileSync } from 'node:child_process'
import { resolve } from 'node:path'
import sharp from 'sharp'

import { names, palette } from './icons.mjs'

const root = resolve('.cache/3d')
const pack = resolve(root, 'pack')
const dest = resolve('public/images/result-icons')
for (const path of [dest, pack + '/WebP', pack + '/Blender'])
	await mkdir(path, { recursive: true })
const tiles = []
for (const [i, id] of names.entries()) {
	const src = pack + '/PNG/' + id + '.png'
	const meta = await sharp(src).metadata()
	if (meta.width !== 1024 || meta.height !== 1024 || !meta.hasAlpha)
		throw new Error(id)
	const data = await sharp(src).extractChannel('alpha').raw().toBuffer()
	let x0 = 1024,
		x1 = 0,
		y0 = 1024,
		y1 = 0
	for (let k = 0; k < data.length; k++) {
		if (data[k] < 128) continue
		const x = k % 1024,
			y = Math.floor(k / 1024)
		x0 = Math.min(x, x0)
		y0 = Math.min(y, y0)
		x1 = Math.max(x, x1)
		y1 = Math.max(y, y1)
	}
	console.log(id, x0, y0, x1, y1)
	if (
		Math.min(x0, y0, 1023 - x1, 1023 - y1) < 20 ||
		Math.max(x1 - x0, y1 - y0) < 690
	) {
		throw new Error('Check framing of ' + id)
	}
	const web = id + '.webp'
	await sharp(src)
		.resize(512)
		.webp({ quality: 94, effort: 4 })
		.toFile(dest + '/' + web)
	await copyFile(dest + '/' + web, pack + '/WebP/' + web)
	const left = (i % 4) * 352 + 8
	const top = Math.floor(i / 4) * 352 + 8
	const background = Buffer.from(
		`<svg width="336" height="336" xmlns="http://www.w3.org/2000/svg"><rect width="336" height="336" rx="43" fill="${palette[i]}"/></svg>`
	)
	const input = await sharp(src).resize(256).png().toBuffer()
	tiles.push(
		{ input: background, left, top },
		{ input, left: left + 40, top: top + 40 }
	)
}
const sheet = sharp({
	create: { width: 1408, height: 1408, channels: 4, background: '#00000000' }
}).composite(tiles)
await sheet.png().toFile(pack + '/SkillQuiz.png')
await copyFile('scripts/icons-3d/render.py', pack + '/Blender/render.py')
await copyFile('scripts/icons-3d/README.md', pack + '/README.md')
await copyFile(pack + '/PNG/SkillQuiz.blend', pack + '/Blender/SkillQuiz.blend')
await copyFile(root + '/SkillQuiz-Motion.html', pack + '/SkillQuiz-Motion.html')
const archive = root + '/SkillQuiz-3D.zip'
await rm(archive, { force: true })
execFileSync(
	'zip',
	[
		'-q',
		'-X',
		archive,
		...names.map(id => 'PNG/' + id + '.png'),
		...names.map(id => 'WebP/' + id + '.webp'),
		...names.map(id => 'Motion/' + id + '.webp'),
		...names.map(id => 'Motion/' + id + '.avif'),
		...names.map(id => 'Springs/' + id + '-spring.webp'),
		'Blender/render.py',
		'Blender/SkillQuiz.blend',
		'SkillQuiz.png',
		'SkillQuiz-Motion.html',
		'README.md'
	],
	{ cwd: pack }
)
