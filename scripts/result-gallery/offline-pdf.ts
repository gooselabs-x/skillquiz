// У автономного файла нет сервера со шрифтами. PDF подготовлены тем же генератором при сборке.
export async function downloadResultPdf(quiz: string) {
	const a = document.createElement('a')
	a.href = 'data:application/pdf;base64,' + window.gallery.pdfs[quiz]
	a.download = `skillquiz-${quiz}.pdf`
	a.click()
	return 'downloaded'
}
