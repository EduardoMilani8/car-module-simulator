import type { CarModule, GuideStep, Vec3 } from '../types'

/** Pontos do carro usados mais de uma vez. */
export const P = {
  battery: [1.52, 0.8, -0.5] as Vec3,
  fuseBox: [0.66, 0.79, -0.655] as Vec3,
  obd: [0.52, 0.6, -0.36] as Vec3,
  cluster: [0.7, 0.99, -0.36] as Vec3,
  engine: [1.42, 0.66, 0.08] as Vec3,
  horn: [1.86, 0.5, -0.34] as Vec3,
  lampFL: [1.8, 0.74, -0.6] as Vec3,
  lampFR: [1.8, 0.74, 0.6] as Vec3,
  lampRL: [-1.7, 0.92, -0.62] as Vec3,
  lampRR: [-1.7, 0.92, 0.62] as Vec3,
  doorFL: [0.2, 0.66, -0.77] as Vec3,
  doorFR: [0.2, 0.66, 0.77] as Vec3,
  doorRL: [-0.72, 0.66, -0.77] as Vec3,
  doorRR: [-0.72, 0.66, 0.77] as Vec3,
  dome: [0.12, 1.47, 0] as Vec3,
  tailgate: [-1.74, 0.72, 0] as Vec3,
  pump: [-0.62, 0.36, 0.18] as Vec3,
}

const outside: Vec3 = [1.9, 1.75, -3.3]
const throughDoor: Vec3 = [-0.25, 1.05, -1.55]

const prepare: GuideStep[] = [
  {
    title: 'Desligue a ignição',
    text: 'Tire a chave, feche as portas e espere alguns minutos. As redes do carro levam um tempo para dormir.',
    camera: outside,
    target: [0.2, 0.75, 0],
    action: 'ignition-off',
  },
  {
    title: 'Solte o negativo da bateria',
    text: 'A bateria fica no cofre do motor e os fusíveis principais ficam na tampa dela. Solte primeiro o cabo negativo. Antes, confirme que você tem o código do rádio.',
    camera: [2.7, 1.75, -1.7],
    target: P.battery,
    action: 'battery-off',
  },
]

const underDash = (last: GuideStep): GuideStep[] => [
  ...prepare,
  {
    title: 'Abra a porta do motorista',
    text: 'O acesso é pelo lado do motorista. Empurre o banco todo para trás.',
    camera: [0.1, 1.35, -2.6],
    target: [0.5, 0.8, -0.5],
    action: 'door-open',
  },
  {
    title: 'Abra a tampa dos fusíveis',
    text: 'Pressione a trava até a tampa soltar e dobre a tampa para baixo. O suporte de relés fica atrás do painel, deste mesmo lado.',
    camera: throughDoor,
    target: P.fuseBox,
    action: 'cover-open',
  },
  last,
]

const engine: CarModule = {
  id: 'engine',
  address: '01',
  code: 'J623',
  name: 'Central do motor',
  short: 'Motor',
  role: 'Controla injeção, ignição e borboleta do 1.6. Lê sonda lambda, rotação, temperatura e pressão do coletor.',
  position: [1.2, 0.93, -0.3],
  size: [0.17, 0.04, 0.14],
  bus: 'tracao',
  partNumber: '032 906 034 CE',
  place: {
    text: 'No cofre do motor. A posição exata não foi confirmada em fonte aberta: siga o conector grande, de 80 pinos.',
    confidence: 'aproximado',
  },
  connectors: [{ id: 'T80b', pins: 80, label: 'Central do motor' }],
  connectorsConfidence: 'documentado',
  links: [
    { label: 'Injetores e bobina', to: P.engine, kind: 'saida' },
    { label: 'Bomba de combustível', to: P.pump, kind: 'saida' },
    { label: 'Pedal do acelerador', to: [0.86, 0.45, -0.28], kind: 'entrada' },
  ],
  feeds: 'Fusível 30, com o relé de alimentação',
  warning: 'Remapear a injeção pode quebrar o motor e tirar o carro da regra de emissões. Aqui você só lê dados, limpa falhas e alinha a borboleta.',
  guide: [
    ...prepare,
    {
      title: 'Localize a central',
      text: 'Procure a caixa metálica com o conector de 80 pinos. Confira o número 032 906 na etiqueta.',
      camera: [2.2, 1.65, -1.25],
      target: [1.2, 0.93, -0.3],
      action: 'highlight',
    },
  ],
  programmable: true,
}

const abs: CarModule = {
  id: 'abs',
  address: '03',
  code: 'J104',
  name: 'Central do ABS',
  short: 'ABS',
  role: 'Lê a velocidade de cada roda e controla a pressão do freio.',
  position: [1.42, 0.7, 0.55],
  size: [0.12, 0.12, 0.1],
  bus: 'tracao',
  optional: 'Só em carros com ABS. Ele virou obrigatório no Brasil em 2014.',
  place: { text: 'No cofre do motor, junto do bloco hidráulico.', confidence: 'aproximado' },
  connectors: [],
  connectorsConfidence: 'aproximado',
  links: [
    { label: 'Roda dianteira esquerda', to: [1.23, 0.32, -0.62], kind: 'entrada' },
    { label: 'Roda dianteira direita', to: [1.23, 0.32, 0.62], kind: 'entrada' },
    { label: 'Roda traseira esquerda', to: [-1.23, 0.32, -0.62], kind: 'entrada' },
    { label: 'Roda traseira direita', to: [-1.23, 0.32, 0.62], kind: 'entrada' },
  ],
  feeds: 'Fusíveis 23 e 24',
  warning: 'Freio é segurança. O simulador só deixa ler dados e limpar falhas.',
  guide: [
    ...prepare,
    {
      title: 'Localize o bloco hidráulico',
      text: 'A central é a parte plástica presa ao bloco de metal de onde saem os tubos de freio.',
      camera: [2.4, 1.6, 1.4],
      target: [1.42, 0.7, 0.55],
      action: 'highlight',
    },
  ],
  programmable: true,
}

const airbag: CarModule = {
  id: 'airbag',
  address: '15',
  code: 'J234',
  name: 'Central do airbag',
  short: 'Airbag',
  role: 'Detecta a batida e dispara as bolsas. Também manda o sinal que destrava as portas.',
  position: [0.42, 0.36, 0],
  size: [0.12, 0.05, 0.1],
  bus: 'tracao',
  optional: 'Só em carros com airbag. Ele virou obrigatório no Brasil em 2014.',
  place: { text: 'No túnel central, embaixo do console.', confidence: 'aproximado' },
  connectors: [{ id: 'T75a', pins: 75, label: 'Central do airbag' }],
  connectorsConfidence: 'documentado',
  links: [
    { label: 'Bolsa do motorista', to: [0.42, 0.93, -0.36], kind: 'saida' },
    { label: 'Bolsa do passageiro', to: [0.72, 1.0, 0.36], kind: 'saida' },
  ],
  feeds: 'Varia com a versão da elétrica',
  warning: 'Não mexa nesta central em casa. Uma bolsa pode disparar e ferir. O simulador bloqueia qualquer gravação aqui.',
  guide: [],
  programmable: true,
}

const cluster: CarModule = {
  id: 'cluster',
  address: '17',
  code: 'J285',
  name: 'Painel de instrumentos',
  short: 'Painel',
  role: 'Mostra velocidade, rotação e avisos. Participa das duas redes e guarda o contador de revisão.',
  position: P.cluster,
  size: [0.06, 0.13, 0.3],
  bus: 'tracao',
  partNumber: '5Z0 920 860',
  place: { text: 'Atrás do volante.', confidence: 'documentado' },
  connectors: [{ id: 'T32a', pins: 32, label: 'Painel' }],
  connectorsConfidence: 'documentado',
  links: [
    { label: 'Boia do tanque', to: P.pump, kind: 'entrada' },
    { label: 'Chave de ignição', to: [0.6, 0.86, -0.26], kind: 'entrada' },
  ],
  feeds: 'Fusíveis 2 e 28',
  guide: [
    ...prepare,
    {
      title: 'Solte a moldura do painel',
      text: 'Baixe a coluna. O painel é preso por dois parafusos e tem um conector azul de 32 pinos atrás.',
      camera: [-0.05, 1.25, -0.4],
      target: P.cluster,
      action: 'highlight',
    },
  ],
  programmable: true,
}

const comfort: CarModule = {
  id: 'body',
  address: '46',
  code: 'J393',
  name: 'Central de conforto',
  short: 'Conforto',
  role: 'É o coração da parte elétrica da cabine. Recebe os botões, as portas e o controle remoto, e comanda vidros, travas, alarme e luz interna.',
  position: [0.8, 0.88, -0.5],
  size: [0.05, 0.12, 0.17],
  bus: 'conforto',
  heart: true,
  partNumber: '5Z3 959 433 B',
  maker: 'Kostal',
  place: {
    text: 'Atrás do painel, do lado do motorista. A região é provável, mas a posição exata não foi confirmada: procure a etiqueta 5Z3 959 433.',
    confidence: 'aproximado',
  },
  connectors: [
    { id: 'T23a', pins: 23, label: 'Conector de 23 pinos' },
    { id: 'T12b', pins: 12, label: 'Conector de 12 pinos' },
    { id: 'T12c', pins: 12, label: 'Conector de 12 pinos' },
  ],
  connectorsConfidence: 'aproximado',
  links: [
    { label: 'Porta do motorista', to: P.doorFL, kind: 'saida' },
    { label: 'Porta do passageiro', to: P.doorFR, kind: 'saida' },
    { label: 'Porta traseira esquerda', to: P.doorRL, kind: 'saida' },
    { label: 'Porta traseira direita', to: P.doorRR, kind: 'saida' },
    { label: 'Luz interna', to: P.dome, kind: 'saida' },
    { label: 'Buzina', to: P.horn, kind: 'saida' },
    { label: 'Tampa traseira', to: P.tailgate, kind: 'entrada' },
  ],
  feeds: 'Fusíveis 2, 16 e 22, entre outros',
  guide: underDash({
    title: 'Ache a central de conforto',
    text: 'Siga os chicotes que vêm das portas até a caixa preta. Confira a etiqueta 5Z3 959 433 antes de soltar qualquer conector.',
    camera: [0.05, 1.02, -1.0],
    target: [0.8, 0.88, -0.5],
    action: 'highlight',
  }),
  programmable: true,
}

const supply: CarModule = {
  id: 'supply',
  address: '09',
  code: 'J519',
  name: 'Módulo da rede de bordo',
  short: 'Rede de bordo',
  role: 'Substitui relés separados, como o de seta, e vigia a alimentação dos consumidores que ficam fora da rede CAN.',
  position: [0.74, 0.7, -0.5],
  size: [0.1, 0.06, 0.12],
  bus: 'conforto',
  place: { text: 'Atrás do painel, junto do suporte de relés.', confidence: 'aproximado' },
  connectors: [{ id: 'T18b', pins: 18, label: 'Conector de 18 pinos' }],
  connectorsConfidence: 'documentado',
  links: [
    { label: 'Farol e seta esquerdos', to: P.lampFL, kind: 'saida' },
    { label: 'Farol e seta direitos', to: P.lampFR, kind: 'saida' },
    { label: 'Lanterna esquerda', to: P.lampRL, kind: 'saida' },
    { label: 'Lanterna direita', to: P.lampRR, kind: 'saida' },
  ],
  feeds: 'Suporte de fusíveis da bateria',
  guide: underDash({
    title: 'Ache o módulo no suporte de relés',
    text: 'Ele fica encaixado perto dos relés, atrás do lado esquerdo do painel.',
    camera: [0.05, 0.88, -1.05],
    target: [0.74, 0.7, -0.5],
    action: 'highlight',
  }),
  programmable: false,
}

const bcm: CarModule = {
  id: 'body',
  address: '09',
  code: 'J519',
  name: 'Módulo de carroceria (BFM ou BCM)',
  short: 'Carroceria',
  role: 'É o coração da parte elétrica da cabine. Junta luzes, setas, vidros, travas, alarme, buzina e limpador em uma caixa só.',
  position: [0.8, 0.86, -0.5],
  size: [0.06, 0.15, 0.2],
  bus: 'tracao',
  heart: true,
  place: {
    text: 'Atrás do painel, do lado do motorista. A região é provável, mas a posição exata não foi confirmada: procure os conectores de 73 pinos.',
    confidence: 'aproximado',
  },
  connectors: [
    { id: 'T73b', pins: 73, label: 'Versão BCM (a BFM tem só o T73a)' },
    { id: 'T73c', pins: 73, label: 'Versão BCM' },
  ],
  connectorsConfidence: 'documentado',
  links: [
    ...comfort.links,
    { label: 'Farol e seta esquerdos', to: P.lampFL, kind: 'saida' },
    { label: 'Farol e seta direitos', to: P.lampFR, kind: 'saida' },
    { label: 'Lanterna esquerda', to: P.lampRL, kind: 'saida' },
    { label: 'Lanterna direita', to: P.lampRR, kind: 'saida' },
  ],
  feeds: 'Fusíveis 16, 22, 25 e 40, mais o fusível 10 da bateria (5 A)',
  guide: underDash({
    title: 'Ache o módulo de carroceria',
    text: 'É a caixa com um ou dois conectores grandes, de 73 pinos. Fotografe tudo antes de soltar.',
    camera: [0.05, 1.02, -1.0],
    target: [0.8, 0.86, -0.5],
    action: 'highlight',
  }),
  programmable: true,
}

export const modulesFor = (era: string): CarModule[] =>
  era === 'desde-abr-2013'
    ? [bcm, engine, cluster, abs, airbag]
    : [comfort, engine, cluster, supply, abs, airbag]
