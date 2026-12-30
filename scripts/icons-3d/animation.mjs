import { readFileSync, writeFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import sharp from 'sharp'
import { names, palette } from './icons.mjs'

const esbuild = createRequire(import.meta.resolve('tsx/package.json'))(
	'esbuild'
)
const js = esbuild.buildSync({
	entryPoints: ['scripts/icons-3d/Animation.tsx'],
	bundle: true,
	jsx: 'automatic',
	write: false,
	minify: true,
	define: { 'process.env.NODE_ENV': '"production"' }
}).outputFiles[0].text
const dir = '.cache/3d'
const icons = await Promise.all(
	names.map(async (id, i) => {
		const file = dir + '/pack/Motion/' + id
		const image = ext =>
			'data:image/' +
			ext +
			';base64,' +
			readFileSync(file + '.' + ext, 'base64')
		const still = await sharp(file + '.webp', { page: 0 })
			.webp({ quality: 90 })
			.toBuffer()
		return {
			color: palette[i],
			webp: image('webp'),
			avif: image('avif'),
			still: 'data:image/webp;base64,' + still.toString('base64')
		}
	})
)
const face = (font, name) =>
	`@font-face{font-family:${font};src:url(data:font/woff2;base64,${readFileSync('lib/fonts/files/' + name + '.woff2', 'base64')}) format('woff2');font-weight:600}`
const css =
	face('Alt', 'MontserratAlternates-SemiBold') +
	face('Mont', 'Montserrat-Variable') +
	readFileSync('scripts/icons-3d/review.css', 'utf8') +
	`
main {max-width:48rem}
.grid>div {aspect-ratio:1.26;overflow:hidden}
.grid picture {display:block;width:70%}
.grid img {width:100%}
button {background:#ffcb33;color:#151515;display:flex;align-items:center;gap:.45rem;border:.115rem solid #151515;border-radius:.82rem;padding:.54rem .9rem;box-shadow:0 .12rem #151515;cursor:pointer;font:600 .85rem Mont,sans-serif}
button svg {width:1.05rem;height:1.05rem}
@container review (width < 30rem) {
.grid {grid-template-columns:repeat(2,minmax(0,1fr))}
}
`
for (const inline of [false, true]) {
	const data = inline
		? icons.map(({ avif, color, still }) => ({ avif, color, still }))
		: icons
	const page = `<!doctype html><html lang="ru"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>SkillQuiz · Анимированные иконки</title><style>${css}${inline ? '' : 'body{padding:clamp(.65rem,3vw,2rem);background:#fcfbfa}'}</style></head><body><div id="app"></div><script type="application/json" id="icons">${JSON.stringify(data)}</script><script>${js.replaceAll('</script', '<\\/script')}</script></body></html>`
	writeFileSync(
		dir + (inline ? '/animated-inline.html' : '/SkillQuiz-Motion.html'),
		page
	)
}
