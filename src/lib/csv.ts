// Archivos para Excel (Respaldo): CSV separado por ";" y con BOM, para que Excel en español lo abra
// bien y con acentos.

export type Cell = string | number | null | undefined

export function toCsv(rows: Cell[][]): string {
  const cell = (v: Cell) => {
    const s = v === null || v === undefined ? '' : String(v)
    return /[";\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s
  }
  return '﻿' + rows.map((r) => r.map(cell).join(';')).join('\r\n')
}

/** Número con coma decimal (así lo lee Excel en español) */
export const num = (n: number | string | null | undefined) => String(Number(n ?? 0)).replace('.', ',')

export function download(name: string, content: string) {
  const url = URL.createObjectURL(new Blob([content], { type: 'text/csv;charset=utf-8' }))
  const a = document.createElement('a')
  a.href = url
  a.download = name
  document.body.appendChild(a)
  a.click()
  a.remove()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}
