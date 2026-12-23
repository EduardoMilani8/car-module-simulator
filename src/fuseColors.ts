/** Cores padrão dos fusíveis de lâmina, por amperagem. */
const colors: Record<number, string> = { 5: '#c79a62', 10: '#d9262c', 15: '#2f7fd6', 20: '#f2c91d', 25: '#e8ecf0', 30: '#2f9d57' }
export const fuseColor = (amps: number | null) => (amps === null ? '#8a92a6' : colors[amps] ?? '#8a92a6')
