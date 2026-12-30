import type { QuizResult } from '@/lib/quiz/blocks'

// У автономного файла нет сервера со шрифтами. PDF подготовлены тем же генератором при сборке.
export async function downloadResultPdf(result: QuizResult, _: unknown, name: string) {
	const a = document.createElement('a')
	a.href = 'data:application/pdf;base64,' + window.gallery.pdfs[result.quiz]
	a.download = name
	a.click()
}
