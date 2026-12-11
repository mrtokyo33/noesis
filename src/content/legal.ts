import type { Lang } from '@/lib/i18n';

/**
 * Privacy policy and terms of service, shown at /privacy and /terms.
 * Keep them in step with what the app and server really store.
 */

/** Optional public contact address shown in both documents (leave empty to hide it). */
export const LEGAL_CONTACT = '';
export const LEGAL_UPDATED = '2026-12-11';

export interface LegalDoc {
  title: string;
  updated: string;
  intro: string;
  sections: { h: string; p: string[] }[];
  contact: string;
}

type Docs = Record<'privacy' | 'terms', LegalDoc>;

export const LEGAL: Record<Lang, Docs> = {
  pt: {
    privacy: {
      title: 'Política de Privacidade',
      updated: 'Atualizada em 11 de dezembro de 2026',
      intro:
        'O Noesis é um jogo diário de treino cognitivo. Esta política explica, de forma simples, quais dados usamos, por quê e o que você pode fazer com eles.',
      sections: [
        {
          h: 'Sem conta, tudo fica no seu aparelho',
          p: [
            'Você pode jogar sem criar conta. Nesse caso, seus resultados, nível, sequência e compras da Loja ficam guardados só no navegador do seu aparelho.',
            'Para proteger os rankings, o app cria uma chave criptográfica no aparelho e assina seus resultados. Se você sincronizar sem conta, enviamos os resultados ligados a essa chave, sem nome nem e-mail.',
          ],
        },
        {
          h: 'O que guardamos quando você cria uma conta',
          p: [
            'Conta por e-mail: seu e-mail, nome de usuário, nome de exibição e a senha, guardada apenas como hash (nunca a senha em si).',
            'Entrar com Google ou GitHub: recebemos do provedor só o seu identificador, nome, e-mail e foto de perfil. Não temos acesso à sua senha, contatos, arquivos ou qualquer outra informação da conta.',
            'Perfil: a bio e a foto que você escolher.',
            'Jogo: os resultados das partidas (notas, tempos de resposta e acertos), XP, nível, sequência, Elo da Arena e os itens visuais que você usa.',
            'Social: seus pedidos de amizade e amizades.',
          ],
        },
        {
          h: 'Para que usamos',
          p: [
            'Para fazer o jogo funcionar: calcular suas notas, guardar seu progresso, mostrar seu perfil, rankings e amigos.',
            'Para manter os rankings justos, descartando resultados impossíveis (por exemplo, respostas rápidas demais).',
            'Para calcular médias gerais e anônimas que servem de referência para as notas.',
            'Não vendemos seus dados, não mostramos anúncios e não usamos seus dados para publicidade.',
          ],
        },
        {
          h: 'O que os outros jogadores veem',
          p: [
            'Nome de exibição, nome de usuário, foto, bio, nível, título, sequência, Elo da Arena, itens visuais, número de amigos e um resumo das suas notas. Seu e-mail nunca é mostrado.',
          ],
        },
        {
          h: 'Onde os dados ficam',
          p: [
            'O site é hospedado na Vercel, o servidor no Render e o banco de dados no Neon (PostgreSQL). A comunicação usa HTTPS. Esses serviços podem guardar registros técnicos de acesso, como o endereço IP, por um tempo limitado, para segurança e funcionamento.',
          ],
        },
        {
          h: 'Cookies e armazenamento local',
          p: [
            'Não usamos cookies de rastreamento nem ferramentas de análise de terceiros. O app usa o armazenamento do navegador apenas para guardar seu progresso e manter você conectado.',
          ],
        },
        {
          h: 'Seus direitos',
          p: [
            'Você pode editar seu perfil a qualquer momento. Em Ajustes, pode exportar seus dados locais. Em Perfil → Editar perfil, pode apagar sua conta: isso remove do servidor sua conta, seus resultados e suas amizades.',
            'Se você entrou com Google ou GitHub, também pode remover o acesso do Noesis nas configurações da sua conta Google ou GitHub.',
          ],
        },
        {
          h: 'Crianças',
          p: [
            'O Noesis não é destinado a crianças menores de 13 anos. Se soubermos que uma conta pertence a alguém dessa idade, ela será removida.',
          ],
        },
        {
          h: 'Mudanças',
          p: [
            'Se esta política mudar, atualizamos a data acima. Mudanças importantes serão avisadas no app.',
          ],
        },
      ],
      contact: 'Dúvidas sobre privacidade:',
    },
    terms: {
      title: 'Termos de Serviço',
      updated: 'Atualizados em 11 de dezembro de 2026',
      intro: 'Ao usar o Noesis você concorda com estes termos. Eles são curtos e diretos.',
      sections: [
        {
          h: 'O que é o Noesis',
          p: [
            'Um jogo diário de treino cognitivo, gratuito. As notas servem para treino e diversão: não são uma avaliação médica, psicológica ou clínica e não substituem um profissional.',
          ],
        },
        {
          h: 'Sua conta',
          p: [
            'Você é responsável pela sua conta e pela sua senha. Use informações verdadeiras e um nome de usuário que não se passe por outra pessoa. É preciso ter pelo menos 13 anos.',
          ],
        },
        {
          h: 'Jogo limpo',
          p: [
            'Não use robôs, scripts ou trapaças, não tente burlar os rankings e não ataque nem sobrecarregue o servidor. Resultados impossíveis são descartados, e contas que trapaceiam podem ser removidas dos rankings ou apagadas.',
          ],
        },
        {
          h: 'Conteúdo que você envia',
          p: [
            'Nome, bio e foto precisam ser respeitosos. Não envie conteúdo ofensivo, ilegal ou que não seja seu. Podemos remover conteúdo ou contas que desrespeitem estas regras.',
          ],
        },
        {
          h: 'Sinapses e itens da Loja',
          p: [
            'Sinapses e itens da Loja são virtuais, ganhos jogando, não têm valor em dinheiro e não podem ser comprados, vendidos ou trocados. Preços, itens e regras de pontuação podem mudar para equilibrar o jogo.',
          ],
        },
        {
          h: 'Disponibilidade',
          p: [
            'O serviço é oferecido “como está”. Fazemos o possível para que funcione bem, mas ele pode ficar fora do ar, mudar ou ser encerrado. Seus dados locais continuam no seu aparelho, e você pode exportá-los em Ajustes.',
          ],
        },
        {
          h: 'Encerramento',
          p: [
            'Você pode parar de usar e apagar sua conta quando quiser. Podemos suspender contas que violem estes termos.',
          ],
        },
        {
          h: 'Mudanças',
          p: [
            'Podemos atualizar estes termos. A data acima mostra a versão atual, e continuar usando o app significa concordar com ela.',
          ],
        },
      ],
      contact: 'Dúvidas sobre estes termos:',
    },
  },
  en: {
    privacy: {
      title: 'Privacy Policy',
      updated: 'Last updated December 11, 2026',
      intro:
        'Noesis is a daily cognitive training game. This policy explains, in plain words, what data we use, why, and what you can do about it.',
      sections: [
        {
          h: 'Without an account, everything stays on your device',
          p: [
            'You can play without an account. Your results, level, streak and Shop items are then stored only in your device’s browser.',
            'To protect the rankings, the app creates a cryptographic key on your device and signs your results. If you sync without an account, we receive the results tied to that key, with no name or e-mail.',
          ],
        },
        {
          h: 'What we store when you create an account',
          p: [
            'E-mail account: your e-mail, username, display name and password, stored only as a hash (never the password itself).',
            'Sign in with Google or GitHub: we receive from the provider only your identifier, name, e-mail and profile picture. We have no access to your password, contacts, files or any other account data.',
            'Profile: the bio and picture you choose.',
            'Game: your run results (scores, response times and accuracy), XP, level, streak, Arena Elo and the cosmetic items you wear.',
            'Social: your friend requests and friendships.',
          ],
        },
        {
          h: 'What we use it for',
          p: [
            'To run the game: compute your scores, keep your progress, and show your profile, rankings and friends.',
            'To keep rankings fair by discarding impossible results (for example, answers that are too fast).',
            'To compute anonymous overall averages used as score references.',
            'We do not sell your data, show ads, or use your data for advertising.',
          ],
        },
        {
          h: 'What other players see',
          p: [
            'Display name, username, picture, bio, level, title, streak, Arena Elo, cosmetic items, number of friends and a summary of your scores. Your e-mail is never shown.',
          ],
        },
        {
          h: 'Where data lives',
          p: [
            'The website is hosted on Vercel, the server on Render and the database on Neon (PostgreSQL). Traffic uses HTTPS. These services may keep technical access logs, such as IP addresses, for a limited time for security and operation.',
          ],
        },
        {
          h: 'Cookies and local storage',
          p: [
            'We use no tracking cookies and no third-party analytics. The app uses browser storage only to keep your progress and keep you signed in.',
          ],
        },
        {
          h: 'Your rights',
          p: [
            'You can edit your profile at any time. In Settings you can export your local data. In Profile → Edit profile you can delete your account, which removes your account, results and friendships from the server.',
            'If you signed in with Google or GitHub, you can also revoke Noesis’ access in your Google or GitHub account settings.',
          ],
        },
        {
          h: 'Children',
          p: [
            'Noesis is not intended for children under 13. If we learn an account belongs to someone that young, it will be removed.',
          ],
        },
        {
          h: 'Changes',
          p: [
            'If this policy changes, we update the date above. Important changes will be announced in the app.',
          ],
        },
      ],
      contact: 'Privacy questions:',
    },
    terms: {
      title: 'Terms of Service',
      updated: 'Last updated December 11, 2026',
      intro: 'By using Noesis you agree to these terms. They are short and to the point.',
      sections: [
        {
          h: 'What Noesis is',
          p: [
            'A free daily cognitive training game. Scores are for training and fun: they are not a medical, psychological or clinical assessment and do not replace a professional.',
          ],
        },
        {
          h: 'Your account',
          p: [
            'You are responsible for your account and password. Use truthful information and a username that does not impersonate someone else. You must be at least 13 years old.',
          ],
        },
        {
          h: 'Fair play',
          p: [
            'Do not use bots, scripts or cheats, do not try to game the rankings, and do not attack or overload the server. Impossible results are discarded, and cheating accounts may be removed from rankings or deleted.',
          ],
        },
        {
          h: 'Content you upload',
          p: [
            'Names, bios and pictures must be respectful. Do not upload offensive or illegal content, or content that is not yours. We may remove content or accounts that break these rules.',
          ],
        },
        {
          h: 'Synapses and Shop items',
          p: [
            'Synapses and Shop items are virtual, earned by playing, have no cash value and cannot be bought, sold or traded. Prices, items and scoring rules may change to balance the game.',
          ],
        },
        {
          h: 'Availability',
          p: [
            'The service is provided “as is”. We do our best to keep it working, but it may go down, change or be discontinued. Your local data stays on your device, and you can export it in Settings.',
          ],
        },
        {
          h: 'Termination',
          p: [
            'You can stop using Noesis and delete your account at any time. We may suspend accounts that violate these terms.',
          ],
        },
        {
          h: 'Changes',
          p: [
            'We may update these terms. The date above shows the current version, and continuing to use the app means you accept it.',
          ],
        },
      ],
      contact: 'Questions about these terms:',
    },
  },
};
