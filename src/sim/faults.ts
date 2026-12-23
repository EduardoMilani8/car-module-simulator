/** Códigos no padrão VAG de cinco dígitos. Os de injeção são 16384 mais o número do código P. */
export const faultText: Record<number, string> = {
  668: 'Tensão do veículo, borne 30: sinal fora da faixa',
  1134: 'Buzina do alarme: circuito aberto',
  16519: 'P0135, aquecimento da sonda lambda 1: falha no circuito',
  16585: 'P0201, injetor do cilindro 1: falha no circuito',
  16586: 'P0202, injetor do cilindro 2: falha no circuito',
  16587: 'P0203, injetor do cilindro 3: falha no circuito',
  16588: 'P0204, injetor do cilindro 4: falha no circuito',
  16614: 'P0230, bomba de combustível: falha no circuito primário',
}

export const describeFault = (code: number): string => faultText[code] ?? 'Falha sem descrição'
