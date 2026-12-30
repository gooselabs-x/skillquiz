import { jsPDF } from 'jspdf'
import type { PdfArtwork } from './pdf-art'

export type Color = [number, number, number]
export const ink: Color = [18, 18, 18]
export const white: Color = [255, 255, 255]
export const muted: Color = [85, 81, 74]
export const green: Color = [24, 139, 91]
export const red: Color = [203, 47, 53]
export const orange: Color = [229, 105, 24]
export const tint = (color: Color, strength: number) =>
	color.map(c => Math.round(255 + (c - 255) * strength)) as Color

export type PdfFonts = Record<'regular' | 'semibold' | 'heading', string>
export type Piece = { h: number; draw: (x: number, y: number) => void }
export type Section = { title?: string; icon?: string; items: Piece[]; fill?: Color; gap?: number; bare?: boolean }

const M = 13
const W = 210 - M * 2
export const PAD = 6
export const INNER = W - 2 * PAD
const TOP = 24
const BOTTOM = 280
const GAP = 4
export const clean = (s: string) => s.replace(/[^ -~ -ÿЀ-џ‐-›₽№™←-↓−≈≠≤≥ \n]/g, '').trim()

export function stack(items: Piece[], gap = 2): Piece {
	return {
		h: items.reduce((total, item) => total + item.h, 0) + gap * Math.max(0, items.length - 1),
		draw(x, y) {
			for (const item of items) {
				item.draw(x, y)
				y += item.h + gap
			}
		}
	}
}

export function layout(fonts: PdfFonts, art: PdfArtwork) {
	const doc = new jsPDF({ unit: 'mm', format: 'a4', compress: true, putOnlyUsedFonts: true })
	for (const [style, data] of Object.entries(fonts)) {
		const file = style + '.ttf'
		doc.addFileToVFS(file, data)
		doc.addFont(file, 'SkillQuiz', style)
	}
	const font = (size: number, style: keyof PdfFonts = 'regular', color: Color = ink) => {
		doc.setFont('SkillQuiz', style)
		doc.setFontSize(size)
		doc.setTextColor(...color)
	}
	const width = (label: string, size: number, style: keyof PdfFonts = 'regular') => {
		font(size, style)
		return doc.getTextWidth(clean(label))
	}
	function text(label: string, w = INNER, size = 10.5, style: keyof PdfFonts = 'regular', color: Color = ink,
		highlight?: { fill: Color; marks: { start: number; text: string }[] }
	): Piece {
		font(size, style)
		const source = clean(label)
		const lines: string[] = doc.splitTextToSize(source, w)
		const lh = size * (style === 'heading' ? 0.435 : 0.49)
		return {
			h: lines.length * lh,
			draw(x, y) {
				font(size, style, color)
				let offset = 0
				lines.forEach((line, i) => {
					if (highlight) {
						const pos = source.indexOf(line, offset)
						if (pos >= 0) {
							for (const { start, text } of highlight.marks) {
								const from = Math.max(0, start - pos)
								const to = Math.min(line.length, start + text.length - pos)
								if (to <= from) continue
								const left = doc.getTextWidth(line.slice(0, from))
								const length = doc.getTextWidth(line.slice(from, to))
								doc.setFillColor(...highlight.fill).rect(x + left, y + (i + 0.14) * lh, length, lh * 0.78, 'F')
							}
							offset = pos + line.length
						}
					}
					doc.text(line, x, y + (i + 0.74) * lh)
				})
			}
		}
	}
	function box(x: number, y: number, w: number, h: number, fill: Color, radius = 4.6, stroke = 0.45) {
		doc.setDrawColor(...ink)
		doc.setFillColor(...fill)
		doc.setLineWidth(stroke)
		doc.roundedRect(x, y, w, h, radius, radius, stroke ? 'FD' : 'F')
	}
	function image(id: string, x: number, y: number, side: number) {
		doc.addImage(art[id], 'PNG', x, y, side, side, id, 'FAST')
	}
	function card(section: Section, content: Piece, w = W): Piece {
		if (section.bare) return content
		const title = section.title && text(section.title, w - 2 * PAD - (section.icon ? 8 : 0), 15, 'heading')
		const h = content.h + 2 * PAD + (title ? title.h + 3.5 : 0)
		return { h, draw(x, y) {
			box(x, y, w, h, section.fill ?? white)
			if (title) {
				if (section.icon) image(section.icon, x + PAD, y + PAD + 0.45, 5.5)
				title.draw(x + PAD + (section.icon ? 8 : 0), y + PAD)
			}
			content.draw(x + PAD, y + h - PAD - content.h)
		} }
	}

	// Переносим только целые строки карточек. На новой странице заголовок повторяется.
	// Из равных по числу страниц раскладок предпочитаем целые карточки и равномерную загрузку.
	function pages(sections: Section[]) {
		const rows = sections.flatMap(section => {
			const extra = card(section, { h: 0, draw() {} }).h
			return section.items.map(item => ({ section, item, extra }))
		})
		const height = BOTTOM - TOP
		const cost = Array<number>(rows.length + 1).fill(Infinity)
		const end: number[] = []
		cost[rows.length] = 0
		for (let i = rows.length - 1; i >= 0; i--) {
			let used = 0
			for (let j = i; j < rows.length; j++) {
				const { section, item, extra } = rows[j]
				used += item.h + (i === j ? extra : rows[j - 1].section === section ? section.gap ?? 3 : GAP + extra)
				if (used > height) break
				const split = rows[j + 1]?.section === section
				const score = cost[j + 1] + 3 + (split ? 0.22 : 0) + ((height - used) / height) ** 2
				if (score < cost[i]) {
					cost[i] = score
					end[i] = j + 1
				}
			}
			if (!end[i]) throw new Error(`Элемент PDF не помещается на A4: ${rows[i].section.title}`)
		}
		for (let i = 0; i < rows.length;) {
			if (i) doc.addPage()
			const until = end[i]
			let y = TOP
			while (i < until) {
				const { section } = rows[i]
				const items: Piece[] = []
				while (i < until && rows[i].section === section) items.push(rows[i++].item)
				const group = stack(items, section.gap ?? 3)
				const block = card(section, group)
				block.draw(M, y)
				y += block.h + GAP
			}
		}
	}
	return { doc, text, font, width, box, image, card, pages }
}

export type Layout = ReturnType<typeof layout>
