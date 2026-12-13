import type { ReactNode } from 'react';
import type { Lang } from '@/lib/i18n';
import type { AxisId, GameId } from '@/games/types';
import type { TermId } from './glossary';

export interface AxisGuide {
  what: string;
  life: string;
  games: GameId[];
}
export interface Formula {
  id: string;
  name: string;
  formula: ReactNode;
  words: string;
  vars: [ReactNode, string][];
  term?: TermId;
}
export interface ScoreItem {
  term: TermId;
  text: string;
}

export interface Guide {
  title: string;
  lead: string;
  toc: Record<'quick' | 'axes' | 'scores' | 'progress' | 'formulas' | 'glossary' | 'refs', string>;
  quickTitle: string;
  quick: { icon: string; title: string; text: string }[];
  axesLead: string;
  axes: Record<AxisId, AxisGuide>;
  lifeLabel: string;
  gamesLabel: string;
  subLabel: string;
  scoresLead: string;
  curveCaption: string;
  scoreItems: ScoreItem[];
  tiersLabel: string;
  progressLead: string;
  progress: { icon: string; title: string; text: string }[];
  formulasLead: string;
  inWords: string;
  variables: string;
  formulas: Formula[];
  glossaryLead: string;
  rulesTitle: string;
}

const sub = (x: ReactNode) => <sub>{x}</sub>;
const sup = (x: ReactNode) => <sup>{x}</sup>;

function formulas(lang: Lang): Formula[] {
  const pt = lang === 'pt';
  const w = (a: string, b: string) => (pt ? a : b);
  return [
    {
      id: 'z',
      term: 'zscore',
      name: pt ? 'Escore Z (comparar com a média)' : 'Z score (compare with the average)',
      formula: <>Z = (x − μ) / σ</>,
      words: pt
        ? 'Quantos “passos” seu resultado está acima ou abaixo da média das pessoas. Para tempos usamos o logaritmo do tempo, e quando “menor é melhor” o sinal é invertido, para que Z positivo seja sempre bom.'
        : 'How many “steps” your result is above or below people’s average. Times use the logarithm of the time, and when “lower is better” the sign is flipped, so a positive Z is always good.',
      vars: [
        [
          'x',
          pt ? 'seu resultado (ex.: tempo, d′, acertos)' : 'your result (e.g. time, d′, accuracy)',
        ],
        ['μ', pt ? 'média de referência das pessoas' : 'reference average of people'],
        [
          'σ',
          pt
            ? 'desvio-padrão: o quanto as pessoas variam'
            : 'standard deviation: how much people vary',
        ],
      ],
    },
    {
      id: 't',
      term: 'tscore',
      name: pt ? 'Nota T' : 'T score',
      formula: <>T = 50 + 10 · θ</>,
      words: pt
        ? 'Transforma a habilidade numa nota fácil de ler: 50 é a média, cada 10 pontos é um passo. Fica entre 20 e 80. Dicas tiram pontos, e respostas rápidas demais para serem humanas limitam a nota a 50.'
        : 'Turns ability into an easy score: 50 is average, every 10 points is one step. It stays between 20 and 80. Hints cost points, and answers too fast to be human cap the score at 50.',
      vars: [
        ['θ', pt ? 'sua habilidade estimada (0 = média)' : 'your estimated ability (0 = average)'],
        [
          '50, 10',
          pt ? 'média e “tamanho do passo” da escala' : 'average and “step size” of the scale',
        ],
      ],
    },
    {
      id: 'pct',
      term: 'percentile',
      name: pt ? 'Percentil' : 'Percentile',
      formula: <>P = 100 · Φ(θ)</>,
      words: pt
        ? 'A porcentagem de pessoas que ficam abaixo de você, usando a curva normal (o “sino”).'
        : 'The percentage of people below you, using the normal curve (the “bell”).',
      vars: [
        [
          'Φ',
          pt
            ? 'área do sino à esquerda de θ (vai de 0 a 1)'
            : 'area of the bell to the left of θ (0 to 1)',
        ],
        ['θ', pt ? 'sua habilidade' : 'your ability'],
      ],
    },
    {
      id: '3pl',
      term: 'theta',
      name: pt ? 'Modelo de resposta (TRI 3PL)' : 'Response model (IRT 3PL)',
      formula: <>P(θ) = c + (1 − c) / (1 + e{sup(<>−D·a·(θ − b)</>)})</>,
      words: pt
        ? 'A chance de acertar uma questão depende da sua habilidade e de como a questão é. Acertar uma questão difícil diz mais sobre você do que acertar uma fácil.'
        : 'Your chance of getting an item right depends on your ability and on the item. Solving a hard item says more about you than solving an easy one.',
      vars: [
        [
          'P(θ)',
          pt ? 'chance de acerto para quem tem habilidade θ' : 'chance of success at ability θ',
        ],
        ['b', pt ? 'dificuldade da questão' : 'item difficulty'],
        [
          'a',
          pt
            ? 'o quanto a questão separa bons de medianos'
            : 'how sharply the item separates abilities',
        ],
        ['c', pt ? 'chance de acertar chutando' : 'chance of guessing right'],
        ['D', pt ? 'constante de escala (1,702)' : 'scaling constant (1.702)'],
      ],
    },
    {
      id: 'map',
      term: 'theta',
      name: pt ? 'Estimativa da habilidade (MAP)' : 'Ability estimate (MAP)',
      formula: (
        <>
          θ̂ = argmax{sub('θ')} [ log N(θ; 0, 1) + Σ log P({w('resposta', 'answer')} | θ) ]
        </>
      ),
      words: pt
        ? 'Testamos todos os valores de θ entre −4 e 4 e escolhemos o que melhor explica suas respostas, partindo da ideia de que a maioria das pessoas está perto da média.'
        : 'We try every θ between −4 and 4 and pick the one that best explains your answers, starting from the idea that most people are near average.',
      vars: [
        ['θ̂', pt ? 'habilidade estimada na partida' : 'ability estimated in the session'],
        [
          'N(θ; 0, 1)',
          pt ? 'ponto de partida: a curva das pessoas' : 'starting point: the people curve',
        ],
        ['Σ log P', pt ? 'o quanto cada resposta combina com θ' : 'how well each answer fits θ'],
      ],
    },
    {
      id: 'se',
      term: 'se',
      name: pt ? 'Erro padrão (EP)' : 'Standard error (SE)',
      formula: (
        <>
          {w('EP', 'SE')} = 1 / √( I(θ) + Σ 1/se{sup(2)} + 1 )
        </>
      ),
      words: pt
        ? 'A margem de incerteza. Cada informação nova (questões e medidas de tempo) soma precisão e diminui o EP.'
        : 'The margin of uncertainty. Each new piece of information (items and timing measures) adds precision and shrinks the SE.',
      vars: [
        ['I(θ)', pt ? 'informação trazida pelas questões' : 'information from the items'],
        [
          'se',
          pt
            ? 'incerteza de cada medida de tempo/acerto'
            : 'uncertainty of each timing/accuracy measure',
        ],
        [
          '1',
          pt
            ? 'a informação do ponto de partida (σ = 1)'
            : 'information of the starting point (σ = 1)',
        ],
      ],
    },
    {
      id: 'kalman',
      term: 'theta',
      name: pt ? 'Atualização dia a dia' : 'Day-to-day update',
      formula: (
        <>
          θ{sub(w('novo', 'new'))} = (θ{sub(w('ant', 'old'))}/v{sub(w('ant', 'old'))} + θ
          {sub(w('hoje', 'today'))}/v{sub(w('hoje', 'today'))}) / (1/v{sub(w('ant', 'old'))} + 1/v
          {sub(w('hoje', 'today'))})
        </>
      ),
      words: pt
        ? 'Sua habilidade não é só a de hoje: é uma média ponderada do histórico com a partida nova. Quanto mais certa uma das duas, mais peso ela tem. Dias parado aumentam a incerteza do histórico.'
        : 'Your ability is not just today’s: it is a weighted average of your history and the new session. The more certain one of them is, the more weight it gets. Days off increase the history’s uncertainty.',
      vars: [
        ['v', pt ? 'variância (EP²) de cada estimativa' : 'variance (SE²) of each estimate'],
        [
          <>v{sub(w('ant', 'old'))}</>,
          pt ? 'EP² anterior + 0,004 × dias parado' : 'previous SE² + 0.004 × idle days',
        ],
      ],
    },
    {
      id: 'decay',
      term: 'status',
      name: pt ? 'Esquecimento' : 'Forgetting',
      formula: (
        <>
          θ{sub(w('efetivo', 'eff'))} = θ − {w('0,12', '0.12')} · ln(1 + max(0, {w('dias', 'days')}{' '}
          − 3) / 7)
        </>
      ),
      words: pt
        ? 'Depois de 3 dias sem treinar uma habilidade, ela começa a cair devagar no Grafo. A queda desacelera com o tempo.'
        : 'After 3 days without training a skill, it slowly starts to drop in the Graph. The drop slows down over time.',
      vars: [
        [
          w('dias', 'days'),
          pt
            ? 'dias desde a última partida dessa habilidade'
            : 'days since the last session of that skill',
        ],
      ],
    },
    {
      id: 'dprime',
      term: 'dprime',
      name: pt ? 'd′ (Eco Duplo)' : 'd′ (Dual Echo)',
      formula: (
        <>
          d′ = z(H) − z(FA), H = ({w('acertos', 'hits')} + {w('0,5', '0.5')}) / (
          {w('alvos', 'targets')} + 1)
        </>
      ),
      words: pt
        ? 'Mede o quanto você separa “era igual” de “não era”. Acertar muito sem apertar à toa dá d′ alto; apertar em tudo dá d′ perto de zero.'
        : 'Measures how well you tell “match” from “no match”. Many hits without random presses give a high d′; pressing on everything gives a d′ near zero.',
      vars: [
        ['H', pt ? 'taxa de acertos nos alvos' : 'hit rate on targets'],
        [
          'FA',
          pt
            ? 'taxa de alarmes falsos (apertou sem ser igual)'
            : 'false-alarm rate (pressed with no match)',
        ],
        [
          'z( )',
          pt
            ? 'converte uma taxa em passos da curva normal'
            : 'turns a rate into normal-curve steps',
        ],
      ],
    },
    {
      id: 'switch',
      term: 'switchCost',
      name: pt ? 'Custo de troca (Alternância)' : 'Switch cost (Switch)',
      formula: (
        <>
          {w('custo = mediana', 'cost = median')}(RT{sub(w('troca', 'switch'))}) −{' '}
          {w('mediana', 'median')}(RT{sub(w('repete', 'repeat'))})
        </>
      ),
      words: pt
        ? 'Quanto tempo a mais você leva quando a regra acabou de mudar. Menor é melhor.'
        : 'How much longer you take right after the rule changes. Lower is better.',
      vars: [
        ['RT', pt ? 'tempo de resposta de cada carta certa' : 'response time of each correct card'],
      ],
    },
    {
      id: 'interference',
      term: 'interference',
      name: pt ? 'Interferência (Alternância)' : 'Interference (Switch)',
      formula: (
        <>
          {w('interf. = média', 'interf. = mean')}(RT{sub(w('incongruente', 'incongruent'))}) −{' '}
          {w('média', 'mean')}(RT{sub(w('congruente', 'congruent'))})
        </>
      ),
      words: pt
        ? 'Quanto a palavra “atrapalha” quando não combina com a tinta.'
        : 'How much the word “gets in the way” when it does not match the ink.',
      vars: [
        [
          pt ? 'congruente' : 'congruent',
          pt ? 'palavra e tinta iguais (VERDE em verde)' : 'word and ink match (GREEN in green)',
        ],
      ],
    },
    {
      id: 'ies',
      name: pt ? 'Eficiência (IES)' : 'Efficiency (IES)',
      term: 'medianRt',
      formula: (
        <>
          IES = {w('mediana', 'median')}(RT) / {w('acurácia', 'accuracy')}
        </>
      ),
      words: pt
        ? 'Junta velocidade e acerto num número só: ser rápido errando não compensa.'
        : 'Combines speed and accuracy into one number: being fast but wrong does not pay.',
      vars: [
        [
          pt ? 'acurácia' : 'accuracy',
          pt ? 'proporção de respostas certas' : 'share of correct answers',
        ],
      ],
    },
    {
      id: 'slope',
      term: 'slope',
      name: pt ? 'Inclinação da rotação' : 'Rotation slope',
      formula: <>RT = a + k · {w('ângulo', 'angle')}</>,
      words: pt
        ? 'Quantos milissegundos a mais você leva por grau de giro. Mostra que você realmente gira a peça na cabeça.'
        : 'How many extra milliseconds you need per degree of rotation. Shows you really turn the piece in your head.',
      vars: [['k', pt ? 'ms por grau (a inclinação)' : 'ms per degree (the slope)']],
    },
    {
      id: 'schulte',
      term: 'time',
      name: pt ? 'Tempo efetivo (Periferia)' : 'Effective time (Periphery)',
      formula: (
        <>
          t{sub(w('efetivo', 'eff'))} = t + {w('1,5 s × erros', '1.5 s × mistakes')}
        </>
      ),
      words: pt
        ? 'Seu tempo total, com 1,5 s de multa por toque errado.'
        : 'Your total time, with a 1.5 s penalty per wrong tap.',
      vars: [['t', pt ? 'tempo do 1 ao último número' : 'time from 1 to the last number']],
    },
    {
      id: 'tower',
      term: 'excess',
      name: pt ? 'Excesso de movimentos (Torre)' : 'Extra moves (Tower)',
      formula: <>{w('excesso = movimentos − ótimo', 'extra = moves − optimum')}</>,
      words: pt
        ? 'Quantos movimentos você usou além do mínimo possível (calculado testando todas as jogadas).'
        : 'How many moves you used beyond the minimum possible (found by trying every sequence).',
      vars: [
        [
          pt ? 'ótimo' : 'optimum',
          pt ? 'menor número de movimentos possível' : 'fewest moves possible',
        ],
      ],
    },
    {
      id: 'xp',
      term: 'xp',
      name: 'XP',
      formula: <>XP = Σ max(10, 40 + 2·(T − 50)) + 10 · min({w('sequência', 'streak')}, 10)</>,
      words: pt
        ? 'Cada jogo do dia dá 40 XP, mais 2 por ponto de T acima de 50 (mínimo 10). A sequência de dias soma até +100.'
        : 'Each daily game gives 40 XP, plus 2 per T point above 50 (minimum 10). Your day streak adds up to +100.',
      vars: [
        ['T', pt ? 'nota de cada jogo' : 'score of each game'],
        [
          pt ? 'sequência' : 'streak',
          pt ? 'dias seguidos completando a bateria' : 'days in a row completing the battery',
        ],
      ],
    },
    {
      id: 'elo',
      term: 'elo',
      name: pt ? 'Elo (Arena, modo focado)' : 'Elo (Arena, focused mode)',
      formula: (
        <>
          R′ = R + K · (P − E), E = 1 / (1 + 10<sup>(1000 − R)/400</sup>)
        </>
      ),
      words: pt
        ? 'Cada partida é um duelo contra o jogo padrão (1000). Se você supera mais gente do que o seu Elo prevê, ele sobe; se supera menos, desce.'
        : 'Each run is a duel with the standard game (1000). Beat more people than your Elo predicts and it rises; beat fewer and it drops.',
      vars: [
        ['R', pt ? 'seu Elo antes da partida' : 'your Elo before the run'],
        ['P', pt ? 'percentil da partida (0 a 1)' : 'percentile of the run (0 to 1)'],
        ['E', pt ? 'resultado esperado para o seu Elo' : 'result expected for your Elo'],
        [
          'K',
          pt
            ? '80 nas 3 de classificação, 40 até 15 partidas, depois 28'
            : '80 in the 3 placement runs, 40 up to 15 runs, then 28',
        ],
      ],
    },
  ];
}

const PT: Guide = {
  title: 'Guia do Noesis',
  lead: 'Tudo o que aparece no app, explicado de um jeito simples. Leia só a parte que interessar.',
  toc: {
    quick: 'Resumo',
    axes: '5 habilidades',
    scores: 'Notas',
    progress: 'Progresso',
    formulas: 'Fórmulas',
    glossary: 'Glossário',
    refs: 'Referências',
  },
  quickTitle: 'Em 30 segundos',
  quick: [
    {
      icon: 'today',
      title: '4 ou 5 jogos por dia',
      text: 'Um jogo por habilidade, igual para todo mundo. Leva uns 6 minutos.',
    },
    {
      icon: 'medal',
      title: 'Uma nota por jogo',
      text: 'A nota T: 50 é a média das pessoas, 60 já é muito bom.',
    },
    {
      icon: 'mind',
      title: '5 habilidades',
      text: 'As notas alimentam o seu Grafo Cognitivo, que mostra seus pontos fortes.',
    },
    {
      icon: 'xp',
      title: 'XP e sinapses',
      text: 'XP sobe seu nível e seu título. Sinapses compram coisas na Loja.',
    },
  ],
  axesLead:
    'Os jogos medem cinco habilidades diferentes. Cada uma tem três “sub-habilidades” no Grafo.',
  axes: {
    gwm: {
      what: 'Segurar e mexer em informações na cabeça por alguns segundos.',
      life: 'Lembrar um número enquanto digita, fazer conta de cabeça.',
      games: ['G1', 'G7'],
    },
    gf: {
      what: 'Resolver problemas novos: achar padrões e tirar conclusões lógicas.',
      life: 'Entender as regras de um jogo novo, descobrir por que algo não funciona.',
      games: ['G2', 'G6'],
    },
    att: {
      what: 'Focar no que importa, ignorar distrações e trocar de tarefa rápido.',
      life: 'Alternar entre tarefas sem se perder, não se distrair com o celular.',
      games: ['G3', 'G5'],
    },
    gv: {
      what: 'Imaginar objetos, girá-los e planejar no espaço.',
      life: 'Ler um mapa, arrumar o porta-malas, montar um móvel.',
      games: ['G4', 'G7'],
    },
    gs: {
      what: 'Perceber e reagir rápido, sem errar.',
      life: 'Achar um produto na prateleira, reagir no trânsito.',
      games: ['G5', 'G3', 'G4'],
    },
  },
  lifeLabel: 'No dia a dia',
  gamesLabel: 'Jogos',
  subLabel: 'Sub-habilidades',
  scoresLead: 'Todas as notas usam a mesma régua: a curva das pessoas. A maioria fica no meio.',
  curveCaption: 'Quantas pessoas ficam abaixo de cada nota T',
  scoreItems: [
    { term: 'tscore', text: '50 é a média. 60 supera ~84% das pessoas, 70 supera ~98%.' },
    { term: 'percentile', text: 'A porcentagem de pessoas que você supera.' },
    {
      term: 'theta',
      text: 'A mesma habilidade numa régua “científica”: 0 é a média. T = 50 + 10·θ.',
    },
    { term: 'se', text: 'A margem de erro. Diminui conforme você joga.' },
    { term: 'index', text: 'A média das notas T dos jogos do dia.' },
    { term: 'execEff', text: 'Sua nota geral: a média das 5 habilidades. Muda devagar.' },
    {
      term: 'provisional',
      text: 'As médias de referência ainda são estimativas e vão ser ajustadas.',
    },
  ],
  tiersLabel: 'Faixas',
  progressLead: 'Treinar todo dia rende mais do que jogar muito num dia só.',
  progress: [
    {
      icon: 'xp',
      title: 'XP e nível',
      text: 'Cada bateria completa dá XP. O nível 2 pede 150 XP e cada nível seguinte pede 50 a mais. Títulos mudam nos níveis 3, 6, 10, 15, 22 e 30.',
    },
    {
      icon: 'streak',
      title: 'Sequência',
      text: 'Dias seguidos completando a bateria. Dá XP extra (até +100) e +5 sinapses a cada 7 dias. Um escudo cobre um dia perdido.',
    },
    {
      icon: 'synapse',
      title: 'Pontos de sinapse',
      text: 'A bateria dá 1 por jogo, +2 por terminar, +1 por jogo com T 60+ e +2 por recorde. Subir de nível dá +2 e a Arena até +5 por dia. Gaste na Loja.',
    },
    {
      icon: 'shop',
      title: 'Loja',
      text: 'Variações deixam um jogo mais difícil (ex.: N = 3). Moduladores garantem uma habilidade na bateria. Também tem escudos, molduras e banners.',
    },
    {
      icon: 'arena',
      title: 'Maestria na Arena',
      text: 'No modo focado, cada jogo tem seus pontos (começa em 1000) e um Elo, de Bronze a Mestre. O modo livre não mexe nos pontos.',
    },
    {
      icon: 'mind',
      title: 'Status das habilidades',
      text: 'Bloqueado (nunca treinou) → Em treinamento (menos de 3 sessões) → Consolidado → Maestria (acima de 90% das pessoas).',
    },
    {
      icon: 'clock',
      title: 'Esquecimento',
      text: 'Depois de 3 dias sem treinar uma habilidade, ela começa a cair devagar.',
    },
  ],
  formulasLead:
    'Para quem quer ver a matemática. Toque numa fórmula para ver o que cada letra significa.',
  inWords: 'Em palavras',
  variables: 'O que é cada coisa',
  formulas: formulas('pt'),
  glossaryLead: 'Os mesmos textos do ícone (i) espalhado pelo app.',
  rulesTitle: 'Regras do jogo limpo',
};

const EN: Guide = {
  title: 'Noesis guide',
  lead: 'Everything in the app, explained simply. Read only the part you care about.',
  toc: {
    quick: 'Summary',
    axes: '5 skills',
    scores: 'Scores',
    progress: 'Progress',
    formulas: 'Formulas',
    glossary: 'Glossary',
    refs: 'References',
  },
  quickTitle: 'In 30 seconds',
  quick: [
    {
      icon: 'today',
      title: '4 or 5 games a day',
      text: 'One game per skill, the same for everyone. About 6 minutes.',
    },
    {
      icon: 'medal',
      title: 'One score per game',
      text: 'The T score: 50 is people’s average, 60 is already very good.',
    },
    {
      icon: 'mind',
      title: '5 skills',
      text: 'Scores feed your Cognitive Graph, which shows your strengths.',
    },
    {
      icon: 'xp',
      title: 'XP and synapses',
      text: 'XP raises your level and title. Synapses buy things in the Shop.',
    },
  ],
  axesLead: 'The games measure five different skills. Each has three “sub-skills” in the Graph.',
  axes: {
    gwm: {
      what: 'Holding and handling information in your head for a few seconds.',
      life: 'Remembering a number while you type it, doing mental math.',
      games: ['G1', 'G7'],
    },
    gf: {
      what: 'Solving new problems: finding patterns and drawing logical conclusions.',
      life: 'Learning the rules of a new game, figuring out why something does not work.',
      games: ['G2', 'G6'],
    },
    att: {
      what: 'Focusing on what matters, ignoring distractions and switching tasks quickly.',
      life: 'Switching between tasks without getting lost, not getting pulled to your phone.',
      games: ['G3', 'G5'],
    },
    gv: {
      what: 'Imagining objects, turning them and planning in space.',
      life: 'Reading a map, packing a car boot, assembling furniture.',
      games: ['G4', 'G7'],
    },
    gs: {
      what: 'Noticing and reacting quickly, without mistakes.',
      life: 'Finding a product on a shelf, reacting in traffic.',
      games: ['G5', 'G3', 'G4'],
    },
  },
  lifeLabel: 'In daily life',
  gamesLabel: 'Games',
  subLabel: 'Sub-skills',
  scoresLead:
    'Every score uses the same ruler: the curve of people. Most people sit in the middle.',
  curveCaption: 'How many people score below each T',
  scoreItems: [
    { term: 'tscore', text: '50 is average. 60 beats ~84% of people, 70 beats ~98%.' },
    { term: 'percentile', text: 'The percentage of people you beat.' },
    {
      term: 'theta',
      text: 'The same ability on a “scientific” ruler: 0 is average. T = 50 + 10·θ.',
    },
    { term: 'se', text: 'The margin of error. It shrinks as you play.' },
    { term: 'index', text: 'The average T of the day’s games.' },
    {
      term: 'execEff',
      text: 'Your overall score: the average of the 5 skills. It changes slowly.',
    },
    {
      term: 'provisional',
      text: 'The reference averages are still estimates and will be refined.',
    },
  ],
  tiersLabel: 'Tiers',
  progressLead: 'Training every day pays off more than playing a lot on one day.',
  progress: [
    {
      icon: 'xp',
      title: 'XP and level',
      text: 'Each completed battery gives XP. Level 2 needs 150 XP and each next level needs 50 more. Titles change at levels 3, 6, 10, 15, 22 and 30.',
    },
    {
      icon: 'streak',
      title: 'Streak',
      text: 'Days in a row completing the battery. It gives extra XP (up to +100) and +5 synapses every 7 days. A shield covers one missed day.',
    },
    {
      icon: 'synapse',
      title: 'Synapse points',
      text: 'The battery gives 1 per game, +2 for finishing, +1 per game at T 60+ and +2 per personal best. A new level gives +2 and the Arena up to +5 a day. Spend them in the Shop.',
    },
    {
      icon: 'shop',
      title: 'Shop',
      text: 'Variants make a game harder (e.g. N = 3). Modulators keep a skill in your battery. There are also shields, frames and banners.',
    },
    {
      icon: 'arena',
      title: 'Arena mastery',
      text: 'In focused mode each game has an Elo (starts at 1000) and a rank, from Bronze to Master. Free mode leaves the Elo alone.',
    },
    {
      icon: 'mind',
      title: 'Skill status',
      text: 'Locked (never trained) → Training (fewer than 3 sessions) → Consolidated → Mastery (above 90% of people).',
    },
    {
      icon: 'clock',
      title: 'Forgetting',
      text: 'After 3 days without training a skill, it slowly starts to drop.',
    },
  ],
  formulasLead: 'For those who want the math. Tap a formula to see what each letter means.',
  inWords: 'In words',
  variables: 'What each thing is',
  formulas: formulas('en'),
  glossaryLead: 'The same texts as the (i) icon around the app.',
  rulesTitle: 'Fair-play rules',
};

export const GUIDE: Record<Lang, Guide> = { pt: PT, en: EN };
