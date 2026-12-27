import { useEffect, useRef } from 'react'
import { loc } from '../../shared/i18n'
import type { Language } from '../../shared/types'

interface IeErrorPageProps {
  language: Language
  onRefresh: () => void
  onDiagnose: () => void
  onInternetOptions: () => void
  onFailed?: () => void
}

export function IeErrorPage({ language, onRefresh, onDiagnose, onInternetOptions, onFailed }: IeErrorPageProps) {
  const L = (pt: string, en: string, es: string) => loc(language, pt, en, es)
  const failedRef = useRef(onFailed)
  failedRef.current = onFailed
  useEffect(() => {
    failedRef.current?.()
  }, [])
  return (
    <article className="ie-error-page">
      <div className="ie-error-head">
        <img src="/icons/xp/ie-page-info.png" width={32} height={32} alt="" />
        <h1>{L('A página não pode ser exibida', 'The page cannot be displayed', 'No se puede mostrar la página')}</h1>
      </div>
      <p>
        {L(
          'A página que você procura não está disponível no momento.',
          'The page you are looking for is currently unavailable.',
          'La página que busca no está disponible en este momento.',
        )}
      </p>
      <p>
        {L(
          'Talvez o site esteja passando por dificuldades técnicas ou você precise ajustar as configurações do navegador.',
          'The site might be experiencing technical difficulties, or you may need to adjust your browser settings.',
          'Es posible que el sitio tenga dificultades técnicas o que deba ajustar la configuración del explorador.',
        )}
      </p>
      <button type="button" className="ie-error-diagnose" onClick={onDiagnose}>
        <img src="/icons/xp/ie-diagnose.png" width={32} height={32} alt="" />
        <span>
          {L('Para tentar corrigir problemas de conectividade da rede, clique em ', 'To try to fix network connectivity problems, click ', 'Para intentar corregir problemas de conectividad de red, haga clic en ')}
          <b>{L('Ferramentas', 'Tools', 'Herramientas')}</b>
          {L(' e em ', ' and then ', ' y en ')}
          <b>{L('"Diagnosticar Problemas de Conexão..."', '"Diagnose Connection Problems..."', '"Diagnosticar problemas de conexión..."')}</b>
        </span>
      </button>
      <p className="ie-error-more">{L('Outras opções a serem tentadas:', 'Other things you can try:', 'Otras opciones que puede probar:')}</p>
      <ul>
        <li>
          {L('Clique no botão', 'Click the', 'Haga clic en el botón')}{' '}
          <button type="button" className="ie-error-refresh" onClick={onRefresh}>
            <img src="/icons/xp/ie-refresh-sm.png" width={16} height={16} alt="" />
            <b>{L('Atualizar', 'Refresh', 'Actualizar')}</b>
          </button>{' '}
          {L('ou tente novamente mais tarde.', 'button, or try again later.', 'o inténtelo de nuevo más tarde.')}
        </li>
        <li>
          {L(
            'Se você digitou o endereço da página na barra de endereços, certifique-se de que ele foi digitado corretamente.',
            'If you typed the page address in the Address bar, make sure that it is spelled correctly.',
            'Si escribió la dirección de la página en la barra de direcciones, compruebe que esté bien escrita.',
          )}
        </li>
        <li>
          {L(
            'Para verificar as configurações da conexão, clique no menu ',
            'To check your connection settings, click the ',
            'Para comprobar la configuración de la conexión, haga clic en el menú ',
          )}
          <b>{L('Ferramentas', 'Tools', 'Herramientas')}</b>
          {L(' e em ', ' menu, and then click ', ' y en ')}
          <b>{L('Opções da Internet', 'Internet Options', 'Opciones de Internet')}</b>
          {L(
            '. Na guia ',
            '. On the ',
            '. En la ficha ',
          )}
          <b>{L('Conexões', 'Connections', 'Conexiones')}</b>
          {L(', clique em ', ' tab, click ', ', haga clic en ')}
          <b>{L('Configurações', 'Settings', 'Configuración')}</b>
          {L(
            '. As configurações devem coincidir com as fornecidas pelo administrador da rede local (LAN) ou pelo provedor de serviços de Internet.',
            '. The settings should match those provided by your LAN administrator or ISP.',
            '. La configuración debe coincidir con la del administrador de la red local (LAN) o del proveedor de servicios de Internet.',
          )}{' '}
          <button type="button" className="ie-error-link" onClick={onInternetOptions}>
            {L('Opções da Internet', 'Internet Options', 'Opciones de Internet')}
          </button>
        </li>
        <li>
          {L(
            'Veja se suas configurações de conexão da Internet estão sendo detectadas. Você pode configurar o navegador para detectar automaticamente essas configurações.',
            'See if your Internet connection settings are being detected. You can set the browser to automatically detect these settings.',
            'Compruebe si se detecta la configuración de la conexión a Internet. Puede configurar el explorador para que detecte automáticamente esa configuración.',
          )}
        </li>
      </ul>
    </article>
  )
}
