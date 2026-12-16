import { writeFileSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const pageCount = 12
const objects = [
  '<< /Type /Catalog /Pages 2 0 R >>',
  '',
]

const pageIds = []
for (let page = 1; page <= pageCount; page += 1) {
  const content = `BT /F1 12 Tf 72 720 Td (Harbour book page ${page}. Licence IE-44821. Revenue EUR 2,150,000.) Tj ET`
  objects.push(`<< /Length ${content.length} >>\nstream\n${content}\nendstream`)
  const contentId = objects.length
  objects.push(
    `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Contents ${contentId} 0 R /Resources << /Font << /F1 FONT_ID 0 R >> >> >>`,
  )
  pageIds.push(objects.length)
}

objects[1] = `<< /Type /Pages /Kids [${pageIds.map((id) => `${id} 0 R`).join(' ')}] /Count ${pageCount} >>`
objects.push('<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>')
const fontId = objects.length

for (let index = 0; index < objects.length; index += 1) {
  objects[index] = objects[index].replaceAll('FONT_ID', String(fontId))
}

let pdf = '%PDF-1.4\n'
const offsets = [0]
for (let index = 0; index < objects.length; index += 1) {
  offsets.push(Buffer.byteLength(pdf, 'utf8'))
  pdf += `${index + 1} 0 obj\n${objects[index]}\nendobj\n`
}

const xrefStart = Buffer.byteLength(pdf, 'utf8')
pdf += `xref\n0 ${objects.length + 1}\n`
pdf += '0000000000 65535 f \n'
for (let index = 1; index <= objects.length; index += 1) {
  pdf += `${String(offsets[index]).padStart(10, '0')} 00000 n \n`
}
pdf += `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xrefStart}\n%%EOF\n`

const outPath = path.join(path.dirname(fileURLToPath(import.meta.url)), 'long-book.pdf')
writeFileSync(outPath, pdf)
console.log(`Wrote ${outPath} (${Buffer.byteLength(pdf)} bytes, ${pageCount} pages, font ${fontId})`)
