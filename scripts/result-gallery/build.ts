import { readFileSync, writeFileSync, mkdirSync } from 'node:fs'
import { createRequire } from 'node:module'
import { resolve } from 'node:path'
import tailwind from '@tailwindcss/postcss'
import postcss from 'postcss'
import { QUIZZES } from '../../content/quizzes'
import { encodeAnswers } from '../../lib/quiz/codec'
import { buildResult } from '../../lib/quiz/engine'
import { exampleAnswers } from '../../lib/quiz/example'
import { pdfAssets } from '../../lib/quiz/pdf-assets'
import { buildResultPdf } from '../../lib/quiz/pdf'
import { resultPattern, RESULT_PATTERNS } from '../../lib/quiz/templates'
import { resultArt, categoryArt, comparisonIcon } from '../../lib/quiz/result-art'
import { SITE } from '../../lib/site'

const requireFromTsx = createRequire(require.resolve('tsx/package.json'))
const esbuild = requireFromTsx('esbuild')
const base64 = (file: string) => readFileSync(file, 'base64')
const logo = base64('public/favicon-192x192.png')
const examples = [
	['stress-level', 'Стресс', 'Одна шкала'],
	['emotional-intelligence', 'Эмоции', 'Общий индекс'],
	['jealousy', 'Ревность', 'Разбор по шкалам'],
	['personality-type', 'Личность', 'Профиль'],
	['temperament', 'Темперамент', 'Ведущий тип'],
	['financial-literacy', 'Финансы', 'Знания'],
	['iq', 'IQ', 'Задания по темам'],
	['financial-cushion', 'Подушка', 'Расчёт']
]

const samples = examples.map(([slug, name, label]) => {
	const quiz = QUIZZES.find(q => q.slug === slug)!
	const answers = exampleAnswers(quiz)
	const url = `${SITE.url}/tests/${slug}/result/${encodeAnswers(answers)}`
	const result = buildResult(quiz, answers)
	const timing = result.blocks.find(block => block.type === 'timing')
	if (timing) timing.data.title += ' (пример)'
	const durationSec = timing ? 754 : undefined
	const art = resultArt(slug, quiz.category, result.blocks)
	return { name, label, slug, durationSec, art, categoryArt: categoryArt(quiz.category), category: quiz.category, result, url, pattern: resultPattern(quiz) }
})
if (Object.keys(RESULT_PATTERNS).some(key => !samples.some(s => s.pattern === key))) {
	throw new Error('В галерее есть не все шаблоны')
}

export type Sample = (typeof samples)[number]

async function build() {
	const output = resolve('.cache/result-gallery')
	mkdirSync(output, { recursive: true })
	const source = resolve('app/globals.css')
	const tw = await postcss([tailwind({ optimize: false })]).process(
		readFileSync(source, 'utf8').replace("@import 'tailwindcss';", `@import 'tailwindcss' source(none);
		@source "../components/gooseui";
		@source "../components/quiz";
		@source "../scripts/result-gallery";
		@source "../components/ui/social-icons.tsx";`), { from: source }
	)
	// В узкой колонке нужны мобильные правила независимо от ширины самого окна.
	tw.root.walkAtRules('media', rule => {
		if (/^\(width >= [\d.]+rem\)$/.test(rule.params)) {
			rule.name = 'container'
			rule.params = 'sheet ' + rule.params
		}
	})
	const font = (name: string, file: string, weight: string) =>
		`@font-face{font-family:${name};font-weight:${weight};src:url(data:font/woff2;base64,${base64('lib/fonts/files/'+file+'.woff2')}) format('woff2')}`
	// Регистрация @property работает на уровне документа, в том числе для Shadow DOM.
	let properties = ''
	tw.root.walkAtRules('property', rule => {
		properties += rule.toString()
		rule.remove()
	})
	const faces = properties + font('Mont', 'Montserrat-Variable','100 900') + font('Alt','MontserratAlternates-SemiBold','600')
	const pdfs: Record<string, string> = {}
	for (const { slug, result, url, durationSec } of samples) {
		const assets = await pdfAssets(result)
		const pdf = buildResultPdf(result, {
			quizTitle: result.title, url, durationSec, date: new Date(), ...assets, stats: null
		})
		const file = Buffer.from(pdf.output('arraybuffer'))
		writeFileSync(resolve(output, 'skillquiz-' + slug + '.pdf'), file)
		pdfs[slug] = file.toString('base64')
	}
	const files = esbuild.buildSync({
		entryPoints: ['scripts/result-gallery/Gallery.tsx'], outfile: 'gallery.js', bundle: true,
		jsx: 'automatic', write: false, minify: true,
		define: { 'process.env.NODE_ENV': '"production"', 'process.env': '{}', fetch: 'offlineStats' },
		alias: {
			'@/lib/quiz/pdf-browser': resolve('scripts/result-gallery/offline-pdf.ts'),
			'next/image': resolve('scripts/result-gallery/Image.tsx')
		}
	}).outputFiles as { path: string; text: string }[]
	const get = (ext: string) => files.find(f => f.path.endsWith(ext))!.text
	const css = tw.root.toString().replaceAll(':root', ':host') + get('.css')
	const bundle = get('.js')
	const images: Record<string, string> = {}
	for (const sample of samples) {
		for (const files of [comparisonIcon, sample.categoryArt, sample.art.strengths, sample.art.growth, sample.art.recommendations, sample.art.notice]) {
			if (!files) continue
			for (const src of Object.values(files)) {
				images[src] ??= 'data:image/' + src.split('.').pop() + ';base64,' + base64('public' + src)
			}
		}
	}
	for (const file of ['SkillQuiz.html', 'inline.html']) {
		const embed = file !== 'SkillQuiz.html'
		const data = JSON.stringify({ samples, images, logo, embed, css, pdfs: embed ? {} : pdfs })
		const js = `const offlineStats=async()=>new Response('{"offline":true}');window.gallery=${data};${bundle}`
		const page = `<!doctype html><html lang="ru"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><link rel="icon" href="data:image/png;base64,${logo}"><title>SkillQuiz · Результаты тестов</title><style>${faces}body{margin:0}${embed?'':'body{background:#fbfaf9}'}</style></head><body><div id="gallery"></div><script>${js.replaceAll('</script', '<\\/script')}</script></body></html>`
		writeFileSync(resolve(output, file),page)
	}
}
void build()
