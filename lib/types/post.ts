export type Post = {
	slug: string
	title: string
	coverImage?: string
	coverAlt: string
	related: string[]
	moreTests: string[]
	/** Описание для листинга и meta description */
	excerpt: string
	/** YYYY-MM-DD */
	date: string
	/** Дата обновления, если статью правили */
	updated?: string
	author: { name: string; picture: string; url?: string; type?: 'Person' | 'Organization' }
	/** Слаги тестов, которые упоминаются в статье: показываются после неё */
	tests: string[]
	/** Тексты в markdown */
	content: string
}
