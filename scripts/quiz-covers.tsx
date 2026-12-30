/** Коллажи в стиле goose-cover. Отрисовываем компоненты тестов локально, без сервера. */
import { mkdirSync, readFileSync } from 'node:fs'
import { renderToStaticMarkup } from 'react-dom/server'
import { chromium } from '@playwright/test'
import sharp from 'sharp'
import { Bars, Gauge, Radar } from '../components/quiz/result/charts'
import { getAllQuizzes } from '../lib/quiz/catalog'
import { CATEGORY_UI } from '../lib/quiz/category-ui'
import { QUIZ_ICONS } from '../lib/quiz/quiz-icons'
import { buildResult } from '../lib/quiz/engine'
import { exampleAnswers, quizExample } from '../lib/quiz/example'
import type { AnyQuiz } from '../lib/quiz/types'

function scene(quiz: AnyQuiz) {
	const ui = CATEGORY_UI[quiz.category]
	const Icon = QUIZ_ICONS[quiz.slug] ?? ui.icon
	const { blocks } = buildResult(quiz, exampleAnswers(quiz))
	const chart = blocks.find(b => b.type === 'scaleChart')?.data
	const gauge = blocks.find(b => b.type === 'gauge')?.data
	const hero = blocks.find(b => b.type === 'hero')!.data
	const highlights = chart?.items
		.slice()
		.sort((a, b) => b.percent - a.percent)
		.slice(0, 2)
		.map(({ id, label, percent }) => ({ id, label, percent }))
	const figure = readFileSync(
		'public/images/figures/' + ui.figure + '-still.webp'
	).toString('base64')
	return renderToStaticMarkup(
		<main style={{ '--color': ui.color } as React.CSSProperties}>
			<div className='back paper'>
				{chart?.chart === 'radar' ? (
					<Radar items={chart.items} />
				) : (
					<div className='headline'>
						<div className='emblem'>
							<Icon size={112} strokeWidth={1.75} />
						</div>
						<strong>
							{hero.value ?? hero.eyebrow.replace(/^Ваш(а)? /, '')}
						</strong>
					</div>
				)}
			</div>
			<div className='front paper'>
				{highlights ? (
					<Bars items={highlights} />
				) : (
					gauge && (
						<>
							<strong>{gauge.label}</strong>
							<Gauge data={gauge} />
						</>
					)
				)}
			</div>
			{chart?.chart === 'radar' && (
				<div className='stamp'>
					<Icon size={106} strokeWidth={2} />
				</div>
			)}
			<div
				className='figure'
				style={{
					backgroundImage: 'url(data:image/webp;base64,' + figure + ')'
				}}
			/>
		</main>
	)
}

async function generate() {
	const styles = readFileSync('scripts/quiz-covers.css', 'utf8')
	const font = readFileSync('public/fonts/Onest-Bold.ttf').toString('base64')
	const selected = process.argv.slice(2)
	const quizzes = getAllQuizzes().filter(
		q => !selected.length || selected.includes(q.slug)
	)
	if (!quizzes.length) throw Error('Ни одного теста для обложек')
	mkdirSync('public/images/tests', { recursive: true })
	mkdirSync('.cache/quiz-covers', { recursive: true })
	const browser = await chromium.launch({
		executablePath:
			process.env.CHROME_PATH ??
			(process.platform === 'darwin'
				? '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'
				: undefined)
	})
	try {
		const page = await browser.newPage({
			viewport: { width: 1040, height: 585 },
			deviceScaleFactor: 2
		})
		for (const quiz of quizzes) {
			const example = quizExample(quiz)
			await page.setContent(
				`<!DOCTYPE html><html lang="ru"><style>@font-face{font-family:Onest;src:url(data:font/ttf;base64,${font})}${styles}</style>${scene(quiz)}</html>`
			)
			await page.evaluate(async () => {
				await document.fonts.ready
				for (const text of document.querySelectorAll<HTMLElement>(
					'.headline strong,.front li>div:first-child,.front strong'
				)) {
					let size = parseFloat(getComputedStyle(text).fontSize)
					while (
						(text.scrollWidth > text.clientWidth + 1 ||
							text.clientHeight > size * 2.3) &&
						size > 16
					) {
						size -= 1
						text.style.fontSize = size / 16 + 'rem'
					}
				}

				const radar = document.querySelector('.back>svg')

				if (radar) {
					const bounds = Array.from(
						radar.querySelectorAll<SVGPolygonElement>('polygon[fill=none]')
					)
						.at(-1)!
						.getBBox()
					radar.setAttribute(
						'viewBox',
						[
							bounds.x - 14,
							bounds.y - 14,
							bounds.width + 28,
							bounds.height + 28
						].join(' ')
					)
				}
			})
			const image = await page.screenshot({
				path: '.cache/quiz-covers/' + quiz.slug + '.png'
			})
			await sharp(image)
				.resize(example.width, example.height)
				.webp({ quality: 88 })
				.toFile('public' + example.src)
		}
	} finally {
		await browser.close()
	}
	process.stdout.write(`Обложек собрано: ${quizzes.length}\n`)
}
void generate()
