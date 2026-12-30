import { readFileSync } from 'node:fs'
import { renderToStaticMarkup } from 'react-dom/server'
import sharp from 'sharp'
import type { QuizResult } from '../../lib/quiz/blocks'
import { pdfFontFiles, pdfSources, svgForPdf } from '../../lib/quiz/pdf-art'

const font = (name: string) => readFileSync('public/fonts/pdf/' + name, 'base64')
const fonts = {
	regular: font(pdfFontFiles.regular),
	semibold: font(pdfFontFiles.semibold),
	heading: font(pdfFontFiles.heading)
}
const logo = readFileSync('public/favicon-192x192.png', 'base64')

export async function pdfAssets(result: QuizResult) {
	const images = await Promise.all(Object.entries(pdfSources(result)).map(async ([id, source]) => {
		const input = 'src' in source ? 'public' + source.src :
			Buffer.from(svgForPdf(renderToStaticMarkup(source.element), source.size))
		const png = await sharp(input).png().toBuffer()
		return [id, png.toString('base64')]
	}))
	return { fonts, logo, art: Object.fromEntries(images) }
}
