import { useEffect } from 'react'
import { sounds } from '../../shared/audio'
import { useSession } from '../../os/session/store'
import { uiPair } from '../../shared/ui'


export function InformationApp() {
  const language = useSession((s) => s.settings.language)

  useEffect(() => {
    sounds.information()
  }, [])

  return (
    <div className="info-dialog">
      <img src="/icons/xp/information.png" width={48} height={48} alt="" />
      <div className="info-dialog-body">
        <strong>{uiPair(language, "Bem-vindo ao Internet Time Machine!", "Welcome to Internet Time Machine!")}</strong>
        <p>
          {uiPair(language, "Este computador virtual recria a experiência de usar um PC entre 2007 e 2012. Os arquivos, temas e programas ficam salvos neste navegador.", "This virtual computer recreates using a PC between 2007 and 2012. Files, themes, and programs stay saved in this browser.")}
        </p>
        <p>
          {uiPair(language, "Abra os ícones da área de trabalho com dois cliques. Propriedades de Vídeo altera o tema, o papel de parede e a proteção de tela.", "Open desktop icons with a double-click. Display Properties changes the theme, wallpaper, and screen saver.")}
        </p>
        <hr />
        <p className="info-dialog-credits">
          {uiPair(language, "Créditos:", "Credits:")}
          <br />
          {uiPair(language, "Ícones do shell a partir do pacote CC0 Windows XP High Resolution Icon Pack.", "Shell icons from the CC0 Windows XP High Resolution Icon Pack.")}
          <br />
          {uiPair(language, "Papéis de parede, sons e programas são originais desta simulação.", "Wallpapers, sounds, and programs are original to this simulation.")}
        </p>
        <p>
          {uiPair(language, "Use o menu Iniciar para abrir Ajuda e suporte, o Painel de controle e os demais programas.", "Use the Start menu to open Help and Support, Control Panel, and the other programs.")}
        </p>
      </div>
    </div>
  )
}
