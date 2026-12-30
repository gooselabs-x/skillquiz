import { createRequire } from 'node:module'
import { readFileSync, writeFileSync, existsSync } from 'node:fs'
import sharp from 'sharp'
import { names, palette } from './icons.mjs'

const esbuild = createRequire(import.meta.resolve('tsx/package.json'))(
	'esbuild'
)
const js = esbuild.buildSync({
	entryPoints: ['scripts/icons-3d/Viewer.tsx'],
	bundle: true,
	jsx: 'automatic',
	write: false,
	minify: true,
	define: { 'process.env.NODE_ENV': '"production"' }
}).outputFiles[0].text
const dir = '.cache/3d/viewer'
const face = (name, src, weight) =>
	`@font-face{font-family:${name};font-weight:${weight};src:url(data:font/woff2;base64,${readFileSync('lib/fonts/files/' + src + '.woff2', 'base64')}) format('woff2')}`
const css =
	face('Alt', 'MontserratAlternates-SemiBold', 600) +
	face('Mont', 'Montserrat-Variable', '100 900') +
	readFileSync('scripts/icons-3d/viewer.css', 'utf8')
const sprites = await Promise.all(
	names.map(async id => {
		const file = '.cache/3d/pack/Springs/' + id + '-spring.webp'
		const data = async img =>
			'data:image/webp;base64,' +
			(await img.webp({ quality: 90 }).toBuffer()).toString('base64')
		return {
			thumbnail: await data(
				sharp(file).extract({ left: 768, top: 192, width: 192, height: 192 })
			),
			sheet: await data(sharp(file).resize(768))
		}
	})
)
for (const embed of [true, false]) {
	const path =
		!embed && existsSync(dir + '/full/models.json') ? dir + '/full' : dir
	const assets = JSON.parse(readFileSync(path + '/models.json', 'utf8'))
	const models = names.map((id, i) => ({
		...assets[id],
		buffer: readFileSync(path + '/' + id + '.gz', 'base64'),
		id,
		...sprites[i],
		background: palette[i]
	}))
	const page = `<!doctype html><html lang="ru"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>SkillQuiz · 3D-студия</title><style>${css}${embed ? '' : 'body{padding:clamp(.8rem,4vw,3rem);background:#fcfbfa}'}</style></head><body><div id="app"></div><script type="application/json" id="models">${JSON.stringify(models)}</script><script>${js.replaceAll('</script', '<\\/script')}</script></body></html>`
	writeFileSync(dir + (embed ? '/inline.html' : '/SkillQuiz-3D.html'), page)
}
