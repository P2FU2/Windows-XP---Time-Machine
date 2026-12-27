export interface ClippyTopic {
  id: string
  title: string
  body: string
  keywords: string[]
  action?: 'outlook' | 'explorer' | 'display' | 'messenger' | 'browser' | 'notepad' | 'control-panel'
}

export const CLIPPY_TOPICS: ClippyTopic[] = [
  {
    id: 'mail-account',
    title: 'Como configurar uma conta de e-mail',
    body: 'Abra o Outlook Express, vá em Ferramentas > Contas e clique em Adicionar. Escolha Gmail, Outlook.com, Yahoo ou outro provedor, preencha o endereço e a senha e confirme. Contas atuais costumam pedir uma senha de aplicativo.',
    keywords: ['email', 'e-mail', 'conta', 'outlook', 'gmail', 'hotmail', 'correio', 'configurar'],
    action: 'outlook',
  },
  {
    id: 'mail-send',
    title: 'Como enviar e receber mensagens',
    body: 'No Outlook Express, clique em Criar e-mail, escreva o destinatário e o assunto e pressione Enviar. A mensagem fica na Caixa de saída até você clicar em Enviar/Receber.',
    keywords: ['enviar', 'receber', 'mensagem', 'caixa', 'entrada', 'saida', 'saída'],
    action: 'outlook',
  },
  {
    id: 'search-files',
    title: 'Como pesquisar arquivos',
    body: 'Abra o menu Iniciar e clique em Pesquisar. Digite o nome do arquivo no painel da esquerda. Você também pode usar o botão Pesquisar em Meu computador.',
    keywords: ['pesquisar', 'arquivo', 'busca', 'encontrar', 'localizar', 'procurar'],
    action: 'explorer',
  },
  {
    id: 'wallpaper',
    title: 'Como alterar o papel de parede',
    body: 'Clique com o botão direito na área de trabalho, escolha Propriedades e abra a aba Área de trabalho. Selecione uma imagem e confirme.',
    keywords: ['papel', 'parede', 'fundo', 'wallpaper', 'área de trabalho', 'area de trabalho', 'tema'],
    action: 'display',
  },
  {
    id: 'msn',
    title: 'Como conversar no MSN',
    body: 'Abra o MSN, entre com o seu perfil e escolha um contato na lista. A conversa abre em uma janela separada, como no mensageiro da época.',
    keywords: ['msn', 'messenger', 'conversar', 'contato', 'mensagem instantanea', 'mensagem instantânea'],
    action: 'messenger',
  },
  {
    id: 'browser',
    title: 'Como abrir uma página no navegador',
    body: 'Abra o Internet Explorer, digite o endereço na barra e pressione Enter. Palavras soltas viram uma busca. Cada página abre em sua própria janela.',
    keywords: ['navegador', 'internet', 'explorer', 'página', 'pagina', 'site', 'google'],
    action: 'browser',
  },
  {
    id: 'letter',
    title: 'Como escrever uma carta no Bloco de notas',
    body: 'Abra o Bloco de notas, escreva a saudação e o texto e salve em Meus documentos. Se quiser enviar depois, copie o texto para uma nova mensagem do Outlook Express.',
    keywords: ['carta', 'querido', 'querida', 'dear', 'bloco', 'notas', 'escrever', 'texto'],
    action: 'notepad',
  },
  {
    id: 'shutdown',
    title: 'Como desligar o computador',
    body: 'Clique em Iniciar e depois em Desligar o computador. Você pode desligar, reiniciar, suspender ou fazer logoff.',
    keywords: ['desligar', 'reiniciar', 'logoff', 'suspender', 'energia'],
  },
  {
    id: 'shortcuts',
    title: 'Atalhos de teclado úteis',
    body: 'F1 mostra o Clippy. Alt+Tab alterna as janelas. Alt+F4 fecha a janela ativa. Ctrl+E abre Meu computador. Delete envia o item selecionado para a Lixeira.',
    keywords: ['atalho', 'teclado', 'f1', 'ajuda', 'tecla'],
  },
  {
    id: 'control',
    title: 'Como abrir o Painel de controle',
    body: 'No menu Iniciar, clique em Painel de controle. Lá você ajusta vídeo, data e hora, sons e as outras opções do sistema.',
    keywords: ['painel', 'controle', 'configuração', 'configuracao', 'opções', 'opcoes'],
    action: 'control-panel',
  },
]

export const CLIPPY_TIPS = [
  'Pressione F1 a qualquer momento para me chamar.',
  'Clique em mim para fazer uma pergunta com suas próprias palavras.',
  'No Outlook Express, Ferramentas > Contas permite ligar um e-mail novo.',
  'O botão direito na área de trabalho abre as propriedades de vídeo.',
  'Eu fico por cima das janelas. Arraste-me se quiser mudar o lugar.',
  'A lâmpada amarela aparece quando eu tenho uma dica para você.',
]

export function searchClippyTopics(query: string): ClippyTopic[] {
  const hay = query.trim().toLowerCase()
  if (!hay) return CLIPPY_TOPICS.slice(0, 5)
  const scored = CLIPPY_TOPICS.map((topic) => {
    const blob = `${topic.title} ${topic.body} ${topic.keywords.join(' ')}`.toLowerCase()
    const hits = topic.keywords.filter((word) => hay.includes(word) || word.includes(hay)).length
    const textHit = blob.includes(hay) ? 2 : 0
    return { topic, score: hits + textHit }
  })
    .filter((item) => item.score > 0)
    .sort((a, b) => b.score - a.score)
  return scored.slice(0, 6).map((item) => item.topic)
}
