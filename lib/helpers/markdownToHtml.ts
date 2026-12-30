import { remark } from 'remark'
import { visit } from 'unist-util-visit'
import html from 'remark-html'
import gfm from 'remark-gfm'

export default function markdownToHtml(markdown: string) {
	const headings: { id: string; title: string }[] = []
	const images: { url: string; alt: string; caption?: string }[] = []
	const processor = remark().use(gfm).use(html, { sanitize: false })
	const tree = processor.parse(markdown)
	visit(tree, 'paragraph', paragraph => {
		const node = paragraph.children[0]
		if (paragraph.children.length !== 1 || node?.type !== 'image') return
		const alt = node.alt ?? ''
		images.push({ url: node.url, alt, caption: node.title ?? undefined })
		node.data = {
			hProperties: {
				loading: 'lazy',
				decoding: 'async',
				...(node.url.endsWith('-steps.webp') && { width: 1200, height: 600 })
			}
		}
		paragraph.data = { hName: 'figure' }
		if (node.title)
			paragraph.children.push({
				type: 'text',
				value: node.title,
				data: { hName: 'figcaption' }
			})
	})
	visit(tree, 'heading', heading => {
		if (heading.depth !== 2) return
		let title = ''
		visit(heading, node => {
			if (node.type === 'text' || node.type === 'inlineCode')
				title += node.value
			if (node.type === 'image') title += node.alt ?? ''
		})
		const id = `section-${headings.length + 1}`
		heading.data = { ...heading.data, hProperties: { id } }
		headings.push({ id, title })
	})
	const content = processor
		.stringify(tree)
		.toString()
		.replace(
			/<a href="(https?:\/\/[^"]+)"/g,
			'<a href="$1" target="_blank" rel="noopener noreferrer"'
		)
		.replace(/<th>/g, '<th scope="col">')
		.replace(/<table>/g, '<div style="overflow-x:auto;margin:2rem 0"><table>')
		.replace(/<\/table>/g, '</table></div>')
	return { html: content, headings, images }
}
