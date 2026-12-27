import { extractZipEntry, listZipEntriesFromBlob } from '../emulation/zip'
import { addressOf, columnName } from './formula'
import { emptyDeck, emptyWorkbook, emptyWriter, newId, type Deck, type Workbook, type WriterDoc } from './models'
import { utf8, writeZip, xmlEscape } from './zip'

async function blobText(blob: Blob): Promise<string> {
  if (typeof blob.text === 'function') return blob.text()
  if (typeof blob.arrayBuffer === 'function') return new TextDecoder().decode(await blob.arrayBuffer())
  return await new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => resolve(String(reader.result ?? ''))
    reader.onerror = () => reject(reader.error ?? new Error('Falha ao ler o arquivo'))
    reader.readAsText(blob)
  })
}

async function zipText(file: Blob, name: string): Promise<string> {
  const entries = await listZipEntriesFromBlob(file)
  const entry = entries.find((item) => item.name === name || item.name.endsWith(`/${name}`))
  if (!entry) return ''
  return blobText(await extractZipEntry(file, entry.name))
}

function decodeXml(value: string): string {
  return value
    .replaceAll('&amp;', '&')
    .replaceAll('&lt;', '<')
    .replaceAll('&gt;', '>')
    .replaceAll('&quot;', '"')
    .replaceAll('&apos;', "'")
}

export function writerToDocx(doc: WriterDoc): Blob {
  const paragraphs = doc.blocks
    .map((block) => {
      if (block.type === 'pagebreak') return '<w:p><w:r><w:br w:type="page"/></w:r></w:p>'
      if (block.type === 'table') {
        const rows = (block.table ?? []).map((row) => `<w:tr>${row.map((cell) => `<w:tc><w:p><w:r><w:t>${xmlEscape(cell)}</w:t></w:r></w:p></w:tc>`).join('')}</w:tr>`).join('')
        return `<w:tbl>${rows}</w:tbl>`
      }
      if (block.type === 'image') return `<w:p><w:r><w:t>${xmlEscape(block.alt || '[imagem]')}</w:t></w:r></w:p>`
      const runs = block.runs
        .map((run) => {
          const props = [
            run.bold ? '<w:b/>' : '',
            run.italic ? '<w:i/>' : '',
            run.underline ? '<w:u w:val="single"/>' : '',
            run.strike ? '<w:strike/>' : '',
            run.superscript ? '<w:vertAlign w:val="superscript"/>' : '',
            run.subscript ? '<w:vertAlign w:val="subscript"/>' : '',
            run.color ? `<w:color w:val="${run.color.replace('#', '')}"/>` : '',
            run.highlight ? `<w:highlight w:val="yellow"/>` : '',
            run.size ? `<w:sz w:val="${Math.round(run.size * 2)}"/>` : '',
            run.font ? `<w:rFonts w:ascii="${xmlEscape(run.font)}" w:hAnsi="${xmlEscape(run.font)}"/>` : '',
          ].join('')
          return `<w:r><w:rPr>${props}</w:rPr><w:t xml:space="preserve">${xmlEscape(run.text)}</w:t></w:r>`
        })
        .join('')
      const align = block.align && block.align !== 'left' ? `<w:jc w:val="${block.align === 'justify' ? 'both' : block.align}"/>` : ''
      const style = block.type === 'heading' ? `<w:pStyle w:val="Heading${block.level ?? 1}"/>` : ''
      return `<w:p><w:pPr>${style}${align}</w:pPr>${runs}</w:p>`
    })
    .join('')
  const document = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:body>${paragraphs}<w:sectPr><w:pgSz w:w="${doc.paper === 'A4' ? 11906 : 12240}" w:h="${doc.paper === 'A4' ? 16838 : 15840}" w:orient="${doc.orientation}"/><w:pgMar w:top="${doc.marginMm * 56}" w:right="${doc.marginMm * 56}" w:bottom="${doc.marginMm * 56}" w:left="${doc.marginMm * 56}"/></w:sectPr></w:body></w:document>`
  return writeZip([
    { name: '[Content_Types].xml', data: utf8(`<?xml version="1.0" encoding="UTF-8"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/></Types>`) },
    { name: '_rels/.rels', data: utf8(`<?xml version="1.0" encoding="UTF-8"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/></Relationships>`) },
    { name: 'word/document.xml', data: utf8(document) },
  ])
}

export async function docxToWriter(file: Blob, title: string): Promise<WriterDoc> {
  const xml = await zipText(file, 'word/document.xml')
  if (!xml) throw new Error('O arquivo DOCX não contém o documento.')
  const doc = emptyWriter(title)
  const blocks: WriterDoc['blocks'] = []
  const tables = [...xml.matchAll(/<w:tbl[\s>][\s\S]*?<\/w:tbl>/g)]
  const stripped = xml.replace(/<w:tbl[\s>][\s\S]*?<\/w:tbl>/g, '<!--TABLE-->')
  const paragraphs = [...stripped.matchAll(/<w:p[\s>][\s\S]*?<\/w:p>|<!--TABLE-->/g)]
  let tableIndex = 0
  for (const match of paragraphs) {
    if (match[0] === '<!--TABLE-->') {
      const tableXml = tables[tableIndex]?.[0] ?? ''
      tableIndex += 1
      const rows = [...tableXml.matchAll(/<w:tr[\s>][\s\S]*?<\/w:tr>/g)].map((row) =>
        [...row[0].matchAll(/<w:tc[\s>][\s\S]*?<\/w:tc>/g)].map((cell) =>
          [...cell[0].matchAll(/<w:t(?:\s[^>]*)?>([\s\S]*?)<\/w:t>/g)].map((item) => decodeXml(item[1])).join(''),
        ),
      )
      blocks.push({ id: newId('b'), type: 'table', runs: [{ text: '' }], table: rows.length ? rows : [['', ''], ['', '']] })
      continue
    }
    const chunk = match[0]
    if (/w:type="page"/.test(chunk)) {
      blocks.push({ id: newId('b'), type: 'pagebreak', runs: [{ text: '' }] })
      continue
    }
    const heading = /w:val="Heading([1-3])"/.exec(chunk)
    const texts = [...chunk.matchAll(/<w:t(?:\s[^>]*)?>([\s\S]*?)<\/w:t>/g)].map((item) => decodeXml(item[1]))
    blocks.push({
      id: newId('b'),
      type: heading ? 'heading' : 'paragraph',
      level: heading ? (Number(heading[1]) as 1 | 2 | 3) : undefined,
      align: 'left',
      runs: [{ text: texts.join(''), font: 'Calibri', size: heading ? 16 : 12, bold: Boolean(heading) }],
    })
  }
  doc.blocks = blocks.length ? blocks : emptyWriter(title).blocks
  return doc
}

export function writerToHtml(doc: WriterDoc): string {
  const body = doc.blocks
    .map((block) => {
      const inner = block.runs
        .map((run) => {
          let text = xmlEscape(run.text)
          if (run.bold) text = `<strong>${text}</strong>`
          if (run.italic) text = `<em>${text}</em>`
          if (run.underline) text = `<u>${text}</u>`
          return text
        })
        .join('')
      if (block.type === 'table') {
        const rows = (block.table ?? []).map((row) => `<tr>${row.map((cell) => `<td>${xmlEscape(cell)}</td>`).join('')}</tr>`).join('')
        return `<table>${rows}</table>`
      }
      if (block.type === 'image' && block.src) return `<p><img alt="${xmlEscape(block.alt ?? '')}" src="${block.src}"></p>`
      if (block.type === 'pagebreak') return '<hr>'
      const tag = block.type === 'heading' ? `h${block.level ?? 1}` : 'p'
      return `<${tag} style="text-align:${block.align ?? 'left'}">${inner}</${tag}>`
    })
    .join('')
  return `<!DOCTYPE html><html><head><meta charset="utf-8"><title>${xmlEscape(doc.title)}</title></head><body>${body}</body></html>`
}

export function writerToRtf(doc: WriterDoc): string {
  const body = doc.blocks
    .map((block) => block.runs.map((run) => `${run.bold ? '\\b ' : ''}${run.text.replace(/[\\{}]/g, '')}${run.bold ? '\\b0 ' : ''}`).join(''))
    .join('\\par ')
  return `{\\rtf1\\ansi ${body}}`
}

export function htmlToWriter(html: string, title: string): WriterDoc {
  const doc = emptyWriter(title)
  const text = html.replace(/<style[\s\S]*?<\/style>/gi, '').replace(/<[^>]+>/g, '\n')
  const lines = decodeXml(text).split(/\n+/).map((line) => line.trim()).filter(Boolean)
  doc.blocks = (lines.length ? lines : ['']).map((line) => ({
    id: newId('b'),
    type: 'paragraph',
    align: 'left',
    runs: [{ text: line, font: 'Calibri', size: 12 }],
  }))
  return doc
}

export function rtfToWriter(rtf: string, title: string): WriterDoc {
  const text = rtf.replace(/\\'[0-9a-fA-F]{2}/g, '').replace(/\\[a-z]+\d* ?/g, '').replace(/[{}]/g, '')
  return htmlToWriter(text, title)
}

export async function odtToWriter(file: Blob, title: string): Promise<WriterDoc> {
  const xml = await zipText(file, 'content.xml')
  if (!xml) throw new Error('O arquivo ODT não contém o texto.')
  return htmlToWriter(xml.replace(/<text:line-break\/>/g, '\n').replace(/<\/text:p>/g, '\n'), title)
}

export function deckToPptx(deck: Deck): Blob {
  const slides = deck.slides.map((slide, index) => {
    const shapes = slide.objects.map((object, objectIndex) => `<p:sp><p:nvSpPr><p:cNvPr id="${objectIndex + 2}" name="${xmlEscape(object.id)}"/><p:cNvSpPr/><p:nvPr/></p:nvSpPr><p:spPr/><p:txBody><a:bodyPr/><a:lstStyle/><a:p><a:r><a:t>${xmlEscape(object.text)}</a:t></a:r></a:p></p:txBody></p:sp>`).join('')
    return { name: `ppt/slides/slide${index + 1}.xml`, data: utf8(`<?xml version="1.0" encoding="UTF-8"?><p:sld xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" xmlns:p="http://schemas.openxmlformats.org/presentationml/2006/main"><p:cSld><p:spTree><p:nvGrpSpPr><p:cNvPr id="1" name=""/><p:cNvGrpSpPr/><p:nvPr/></p:nvGrpSpPr><p:grpSpPr/>${shapes}</p:spTree></p:cSld></p:sld>`) }
  })
  return writeZip([
    { name: '[Content_Types].xml', data: utf8(`<?xml version="1.0"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/ppt/presentation.xml" ContentType="application/vnd.openxmlformats-officedocument.presentationml.presentation.main+xml"/>${deck.slides.map((_, index) => `<Override PartName="/ppt/slides/slide${index + 1}.xml" ContentType="application/vnd.openxmlformats-officedocument.presentationml.slide+xml"/>`).join('')}</Types>`) },
    { name: '_rels/.rels', data: utf8(`<?xml version="1.0"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="ppt/presentation.xml"/></Relationships>`) },
    { name: 'ppt/presentation.xml', data: utf8(`<?xml version="1.0"?><p:presentation xmlns:p="http://schemas.openxmlformats.org/presentationml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><p:sldIdLst>${deck.slides.map((_, index) => `<p:sldId id="${256 + index}" r:id="rId${index + 1}"/>`).join('')}</p:sldIdLst></p:presentation>`) },
    { name: 'ppt/_rels/presentation.xml.rels', data: utf8(`<?xml version="1.0"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">${deck.slides.map((_, index) => `<Relationship Id="rId${index + 1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/slide" Target="slides/slide${index + 1}.xml"/>`).join('')}</Relationships>`) },
    ...slides,
  ])
}

export async function pptxToDeck(file: Blob, title: string): Promise<Deck> {
  const deck = emptyDeck(title)
  const entries = await listZipEntriesFromBlob(file)
  const slides = entries.filter((entry) => /ppt\/slides\/slide\d+\.xml$/.test(entry.name)).sort((a, b) => a.name.localeCompare(b.name, undefined, { numeric: true }))
  if (!slides.length) throw new Error('O arquivo PPTX não contém slides.')
  deck.slides = []
  for (const [index, entry] of slides.entries()) {
    const xml = await blobText(await extractZipEntry(file, entry.name))
    const texts = [...xml.matchAll(/<a:t[^>]*>([\s\S]*?)<\/a:t>/g)].map((item) => decodeXml(item[1])).filter(Boolean)
    deck.slides.push({
      id: newId('sl'),
      title: texts[0] || `Slide ${index + 1}`,
      background: '#1f4e79',
      notes: '',
      transition: 'none',
      objects: (texts.length ? texts : ['']).map((text, objectIndex) => ({
        id: newId('o'),
        type: 'text',
        x: 60,
        y: 80 + objectIndex * 70,
        w: 840,
        h: 60,
        text,
        fill: 'transparent',
        color: '#ffffff',
        fontSize: objectIndex === 0 ? 32 : 20,
        bold: objectIndex === 0,
      })),
    })
  }
  return deck
}

export function workbookToCsv(book: Workbook): string {
  const sheet = book.sheets[book.active] ?? book.sheets[0]
  let maxRow = 0
  let maxCol = 0
  for (const address of Object.keys(sheet.cells)) {
    const match = /^([A-Z]+)(\d+)$/.exec(address)
    if (!match) continue
    maxRow = Math.max(maxRow, Number(match[2]))
    let col = 0
    for (const char of match[1]) col = col * 26 + (char.charCodeAt(0) - 64)
    maxCol = Math.max(maxCol, col)
  }
  const lines: string[] = []
  for (let row = 1; row <= Math.max(1, maxRow); row++) {
    const cells: string[] = []
    for (let col = 0; col < Math.max(1, maxCol); col++) {
      const value = sheet.cells[`${columnName(col)}${row}`]?.value ?? ''
      cells.push(/[",\n]/.test(value) ? `"${value.replaceAll('"', '""')}"` : value)
    }
    lines.push(cells.join(','))
  }
  return lines.join('\n')
}

function parseCsvLine(line: string): string[] {
  const cells: string[] = []
  let current = ''
  let quoted = false
  for (let i = 0; i < line.length; i++) {
    const char = line[i]
    if (quoted) {
      if (char === '"' && line[i + 1] === '"') {
        current += '"'
        i += 1
      } else if (char === '"') quoted = false
      else current += char
    } else if (char === '"') quoted = true
    else if (char === ',') {
      cells.push(current)
      current = ''
    } else current += char
  }
  cells.push(current)
  return cells
}

export function csvToWorkbook(csv: string, title: string): Workbook {
  const book = emptyWorkbook(title)
  const sheet = book.sheets[0]
  csv.split(/\r?\n/).forEach((line, row) => {
    if (!line) return
    parseCsvLine(line).forEach((value, col) => {
      if (value) sheet.cells[addressOf(col, row)] = { value }
    })
  })
  return book
}

export function workbookToXlsx(book: Workbook): Blob {
  const sheetsXml = book.sheets
    .map((sheet, index) => {
      const rows = new Map<number, string[]>()
      for (const [address, cell] of Object.entries(sheet.cells)) {
        const match = /^([A-Z]+)(\d+)$/.exec(address)
        if (!match) continue
        const row = Number(match[2])
        const formula = cell.value.startsWith('=')
        const body = formula
          ? `<c r="${address}"><f>${xmlEscape(cell.value.slice(1))}</f></c>`
          : `<c r="${address}" t="inlineStr"><is><t>${xmlEscape(cell.value)}</t></is></c>`
        const list = rows.get(row) ?? []
        list.push(body)
        rows.set(row, list)
      }
      const rowXml = [...rows.entries()]
        .sort((a, b) => a[0] - b[0])
        .map(([row, cells]) => `<row r="${row}">${cells.join('')}</row>`)
        .join('')
      return { index, name: sheet.name, xml: `<?xml version="1.0" encoding="UTF-8"?><worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><sheetData>${rowXml}</sheetData></worksheet>` }
    })
  const workbook = `<?xml version="1.0" encoding="UTF-8"?><workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheets>${sheetsXml
    .map((sheet) => `<sheet name="${xmlEscape(sheet.name)}" sheetId="${sheet.index + 1}" r:id="rId${sheet.index + 1}"/>`)
    .join('')}</sheets></workbook>`
  const rels = `<?xml version="1.0" encoding="UTF-8"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">${sheetsXml
    .map((sheet) => `<Relationship Id="rId${sheet.index + 1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet${sheet.index + 1}.xml"/>`)
    .join('')}</Relationships>`
  const types = `<?xml version="1.0" encoding="UTF-8"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>${sheetsXml
    .map((sheet) => `<Override PartName="/xl/worksheets/sheet${sheet.index + 1}.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>`)
    .join('')}</Types>`
  return writeZip([
    { name: '[Content_Types].xml', data: utf8(types) },
    { name: '_rels/.rels', data: utf8(`<?xml version="1.0" encoding="UTF-8"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>`) },
    { name: 'xl/workbook.xml', data: utf8(workbook) },
    { name: 'xl/_rels/workbook.xml.rels', data: utf8(rels) },
    ...sheetsXml.map((sheet) => ({ name: `xl/worksheets/sheet${sheet.index + 1}.xml`, data: utf8(sheet.xml) })),
  ])
}

export async function xlsxToWorkbook(file: Blob, title: string): Promise<Workbook> {
  const book = emptyWorkbook(title)
  const workbook = await zipText(file, 'xl/workbook.xml')
  const names = [...workbook.matchAll(/<sheet [^>]*name="([^"]+)"/g)].map((match) => decodeXml(match[1]))
  const entries = await listZipEntriesFromBlob(file)
  const sheetFiles = entries.filter((entry) => /xl\/worksheets\/sheet\d+\.xml$/.test(entry.name)).sort((a, b) => a.name.localeCompare(b.name))
  book.sheets = []
  for (let i = 0; i < sheetFiles.length; i++) {
    const xml = await blobText(await extractZipEntry(file, sheetFiles[i].name))
    const sheet = emptyWorkbook().sheets[0]
    sheet.name = names[i] || `Planilha${i + 1}`
    for (const match of xml.matchAll(/<c r="([A-Z]+\d+)"([^>]*)>([\s\S]*?)<\/c>/g)) {
      const formula = /<f>([\s\S]*?)<\/f>/.exec(match[3])
      const inline = /<t[^>]*>([\s\S]*?)<\/t>/.exec(match[3])
      const numeric = /<v>([\s\S]*?)<\/v>/.exec(match[3])
      const value = formula ? `=${decodeXml(formula[1])}` : decodeXml(inline?.[1] ?? numeric?.[1] ?? '')
      if (value) sheet.cells[match[1]] = { value }
    }
    book.sheets.push(sheet)
  }
  if (!book.sheets.length) return emptyWorkbook(title)
  return book
}
