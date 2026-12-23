# Car Module Simulator

Um simulador 3D para achar, abrir e programar os módulos eletrônicos de um carro. O primeiro carro é o **VW Fox 2013 1.6**.

Você vê o carro em raio X, segue um guia até o módulo, abre a caixa, conecta o notebook e roda código. Cada código mostra o que muda antes de gravar, e o carro 3D reage: trava as portas, sobe os vidros, pisca as setas.

## Como rodar

Precisa do Node 22 ou mais novo.

```bash
npm install
npm run dev
```

`npm test` roda os testes do carro virtual. `npm run build` gera o site em `dist/`, pronto para qualquer hospedagem estática.

## O que tem

| Tela | O que faz |
| --- | --- |
| Carro | Escolhe a elétrica: até março de 2013 ou a partir de abril de 2013 |
| Módulos | Mostra cada módulo, o chicote e as duas redes CAN. Leva até a peça passo a passo e abre a caixa |
| Programar | Editor de código com exemplos prontos, prévia do que muda, quadros CAN e mapa de bits |
| Fusíveis | Os 48 fusíveis. Retire um e veja o que para de funcionar |

## Exemplo de código

```js
const modulo = await car.open('46')          // central de conforto
const codificacao = await modulo.readCoding()

codificacao.bit(0, 2, true)                  // travar ao andar
await modulo.writeCoding(codificacao)
await modulo.writeAdaptation(21, 15)         // a partir de 15 km/h
```

Também dá para usar `identify`, `readFaults`, `clearFaults`, `measure`, `readAdaptation`, `basicSetting`, `test` e `raw`, que manda bytes na mão.

## O que é real e o que é simulado

- **Com fonte:** nomes e endereços dos módulos, redes CAN, tabela de fusíveis, número das peças, quantidade de pinos de vários conectores, tomada de diagnóstico sob a coluna, formato dos quadros VW TP 2.0.
- **Aproximado:** a posição exata de alguns módulos atrás do painel e no cofre, e quais conectores são da central de conforto. A tela avisa em cada caso.
- **Simulado:** os bits de codificação, os canais (menos o 11, documentado pela Ross-Tech), os grupos de medida e o interior das caixas. A VW não publica esses mapas.

**Não copie os bits deste simulador para um carro de verdade.** Leia e salve a codificação original antes de qualquer gravação. Airbag e ABS só aceitam leitura aqui, de propósito.

Os links ficam em [`sources.ts`](src/cars/vw-fox-2013/sources.ts) e no botão Fontes do site.

## Como o código está dividido

```
src/cars    dados de cada carro, sem código de tela
src/sim     carro virtual, protocolo KWP sobre TP 2.0 e execução do código do usuário
src/scene   3D em Three.js. A carroceria é calculada em bodyMath.ts
src/ui      telas
```

O código do usuário roda em um Web Worker. Se entrar em laço infinito, é parado sem travar a página.

## Como somar outro carro

1. Crie uma pasta em `src/cars` com módulos, fusíveis e fontes, seguindo `types.ts`.
2. Descreva os módulos programáveis em `src/sim/ecus.ts`.
3. Desenhe a silhueta em `src/scene/bodyMath.ts`. Hoje ela é só do Fox.
4. Liste o carro em `src/cars/index.ts`.

## Próximos passos

- Pinagem fio a fio dos conectores, com o esquema elétrico oficial.
- Posição exata da central de conforto, conferida em um carro.
- Parte elétrica: multímetro virtual, relés e caminho da corrente.

Projeto independente, sem ligação com a Volkswagen.
