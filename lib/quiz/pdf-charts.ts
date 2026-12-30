import type { GaugeData, ScaleChartData } from './blocks'
import { gaugeStyles } from './gauge'
import { clean, ink, INNER, muted, stack, tint, white, type Color, type Layout, type Piece } from './pdf-layout'

export function charts(l: Layout, accent: Color) {
	const { doc, font, width, box, text } = l
	function track(x: number, y: number, w: number, h: number, paint: () => void) {
		doc.saveGraphicsState()
		doc.roundedRect(x, y, w, h, h / 2, h / 2, null).clip().discardPath()
		paint()
		doc.restoreGraphicsState()
		doc.setDrawColor(...ink).setLineWidth(0.38).roundedRect(x, y, w, h, h / 2, h / 2)
	}
	function gauge(data: GaugeData): Piece {
		const fills = gaugeStyles(data.segments)
		let row = 0
		let left = 0
		const legend = data.segments.map((s, i) => {
			const style = s.active ? 'semibold' : 'regular'
			const label = data.scoreLabel ? `${s.label} · от ${s.from}%` : s.label
			const w = Math.min(INNER, width(label, 8.5, style) + 4)
			if (left + w > INNER) {
				left = 0
				row++
			}
			const point = { left, row, s, label, ...fills[i] }
			left += w + 4
			return point
		})
		return { h: 30 + row * 5, draw(x, y) {
			const mark = x + INNER * data.percent / 100
			const w = width(data.valueLabel, 9, 'semibold') + 6
			const start = Math.max(x, Math.min(mark - w / 2, x + INNER - w))
			box(start, y, w, 7, ink, 2, 0)
			font(9, 'semibold', white)
			doc.text(clean(data.valueLabel), start + w / 2, y + 4.65, { align: 'center' })
			track(x, y + 10, INNER, 5, () => {
				for (const [i, segment] of data.segments.entries()) {
					const sx = x + INNER * segment.from / 100
					const w = INNER * (segment.to - segment.from) / 100
					doc.setFillColor(...fills[i].color).rect(sx, y + 10, w, 5, 'F')
					if (fills[i].striped) {
						doc.saveGraphicsState()
						doc.rect(sx, y + 10, w, 5, null).clip().discardPath()
						doc.setDrawColor(...ink).setLineWidth(0.25)
						for (let dx = -5; dx < w; dx += 2.4) doc.line(sx + dx, y + 15, sx + dx + 5, y + 10)
						doc.restoreGraphicsState()
					}
					if (i) doc.setDrawColor(...ink).setLineWidth(0.25).line(sx, y + 10, sx, y + 15)
				}
			})
			doc.setDrawColor(...white).setLineWidth(0.45).setFillColor(...ink)
			doc.roundedRect(mark - 0.8, y + 8.6, 1.6, 7.8, 0.8, 0.8, 'FD')
			font(8.5, 'regular', muted)
			doc.text(clean(data.lowLabel), x, y + 20)
			doc.text(clean(data.highLabel), x + INNER, y + 20, { align: 'right' })
			for (const { left, row, s, label, color, striped } of legend) {
				const top = y + 26 + row * 5
				doc.setDrawColor(...ink).setLineWidth(0.25).setFillColor(...color).circle(x + left + 1.2, top - 1, 1.15, 'FD')
				if (striped) doc.line(x + left + 0.4, top - 0.2, x + left + 2, top - 1.8)
				font(8.5, s.active ? 'semibold' : 'regular', s.active ? ink : muted)
				doc.text(clean(label), x + left + 3.8, top)
			}
		} }
	}
	function bar(label: string, value: string, percent: number, w = INNER, num?: number, active = false): Piece {
		const gap = num ? 8 : 0
		const name = text(label, w - gap - width(value, 9, 'semibold') - 3, 9.5, 'semibold')
		return { h: name.h + 5.5, draw(x, y) {
			if (num) {
				box(x, y, 5.5, 5.5, active ? accent : [241, 239, 234], 2.75, 0)
				font(8, 'semibold')
				doc.text(String(num), x + 2.75, y + 3.75, { align: 'center' })
			}
			name.draw(x + gap, y)
			font(9, 'semibold')
			doc.text(clean(value), x + w, y + 3.5, { align: 'right' })
			const top = y + name.h + 1.2
			track(x + gap, top, w - gap, 3.8, () => {
				if (percent > 0) doc.setFillColor(...accent).rect(x + gap, top, (w - gap) * percent / 100, 3.8, 'F')
			})
		} }
	}
	function radar(data: ScaleChartData): Piece {
		const bars = stack(data.items.map((s, i) => bar(s.label, s.percent + '%', s.percent, INNER - 77, i + 1, s.id === data.focusId)), 1.65)
		const h = Math.max(72, bars.h)
		return { h, draw(x, y) {
			bars.draw(x + 77, y + (h - bars.h) / 2)
			const coords = (i: number, r: number) => {
				const a = 2 * Math.PI * i / data.items.length - Math.PI / 2
				return { x: x + 35 + r * Math.cos(a), y: y + h / 2 + r * Math.sin(a) }
			}
			const polygon = (radius?: number) => {
				data.items.forEach((s, i) => {
					const p = coords(i, radius ?? s.percent * 0.27)
					if (i) doc.lineTo(p.x, p.y)
					else doc.moveTo(p.x, p.y)
				})
				doc.close()
			}
			doc.setLineWidth(0.28).setDrawColor(202, 202, 202)
			for (const r of [6.75, 13.5, 20.25, 27]) {
				polygon(r)
				doc.stroke()
			}
			data.items.forEach((_, i) => {
				const p = coords(i, 27)
				doc.line(x + 35, y + h / 2, p.x, p.y)
			})
			doc.setDrawColor(...ink).setFillColor(...tint(accent, 0.7)).setLineWidth(0.58)
			polygon()
			doc.fillStroke()
			data.items.forEach((s, i) => {
				const p = coords(i, s.percent * 0.27)
				const active = data.focusId === s.id
				doc.setFillColor(...(active ? accent : ink)).circle(p.x, p.y, active ? 1.65 : 0.95, 'FD')
				const n = coords(i, 32.5)
				box(n.x - 3, n.y - 3, 6, 6, active ? accent : [244, 242, 238], 3, 0.25)
				font(8.5, 'semibold')
				doc.text(String(i + 1), n.x, n.y + 1, { align: 'center' })
			})
		} }
	}
	return { gauge, radar, bar }
}
