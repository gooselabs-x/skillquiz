import { createRequire } from 'node:module'
import { readFileSync, writeFileSync } from 'node:fs'
import sharp from 'sharp'
import { names, palette } from './icons.mjs'

const esbuild = createRequire(import.meta.resolve('tsx/package.json'))('esbuild')
const js = esbuild.buildSync({
	entryPoints:['scripts/icons-3d/Review.tsx'], bundle:true, jsx:'automatic', write:false, minify:true,
	define:{'process.env.NODE_ENV':'"production"'}
}).outputFiles[0].text
const dir = '.cache/3d/review'
const images = {}
for (const style of ['white','soft','ink','dark','sky','before']) {
	images[style] = await Promise.all(names.map(async id => {
		const file = style === 'before' ? `.cache/3d/review/previous/${id}.png` : `${dir}/look/${style}/${id}.png`
		const pixels = await sharp(file).resize(288).webp({quality:90,effort:3}).toBuffer()
		return 'data:image/webp;base64,' + pixels.toString('base64')
	}))
}
const face = (name,src,weight) => `@font-face{font-family:${name};font-weight:${weight};src:url(data:font/woff2;base64,${readFileSync('lib/fonts/files/'+src+'.woff2','base64')}) format('woff2')}`
const css = face('Alt','MontserratAlternates-SemiBold',600) + face('Mont','Montserrat-Variable','100 900') + readFileSync('scripts/icons-3d/review.css','utf8')
const page = `<!doctype html><html lang="ru"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>SkillQuiz · 3D-иконки</title><style>${css}</style></head><body><div id="app"></div><script type="application/json" id="assets">${JSON.stringify({images,colors:palette})}</script><script>${js.replaceAll('</script','<\\/script')}</script></body></html>`
writeFileSync(dir+'/SkillQuiz.html',page)
