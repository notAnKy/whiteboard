/**
 * Export as PDF: the exported SVG drawn into a one-page PDF as vectors (sharp when zoomed or
 * printed). The PDF libraries are big, so they're only loaded the first time someone exports a PDF.
 */

/** PDF pages can't be bigger than about 14,400 points a side; bigger drawings are scaled down to fit. */
const MAX_PAGE = 14000

export async function svgToPdf(svg: string, width: number, height: number): Promise<Blob> {
  const [{ jsPDF }, { svg2pdf }] = await Promise.all([import('jspdf'), import('svg2pdf.js')])
  const scale = Math.min(1, MAX_PAGE / Math.max(width, height))
  const w = width * scale
  const h = height * scale
  // One board pixel is one point on the page.
  const pdf = new jsPDF({ orientation: w > h ? 'landscape' : 'portrait', unit: 'pt', format: [w, h], compress: true })

  // svg2pdf reads sizes and styles from a live SVG, so it's put in the page (out of sight) while it works.
  const holder = document.createElement('div')
  holder.style.cssText = 'position:fixed;left:-100000px;top:0;visibility:hidden'
  holder.innerHTML = svg
  document.body.appendChild(holder)
  try {
    const element = holder.querySelector('svg')
    if (!element) throw new Error('No drawing to export')
    await svg2pdf(element, pdf, { x: 0, y: 0, width: w, height: h })
  } finally {
    holder.remove()
  }
  return pdf.output('blob')
}
