import { resultHighlights } from '@/content/result-highlights'

export function highlightParts(slug: string, paragraph: string) {
	const phrases = resultHighlights[slug] ?? []
	const parts: { start: number; text: string; marked: boolean }[] = []
	let offset = 0
	for (const { start, text } of phrases.map(text => ({ start: paragraph.indexOf(text), text })).sort((a, b) => a.start - b.start)) {
		if (start < offset) continue
		if (start > offset) parts.push({ start: offset, text: paragraph.slice(offset, start), marked: false })
		parts.push({ start, text, marked: true })
		offset = start + text.length
	}
	if (offset < paragraph.length) parts.push({ start: offset, text: paragraph.slice(offset), marked: false })
	return parts
}
