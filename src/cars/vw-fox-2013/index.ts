import type { CarDefinition } from '../types'
import { fusesFromApril2013, fusesUntilMarch2013 } from './fuses'
import { modulesFor } from './modules'
import { sources } from './sources'

export const fox2013: CarDefinition = {
  id: 'vw-fox-2013',
  name: 'VW Fox 2013',
  engine: '1.6 Total Flex, código CCRA',
  specs: [
    { label: 'Potência', value: '101 cv gasolina, 104 cv etanol' },
    { label: 'Cilindrada', value: '1.598 cm³' },
    { label: 'Comprimento', value: '3.823 mm' },
    { label: 'Entre-eixos', value: '2.465 mm' },
  ],
  eras: [
    {
      id: 'ate-mar-2013',
      label: 'Feito até março de 2013',
      hint: 'Central de conforto J393, endereço 46',
    },
    {
      id: 'desde-abr-2013',
      label: 'Feito a partir de abril de 2013',
      hint: 'Módulo BFM ou BCM J519, endereço 09',
    },
  ],
  modules: modulesFor,
  fuses: (era) =>
    era === 'desde-abr-2013'
      ? {
          fuses: fusesFromApril2013,
          note: 'Onde aparece um traço, a fonte não informa a amperagem. Confira na etiqueta da tampa.',
        }
      : {
          fuses: fusesUntilMarch2013,
          note: 'Tabela dos suportes SB e SC. Confira sempre com a etiqueta da tampa do seu carro.',
        },
  sources,
}
