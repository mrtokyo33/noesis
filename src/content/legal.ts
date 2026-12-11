import type { Lang } from '@/lib/i18n';

/**
 * Privacy policy and terms of service, shown at /privacy and /terms.
 * Keep them in step with what the app and server really store (server/schema.sql).
 */

/** Optional public contact address shown in both documents (leave empty to hide it). */
export const LEGAL_CONTACT = '';
export const LEGAL_UPDATED = '2026-12-11';

export interface LegalSection {
  id: string;
  h: string;
  p: string[];
  list?: string[];
}

export interface LegalDoc {
  title: string;
  updated: string;
  lead: string;
  /** "The short version": one line per point, with an icon. */
  summaryTitle: string;
  summary: { icon: string; text: string }[];
  /** Privacy only: what is stored, why, and who can see it. */
  table?: { title: string; head: [string, string, string]; rows: [string, string, string][] };
  tocTitle: string;
  sections: LegalSection[];
  contact: string;
  noContact: string;
}

type Docs = Record<'privacy' | 'terms', LegalDoc>;

export const LEGAL: Record<Lang, Docs> = {
  pt: {
    privacy: {
      title: 'Privacidade',
      updated: 'Última revisão: 11 de dezembro de 2026',
      lead: 'O Noesis é um jogo de treino cognitivo feito por um desenvolvedor independente. Não tem anúncio, não vende dado e não tem rastreador. Esta página diz exatamente o que fica guardado e onde.',
      summaryTitle: 'A versão curta',
      summary: [
        {
          icon: 'lock',
          text: 'Sem conta, nada sai do seu aparelho além de resultados assinados e anônimos.',
        },
        {
          icon: 'user',
          text: 'Com conta, guardamos o mínimo para o perfil, o ranking e os amigos funcionarem.',
        },
        {
          icon: 'eyeOff',
          text: 'Seu e-mail nunca aparece para ninguém. Gênero, idade e quiz só aparecem se você preencher.',
        },
        { icon: 'x', text: 'Apagar a conta apaga tudo do servidor, na hora.' },
      ],
      table: {
        title: 'O que fica no servidor',
        head: ['Dado', 'Para quê', 'Quem vê'],
        rows: [
          ['E-mail', 'Entrar na conta e ligar Google/GitHub', 'Só você'],
          [
            'Senha',
            'Entrar com username e senha. Guardada como hash scrypt, nunca em texto',
            'Ninguém',
          ],
          ['Nome, username, foto, bio', 'Seu perfil', 'Todos'],
          ['Gênero, faixa de idade, área', 'Seu perfil (opcional)', 'Todos, se preenchido'],
          ['Resultado do quiz cognitivo', 'Seu perfil (opcional)', 'Todos, se salvo'],
          ['Resultados das partidas', 'Notas, médias de referência e ranking', 'Resumo no perfil'],
          ['XP, nível, sequência, Elo, itens', 'Progresso e ranking', 'Todos'],
          ['Amizades e pedidos', 'Lista de amigos', 'Você e a outra pessoa'],
          ['Sessão de login', 'Manter você conectado por até 90 dias', 'Ninguém'],
        ],
      },
      tocTitle: 'Nesta página',
      sections: [
        {
          id: 'sem-conta',
          h: 'Jogando sem conta',
          p: [
            'Seu progresso fica no armazenamento do navegador (IndexedDB). Nada disso vai para o servidor sem você pedir.',
            'Para o ranking diário não aceitar resultado inventado, o app cria no aparelho uma chave criptográfica (ECDSA P-256) que não pode ser copiada, e assina cada resultado com ela. Ao sincronizar sem conta, o servidor recebe só o resultado e essa assinatura: sem nome, sem e-mail.',
          ],
        },
        {
          id: 'com-conta',
          h: 'Com conta',
          p: [
            'A tabela acima lista tudo. Se você entra com Google ou GitHub, recebemos deles apenas um identificador, o nome, o e-mail e a foto. Nada de contatos, arquivos ou outras permissões.',
            'Os campos "Sobre você" e o quiz de perfil cognitivo são opcionais e podem ser apagados a qualquer momento, escolhendo "Prefiro não dizer" ou refazendo o quiz.',
          ],
        },
        {
          id: 'uso',
          h: 'Como os dados são usados',
          p: ['Só para o próprio jogo:'],
          list: [
            'calcular suas notas e guardar seu progresso;',
            'montar perfis, rankings e listas de amigos;',
            'descartar resultados impossíveis, como tempos de reação abaixo de 120 ms;',
            'calcular médias anônimas que servem de régua para as notas de todo mundo.',
          ],
        },
        {
          id: 'nunca',
          h: 'O que nunca fazemos',
          p: [
            'Vender ou alugar dados. Mostrar anúncios. Usar ferramentas de análise de terceiros ou cookies de rastreamento. Treinar modelos de IA com o que você escreve.',
          ],
        },
        {
          id: 'onde',
          h: 'Onde tudo fica',
          p: [
            'O site roda na Vercel, a API no Render e o banco de dados no Neon (PostgreSQL), todos com HTTPS. Esses serviços guardam registros técnicos, como endereço IP, por pouco tempo, para segurança. Os servidores podem ficar fora do Brasil.',
          ],
        },
        {
          id: 'direitos',
          h: 'Seus direitos',
          p: [
            'Pela LGPD (Lei 13.709/2018) você pode ver, corrigir, exportar e apagar seus dados. No app isso já está a um toque:',
          ],
          list: [
            'Corrigir: Perfil → Editar perfil.',
            'Exportar: Ajustes → Exportar JSON.',
            'Apagar: Editar perfil → Excluir conta. Some a conta, os resultados e as amizades.',
            'Revogar o login social: nas configurações da sua conta Google ou GitHub.',
          ],
        },
        {
          id: 'idade',
          h: 'Idade mínima',
          p: [
            'O Noesis é para quem tem 13 anos ou mais. Contas de pessoas mais novas são removidas quando descobertas.',
          ],
        },
        {
          id: 'mudancas',
          h: 'Quando esta página muda',
          p: ['A data lá em cima muda junto. Se a mudança for grande, o app avisa antes.'],
        },
      ],
      contact: 'Dúvidas ou pedidos:',
      noContact: 'Tudo o que esta página promete dá para fazer sozinho, dentro do app.',
    },
    terms: {
      title: 'Termos de uso',
      updated: 'Última revisão: 11 de dezembro de 2026',
      lead: 'Regras para o Noesis continuar justo e agradável para todo mundo. Usar o app significa concordar com elas.',
      summaryTitle: 'A versão curta',
      summary: [
        { icon: 'info', text: 'É um jogo de treino, não um exame médico ou psicológico.' },
        { icon: 'flag', text: 'Sem robô, sem trapaça, sem conteúdo ofensivo.' },
        { icon: 'synapse', text: 'Sinapses e itens são virtuais: não valem dinheiro.' },
        { icon: 'cloud', text: 'O serviço é gratuito e pode mudar ou sair do ar.' },
      ],
      tocTitle: 'Nesta página',
      sections: [
        {
          id: 'o-que-e',
          h: 'O que o Noesis é, e o que não é',
          p: [
            'Os jogos são baseados em tarefas usadas em pesquisa sobre cognição (memória de trabalho, atenção, raciocínio, velocidade), e as notas comparam você com os outros jogadores.',
            'Mesmo assim, não são um teste de QI nem uma avaliação clínica. Não servem para diagnosticar nada e não substituem um profissional de saúde. O quiz de perfil cognitivo descreve hábitos e preferências, não capacidade.',
          ],
        },
        {
          id: 'conta',
          h: 'Sua conta',
          p: [
            'É preciso ter 13 anos ou mais. A conta é sua: cuide da senha e não se passe por outra pessoa no nome, username ou foto.',
          ],
        },
        {
          id: 'jogo-limpo',
          h: 'Jogo limpo',
          p: ['Não é permitido:'],
          list: [
            'usar robôs, scripts, macros ou qualquer ajuda automática;',
            'alterar o app ou os dados enviados para mexer no ranking;',
            'criar várias contas para subir no ranking ou nas amizades;',
            'atacar ou sobrecarregar o servidor.',
          ],
        },
        {
          id: 'conteudo',
          h: 'O que você publica',
          p: [
            'Nome, bio e foto aparecem para outros jogadores. Nada de conteúdo ofensivo, sexual, violento, ilegal ou que não seja seu. Você continua dono do que publica; só nos permite mostrar isso dentro do app.',
          ],
        },
        {
          id: 'itens',
          h: 'Sinapses e itens da Loja',
          p: [
            'São ganhos jogando e existem só dentro do jogo. Não têm valor em dinheiro, não podem ser vendidos nem trocados, e preços ou regras podem mudar para equilibrar o jogo.',
          ],
        },
        {
          id: 'consequencias',
          h: 'Se alguém quebrar as regras',
          p: [
            'Resultados impossíveis são descartados automaticamente. Contas que trapaceiam ou publicam conteúdo proibido podem sair do ranking, ter o conteúdo removido ou ser apagadas.',
          ],
        },
        {
          id: 'servico',
          h: 'O serviço',
          p: [
            'O Noesis é gratuito e oferecido como está. Ele pode ficar fora do ar, mudar ou acabar. Seu progresso local continua no aparelho e pode ser exportado em Ajustes a qualquer momento.',
          ],
        },
        {
          id: 'mudancas',
          h: 'Mudanças nestes termos',
          p: [
            'A data lá em cima muda junto. Mudanças importantes são avisadas no app antes de valer.',
          ],
        },
      ],
      contact: 'Dúvidas:',
      noContact: 'Você pode sair quando quiser: Editar perfil → Excluir conta.',
    },
  },
  en: {
    privacy: {
      title: 'Privacy',
      updated: 'Last reviewed: December 11, 2026',
      lead: 'Noesis is a cognitive training game built by an independent developer. No ads, no data sales, no trackers. This page says exactly what is stored and where.',
      summaryTitle: 'The short version',
      summary: [
        {
          icon: 'lock',
          text: 'Without an account, nothing leaves your device except signed, anonymous results.',
        },
        {
          icon: 'user',
          text: 'With an account, we keep the minimum for your profile, rankings and friends to work.',
        },
        {
          icon: 'eyeOff',
          text: 'Your email is never shown. Gender, age and the quiz only show if you fill them in.',
        },
        { icon: 'x', text: 'Deleting your account wipes it from the server, right away.' },
      ],
      table: {
        title: 'What is on the server',
        head: ['Data', 'Why', 'Who sees it'],
        rows: [
          ['Email', 'Signing in and linking Google/GitHub', 'Only you'],
          [
            'Password',
            'Username + password sign-in. Stored as a scrypt hash, never as text',
            'No one',
          ],
          ['Name, username, photo, bio', 'Your profile', 'Everyone'],
          ['Gender, age range, field', 'Your profile (optional)', 'Everyone, if filled in'],
          ['Cognitive quiz result', 'Your profile (optional)', 'Everyone, if saved'],
          ['Game results', 'Scores, reference averages and rankings', 'Summary on profile'],
          ['XP, level, streak, Elo, items', 'Progress and rankings', 'Everyone'],
          ['Friendships and requests', 'Your friends list', 'You and the other person'],
          ['Sign-in session', 'Keeping you signed in for up to 90 days', 'No one'],
        ],
      },
      tocTitle: 'On this page',
      sections: [
        {
          id: 'no-account',
          h: 'Playing without an account',
          p: [
            'Your progress lives in your browser storage (IndexedDB). None of it reaches the server unless you ask.',
            'To keep made-up results out of the daily ranking, the app creates a non-exportable key on your device (ECDSA P-256) and signs each result with it. Syncing without an account sends only the result and that signature: no name, no email.',
          ],
        },
        {
          id: 'account',
          h: 'With an account',
          p: [
            'The table above lists everything. If you sign in with Google or GitHub, we receive only an identifier, your name, email and photo. No contacts, files or other permissions.',
            'The "About you" fields and the cognitive-profile quiz are optional and can be cleared any time by choosing "Prefer not to say" or retaking the quiz.',
          ],
        },
        {
          id: 'use',
          h: 'How data is used',
          p: ['Only for the game itself:'],
          list: [
            'scoring your games and saving your progress;',
            'building profiles, rankings and friend lists;',
            'discarding impossible results, such as reaction times under 120 ms;',
            'computing anonymous averages that every score is measured against.',
          ],
        },
        {
          id: 'never',
          h: 'What we never do',
          p: [
            'Sell or rent data. Show ads. Use third-party analytics or tracking cookies. Train AI models on what you write.',
          ],
        },
        {
          id: 'where',
          h: 'Where it all lives',
          p: [
            'The site runs on Vercel, the API on Render and the database on Neon (PostgreSQL), all over HTTPS. These providers keep technical logs, such as IP addresses, briefly, for security.',
          ],
        },
        {
          id: 'rights',
          h: 'Your rights',
          p: ['You can see, correct, export and delete your data. In the app it is one tap away:'],
          list: [
            'Correct: Profile → Edit profile.',
            'Export: Settings → Export JSON.',
            'Delete: Edit profile → Delete account. The account, results and friendships go with it.',
            'Revoke social sign-in: in your Google or GitHub account settings.',
          ],
        },
        {
          id: 'age',
          h: 'Minimum age',
          p: [
            'Noesis is for people 13 and older. Accounts of younger people are removed when found.',
          ],
        },
        {
          id: 'changes',
          h: 'When this page changes',
          p: ['The date at the top changes with it. Big changes are announced in the app first.'],
        },
      ],
      contact: 'Questions or requests:',
      noContact: 'Everything this page promises, you can do yourself inside the app.',
    },
    terms: {
      title: 'Terms of use',
      updated: 'Last reviewed: December 11, 2026',
      lead: 'The rules that keep Noesis fair and pleasant for everyone. Using the app means you accept them.',
      summaryTitle: 'The short version',
      summary: [
        { icon: 'info', text: 'It is a training game, not a medical or psychological exam.' },
        { icon: 'flag', text: 'No bots, no cheating, no offensive content.' },
        { icon: 'synapse', text: 'Synapses and items are virtual: they have no cash value.' },
        { icon: 'cloud', text: 'The service is free and may change or go offline.' },
      ],
      tocTitle: 'On this page',
      sections: [
        {
          id: 'what',
          h: 'What Noesis is, and is not',
          p: [
            'The games are based on tasks used in cognition research (working memory, attention, reasoning, speed), and scores compare you with other players.',
            'Even so, they are not an IQ test or a clinical assessment. They cannot diagnose anything and do not replace a health professional. The cognitive-profile quiz describes habits and preferences, not ability.',
          ],
        },
        {
          id: 'account',
          h: 'Your account',
          p: [
            'You must be 13 or older. The account is yours: keep your password safe and do not impersonate anyone in your name, username or photo.',
          ],
        },
        {
          id: 'fair-play',
          h: 'Fair play',
          p: ['Not allowed:'],
          list: [
            'bots, scripts, macros or any automated help;',
            'changing the app or the data it sends to move the rankings;',
            'running several accounts to climb rankings or friend lists;',
            'attacking or overloading the server.',
          ],
        },
        {
          id: 'content',
          h: 'What you post',
          p: [
            'Your name, bio and photo are visible to other players. No offensive, sexual, violent or illegal content, and nothing that is not yours. You keep ownership; you only let us show it inside the app.',
          ],
        },
        {
          id: 'items',
          h: 'Synapses and Shop items',
          p: [
            'They are earned by playing and exist only in the game. They have no cash value, cannot be sold or traded, and prices or rules may change to balance the game.',
          ],
        },
        {
          id: 'consequences',
          h: 'If someone breaks the rules',
          p: [
            'Impossible results are discarded automatically. Accounts that cheat or post forbidden content may be removed from rankings, have content taken down, or be deleted.',
          ],
        },
        {
          id: 'service',
          h: 'The service',
          p: [
            'Noesis is free and provided as is. It may go offline, change or end. Your local progress stays on your device and can be exported in Settings at any time.',
          ],
        },
        {
          id: 'changes',
          h: 'Changes to these terms',
          p: [
            'The date at the top changes with them. Important changes are announced in the app before they apply.',
          ],
        },
      ],
      contact: 'Questions:',
      noContact: 'You can leave whenever you want: Edit profile → Delete account.',
    },
  },
};
