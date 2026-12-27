import { describe, expect, it } from 'vitest'
import { listZipEntriesFromBlob } from '../emulation/zip'
import { emptyDeck, emptyWorkbook, emptyWriter } from './models'
import { csvToWorkbook, deckToPptx, docxToWriter, pptxToDeck, workbookToCsv, workbookToXlsx, writerToDocx, xlsxToWorkbook } from './ooxml'

describe('office files', () => {
  it('writes a docx zip that can be read back', async () => {
    const doc = emptyWriter('Carta')
    doc.blocks[0].runs[0].text = 'Olá, Oficina'
    doc.blocks[0].runs[0].bold = true
    const blob = writerToDocx(doc)
    const entries = await listZipEntriesFromBlob(blob)
    expect(entries.some((entry) => entry.name === 'word/document.xml')).toBe(true)
    const back = await docxToWriter(blob, 'Carta')
    expect(back.blocks.some((block) => block.runs.some((run) => run.text.includes('Olá, Oficina')))).toBe(true)
  })

  it('keeps formulas when writing and reading xlsx', async () => {
    const book = emptyWorkbook('Contas')
    book.sheets[0].cells.A1 = { value: '2' }
    book.sheets[0].cells.A2 = { value: '3' }
    book.sheets[0].cells.A3 = { value: '=A1+A2' }
    const blob = workbookToXlsx(book)
    const back = await xlsxToWorkbook(blob, 'Contas')
    expect(back.sheets[0].cells.A3?.value).toBe('=A1+A2')
    expect(back.sheets[0].cells.A1?.value).toBe('2')
  })

  it('roundtrips csv', () => {
    const book = csvToWorkbook('nome,valor\nAna,10', 'Lista')
    expect(book.sheets[0].cells.A2?.value).toBe('Ana')
    expect(workbookToCsv(book)).toContain('Ana,10')
  })

  it('keeps a table in docx and slide text in pptx', async () => {
    const doc = emptyWriter('Tabela')
    doc.blocks.push({ id: 't1', type: 'table', runs: [{ text: '' }], table: [['Nome', 'Valor'], ['Ana', '10']] })
    const back = await docxToWriter(writerToDocx(doc), 'Tabela')
    expect(back.blocks.find((block) => block.type === 'table')?.table).toEqual([['Nome', 'Valor'], ['Ana', '10']])
    const deck = emptyDeck('Aula')
    deck.slides[0].objects[0].text = 'Bem-vindo'
    const slides = await pptxToDeck(deckToPptx(deck), 'Aula')
    expect(slides.slides[0].objects.some((object) => object.text.includes('Bem-vindo'))).toBe(true)
  })
})
