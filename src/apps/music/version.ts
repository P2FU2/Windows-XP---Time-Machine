export function bearshareVersion(date: string): string {
  if (date >= '2009-08-11') return 'BearShare 8.1'
  if (date >= '2009-05-27') return 'BearShare 8.0'
  if (date >= '2008-10-23') return 'BearShare 7.0'
  if (date >= '2006-08-17') return 'BearShare 6.0'
  return 'BearShare 5.2'
}

export function bearshareEra(date: string): 'classic' | 'v8' {
  return date >= '2009-05-27' ? 'v8' : 'classic'
}
