import type { Lang } from '@/lib/i18n';
import type {
  AgeRange,
  Chronotype,
  Gender,
  Goal,
  NfcLevel,
  Occupation,
  SleepBand,
} from '@/lib/aboutMe';

/**
 * Words for the "about me" fields and the cognitive-profile quiz.
 * Scale items are faithful translations of the published instruments (see src/lib/aboutMe.ts).
 */

export interface QuizSection {
  id: 'goal' | 'chrono' | 'nfc' | 'sleep';
  title: string;
  why: string;
  ref: string;
  /** Shown above the answers when every item shares one scale. */
  stem?: string;
  items: { q: string; options: string[] }[];
}

export interface AboutCopy {
  gender: Record<Gender, string>;
  ageRange: Record<AgeRange, string>;
  occupation: Record<Occupation, string>;
  goal: Record<Goal, string>;
  sleep: Record<SleepBand, string>;
  quiz: QuizSection[];
  chrono: Record<Chronotype, { name: string; best: string; body: string }>;
  nfc: Record<NfcLevel, { name: string; body: string }>;
  sleepNote: Record<SleepBand, string>;
  goalNote: string;
  notDiagnosis: string;
  myths: string;
}

const NCS_EN = [
  'I would prefer complex to simple problems.',
  'I like to have the responsibility of handling a situation that requires a lot of thinking.',
  'Thinking is not my idea of fun.',
  'I would rather do something that requires little thought than something that is sure to challenge my thinking abilities.',
  'I really enjoy a task that involves coming up with new solutions to problems.',
  'I would prefer a task that is intellectual, difficult, and important to one that is somewhat important but does not require much thought.',
];
const NCS_PT = [
  'Prefiro problemas complexos a problemas simples.',
  'Gosto de ter a responsabilidade de lidar com uma situação que exige pensar muito.',
  'Pensar não é a minha ideia de diversão.',
  'Prefiro fazer algo que exige pouco raciocínio a algo que com certeza vai desafiar minha capacidade de pensar.',
  'Gosto muito de tarefas em que preciso encontrar soluções novas para problemas.',
  'Prefiro uma tarefa intelectual, difícil e importante a uma tarefa mais ou menos importante que não exige muito raciocínio.',
];
const scale5 = {
  pt: [
    'Nada a ver comigo',
    'Pouco a ver comigo',
    'Mais ou menos',
    'Bastante a ver comigo',
    'Tudo a ver comigo',
  ],
  en: [
    'Extremely uncharacteristic',
    'Somewhat uncharacteristic',
    'Uncertain',
    'Somewhat characteristic',
    'Extremely characteristic',
  ],
};

export const ABOUT_COPY: Record<Lang, AboutCopy> = {
  pt: {
    gender: { woman: 'Mulher', man: 'Homem', nonbinary: 'Não binário', other: 'Outro' },
    ageRange: {
      '13-17': '13–17',
      '18-24': '18–24',
      '25-34': '25–34',
      '35-44': '35–44',
      '45-54': '45–54',
      '55-64': '55–64',
      '65+': '65+',
    },
    occupation: {
      student: 'Estudante',
      tech: 'Tecnologia',
      health: 'Saúde',
      education: 'Educação',
      science: 'Ciência e pesquisa',
      arts: 'Artes e design',
      business: 'Negócios',
      other: 'Outra área',
    },
    goal: {
      gwm: 'Memória de trabalho',
      gf: 'Raciocínio',
      att: 'Atenção e foco',
      gv: 'Visão espacial',
      gs: 'Velocidade',
      all: 'Um pouco de tudo',
    },
    sleep: { lt6: 'Menos de 6 h', '6-7': '6 a 7 h', '7-8': '7 a 8 h', gt8: 'Mais de 8 h' },
    quiz: [
      {
        id: 'goal',
        title: 'O que você quer treinar',
        why: 'Cada jogo do Noesis mede principalmente uma das cinco habilidades do modelo CHC, o mapa da inteligência mais usado em testes cognitivos.',
        ref: 'Schneider & McGrew (2018), modelo Cattell–Horn–Carroll',
        items: [
          {
            q: 'Se você pudesse melhorar uma coisa na sua cabeça, qual seria?',
            options: [
              'Guardar mais coisas na memória ao mesmo tempo',
              'Raciocinar e achar padrões',
              'Manter o foco sem me distrair',
              'Imaginar e girar formas na mente',
              'Pensar e reagir mais rápido',
              'Um pouco de tudo',
            ],
          },
        ],
      },
      {
        id: 'chrono',
        title: 'Seu relógio biológico',
        why: 'Pessoas matutinas e vespertinas rendem mais em horários diferentes. Em testes de atenção e memória, o desempenho costuma ser melhor no seu horário de pico: é o chamado "efeito de sincronia".',
        ref: 'rMEQ: Adan & Almirall (1991) · Efeito de sincronia: May, Hasher & Stoltzfus (1993); Schmidt et al. (2007)',
        items: [
          {
            q: 'Se você pudesse planejar o dia livremente, a que horas acordaria?',
            options: ['05:00–06:30', '06:30–07:45', '07:45–09:45', '09:45–11:00', '11:00–12:00'],
          },
          {
            q: 'Na primeira meia hora depois de acordar, como você se sente?',
            options: [
              'Muito cansado',
              'Um pouco cansado',
              'Razoavelmente disposto',
              'Muito disposto',
            ],
          },
          {
            q: 'A que horas da noite você fica cansado e com vontade de dormir?',
            options: ['20:00–21:00', '21:00–22:15', '22:15–00:45', '00:45–02:00', '02:00–03:00'],
          },
          {
            q: 'Em que horário do dia você costuma se sentir no seu melhor?',
            options: ['05:00–08:00', '08:00–10:00', '10:00–17:00', '17:00–22:00', '22:00–05:00'],
          },
          {
            q: 'Dizem que há pessoas "da manhã" e pessoas "da noite". Qual você é?',
            options: [
              'Com certeza da manhã',
              'Mais da manhã que da noite',
              'Mais da noite que da manhã',
              'Com certeza da noite',
            ],
          },
        ],
      },
      {
        id: 'nfc',
        title: 'Seu gosto por pensar',
        why: '"Necessidade de cognição" é o quanto você gosta de atividades que exigem esforço mental. Não mede inteligência: mede motivação. Quem pontua alto tende a buscar desafios por prazer.',
        ref: 'NCS-6: Lins de Holanda Coelho, Hanel & Wolf (2020) · Cacioppo & Petty (1982)',
        stem: 'Quanto cada frase tem a ver com você?',
        items: NCS_PT.map((q) => ({ q, options: scale5.pt })),
      },
      {
        id: 'sleep',
        title: 'Seu sono',
        why: 'Dormir pouco derruba principalmente atenção e memória de trabalho, justamente o que os jogos medem. Para adultos, a recomendação é de 7 horas ou mais.',
        ref: 'Watson et al. (2015), consenso AASM/SRS · Lim & Dinges (2010), meta-análise',
        items: [
          {
            q: 'Numa noite comum, quantas horas você dorme?',
            options: ['Menos de 6 h', '6 a 7 h', '7 a 8 h', 'Mais de 8 h'],
          },
        ],
      },
    ],
    chrono: {
      morning: {
        name: 'Matutino',
        best: 'Treine de manhã',
        body: 'Seu pico de atenção vem cedo. Fazer a bateria antes do meio-dia tende a dar notas mais fiéis ao seu melhor.',
      },
      neither: {
        name: 'Intermediário',
        best: 'Treine do fim da manhã à tarde',
        body: 'Você não é extremo para nenhum lado. O meio do dia costuma ser seu melhor momento, mas você se adapta bem.',
      },
      evening: {
        name: 'Vespertino',
        best: 'Treine no fim da tarde ou à noite',
        body: 'Seu cérebro esquenta mais tarde. Jogar logo ao acordar pode subestimar você; prefira a tarde ou a noite.',
      },
    },
    nfc: {
      high: {
        name: 'Gosta muito de pensar',
        body: 'Você busca desafios por prazer. Experimente o Sudoku e os níveis Difícil e Extra difícil da Arena.',
      },
      mid: {
        name: 'Gosto equilibrado',
        body: 'Você encara bem um desafio quando ele vale a pena. Metas curtas, como a sequência diária, ajudam a manter o ritmo.',
      },
      low: {
        name: 'Prefere o prático',
        body: 'Esforço mental não é seu passatempo favorito, e tudo bem. A bateria diária é curta de propósito: 6 minutos por dia já contam.',
      },
    },
    sleepNote: {
      lt6: 'Pouco sono pesa nas notas de atenção e memória. Se um dia for ruim, pode ser só o sono.',
      '6-7':
        'Um pouco abaixo das 7 h recomendadas. Vale observar se suas notas caem nos dias de menos sono.',
      '7-8': 'Dentro da faixa recomendada. Ótimo para treinar.',
      gt8: 'Sono de sobra. Só fique de olho se você acorda cansado mesmo assim.',
    },
    goalNote: 'Foco principal',
    notDiagnosis:
      'Questionários de autorrelato descrevem preferências e hábitos. Não são diagnóstico nem medida de inteligência.',
    myths:
      'Ficaram de fora, de propósito, os "estilos de aprendizagem" (visual, auditivo…) e o "lado dominante do cérebro": a pesquisa não sustenta nenhum dos dois (Pashler et al., 2008; Nielsen et al., 2013).',
  },
  en: {
    gender: { woman: 'Woman', man: 'Man', nonbinary: 'Non-binary', other: 'Other' },
    ageRange: {
      '13-17': '13–17',
      '18-24': '18–24',
      '25-34': '25–34',
      '35-44': '35–44',
      '45-54': '45–54',
      '55-64': '55–64',
      '65+': '65+',
    },
    occupation: {
      student: 'Student',
      tech: 'Technology',
      health: 'Health',
      education: 'Education',
      science: 'Science & research',
      arts: 'Arts & design',
      business: 'Business',
      other: 'Other field',
    },
    goal: {
      gwm: 'Working memory',
      gf: 'Reasoning',
      att: 'Attention & focus',
      gv: 'Spatial vision',
      gs: 'Speed',
      all: 'A bit of everything',
    },
    sleep: { lt6: 'Under 6 h', '6-7': '6 to 7 h', '7-8': '7 to 8 h', gt8: 'Over 8 h' },
    quiz: [
      {
        id: 'goal',
        title: 'What you want to train',
        why: 'Each Noesis game mainly measures one of the five skills of the CHC model, the map of intelligence most cognitive tests are built on.',
        ref: 'Schneider & McGrew (2018), Cattell–Horn–Carroll model',
        items: [
          {
            q: 'If you could sharpen one thing about your mind, what would it be?',
            options: [
              'Holding more in mind at once',
              'Reasoning and spotting patterns',
              'Staying focused without drifting',
              'Picturing and rotating shapes',
              'Thinking and reacting faster',
              'A bit of everything',
            ],
          },
        ],
      },
      {
        id: 'chrono',
        title: 'Your body clock',
        why: 'Morning and evening people peak at different times. On attention and memory tasks, people usually do better at their own peak hour: the "synchrony effect".',
        ref: 'rMEQ: Adan & Almirall (1991) · Synchrony effect: May, Hasher & Stoltzfus (1993); Schmidt et al. (2007)',
        items: [
          {
            q: 'If you were entirely free to plan your day, what time would you get up?',
            options: ['05:00–06:30', '06:30–07:45', '07:45–09:45', '09:45–11:00', '11:00–12:00'],
          },
          {
            q: 'During the first half hour after waking up, how do you feel?',
            options: ['Very tired', 'Fairly tired', 'Fairly refreshed', 'Very refreshed'],
          },
          {
            q: 'At what time in the evening do you feel tired and in need of sleep?',
            options: ['20:00–21:00', '21:00–22:15', '22:15–00:45', '00:45–02:00', '02:00–03:00'],
          },
          {
            q: 'At what time of day do you usually feel your best?',
            options: ['05:00–08:00', '08:00–10:00', '10:00–17:00', '17:00–22:00', '22:00–05:00'],
          },
          {
            q: 'People talk about "morning" and "evening" types. Which one are you?',
            options: [
              'Definitely a morning type',
              'More morning than evening',
              'More evening than morning',
              'Definitely an evening type',
            ],
          },
        ],
      },
      {
        id: 'nfc',
        title: 'How much you enjoy thinking',
        why: '"Need for cognition" is how much you enjoy effortful thinking. It is not intelligence: it is motivation. High scorers seek out challenges for fun.',
        ref: 'NCS-6: Lins de Holanda Coelho, Hanel & Wolf (2020) · Cacioppo & Petty (1982)',
        stem: 'How characteristic is each statement of you?',
        items: NCS_EN.map((q) => ({ q, options: scale5.en })),
      },
      {
        id: 'sleep',
        title: 'Your sleep',
        why: 'Short sleep mostly hurts attention and working memory, exactly what the games measure. Adults are advised to sleep 7 hours or more.',
        ref: 'Watson et al. (2015), AASM/SRS consensus · Lim & Dinges (2010), meta-analysis',
        items: [
          {
            q: 'On a normal night, how long do you sleep?',
            options: ['Under 6 h', '6 to 7 h', '7 to 8 h', 'Over 8 h'],
          },
        ],
      },
    ],
    chrono: {
      morning: {
        name: 'Morning type',
        best: 'Train in the morning',
        body: 'Your attention peaks early. Playing the battery before noon tends to show your real best.',
      },
      neither: {
        name: 'In between',
        best: 'Train late morning to afternoon',
        body: 'You lean neither way. Midday is usually your best window, but you adapt well.',
      },
      evening: {
        name: 'Evening type',
        best: 'Train late afternoon or evening',
        body: 'Your brain warms up later. Playing right after waking may undersell you; try the afternoon or evening.',
      },
    },
    nfc: {
      high: {
        name: 'Loves to think',
        body: 'You seek out challenges for fun. Try Sudoku and the Hard and Extra hard levels in the Arena.',
      },
      mid: {
        name: 'Balanced',
        body: 'You take on a challenge when it is worth it. Short goals, like your daily streak, keep the rhythm going.',
      },
      low: {
        name: 'Prefers the practical',
        body: 'Mental effort is not your favourite pastime, and that is fine. The daily battery is short on purpose: 6 minutes a day counts.',
      },
    },
    sleepNote: {
      lt6: 'Little sleep weighs on attention and memory scores. A bad day may just be a short night.',
      '6-7': 'A bit under the recommended 7 h. Watch whether your scores dip after shorter nights.',
      '7-8': 'Right in the recommended range. Great for training.',
      gt8: 'Plenty of sleep. Just notice if you still wake up tired.',
    },
    goalNote: 'Main focus',
    notDiagnosis:
      'Self-report questionnaires describe preferences and habits. They are not a diagnosis or a measure of intelligence.',
    myths:
      'Left out on purpose: "learning styles" (visual, auditory…) and the "dominant brain hemisphere". Research supports neither (Pashler et al., 2008; Nielsen et al., 2013).',
  },
};

/** Goal answer index → stored goal id (same order as the options above). */
export const GOAL_ORDER: Goal[] = ['gwm', 'gf', 'att', 'gv', 'gs', 'all'];
/** Sleep answer index → stored band. */
export const SLEEP_ORDER: SleepBand[] = ['lt6', '6-7', '7-8', 'gt8'];
