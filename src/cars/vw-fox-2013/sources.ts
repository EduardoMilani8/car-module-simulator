import type { Source } from '../types'

export const sources: Source[] = [
  {
    id: 'ssp349',
    title: 'Volkswagen, programa autodidático 349: The Fox 2006',
    url: 'https://manualmachine.com/volkswagen/fox2006/27181575-self-study-program',
    used: 'Redes CAN (tração 500 kbit/s, conforto 100 kbit/s), nomes dos módulos, funções da central de conforto e tomada de diagnóstico sob a coluna. É o Fox europeu de 2006, da mesma família.',
  },
  {
    id: 'manual',
    title: 'Volkswagen, manual de instruções do Fox (edição 2015)',
    url: 'https://www.vw.com.br/idhub/content/dam/onehub_pkw/importers/br/literatura-de-bordo/manual-fox/my-2015_153-5b1-fox-66.pdf',
    used: 'Motor CCRA, travamento automático a cerca de 20 km/h, Coming Home. É a edição mais próxima que a VW publica; a de 2013 não está no site.',
  },
  {
    id: 'fusiveis',
    title: 'Opinautos, caixa de fusíveis do Fox 2013',
    url: 'https://www.opinautos.com.br/br/volkswagen/fox/info/fusiveis/2013/gen-2',
    used: 'Fusíveis 1 a 48 até março de 2013, porta-relés e a mudança da elétrica em abril de 2013.',
  },
  {
    id: 'fusiveis2',
    title: 'Opinautos, caixa de fusíveis do Fox 2015',
    url: 'https://www.opinautos.com.br/volkswagen/fox/info/fusiveis/2015',
    used: 'Funções dos fusíveis da elétrica nova, com BFM ou BCM.',
  },
  {
    id: 'crossfox',
    title: 'Opinautos, fusíveis do CrossFox 2013',
    url: 'https://www.opinautos.com/volkswagen/cross-fox/info/fusibles/2013',
    used: 'Amperagens da elétrica nova, a partir de abril de 2013.',
  },
  {
    id: 'conforto',
    title: 'Índice do esquema elétrico: sistema de conforto, Fox 2011',
    url: 'https://portal-diagnostov.com/en-gb/2021/01/24/6642996-vw-fox-2011-convenience-system-wiring-diagrams-pin-connector-location/',
    used: 'Peças ligadas à central de conforto J393 e conectores citados junto dela.',
  },
  {
    id: 'motor',
    title: 'Índice do esquema elétrico: motor 1.6 CCRA, Fox 2009',
    url: 'https://portal-diagnostov.com/en/2021/01/24/6642941-vw-fox-2009-1-6l-engine-ccra-f0a-wiring-diagrams-pin-connector-locatio/',
    used: 'Conector de 80 pinos da central do motor, relés e pontos de massa.',
  },
  {
    id: 'j519',
    title: 'Índice do esquema elétrico: motor 1.6, Fox 2015',
    url: 'https://portal-diagnostov.com/6643275-vw-fox-2015-1-6l-engine-cwsa-wiring-diagrams-pin-connector-location',
    used: 'Conectores de 73 pinos: um na versão BFM (T73a) e dois na versão BCM (T73b e T73c).',
  },
  {
    id: 'kostal',
    title: 'RCP Automotive, módulo de conforto do Fox 11 a 13',
    url: 'https://www.rcpautomotive.com.br/modulo-conforto-2-portas-travamento-alarme-rf-vw-fox-11-13.html',
    used: 'Número da peça 5Z3 959 433 B e fabricante Kostal.',
  },
  {
    id: 'rosstech',
    title: 'Ross-Tech Wiki, sistema de conforto do Fox (5Z)',
    url: 'https://wiki.ross-tech.com/wiki/index.php/VW_Fox_(5Z)_Comfort_System',
    used: 'Endereço 46 e canal de adaptação 011, que casa o controle remoto.',
  },
  {
    id: 'tp20',
    title: 'Crate ecu_diagnostics, transporte VW TP 2.0',
    url: 'https://docs.rs/crate/ecu_diagnostics/0.107.2/source/src/hardware/vwtp.rs',
    used: 'Formato dos quadros CAN que aparecem no monitor.',
  },
]
