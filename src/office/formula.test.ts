import { describe, expect, it } from 'vitest'
import { displayResult, evaluateCell, shiftFormula } from './formula'

function sheet(cells: Record<string, string>) {
  return {
    get: (address: string) => cells[address.toUpperCase()] ?? '',
  }
}

describe('formula engine', () => {
  it('calculates arithmetic and cell references', () => {
    const lookup = sheet({ A1: '2', A2: '3', A3: '=A1+A2*4' })
    expect(displayResult(evaluateCell('A3', lookup, new Set(), true))).toBe('14')
  })

  it('sums a range and keeps absolute references when filling', () => {
    const lookup = sheet({ A1: '1', A2: '2', A3: '3', B1: '=SUM(A1:A3)' })
    expect(displayResult(evaluateCell('B1', lookup, new Set(), true))).toBe('6')
    expect(shiftFormula('=A1+$B$1', 1, 1)).toBe('=B2+$B$1')
  })

  it('reports division by zero and circular references', () => {
    expect(displayResult(evaluateCell('=1/0', sheet({})))).toBe('#DIV/0!')
    const lookup = sheet({ A1: '=B1', B1: '=A1' })
    expect(displayResult(evaluateCell('A1', lookup, new Set(), true))).toBe('#CIRC!')
  })

  it('evaluates IF, text and a financial payment', () => {
    expect(displayResult(evaluateCell('=IF(2>1,"sim","nao")', sheet({})))).toBe('sim')
    expect(displayResult(evaluateCell('=LEFT("Oficina",3)', sheet({})))).toBe('Ofi')
    const payment = Number(displayResult(evaluateCell('=PMT(0.01,12,1000)', sheet({}))))
    expect(payment).toBeLessThan(0)
  })

  it('calculates median, countif and date', () => {
    const lookup = sheet({ A1: '1', A2: '3', A3: '3', B1: '=MEDIAN(A1:A3)', B2: '=COUNTIF(A1:A3,"3")' })
    expect(displayResult(evaluateCell('B1', lookup, new Set(), true))).toBe('3')
    expect(displayResult(evaluateCell('B2', lookup, new Set(), true))).toBe('2')
    const count = sheet({ A1: 'x', A2: 'y', A3: 'x', B1: '=COUNTIF(A1:A3,"x")' })
    expect(displayResult(evaluateCell('B1', count, new Set(), true))).toBe('2')
    expect(displayResult(evaluateCell('=DATE(2008,5,9)', sheet({})))).toBe('2008-05-09')
  })

  it('looks up a rectangular table with VLOOKUP', () => {
    const lookup = sheet({ A1: 'Ana', B1: '10', C1: 'SP', A2: 'Bia', B2: '20', C2: 'RJ', D1: '=VLOOKUP("Bia",A1:C2,3,FALSE)' })
    expect(displayResult(evaluateCell('D1', lookup, new Set(), true))).toBe('RJ')
  })

  it('accepts Portuguese function names used in Excel 2007', () => {
    const lookup = sheet({ A1: '2', A2: '4', A3: '=SOMA(A1:A2)', A4: '=SE(A3>5,"ok","nao")' })
    expect(displayResult(evaluateCell('A3', lookup, new Set(), true))).toBe('6')
    expect(displayResult(evaluateCell('A4', lookup, new Set(), true))).toBe('ok')
  })

  it('reads a cell and a range from another sheet', () => {
    const lookup = {
      get: (address: string) => {
        if (address === 'PLANILHA2!A1') return '9'
        if (address === 'PLANILHA2!A2') return '4'
        if (address === 'B1') return '=Planilha2!A1'
        if (address === 'B2') return '=SOMA(Planilha2!A1:A2)'
        return ''
      },
    }
    expect(displayResult(evaluateCell('B1', lookup, new Set(), true))).toBe('9')
    expect(displayResult(evaluateCell('B2', lookup, new Set(), true))).toBe('13')
  })
})
