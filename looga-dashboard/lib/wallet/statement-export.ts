import type { Entry } from './ledger'
export const when = (date: string) =>
  new Intl.DateTimeFormat('fr-FR', {
    timeZone: 'Africa/Abidjan',
    dateStyle: 'short',
    timeStyle: 'short',
  }).format(new Date(date))
export function statement(rows: Entry[], excel: boolean) {
  const table = [
    [
      'Référence',
      'Date Abidjan',
      'Transaction',
      'Événement',
      'Billets',
      'Brut XOF',
      'Commission XOF',
      'Net XOF',
      'Statut',
    ],
    ...rows.map((r) => [
      r.id,
      when(r.date),
      r.type,
      r.event ?? '',
      r.quantity ?? '',
      r.gross ?? '',
      r.type === 'Vente' ? (r.fee ?? 'Indisponible') : '',
      r.net ?? 'Indisponible',
      r.status,
    ]),
  ]
  const safe = (v: string | number) => {
    const s = String(v).replace(/[\u0000-\u001f\u007f-\u009f]/g, ' ')
    return typeof v === 'string' && /^[\s\u200b]*[=+@-]/.test(s) ? "'" + s : s
  }
  if (!excel)
    return (
      '\ufeff' +
      table
        .map((row) => row.map((value) => '"' + safe(value).replaceAll('"', '""') + '"').join(';'))
        .join('\r\n')
    )
  const xml = (v: string | number) =>
    safe(v).replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;')
  return (
    '<?xml version="1.0" encoding="UTF-8"?><?mso-application progid="Excel.Sheet"?><Workbook xmlns="urn:schemas-microsoft-com:office:spreadsheet" xmlns:ss="urn:schemas-microsoft-com:office:spreadsheet"><Worksheet ss:Name="Transactions"><Table>' +
    table
      .map(
        (row) =>
          '<Row>' +
          row
            .map(
              (v) =>
                '<Cell><Data ss:Type="' +
                (typeof v === 'number' ? 'Number' : 'String') +
                '">' +
                xml(v) +
                '</Data></Cell>',
            )
            .join('') +
          '</Row>',
      )
      .join('') +
    '</Table></Worksheet></Workbook>'
  )
}
