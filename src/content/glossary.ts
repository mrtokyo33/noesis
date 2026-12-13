import type { Lang } from '@/lib/i18n';

/** Every term that gets an (i) tooltip and an entry in the guide's glossary. */
export type TermId =
  | 'tscore'
  | 'percentile'
  | 'theta'
  | 'thetaGlobal'
  | 'se'
  | 'zscore'
  | 'index'
  | 'execEff'
  | 'latency'
  | 'stability'
  | 'sessions'
  | 'status'
  | 'synapse'
  | 'xp'
  | 'level'
  | 'streak'
  | 'provisional'
  | 'tier'
  | 'difficulty'
  | 'modulator'
  | 'shield'
  | 'elo'
  | 'dprime'
  | 'accuracy'
  | 'falseAlarms'
  | 'nextN'
  | 'solved'
  | 'hints'
  | 'avgTime'
  | 'switchCost'
  | 'interference'
  | 'medianRt'
  | 'bestCombo'
  | 'slope'
  | 'meanRt'
  | 'time'
  | 'errors'
  | 'scan'
  | 'attempts'
  | 'contradictions'
  | 'excess'
  | 'planning'
  | 'optimal';

export interface Term {
  title: string;
  /** One or two plain sentences: what it is and how to read it. */
  short: string;
}

/** Result-card labels (hl.*) → glossary term. */
export const HL_TERM: Record<string, TermId> = {
  'hl.dprime': 'dprime',
  'hl.accuracy': 'accuracy',
  'hl.falseAlarms': 'falseAlarms',
  'hl.nextN': 'nextN',
  'hl.solved': 'solved',
  'hl.hints': 'hints',
  'hl.avgTime': 'avgTime',
  'hl.switchCost': 'switchCost',
  'hl.interference': 'interference',
  'hl.medianRt': 'medianRt',
  'hl.bestCombo': 'bestCombo',
  'hl.slope': 'slope',
  'hl.meanRt': 'meanRt',
  'hl.time': 'time',
  'hl.errors': 'errors',
  'hl.scan': 'scan',
  'hl.attempts': 'attempts',
  'hl.contradictions': 'contradictions',
  'hl.excess': 'excess',
  'hl.planning': 'planning',
  'hl.optimal': 'optimal',
};

const pt: Record<TermId, Term> = {
  tscore: {
    title: 'Nota T',
    short:
      'A nota de cada jogo, numa escala onde 50 é a média das pessoas. 60 = melhor que ~84%; 40 = melhor que ~16%. Vai de 20 a 80.',
  },
  percentile: {
    title: 'Percentil',
    short:
      'A porcentagem de pessoas que você supera. Percentil 75 = você foi melhor que 75 de cada 100 jogadores.',
  },
  theta: {
    title: 'θ (theta) — habilidade',
    short:
      'Sua habilidade estimada, numa régua onde 0 é a média e cada ponto é um "desvio" acima ou abaixo. É a mesma coisa que a nota T, em outra escala: T = 50 + 10·θ.',
  },
  thetaGlobal: {
    title: 'Θ̄ global',
    short:
      'A média do seu θ nos cinco eixos que você já treinou. É o θ por trás da Eficiência Executiva.',
  },
  se: {
    title: 'EP — erro padrão',
    short:
      'A margem de incerteza da estimativa. "0,40 ± 0,15" quer dizer que sua habilidade real deve estar entre 0,25 e 0,55. Quanto mais você joga, menor fica.',
  },
  zscore: {
    title: 'Escore Z',
    short:
      'Quantos desvios-padrão um resultado está acima (+) ou abaixo (−) da média de referência. Z = 0 é exatamente na média.',
  },
  index: {
    title: 'Índice Noesis',
    short:
      'A média das notas T dos jogos do dia (4 ou 5). É o número que aparece no ranking “Hoje”.',
  },
  execEff: {
    title: 'Eficiência Executiva',
    short:
      'Sua nota geral: a média das cinco habilidades (eixos) do Grafo Cognitivo, convertida para a escala T. Muda devagar porque acumula todos os dias.',
  },
  latency: {
    title: 'Latência média',
    short:
      'Quanto tempo, em média, você levou para responder nas últimas 10 jogadas desse tipo. Menor = mais rápido.',
  },
  stability: {
    title: 'Estabilidade (DP intra-sessão)',
    short:
      'O quanto seus tempos de resposta variaram dentro de uma mesma partida (desvio-padrão). Menor = ritmo mais constante, sinal de atenção estável.',
  },
  sessions: {
    title: 'Sessões',
    short: 'Quantas partidas oficiais já alimentaram essa habilidade.',
  },
  status: {
    title: 'Status do nó',
    short:
      'Bloqueado = nunca treinado. Em treinamento = menos de 3 sessões. Consolidado = estimativa estável. Maestria = acima de 90% das pessoas.',
  },
  synapse: {
    title: 'Pontos de Sinapse',
    short:
      'A moeda do jogo. A bateria dá 1 por jogo, +2 por terminar, +1 por jogo com T 60 ou mais e +2 por recorde. Também vêm da sequência, de subir de nível e da Arena. Gaste na Loja.',
  },
  xp: {
    title: 'XP',
    short:
      'Experiência. Cada bateria dá XP pelo seu desempenho e pela sua sequência de dias. XP acumulado sobe seu nível.',
  },
  level: {
    title: 'Nível',
    short:
      'Sobe com o XP. O nível 2 pede 150 XP, e cada nível seguinte pede 50 XP a mais que o anterior. Alguns níveis dão um novo título.',
  },
  streak: {
    title: 'Sequência',
    short:
      'Quantos dias seguidos você completou a bateria. Se pular um dia sem escudo, volta para 1. Aumenta o XP ganho (até 10 dias) e dá +5 sinapses a cada 7 dias.',
  },
  provisional: {
    title: 'Normas provisórias',
    short:
      'Enquanto não há jogadores suficientes, a média de comparação vem de estudos científicos publicados. O “±” mostra a margem de erro em pontos T.',
  },
  tier: {
    title: 'Faixas',
    short:
      'Abaixo de 40 = Aquecendo · 40–49 = Estável · 50–59 = Afiado · 60–69 = Brilhante · 70+ = Excepcional.',
  },
  difficulty: {
    title: 'Dificuldade',
    short:
      'Cada jogo da Arena tem 4 níveis. Sua nota compara você com quem joga no mesmo nível, então os pontos são justos em qualquer um. A bateria diária usa sempre o Médio.',
  },
  modulator: {
    title: 'Moduladores',
    short:
      'Garantem que uma habilidade nunca fique fora da sua bateria do dia e que ela venha primeiro.',
  },
  shield: {
    title: 'Escudo de sequência',
    short:
      'Item da Loja. Se você perder um dia, ele é usado sozinho e a sequência continua. Dá para ter até 2.',
  },
  elo: {
    title: 'Elos da Arena',
    short:
      'Sua maestria em cada jogo, só no modo focado. Começa em 1000 pontos e sobe quando você supera mais pessoas. Elos: Bronze, Prata, Ouro, Platina, Diamante e Mestre.',
  },
  dprime: {
    title: 'Sensibilidade d′ (d-linha)',
    short:
      'Mede o quanto você distingue “é igual a N atrás” de “não é”, descontando chutes. 0 = no acaso, 1 = razoável, 2 = bom, 3+ = excelente.',
  },
  accuracy: {
    title: 'Precisão',
    short: 'A porcentagem de respostas certas.',
  },
  falseAlarms: {
    title: 'Alarmes falsos',
    short: 'Vezes em que você apertou um botão quando não havia coincidência. Menos é melhor.',
  },
  nextN: {
    title: 'Próximo N',
    short:
      'A dificuldade da próxima rodada oficial. Com mais de 85% de acerto e poucos alarmes falsos, o N sobe; abaixo de 65%, desce.',
  },
  solved: {
    title: 'Resolvidas',
    short: 'Quantas matrizes você acertou (na 1ª ou 2ª tentativa).',
  },
  hints: {
    title: 'Dicas',
    short: 'Quantas regras você pediu para revelar. Cada dica tira 2,5 pontos da nota T.',
  },
  avgTime: {
    title: 'Tempo médio',
    short: 'Quanto tempo você levou, em média, para resolver cada desafio.',
  },
  switchCost: {
    title: 'Custo de troca',
    short:
      'Quantos milissegundos a mais você leva quando a regra acabou de mudar, comparado a quando ela se repete. Menor = mente mais flexível.',
  },
  interference: {
    title: 'Interferência',
    short:
      'Quanto você fica mais lento quando a palavra e a tinta não combinam (ex.: “AZUL” pintado de vermelho). Menor = melhor controle de impulsos.',
  },
  medianRt: {
    title: 'TR mediano',
    short:
      'O tempo de resposta “do meio” das suas jogadas certas. Não é afetado por um ou outro erro muito lento.',
  },
  bestCombo: {
    title: 'Melhor combo',
    short: 'A maior sequência de acertos seguidos.',
  },
  slope: {
    title: 'Taxa de rotação',
    short:
      'Quantos milissegundos você precisa para cada grau que a figura está girada. Nos estudos clássicos, adultos levam cerca de 17 a 20 ms por grau. Menor = mais rápido.',
  },
  meanRt: {
    title: 'TR médio',
    short: 'Seu tempo de resposta médio nos acertos.',
  },
  time: {
    title: 'Tempo',
    short: 'Quanto tempo você levou para terminar.',
  },
  errors: {
    title: 'Erros',
    short: 'Toques no número errado. Cada um soma 1,5 s ao tempo usado na nota.',
  },
  scan: {
    title: 'Varredura média',
    short: 'O tempo médio entre achar um número e o próximo.',
  },
  attempts: {
    title: 'Tentativas',
    short: 'Quantas vezes você enviou a resposta (máximo de 3).',
  },
  contradictions: {
    title: 'Contradições',
    short:
      'Envios com uma marcação impossível, como dois ✓ na mesma linha. Marcar e desmarcar durante o jogo não conta.',
  },
  excess: {
    title: 'Movimentos extras',
    short: 'Quantos movimentos você usou além do mínimo possível. 0 = solução perfeita.',
  },
  planning: {
    title: 'Tempo de planejamento',
    short:
      'Quanto tempo você pensou antes do primeiro movimento. Planejar antes costuma economizar movimentos.',
  },
  optimal: {
    title: 'Soluções ótimas',
    short: 'Quantos desafios você resolveu com o número mínimo de movimentos.',
  },
};

const en: Record<TermId, Term> = {
  tscore: {
    title: 'T-score',
    short:
      'The score of each game on a scale where 50 is the average person. 60 = better than ~84%; 40 = better than ~16%. Ranges from 20 to 80.',
  },
  percentile: {
    title: 'Percentile',
    short: 'The share of people you outperform. Percentile 75 = better than 75 out of 100 players.',
  },
  theta: {
    title: 'θ (theta) — ability',
    short:
      'Your estimated ability on a ruler where 0 is average and each point is one standard deviation. Same thing as the T-score on another scale: T = 50 + 10·θ.',
  },
  thetaGlobal: {
    title: 'Global Θ̄',
    short:
      'The average of your θ across the axes you have trained. It is the θ behind Executive Efficiency.',
  },
  se: {
    title: 'SE — standard error',
    short:
      'The uncertainty of the estimate. "0.40 ± 0.15" means your true ability is likely between 0.25 and 0.55. It shrinks the more you play.',
  },
  zscore: {
    title: 'Z-score',
    short:
      'How many standard deviations a result is above (+) or below (−) the reference mean. Z = 0 is exactly average.',
  },
  index: {
    title: 'Noesis Index',
    short:
      "The average T-score of the day's games (4 or 5). It's the number on the “Today” leaderboard.",
  },
  execEff: {
    title: 'Executive Efficiency',
    short:
      'Your overall score: the average of the five abilities (axes) of the Cognitive Graph, on the T scale. It moves slowly because it accumulates every day.',
  },
  latency: {
    title: 'Mean latency',
    short:
      'How long, on average, you took to respond in your last 10 trials of this kind. Lower = faster.',
  },
  stability: {
    title: 'Stability (intra-session SD)',
    short:
      'How much your response times varied within one session (standard deviation). Lower = steadier rhythm, a sign of stable attention.',
  },
  sessions: {
    title: 'Sessions',
    short: 'How many official runs have fed this ability.',
  },
  status: {
    title: 'Node status',
    short:
      'Locked = never trained. Training = fewer than 3 sessions. Consolidated = stable estimate. Mastery = above 90% of people.',
  },
  synapse: {
    title: 'Synapse points',
    short:
      'The in-game currency. The battery gives 1 per game, +2 for finishing, +1 per game at T 60 or more and +2 per personal best. Streaks, new levels and the Arena give more. Spend them in the Shop.',
  },
  xp: {
    title: 'XP',
    short:
      'Experience. Each battery grants XP for performance and for your streak. XP raises your level.',
  },
  level: {
    title: 'Level',
    short:
      'Rises with XP. Level 2 needs 150 XP, and each next level needs 50 more than the previous one. Some levels grant a title.',
  },
  streak: {
    title: 'Streak',
    short:
      'Consecutive days with a completed battery. Skip a day without a shield and it resets to 1. Boosts XP (up to 10 days) and pays +5 synapses every 7 days.',
  },
  provisional: {
    title: 'Provisional norms',
    short:
      'Until there are enough players, the comparison average comes from published studies. The “±” is the margin of error in T points.',
  },
  tier: {
    title: 'Tiers',
    short:
      'Below 40 = Warming up · 40–49 = Steady · 50–59 = Sharp · 60–69 = Brilliant · 70+ = Exceptional.',
  },
  difficulty: {
    title: 'Difficulty',
    short:
      'Every Arena game has 4 levels. Your score compares you with people playing the same level, so the Elo is fair on any of them. The daily battery always uses Medium.',
  },
  modulator: {
    title: 'Modulators',
    short: 'Make sure one skill never sits out of your daily battery, and that it comes first.',
  },
  shield: {
    title: 'Streak shield',
    short:
      'A Shop item. Miss a day and it is used by itself, so the streak goes on. You can hold 2.',
  },
  elo: {
    title: 'Arena Elo and ranks',
    short:
      'Your mastery in each game, from focused mode only. It starts at 1000 and rises as you beat more people. Ranks: Bronze, Silver, Gold, Platinum, Diamond and Master.',
  },
  dprime: {
    title: 'Sensitivity d′ (d-prime)',
    short:
      'How well you tell “same as N back” from “not the same”, discounting guesses. 0 = chance, 1 = fair, 2 = good, 3+ = excellent.',
  },
  accuracy: { title: 'Accuracy', short: 'The share of correct answers.' },
  falseAlarms: {
    title: 'False alarms',
    short: 'Times you pressed a button when nothing matched. Fewer is better.',
  },
  nextN: {
    title: 'Next N',
    short:
      'Difficulty of your next official run. Above 85% accuracy with few false alarms, N goes up; below 65%, it goes down.',
  },
  solved: { title: 'Solved', short: 'How many matrices you got right (1st or 2nd attempt).' },
  hints: { title: 'Hints', short: 'How many rules you revealed. Each hint costs 2.5 T points.' },
  avgTime: { title: 'Average time', short: 'How long you took, on average, per puzzle.' },
  switchCost: {
    title: 'Switch cost',
    short:
      'How many extra milliseconds you need right after the rule changes, compared to when it repeats. Lower = more flexible mind.',
  },
  interference: {
    title: 'Interference',
    short:
      'How much slower you get when word and ink disagree (e.g. “BLUE” in red). Lower = better impulse control.',
  },
  medianRt: {
    title: 'Median RT',
    short: 'The middle response time of your correct answers; not skewed by a few slow ones.',
  },
  bestCombo: { title: 'Best combo', short: 'Your longest run of consecutive correct answers.' },
  slope: {
    title: 'Rotation rate',
    short:
      'Milliseconds you need per degree of rotation. In classic studies adults take about 17–20 ms per degree. Lower = faster.',
  },
  meanRt: { title: 'Mean RT', short: 'Your average response time on correct answers.' },
  time: { title: 'Time', short: 'How long you took to finish.' },
  errors: {
    title: 'Errors',
    short: 'Taps on the wrong number. Each adds 1.5 s to the time used for scoring.',
  },
  scan: { title: 'Average scan', short: 'Average time between finding one number and the next.' },
  attempts: { title: 'Attempts', short: 'How many times you submitted (3 at most).' },
  contradictions: {
    title: 'Contradictions',
    short:
      'Submits with an impossible mark, like two ✓ in one row. Marking and unmarking during play does not count.',
  },
  excess: {
    title: 'Excess moves',
    short: 'Moves beyond the minimum possible. 0 = perfect solution.',
  },
  planning: {
    title: 'Planning time',
    short: 'How long you thought before the first move. Planning ahead usually saves moves.',
  },
  optimal: { title: 'Optimal solves', short: 'Puzzles solved in the minimum number of moves.' },
};

export const GLOSSARY: Record<Lang, Record<TermId, Term>> = { pt, en };
