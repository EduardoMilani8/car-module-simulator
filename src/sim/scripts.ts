export interface Script {
  id: string
  address: string
  title: string
  summary: string
  /** Só lê, ou também grava no módulo. */
  writes: boolean
  /** O que fazer no carro depois para ver o resultado. */
  tryIt?: string
  code: string
}

const toggle = (address: string, byte: number, bit: number, comment: string) => `const modulo = await car.open('${address}')

// Leia e anote a codificação antes de mudar. Esse é o seu backup.
const codificacao = await modulo.readCoding()
print('Antes: ', codificacao)

// ${comment}
codificacao.bit(${byte}, ${bit}, true)

await modulo.writeCoding(codificacao)
print('Depois:', await modulo.readCoding())
await modulo.close()
`

/** Códigos prontos. `body` é 46 na elétrica antiga e 09 na nova. */
export function scriptsFor(era: string): Script[] {
  const modern = era === 'desde-abr-2013'
  const body = modern ? '09' : '46'
  const addresses = modern ? "['01', '03', '09', '15', '17']" : "['01', '03', '15', '17', '46']"

  const list: Script[] = [
    {
      id: 'scan',
      address: body,
      title: 'Ler todos os módulos',
      summary: 'Pergunta a cada módulo quem ele é e se tem falha gravada.',
      writes: false,
      code: `// Passa por todos os endereços do carro.
for (const endereco of ${addresses}) {
  const modulo = await car.open(endereco)
  const id = await modulo.identify()
  const falhas = await modulo.readFaults()

  print(endereco, id.name, id.part)
  if (falhas.length === 0) print('   sem falhas')
  for (const f of falhas) print('  ', f.code, f.text)

  await modulo.close()
}
`,
    },
    {
      id: 'autolock',
      address: body,
      title: 'Travar as portas ao andar',
      summary: 'Liga o travamento automático e escolhe a velocidade.',
      writes: true,
      tryIt: 'Aperte "Simular 40 km/h" e veja as portas travarem.',
      code: `const modulo = await car.open('${body}')

// Leia e anote a codificação antes de mudar. Esse é o seu backup.
const codificacao = await modulo.readCoding()
print('Antes: ', codificacao)

// Byte 0, bit 2: travar ao andar
codificacao.bit(0, 2, true)
await modulo.writeCoding(codificacao)

// Canal 21: velocidade em km/h
await modulo.writeAdaptation(21, 15)

print('Depois:', await modulo.readCoding())
await modulo.close()
`,
    },
    {
      id: 'remote-windows',
      address: body,
      title: 'Fechar os vidros pelo controle',
      summary: 'Ao travar no controle, os vidros abertos sobem.',
      writes: true,
      tryIt: 'Rode o teste de atuadores para descer os vidros e depois aperte "Travar no controle".',
      code: toggle(body, 1, 0, 'Byte 1, bit 0: fechar vidros pelo controle'),
    },
    {
      id: 'horn-lock',
      address: body,
      title: 'Buzinar ao travar',
      summary: 'Um toque curto confirma que o carro travou.',
      writes: true,
      tryIt: 'Aperte "Travar no controle". Depois tire o fusível 41 e tente de novo.',
      code: toggle(body, 2, 2, 'Byte 2, bit 2: buzinar ao travar'),
    },
    {
      id: 'selective',
      address: body,
      title: 'Destravar só a porta do motorista',
      summary: 'O primeiro toque abre uma porta. O segundo abre todas.',
      writes: true,
      tryIt: 'Aperte "Travar no controle" e depois "Destravar no controle".',
      code: toggle(body, 0, 4, 'Byte 0, bit 4: destravar só o motorista'),
    },
    {
      id: 'outputs',
      address: body,
      title: 'Testar os atuadores',
      summary: 'Comanda vidros, setas e buzina direto do notebook.',
      writes: false,
      code: `const modulo = await car.open('${body}')

print('Descendo os vidros')
await modulo.test(0x01)
await sleep(1800)

print('Piscando as setas')
await modulo.test(0x05)
await sleep(2300)

print('Tocando a buzina')
await modulo.test(0x06)

await modulo.close()
`,
    },
    {
      id: 'engine-live',
      address: '01',
      title: 'Ver o motor ao vivo',
      summary: 'Lê rotação, temperatura, velocidade e tensão várias vezes.',
      writes: false,
      tryIt: 'Aperte "Simular 40 km/h" enquanto o código roda.',
      code: `const motor = await car.open('01')

for (let i = 0; i < 12; i++) {
  const [rotacao, agua, velocidade, tensao] = await motor.measure(1)
  print(rotacao.value, 'rpm |', agua.value, '°C |', velocidade.value, 'km/h |', tensao.value, 'V')
  await sleep(500)
}

await motor.close()
`,
    },
    {
      id: 'faults',
      address: '01',
      title: 'Ler e limpar falhas do motor',
      summary: 'Limpar não conserta: se o defeito continuar, a falha volta.',
      writes: true,
      tryIt: 'Tire o fusível 44, rode o código, recoloque o fusível e rode de novo.',
      code: `const motor = await car.open('01')

const falhas = await motor.readFaults()
print(falhas.length, 'falha(s)')
for (const f of falhas) print(f.code, f.text)

await motor.clearFaults()

// Lê de novo: o que voltou ainda está com defeito.
const restantes = await motor.readFaults()
print('Depois de limpar:', restantes.length)

await motor.close()
`,
    },
    {
      id: 'throttle',
      address: '01',
      title: 'Alinhar a borboleta',
      summary: 'A central aprende os batentes depois de limpar ou trocar a borboleta.',
      writes: true,
      code: `// Ignição ligada, motor parado e pé fora do acelerador.
const motor = await car.open('01')

await motor.basicSetting(60)
const [abertura, etapa] = await motor.measure(60)

print('Borboleta em', abertura.value, '%')
print(etapa.value === 8 ? 'Alinhamento concluído' : 'Ainda não alinhou')

await motor.close()
`,
    },
    {
      id: 'service',
      address: '17',
      title: 'Zerar o aviso de revisão',
      summary: 'Apaga o lembrete do painel depois da troca de óleo.',
      writes: true,
      code: `const painel = await car.open('17')

print('Aviso ativo:', await painel.readAdaptation(2) === 1)
await painel.writeAdaptation(2, 0)
print('Aviso ativo:', await painel.readAdaptation(2) === 1)

await painel.close()
`,
    },
    {
      id: 'raw',
      address: body,
      title: 'Conversar em bytes',
      summary: 'Manda os bytes do protocolo na mão, sem atalhos.',
      writes: false,
      code: `const modulo = await car.open('${body}')

// 1A 9B pede a identificação. Resposta boa começa com 5A.
print(await modulo.raw('1A 9B'))

// 18 02 FF 00 pede as falhas. Resposta boa começa com 58.
print(await modulo.raw('18 02 FF 00'))

// 99 não existe. O módulo recusa com 7F.
print(await modulo.raw('99'))

await modulo.close()
`,
    },
    {
      id: 'airbag',
      address: '15',
      title: 'Tentar gravar no airbag',
      summary: 'Mostra o que acontece quando o módulo nega o acesso.',
      writes: true,
      code: `const airbag = await car.open('15')

print((await airbag.identify()).name)

// O simulador bloqueia esta gravação de propósito.
await airbag.writeCoding([0x00])
`,
    },
  ]

  if (modern) {
    list.splice(5, 0, {
      id: 'coming-home',
      address: body,
      title: 'Ligar o Coming Home',
      summary: 'O farol ilumina o caminho depois que você trava o carro.',
      writes: true,
      tryIt: 'Aperte "Travar no controle" e olhe os faróis.',
      code: toggle(body, 3, 2, 'Byte 3, bit 2: Coming Home'),
    })
    list.splice(6, 0, {
      id: 'lane',
      address: body,
      title: 'Seta de três piscadas',
      summary: 'Um toque na alavanca pisca três vezes.',
      writes: true,
      tryIt: 'Aperte "Toque na seta".',
      code: toggle(body, 3, 1, 'Byte 3, bit 1: seta de três piscadas'),
    })
  } else {
    list.splice(5, 0, {
      id: 'remote-match',
      address: body,
      title: 'Casar o controle remoto',
      summary: 'Canal 011, documentado pela Ross-Tech para o Fox.',
      writes: true,
      code: `const conforto = await car.open('46')

// Gravar 0 no canal 11 inicia o processo.
await conforto.writeAdaptation(11, 0)

print('Agora, no carro:')
print('1. Ponha a chave na porta do motorista')
print('2. Gire para abrir e segure')
print('3. Aperte e segure o botão de travar por 3 segundos')
print('4. O carro trava e destrava para confirmar')

await conforto.close()
`,
    })
  }
  return list
}
