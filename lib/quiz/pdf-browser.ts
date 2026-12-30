import { createRoot } from 'react-dom/client'
import { flushSync } from 'react-dom'
import type { QuizResult } from './blocks'
import { pdfFontFiles, pdfSources, svgForPdf, type PdfArtwork } from './pdf-art'

async function load(path: string) {
	const response = await fetch(path)
	if (!response.ok) throw new Error(`PDF: ${path} (${response.status})`)
	const bytes = new Uint8Array(await response.arrayBuffer())
	let binary = ''
	for (let i = 0; i < bytes.length; i += 0x8000) {
		binary += String.fromCharCode(...bytes.subarray(i, i + 0x8000))
	}
	return btoa(binary)
}

async function artwork(result: QuizResult) {
	const images: PdfArtwork = {}
	const container = document.createElement('div')
	const root = createRoot(container)
	const canvas = document.createElement('canvas')
	const ctx = canvas.getContext('2d')
	if (!ctx) throw new Error('PDF: нет Canvas 2D')
	try {
		for (const [id, source] of Object.entries(pdfSources(result))) {
			const image = new Image()
			if ('src' in source) image.src = source.src
			else {
				flushSync(() => root.render(source.element))
				const svg = svgForPdf(container.innerHTML, source.size)
				image.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg)
			}
			await image.decode()
			canvas.width = image.naturalWidth
			canvas.height = image.naturalHeight
			ctx.drawImage(image, 0, 0)
			images[id] = canvas.toDataURL('image/png').split(',')[1]
		}
		return images
	} finally {
		root.unmount()
		canvas.width = canvas.height = 0
	}
}

export async function browserPdfAssets(result: QuizResult) {
	const [regular, semibold, heading, logo, art] = await Promise.all([
		load('/fonts/pdf/' + pdfFontFiles.regular),
		load('/fonts/pdf/' + pdfFontFiles.semibold),
		load('/fonts/pdf/' + pdfFontFiles.heading),
		load('/favicon-192x192.png'),
		artwork(result)
	])
	return { fonts: { regular, semibold, heading }, logo, art }
}
