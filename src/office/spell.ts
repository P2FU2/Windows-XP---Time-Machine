const WORDS = `
a abaixo acerca acima acordo agora ainda algo algum alguma algumas alguns ali além ambos ano anos antes ao aos apenas após aquele aquela aqueles aquelas aqui as assim até através
bem boa bom cada caminho casa caso cerca certo coisa com como contra coisa coisas contudo
da das de dela dele depois desde deve devem dia dias disse dizer do dois dos durante
e ela elas ele eles em enquanto então entre era eram essa essas esse esses esta estas este estes eu
fazer fez fim foi foram
grande
há hoje
isso isto
já
lhe lhes
mais mas me mesmo meu minha muito muitos
na não nas nem no nos nossa nosso
o os ou outra outro
para pela pelo pelos por porque porém pouco
qual quando quanto que quem
são se sem sempre ser seu sua suas seus sim sobre sua
também te tem têm ter seu
um uma
você vocês
the and of to in for on with as by from that this
documento oficina redator planilha apresentação caderno tabelas
`.split(/\s+/).map((word) => word.toLowerCase()).filter(Boolean)

const KNOWN = new Set(WORDS)

export function unknownWords(text: string, _language = 'pt-BR'): string[] {
  const words = text.toLowerCase().match(/[a-záéíóúâêôãõçü]+/gi) ?? []
  return [...new Set(words.filter((word) => word.length > 2 && !KNOWN.has(word.toLowerCase())))].slice(0, 40)
}

export function suggestWord(word: string): string[] {
  const target = word.toLowerCase()
  return [...KNOWN].filter((item) => item.startsWith(target.slice(0, 2)) && Math.abs(item.length - target.length) <= 2).slice(0, 5)
}

export function languageLabel(code: string): string {
  if (code === 'en-US') return 'Inglês'
  if (code === 'es-ES') return 'Espanhol'
  return 'Português'
}
