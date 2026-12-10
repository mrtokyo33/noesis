# **Noesis: Game Design Document**

## **Especificação Técnica e Psicométrica para Treinamento Cognitivo Diário**

# **1\. Visão Geral do Projeto e Conceito**

O Noesis é uma plataforma web progressiva projetada para fornecer mensuração e estimulação diária de funções executivas superiores por meio de microdesafios determinísticos estruturados no formato Wordle-like. Diferente de plataformas baseadas em trivia ou retenção de fatos semânticos, o Noesis foca em construtos cognitivos puros: memória operacional, atenção seletiva e alternada, raciocínio lógico-dedutivo, velocidade perceptiva e flexibilidade mental.

## **Proposta de Valor e Diferenciação**

* **Validade de Construto:** Tarefas psicométricas calibradas via Teoria de Resposta ao Item (TRI), mitigando o ruído estatístico de testes casuais.  
* **Fricção Mínima:** Sessões diárias com duração de 3 a 5 minutos, sem anúncios, sem telas de carregamento intermediárias e sem dependência inicial de autenticação forçada.  
* **Privacidade e Soberania dos Dados:** Processamento de inputs críticos localmente, com latência zero de rede para captura fidedigna de tempo de reação (ms).  
* **Compartilhamento Limpo:** Cards vetoriais minimalistas gerados por SVG e codificados em strings de texto estruturado sem vazamento de solução (spoiler-free).

## **Ciclo de Uso Diário (Core Loop)**

O fluxo da sessão matinal segue uma estrutura unificada e estritamente controlada temporalmente:

1. **Entrada e Carregamento Determinístico:** Ao acessar a aplicação, o sistema sincroniza a data atual UTC com um algoritmo de Seeded PRNG (SplitMix64/Mulberry32). Todos os usuários globais recebem a mesma sequência exata de estímulos no dia civil.  
2. **Bateria Diária Modular (3 a 5 Minutos):** O jogador completa uma rotação de 3 mini-games selecionados do catálogo geral, com 3 a 5 rodadas/itens em cada modalidade.  
3. **Processamento Psicométrico Local:** Os tempos de reação (TR) e as matrizes de acerto/erro são convertidos localmente em parâmetros padronizados (Escore Z, T e estimativa de Theta).  
4. **Atualização do Perfil e Ficha Cognitiva:** Integração dos novos dados no Grafo Cognitivo pessoal, atualizando as taxas de decaimento temporal de habilidades e distribuindo Pontos de Foco.  
5. **Compartilhamento Vetorial:** Geração de um resumo visual geométrico padronizado, pronto para transferência direta para a área de transferência do sistema operacional.

# **2\. Direção de Arte, UI/UX e Identidade Visual**

A identidade do Noesis adota o minimalismo tátil focado no ecossistema Apple (macOS Sonoma, visionOS e Apple Health). O layout neutraliza estímulos visuais periféricos para manter a capacidade de atenção sustentada do usuário canalizada exclusivamente na tarefa psicométrica em execução.

## **Paleta de Cores e Tratamento de Superfícies**

É estritamente vedado o uso de preto absoluto (\#000000) e cores neon com saturação superior a 75%. O design opera em um sistema de camadas sobrepostas com propriedades de profundidade por elevação e opacidade atenuada:

* **Background Base (Canvas L0):** `#121316` (Carvão profundo neutro)  
* **Superfície Elevada (Cards L1):** `#1A1C20` (Grafite fosco)  
* **Superfície Interativa/Hover (L2):** `#24272D` (Slate atenuado)  
* **Linhas de Estrutura e Bordas:** `1px solid rgba(255, 255, 255, 0.08)`  
* **Bordas de Foco Ativo:** `1px solid rgba(255, 255, 255, 0.22)`  
* **Tipografia Primária:** `#F2F3F5` (Off-white de alto conforto visual)  
* **Tipografia Secundária e Legendas:** `#9BA1A6` (Cinza neutro médio)  
* **Acento Semântico \- Validação / Sucesso:** `#5E8A75` (Verde Sálvia Dessaturado)  
* **Acento Semântico \- Atenção / Alerta:** `#C29553` (Âmbar Fosco)  
* **Acento Semântico \- Foco / Seleção Ativa:** `#5B7B9A` (Azul Ardósia)  
* **Acento Semântico \- Falha / Inibição Quebrada:** `#A65D57` (Coral Suave)

## **Sistema Tipográfico e Grid**

* **Família Tipográfica Primária:** Inter / SF Pro Display com tracking reduzido em títulos (-0.02em) e normal em corpos de dados tabulares (font-variant-numeric: tabular-nums).  
* **Alinhamento Estrutural:** Grid responsivo de 8 colunas centralizado em um container com largura máxima fixa de 768px para tarefas de interação móvel e desktop, garantindo consistência no campo de visão foveal.  
* **Micro-interações:** Transições estruturadas com curvas cúbicas de aceleração suaves (`cubic-bezier(0.16, 1, 0.3, 1)`), com duração invariável de 150ms a 220ms.

## **Regra Estrita de Iconografia Vetorial**

Fica terminantemente proibido o emprego de emojis e bibliotecas genéricas de ícones policromáticos. Todos os elementos gráficos informativos, medalhas, indicadores de streak e nós de categorias cognitivas são formados por traços vetoriais monocrômicos (SVG) customizados, respeitando:

* Espessura do traço (stroke-width) padronizada em 1.5px (telas normais) e 1.75px (painéis de alto destaque).  
* Terminações de linha e vértices em formato arredondado (`stroke-linecap: round; stroke-linejoin: round;`).  
* Inscrição em caixas delimitadoras modulares estritas de 16x16px, 20x20px ou 24x24px.

## **Identidade da Marca e Logomarca Vetorial**

A logomarca do Noesis constitui-se em um isotipo geométrico puro integrado a um wordmark com tipografia sem serifa de alta legibilidade. O símbolo central é desenhado por três curvas de Bézier cúbicas contínuas e entrelaçadas, gerando a ilusão de um nó topológico fechado (tesselação isométrica minimalista) que remete simultaneamente a uma sinapse biológica e a um prisma reflexivo.

O vetor opera em escala unitária monocromática (`stroke: #F2F3F5; fill: none`), mantendo nitidez visual desde favicon de 16x16px até renderizações em grande formato nos cabeçalhos de relatórios analíticos.

# **3\. Fundamentação Científica: Psicometria e Neurociência**

O Noesis se apoia nas formulações contemporâneas da psicometria experimental e neurociência cognitiva para assegurar que o engajamento diário promova mensuração real e estimulação adaptativa das funções executivas.

## **Modelo CHC (Cattell-Horn-Carroll)**

O design de jogos reflete uma categorização dimensional fundamentada no consenso taxonômico do modelo CHC para a cognição humana:

* **Gf (Inteligência Fluida):** Operações mentais deliberadas para resolver problemas novos e abstratos independentes de aprendizado prévio (matrizes procedurais e dedução lógica).  
* **Gwm (Memória de Trabalho / Capacidade Operacional):** Mecanismos de armazenamento temporário, manutenção ativa e manipulação de informações sob interferência (N-Back e Torre de Londres).  
* **Gs (Velocidade de Processamento):** Fluência na execução de tarefas cognitivas automáticas ou de baixa complexidade sob pressão temporal contínua (Tabela de Schulte).  
* **Gv (Processamento Visual-Espacial):** Geração, armazenamento, recuperação e transformação visual de padrões geométricos estruturados (Shepard-Metzler 3D).  
* **Atenção Executiva e Controle Inibitório:** Supressão ativa de respostas prepotentes e flexibilidade deliberada na troca de regras ativas (Stroop com alternância).

## **Modelagem Psicométrica: TRI (Teoria de Resposta ao Item) vs. TCT**

Para isolar a habilidade intrínseca do usuário (\$\\theta\$) da dificuldade aleatória de um puzzle diário particular, o Noesis abandona métricas simplistas de acertos brutos, empregando o Modelo Logístico de 2 Parâmetros (2PL) e 3 Parâmetros (3PL):

$P\_i(\backslash theta)\ =\ c\_i\ +\ \backslash frac\{1\ -\ c\_i\}\{1\ +\ e\text{^}\{-D\ \backslash cdot\ a\_i(\backslash theta\ -\ b\_i)\}\}$

Onde:

* \$\\theta\$ (Theta): Nível de proficiência latente do usuário na dimensão cognitiva específica.  
* \$b\_i\$: Parâmetro de dificuldade do item gerado pela seed diária.  
* \$a\_i\$: Poder de discriminação do item (capacidade de diferenciar usuários de habilidades próximas).  
* \$c\_i\$: Pseudo-adivinhação (probabilidade de acerto ao acaso em itens de escolha forçada).  
* \$D\$: Constante de escala de proporcionalidade logística (\$D \= 1.702\$).

A estimação do \$\\theta\$ pessoal é atualizada por aproximação Bayesiana (Escore Máximo A Posteriori \- MAP) a cada término de sessão, isolando flutuações circunstanciais de ruído atencional.

## **Padronização Normativa**

Para permitir a comparabilidade direta entre dimensões cognitivas discrepantes (como a precisão em um teste de raciocínio dedutivo versus a latência em milissegundos de um teste de atenção), as métricas brutas sofrem transformação z-score padronizada em relação à coorte global histórica:

\$\$Z \= \\frac{X \- \\mu}{\\sigma}\$\$

A partir do Escore Z, derivam-se as representações de interface:

* **Escore T Normalizado:** \$T \= (Z \\times 10\) \+ 50\$ (evitando números negativos e fixando média em 50 com desvio de 10).  
* **Percentil Real:** Calculado diretamente através da função cumulativa de probabilidade normal padronizada, exibindo a colocação relativa global do usuário.

## **Neuroplasticidade e Mitigação de Efeitos de Prática Artificial**

Para assegurar que o desempenho no jogo reflita ganho cognitivo generalizável (Transferência Distante / Far Transfer) e não apenas aprendizado motor automatizado restrito à mecânica do software (Near Transfer / Efeito de Testagem Estrito):

1. **Variação Paramétrica Procedural:** Os layouts visuais, paletas, orientações angulares e símbolos mudam a cada iteração, forçando o cérebro a recalcular os princípios do problema em vez de fixar heurísticas visuais periféricas.  
2. **Teto Diário Estrito de Treinamento (Anti-Burnout Engine):** O usuário possui uma única tentativa válida por dia civil na bateria oficial. Sessões repetidas em modos casuais ou de prática não alimentam o cálculo de \$\\theta\$ e desativam a concessão de XP/Pontos de Foco, preservando a curva de repouso sináptico e prevenindo o desgaste atencional crônico.

# **4\. Catálogo de Mini-Games Cognitivos**

| Código | Nome do Jogo | Domínio CHC Primário | Métrica Principal | Mecânica Central de Input |
| :---- | :---- | :---- | :---- | :---- |
| **G1** | Dual N-Back Adaptativo | Gwm (Memória de Trabalho) | Taxa de Discriminação (\$d'\$) | Teclado (Dual: \[A\] Posição / \[L\] Som) |
| **G2** | Matriz de Raven Procedural | Gf (Raciocínio Fluido) | Resolução Pura \+ Latência | Clique/Toque Seletivo (Grade 3x3) |
| **G3** | Stroop Executivo Dinâmico | Controle Inibitório / Flexibilidade | Custo de Alternância (Switch Cost ms) | Setas direcionais / Botões discretos |
| **G4** | Shepard-Metzler 3D | Gv (Processamento Espacial) | Acurácia Angular (\$\\theta\$/ms) | Alternância Binária (Rígido vs Espelhado) |
| **G5** | Tabela de Schulte Fixa | Gs (Velocidade) \+ Atenção | Tempo de Varredura Foveal (ms) | Sequenciamento Ordenado de 1 a 25 |
| **G6** | Dedução Matricial | Raciocínio Dedutivo | Passos Minimizados de Dedução | Interseção Binária de Células (V/X) |
| **G7** | Torre de Londres Vetorial | Planejamento Prospectivo | Delta do Caminho Ótimo (\$\\Delta\$BFS) | Drag-and-drop de Esferas em Hastes |

## **Detalhamento das Mecânicas e Protocolos**

### **G1. Dual N-Back Adaptativo**

* **Estímulo:** Grade 3x3 com apresentação de um quadrado discreto por 500ms, em conjunto com uma pista fonética/simbólica simultânea. Intervalo inter-estímulo fixo de 2500ms.  
* **Regra de Resolução:** O usuário deve responder ativamente se a posição visual atual, o estímulo simbólico auditivo, ambos ou nenhum correspondem àqueles apresentados há exatamente N turnos.  
* **Modo Diário:** Inicia-se em N=2; 20 trials determinísticos. A taxa \$d'\$ (sensibilidade do sinal) ajusta o limiar de transição para N=3 caso o participante alcance precisão superior a 85% com baixa taxa de falsos alarmes.

### **G2. Matriz de Raven Procedural**

* **Estímulo:** Matriz 3x3 composta por 8 células preenchidas com figuras geométricas abstratas vetoriais e a 9ª célula vazia.  
* **Regra de Resolução:** As matrizes operam sob regras combinadas de progressão (eixo X: adição de arestas, rotação horária de 45°), distribuição de traços (eixo Y: espessura e preenchimento) e lógica booliana pura (linha 3: sobreposição XOR espacial dos vetores das colunas 1 e 2).  
* **Modo Diário:** 3 matrizes de complexidade crescente geradas pela seed. O usuário tem até 2 tentativas por matriz; dicas estruturais custam redução no cálculo final do Escore T.

### **G3. Stroop Executivo com Troca de Regra (Task-Switching)**

* **Estímulo:** Uma palavra central designando uma cor semântica ("AZUL", "VERMELHO", "VERDE") desenhada com uma cor de tinta incongruente. Ao redor do card, uma borda vetorial sutil muda de cor ou espessura a cada 1 a 3 estímulos.  
* **Regra de Resolução:** Borda Estilo A: responda à cor da tinta; Borda Estilo B: responda ao significado semântico do texto escrito.  
* **Modo Diário:** 30 trials contínuos. O motor psicométrico isola a latência em trials com troca de regra versus trials de repetição para quantificar o *Switch Cost* real em milissegundos.

### **G4. Rotação Mental de Shepard-Metzler 3D**

* **Estímulo:** Apresentação de um poliedro composto por 8 a 10 cubos conectados em uma configuração tridimensional ortogonal isométrica. Ao lado, uma segunda forma é exibida em rotação de eixo livre (\$45^\\circ\$, \$90^\\circ\$ ou \$135^\\circ\$).  
* **Regra de Resolução:** Discriminar se o segundo objeto é estritamente uma rotação isométrica rígida da forma alvo ou se consiste em uma reflexão quiral (espelhamento impossível de alinhar por rotação pura).  
* **Modo Diário:** 8 pares de formas; penalidade severa de tempo para cliques aleatórios induzidos por tentativa e erro.

### **G5. Tabela de Schulte Dinâmica & Busca Visual**

* **Estímulo:** Matriz 5x5 com valores numéricos de 1 a 25 embaralhados aleatoriamente. No centro da matriz, um ponto de ancoragem estático de fixação ocular pulsa sutilmente.  
* **Regra de Resolução:** O usuário deve manter o foco estrito no ponto central, usando a visão periférica para localizar e clicar em ordem sequencial (1, 2, 3... 25).  
* **Modo Diário:** 1 tentativa única; tempo de resolução cronometrado com precisão de frações de milissegundo pelo motor local da engine.

### **G6. Dedução Lógica Matricial (Syllogism Grid)**

* **Estímulo:** Mini-matriz lógica (estilo puzzle de Einstein) contendo 3 categorias com 3 atributos cada (ex: Entidade, Objeto, Posição). Uma lista com 4 premissas lógicas puras é exibida na lateral (ex: "O analista não está na sala 1"; "A chave está imediatamente à esquerda do dispositivo quântico").  
* **Regra de Resolução:** Marcar com V (verdadeiro) ou X (falso) as interseções da grade de hipóteses até obter a única permutação matematicamente congruente.  
* **Modo Diário:** 1 puzzle por dia. Métricas de penalidade vinculadas à inserção de contradições lógicas diretas no tabuleiro.

### **G7. Torre de Londres Vetorial**

* **Estímulo:** Três hastes verticais de capacidades volumétricas distintas (haste A suporta 3 esferas, haste B suporta 2, haste C suporta 1). Uma configuração inicial de esferas coloridas é exibida em paralelo ao estado-alvo desejado.  
* **Regra de Resolução:** Movimentar uma esfera por vez entre as hastes até replicar o estado-alvo no menor número absoluto de movimentos possíveis.  
* **Modo Diário:** 3 desafios com complexidade computacional validada via busca em largura (BFS), com distâncias ótimas de 4, 5 e 7 movimentos.

# **5\. Sistema de Contas, Autenticação e Persistência de Dados**

O Noesis prioriza o engajamento sem atritos, garantindo que o usuário interaja com a plataforma imediatamente no primeiro acesso, adiando a burocracia de autenticação formal para quando houver valor percebido.

## **Fluxo de Onboarding sem Fricção (Guest-First)**

```
[Primeiro Acesso] ──> [Geração de Chave Criptográfica Local no IndexedDB]
                            │
                            ▼
              [Execução Imediata da Sessão Diária]
                            │
                            ▼
           [Exibição de Resultados e Perfil Local]
                            │
      ┌─────────────────────┴─────────────────────┐
      ▼                                           ▼
[Continuar Anônimo]                     [Vincular Conta na Nuvem]
 (Persistência no navegador)             (OAuth / Passkey / Magic Link)
                                                  │
                                                  ▼
                                   [Mescla Automática (Merge) do Histórico]
```

## **Estrutura dos Dados Locais e Mecanismo de Sincronização**

A máquina do cliente mantém uma base de dados local encapsulada em IndexedDB gerenciada por Dexie.js ou idb-keyval. Toda entrada de sessão é salva estruturalmente como uma transação atômica imutável:

```
interface CognitiveSessionRecord {
  sessionId: string;          // UUID v4 gerado no cliente
  seedDate: string;           // "YYYY-MM-DD" no fuso UTC
  gameId: string;             // Identificador do mini-game (ex: "G1-DNB")
  rawMetrics: {
    reactionTimesMs: number[];
    accuracyRatio: number;
    actionSequence: string[];
    falseAlarms: number;
  };
  psychometrics: {
    thetaEstimated: number;
    standardError: number;
    tScore: number;
    zScore: number;
  };
  clientTimestamp: number;
  signature: string;          // Hash SHA-256 da sequência para integridade básica
}
```

Ao autenticar-se via OAuth (Apple, Google, GitHub) ou autenticação sem senha (Magic Link / Passkeys WebAuthn):

* O cliente emite uma chamada `POST /api/v1/sync/merge` enviando todo o histórico offline assinado.  
* O backend processa a reconciliação temporal através de estratégias *CRDT-like* (Conflict-free Replicated Data Types), mesclando as sessões locais com possíveis sessões existentes na nuvem sem sobrescrita destrutiva de dados.

# **6\. Sistema de Evolução RPG e Grafo Cognitivo Interativo**

Para sustentar a retenção longitudinal de longo prazo sem recorrer a táticas artificiais predatórias de gamificação, o Noesis organiza a evolução do usuário em um Grafo Cognitivo Interativo (Skill Tree Neurofuncional).

## **Conceito e Topologia do Grafo Cognitivo**

O perfil mental do indivíduo é projetado como uma rede dinâmica composta por 5 nós primários (Grandes Eixos do CHC) que se subdividem progressivamente em microestruturas especializadas:

* **Vértice Central:** Índice de Eficiência Executiva Global (\$\\bar{\\Theta}\_{Global}\$).  
* **Eixo 1 (Memória de Trabalho \- Gwm):** Sub-nós: Manutenção Ativa, Manipulação Dupla, Atualização de Registro.  
* **Eixo 2 (Raciocínio Fluido \- Gf):** Sub-nós: Inferência Lógica, Dedução Matricial, Transformação Relacional.  
* **Eixo 3 (Atenção Executiva):** Sub-nós: Controle Inibitório, Custo de Alternância, Visão Periférica Foveal.  
* **Eixo 4 (Processamento Visuoespacial \- Gv):** Sub-nós: Rotação Isométrica, Planificação Espacial, Isometria Rígida.  
* **Eixo 5 (Velocidade e Acurácia \- Gs):** Sub-nós: Tempo de Decisão, Varredura Sequencial, Coordenação Fina.

## **Mecânica Dual: Desempenho Real versus Alocação Ativa**

A geometria e o brilho do Grafo dependem de duas variáveis complementares:

1. **Topologia do Nó (Desempenho Real / Passivo):** O diâmetro do nó e a densidade de sua malha vetorial são determinados pelo Escore T atualizado nas sessões do mundo real. Se o usuário para de treinar ou apresenta declínio consistente, o nó sofre um decaimento atenuado logarítmico (simulando a curva de esquecimento/desuso sináptico).  
2. **Pontos de Sinapse / Foco (Alocação Estratégica / Ativa):** A cada bateria diária concluída com sucesso, o usuário recebe Pontos de Sinapse (PS). Esses pontos são alocados manualmente pelo jogador nos nós do grafo para destravar customizações funcionais:  
   * **Desbloqueio de Variantes Paramétricas:** Desbloquear desafios experimentais (ex: Dual N-Back em N=3, matrizes procedurais 4x4, tempo de resposta comprimido em 25%).  
   * **Moduladores da Bateria Diária:** Ajustar o viés da seed diária pessoal para direcionar o treinamento a objetivos profissionais ou acadêmicos (ex: aumentar a prevalência de exercícios de raciocínio dedutivo e supressão de distratores).

## **Visualização e Estados do Grafo**

A renderização do Grafo Cognitivo ocorre via `<canvas>` de alta resolução gráfica ou SVG com aceleração por hardware (CSS transform 3D), aplicando uma linguagem visual estrita:

* **Nó Bloqueado:** Vértice oco com borda pontilhada fina (`rgba(255, 255, 255, 0.15)`), sem emissão de luz.  
* **Nó em Treinamento:** Conexão vetorial pulsante em intervalo de 3 segundos, linha sutil em Slate (`#5B7B9A`).  
* **Nó Consolidado:** Geometria interna preenchida com gradiente atenuado, linha contínua de 1.5px.  
* **Nó com Maestria (Percentil \> 90):** Vértice emitindo dispersão luminosa tênue (*bloom* difuso com blur de 8px em `#5E8A75` ou `#C29553`), com exibição de anéis concêntricos adicionais.

O toque ou hover sobre qualquer nó dispara um card lateral flutuante contendo métricas psicométricas puras:

* Percentil global consolidado.  
* Latência média dos últimos 10 trials no domínio.  
* Índice de Estabilidade/Variabilidade (Desvio padrão intra-sessão).

# **7\. Arquitetura Técnica e Próximos Passos**

A arquitetura do Noesis prioriza a fidelidade absoluta na mensuração do tempo de reação humano (onde variações de 16ms a 32ms decorrentes de lixo de memória do navegador comprometem a validade psicométrica).

## **Stack Tecnológica Recomendada**

### **Frontend (Client Engine)**

* **Framework:** Next.js (App Router) ou React estruturado sobre Vite, utilizando TypeScript em modo estrito (*strict mode*).  
* **Renderização Gráfica dos Testes:** HTML5 Canvas puro encapsulado em hooks React ou SVG otimizado. Toda a lógica de verificação de inputs e captura de tempo utiliza `performance.now()` de alta resolução para suprimir overheads do Virtual DOM.  
* **Gerenciamento de Estado e Cache:** Zustand com persistência em IndexedDB.  
* **Geração Determinística de Seeds:** Implementação em WebAssembly (ou módulo TypeScript puro) dos algoritmos Mulberry32 ou SplitMix64 para alimentar os desafios diários com previsibilidade matemática exata baseada na data ISO (ex: `"2025-05-18"`).

### **Backend e Infraestrutura**

* **Linguagem de Execução:** Go (Golang) ou Node.js (Fastify) com foco em baixa latência e consumo mínimo de memória.  
* **Banco de Dados Primário:** PostgreSQL para persistência transacional de contas, perfis e históricos consolidados de sessões.  
* **Camada de Cache em Memória:** Redis para consolidação diária de dados analíticos, cálculo de tabelas de frequência normativas globais e ranking de percentis por coortes de idade/tempo.  
* **Proteção de Integridade:** Validação de integridade no servidor: os tempos médios entre estímulo e resposta passam por filtros heurísticos para descarte de bots ou inputs scripts que operem abaixo de limiares biológicos possíveis (ex: tempos de reação visual inferiores a 120ms).

## **Fases de Desenvolvimento e Roadmap de Execução**

```
[FASE 1: MVP Estrutural] 
    ├── Implementação do Core Loop (Guest-First)
    ├── Integração de Seeded PRNG diário (Mulberry32)
    └── Implementação de 3 Mini-Games Iniciais (G1 N-Back, G3 Stroop, G5 Schulte)
         │
         ▼
[FASE 2: Validação Psicométrica & Expansão]
    ├── Integração dos Mini-Games G2, G4, G6 e G7
    ├── Implementação dos Modelos de Calibração TRI (2PL/3PL)
    ├── Geração de Cards Vetoriais de Compartilhamento Dinâmico
    └── Infraestrutura de Auth e Fusão de Histórico (IndexedDB <-> PostgreSQL)
         │
         ▼
[FASE 3: Grafo Cognitivo & Consolidação]
    ├── Lançamento da Ficha Cognitiva Interativa (Canvas/SVG Graph)
    ├── Sistema de Alocação de Pontos de Sinapse e Modificadores
    └── Calibração das Tabelas Normativas com Dados Globais Agregados
```

