import dns from 'node:dns/promises'
import type { IncomingMessage, ServerResponse } from 'node:http'
import net from 'node:net'
import type { Plugin, PreviewServer, ViteDevServer } from 'vite'
import { archiveFetch, decodeBody } from './archive-net.ts'
import { cookieHeaderFor, documentCookies, setDocumentCookie, storeSetCookie } from './cookie-jar.ts'

const PREFIX = '/itm-browse'
const FETCH_MS = 20000
const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36'
const snapshotCache = new Map<string, { until: number; info: SnapshotInfo }>()
const pageCache = new Map<string, { until: number; page: { status: number; headers: Record<string, string>; body: Buffer; url: string } }>()

interface SnapshotInfo {
  available: boolean
  timestamp?: string
  snapshot?: string
  original?: string
}

export interface ArchiveSearchHit {
  title: string
  url: string
  description: string
  publishedAt: string
  source: 'wayback' | 'arquivo'
}

export const BROWSE_ISOLATION_HEADERS = {
  'Cross-Origin-Opener-Policy': 'same-origin',
  'Cross-Origin-Embedder-Policy': 'require-corp',
  'Cross-Origin-Resource-Policy': 'cross-origin',
} as const

export function applyBrowseIsolation(res: ServerResponse): void {
  res.setHeader('Cross-Origin-Opener-Policy', BROWSE_ISOLATION_HEADERS['Cross-Origin-Opener-Policy'])
  res.setHeader('Cross-Origin-Embedder-Policy', BROWSE_ISOLATION_HEADERS['Cross-Origin-Embedder-Policy'])
  res.setHeader('Cross-Origin-Resource-Policy', BROWSE_ISOLATION_HEADERS['Cross-Origin-Resource-Policy'])
}

function applyCors(req: IncomingMessage, res: ServerResponse): void {
  const origin = typeof req.headers.origin === 'string' && req.headers.origin ? req.headers.origin : '*'
  res.setHeader('Access-Control-Allow-Origin', origin)
  if (origin !== '*') res.setHeader('Access-Control-Allow-Credentials', 'true')
  res.setHeader('Access-Control-Allow-Methods', 'GET,HEAD,POST,PUT,PATCH,DELETE,OPTIONS')
  const requested = req.headers['access-control-request-headers']
  res.setHeader('Access-Control-Allow-Headers', typeof requested === 'string' && requested ? requested : '*')
  applyBrowseIsolation(res)
  res.setHeader('Vary', 'Origin')
}

function send(res: ServerResponse, status: number, body: string | Buffer, type: string): void {
  res.statusCode = status
  res.setHeader('Content-Type', type)
  res.setHeader('Cache-Control', 'no-store')
  applyBrowseIsolation(res)
  if (!res.getHeader('Access-Control-Allow-Origin')) res.setHeader('Access-Control-Allow-Origin', '*')
  res.end(body)
}

function isPrivateIp(ip: string): boolean {
  if (ip === '::1' || ip === '0.0.0.0') return true
  if (net.isIP(ip) === 4) {
    const [a, b] = ip.split('.').map(Number)
    return a === 10 || a === 127 || a === 0 || (a === 192 && b === 168) || (a === 172 && b >= 16 && b <= 31) || (a === 169 && b === 254)
  }
  const lower = ip.toLowerCase()
  return lower.startsWith('fc') || lower.startsWith('fd') || lower.startsWith('fe80')
}

export function assertArchiveUrl(raw: string): URL {
  const url = new URL(raw)
  if (url.protocol !== 'http:' && url.protocol !== 'https:') throw new Error('protocol')
  const host = url.hostname.toLowerCase()
  if (host === 'localhost' || host.endsWith('.localhost') || host.endsWith('.local')) throw new Error('local')
  if (net.isIP(host) && isPrivateIp(host)) throw new Error('private')
  return url
}

export async function assertPublicHttpUrl(raw: string): Promise<URL> {
  const url = assertArchiveUrl(raw)
  const records = await dns.lookup(url.hostname, { all: true })
  if (records.some((item) => isPrivateIp(item.address))) throw new Error('private')
  return url
}

export function browseProxyPath(target: string, mode: string, date: string, timestamp = ''): string {
  const parsed = new URL(target)
  const proto = parsed.protocol.replace(':', '')
  const params = new URLSearchParams(parsed.search)
  if (timestamp) params.set('ts', timestamp)
  const query = params.toString()
  return `${PREFIX}/p/${encodeURIComponent(mode)}/${encodeURIComponent(date)}/${proto}/${parsed.host}${parsed.pathname}${query ? `?${query}` : ''}`
}

export function parseBrowseRequest(url: URL): { target: string; mode: 'archive' | 'modern'; date: string; timestamp: string } {
  if (url.pathname.startsWith(`${PREFIX}/p/`)) {
    const rest = url.pathname.slice(`${PREFIX}/p/`.length)
    const match = /^(modern|archive)\/([^/]+)\/(https?)\/([^/]+)(\/.*)?$/.exec(rest)
    if (!match) return { target: '', mode: 'archive', date: '2009-06-15', timestamp: '' }
    const params = new URLSearchParams(url.search)
    const timestamp = params.get('ts') || ''
    params.delete('ts')
    const search = params.toString()
    return {
      target: `${match[3]}://${match[4]}${match[5] || '/'}${search ? `?${search}` : ''}`,
      mode: match[1] === 'modern' ? 'modern' : 'archive',
      date: decodeURIComponent(match[2]),
      timestamp,
    }
  }
  return {
    target: url.searchParams.get('url') || '',
    mode: url.searchParams.get('mode') === 'modern' ? 'modern' : 'archive',
    date: url.searchParams.get('date') || '2009-06-15',
    timestamp: url.searchParams.get('ts') || '',
  }
}

function unwrapWayback(value: string): string {
  const match = value.match(/https?:\/\/web\.archive\.org\/web\/\d+[a-z]*_\/(.+)$/i)
  return match?.[1] ? match[1] : value
}

export function decodeHtmlEntities(value: string): string {
  return value
    .replace(/&amp;/gi, '&')
    .replace(/&#0*38;/g, '&')
    .replace(/&#x0*26;/gi, '&')
    .replace(/&quot;/gi, '"')
    .replace(/&#0*39;/g, "'")
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
}

export function rewriteTarget(value: string, pageUrl: URL, mode: string, date: string, timestamp = ''): string {
  const trimmed = unwrapWayback(decodeHtmlEntities(value.trim()))
  if (!trimmed || trimmed.startsWith('#') || trimmed.startsWith('/itm-browse') || trimmed.startsWith('/emulation/') || /^(data|javascript|mailto|blob|about):/i.test(trimmed)) return value
  try {
    const resolved = new URL(trimmed, pageUrl)
    if (resolved.protocol !== 'http:' && resolved.protocol !== 'https:') return value
    if (mode === 'modern' && isRecaptchaAsset(resolved)) {
      if (isRecaptchaFrame(resolved)) return recaptchaBrowseUrl(resolved, pageUrl, mode, date, timestamp)
      return resolved.toString()
    }
    return browseProxyPath(resolved.toString(), mode, date, timestamp)
  } catch {
    return value
  }
}

function rewriteAttr(html: string, pageUrl: URL, mode: string, date: string, timestamp = ''): string {
  return html.replace(
    /\s(href|src|action|poster|formaction|data-src|data-href|background)=(?:"([^"]*)"|'([^']*)'|([^\s>]+))/gi,
    (_full, attr: string, dq: string, sq: string, bare: string) => {
      const val = dq ?? sq ?? bare ?? ''
      return ` ${attr}="${rewriteTarget(val, pageUrl, mode, date, timestamp)}"`
    },
  )
}

function pageBase(html: string, pageUrl: URL): URL {
  const match = html.match(/<base\b[^>]*href=["']?([^"'>\s]+)["']?/i)
  if (!match?.[1]) return pageUrl
  try {
    return new URL(match[1], pageUrl)
  } catch {
    return pageUrl
  }
}

function loginBoxFallback(): string {
  return `<form class="itm-loginbox" onsubmit="return false" style="font:12px Verdana,Arial,sans-serif;padding:10px 12px;background:#fff">
    <div style="margin:0 0 8px">Email<br><input name="Email" style="width:210px"></div>
    <div style="margin:0 0 8px">Senha<br><input name="Passwd" type="password" style="width:210px"></div>
    <label style="display:block;margin:0 0 8px"><input type="checkbox" checked> Lembrar neste computador</label>
    <button type="submit">Entrar</button>
  </form>`
}

function interceptor(pageUrl: URL, mode: string, date: string, timestamp = ''): string {
  return `<script>(function(){
    var PAGE=${JSON.stringify(pageUrl.toString())};
    var MODE=${JSON.stringify(mode)};
    var DATE=${JSON.stringify(date)};
    var TS=${JSON.stringify(timestamp)};
    var HOST=window.parent;
    try{
      var addMsg=EventTarget.prototype.addEventListener;
      EventTarget.prototype.addEventListener=function(type, listener, options){
        if(MODE==='modern' && type==='message' && typeof listener==='function'){
          var raw=listener;
          listener=function(event){
            try{
              var frame=event && event.source && event.source.frameElement;
              var src=frame && (frame.getAttribute('src') || frame.src || '');
              if(src.indexOf('/recaptcha/')!==-1 && event.origin===location.origin){
                event=new Proxy(event,{get:function(target, prop){
                  if(prop==='origin') return 'https://www.google.com';
                  var value=target[prop];
                  return typeof value==='function' ? value.bind(target) : value;
                }});
              }
            }catch(err){}
            return raw.call(this, event);
          };
        }
        return addMsg.call(this, type, listener, options);
      };
    }catch(e){}
    var nestedSameOrigin=false;
    try{ nestedSameOrigin = window.parent!==window && window.parent.location.host===location.host; }catch(e){}
    if(!nestedSameOrigin){
      try{
        Object.defineProperty(window,'top',{configurable:true,get:function(){ return window; }});
        Object.defineProperty(window,'parent',{configurable:true,get:function(){ return window; }});
        Object.defineProperty(window,'frameElement',{configurable:true,get:function(){ return null; }});
      }catch(e){}
    }
    function prox(value){
      if(!value) return value;
      var raw=String(value).trim();
      if(!raw || raw.charAt(0)==='#' || raw.indexOf('/itm-')===0 || raw.indexOf('/emulation/')===0 || /^(data|javascript|mailto|blob|about):/i.test(raw)) return value;
      try{
        var abs;
        if(/^(https?:)?\\/\\//i.test(raw) || /^https?:/i.test(raw)){
          abs=new URL(raw, PAGE);
          if(abs.pathname.indexOf('/itm-')===0 || abs.pathname.indexOf('/emulation/')===0) return value;
          if(location.host && abs.host===location.host) abs=new URL(abs.pathname+abs.search+abs.hash, PAGE);
        } else {
          abs=new URL(raw, PAGE);
        }
        if(abs.protocol!=='http:' && abs.protocol!=='https:') return value;
        if(MODE==='modern' && abs.pathname.indexOf('/recaptcha')!==-1 && /(^|\\.)google\\.com$|(^|\\.)gstatic\\.com$|(^|\\.)recaptcha\\.net$/i.test(abs.hostname)){
          var next=abs.toString();
          try{
            var site=new URL(PAGE);
            var co=btoa(site.protocol+'//'+site.hostname+(site.protocol==='https:'?':443':':80')).replace(/=/g,'.');
            next=next.replace(/([?&]co=)[^&]*/,'$1'+co);
          }catch(err){}
          if(/\\/(anchor|bframe|fallback|webworker\\.js)(?:\\?|$)/i.test(abs.pathname)){
            var framed=new URL(next);
            var q=framed.searchParams.toString();
            return '/itm-browse/p/'+encodeURIComponent(MODE)+'/'+encodeURIComponent(DATE)+'/'+framed.protocol.replace(':','')+'/'+framed.host+framed.pathname+(q?'?'+q:'');
          }
          return next;
        }
        var params=new URLSearchParams(abs.search);
        if(TS) params.set('ts', TS);
        var query=params.toString();
        return '/itm-browse/p/'+encodeURIComponent(MODE)+'/'+encodeURIComponent(DATE)+'/'+abs.protocol.replace(':','')+'/'+abs.host+abs.pathname+(query?'?'+query:'');
      }catch(e){ return value; }
    }
    function hookProp(proto, prop){
      var desc=Object.getOwnPropertyDescriptor(proto, prop);
      if(desc && desc.set){
        Object.defineProperty(proto, prop, {configurable:true, enumerable:true, get:desc.get, set:function(v){ desc.set.call(this, prox(v)); }});
      }
    }
    var setAttr=Element.prototype.setAttribute;
    Element.prototype.setAttribute=function(name, value){
      if(/^(href|src|action|poster|formaction)$/i.test(name)) value=prox(value);
      return setAttr.call(this, name, value);
    };
    hookProp(HTMLImageElement.prototype,'src');
    hookProp(HTMLScriptElement.prototype,'src');
    hookProp(HTMLLinkElement.prototype,'href');
    hookProp(HTMLIFrameElement.prototype,'src');
    hookProp(HTMLMediaElement.prototype,'src');
    hookProp(HTMLSourceElement.prototype,'src');
    if(MODE==='modern' && window.Worker){
      var NativeWorker=window.Worker;
      window.Worker=function(url, options){
        return new NativeWorker(prox(String(url)), options);
      };
      window.Worker.prototype=NativeWorker.prototype;
    }
    var open=XMLHttpRequest.prototype.open;
    XMLHttpRequest.prototype.open=function(method, url){
      arguments[1]=prox(url);
      return open.apply(this, arguments);
    };
    if(window.fetch){
      var fetchOrig=window.fetch;
      window.fetch=function(input, init){
        if(typeof input==='string') input=prox(input);
        else if(input && typeof URL!=='undefined' && input instanceof URL) input=prox(input.toString());
        else if(input && typeof Request!=='undefined' && input instanceof Request) input=new Request(prox(input.url), input);
        return fetchOrig.call(this, input, init);
      };
    }
    try{
      if(MODE==='modern'){
        var prefix='itm:'+(new URL(PAGE)).host+':';
        var nativeLocal=window.localStorage;
        var nativeSession=window.sessionStorage;
        function wrapStore(store){
          function names(){ return Object.keys(store).filter(function(key){ return key.indexOf(prefix)===0; }); }
          return {
            getItem:function(k){ return store.getItem(prefix+k); },
            setItem:function(k,v){ store.setItem(prefix+k, String(v)); },
            removeItem:function(k){ store.removeItem(prefix+k); },
            clear:function(){ names().forEach(function(key){ store.removeItem(key); }); },
            key:function(i){ var next=names()[i]; return next?next.slice(prefix.length):null; },
            get length(){ return names().length; }
          };
        }
        Object.defineProperty(window,'localStorage',{configurable:true,get:function(){ return wrapStore(nativeLocal); }});
        Object.defineProperty(window,'sessionStorage',{configurable:true,get:function(){ return wrapStore(nativeSession); }});
      } else {
        var store={getItem:function(k){return this['_'+k]||null},setItem:function(k,v){this['_'+k]=String(v)},removeItem:function(k){delete this['_'+k]},clear:function(){for(var key in this) if(key.charAt(0)==='_') delete this[key]},key:function(i){return Object.keys(this).filter(function(k){return k.charAt(0)==='_'})[i]||null}};
        Object.defineProperty(window,'localStorage',{configurable:true,get:function(){return store}});
        Object.defineProperty(window,'sessionStorage',{configurable:true,get:function(){return store}});
      }
    }catch(e){}
    try{
      Object.defineProperty(document,'cookie',{configurable:true,get:function(){
        try{
          var xhr=new XMLHttpRequest();
          xhr.open('GET','/itm-browse/cookie?url='+encodeURIComponent(PAGE),false);
          xhr.send();
          return xhr.responseText||'';
        }catch(err){ return ''; }
      },set:function(value){
        try{
          var xhr=new XMLHttpRequest();
          xhr.open('POST','/itm-browse/cookie?url='+encodeURIComponent(PAGE),false);
          xhr.send(String(value||''));
        }catch(err){}
      }});
    }catch(e){}
    if(navigator.sendBeacon){
      var beacon=navigator.sendBeacon.bind(navigator);
      navigator.sendBeacon=function(url, data){ return beacon(prox(url), data); };
    }
    if(window.WebSocket){
      var WS=window.WebSocket;
      window.WebSocket=function(url, protocols){
        var next=String(url||'');
        try{
          var abs=new URL(next, PAGE);
          if(abs.protocol==='http:') abs.protocol='ws:';
          if(abs.protocol==='https:') abs.protocol='wss:';
          next=abs.toString();
        }catch(err){}
        return protocols===undefined ? new WS(next) : new WS(next, protocols);
      };
      window.WebSocket.prototype=WS.prototype;
    }
    try{
      if(location.pathname.indexOf('/itm-browse/')!==0){
        var loc=new URL(PAGE);
        history.replaceState(null,'',loc.pathname+loc.search+loc.hash);
      }
    }catch(e){}
    document.addEventListener('click', function(event){
      var node=event.target;
      while(node && node.tagName!=='A' && node.tagName!=='AREA') node=node.parentElement;
      if(!node || !node.getAttribute) return;
      var href=node.getAttribute('href');
      if(!href || href.charAt(0)==='#') return;
      event.preventDefault();
      location.href=prox(href);
    }, true);
    try{
      var assign=Location.prototype.assign;
      var replace=Location.prototype.replace;
      Location.prototype.assign=function(url){ return assign.call(this, prox(url)); };
      Location.prototype.replace=function(url){ return replace.call(this, prox(url)); };
      var hrefDesc=Object.getOwnPropertyDescriptor(Location.prototype,'href');
      if(hrefDesc && hrefDesc.set){
        Object.defineProperty(Location.prototype,'href',{configurable:true,enumerable:true,get:hrefDesc.get,set:function(v){ hrefDesc.set.call(this, prox(v)); }});
      }
    }catch(e){}
    document.addEventListener('submit', function(event){
      var form=event.target;
      if(!form || !form.getAttribute) return;
      var action=form.getAttribute('action') || PAGE;
      var url=new URL(action, PAGE);
      if((form.method||'get').toLowerCase()==='get'){
        var data=new FormData(form);
        data.forEach(function(value, key){ url.searchParams.set(key, String(value)); });
        event.preventDefault();
        location.href=prox(url.toString());
      } else {
        form.setAttribute('action', prox(url.toString()));
      }
    }, true);
    function sweepFrames(){
      var frames=document.querySelectorAll('iframe[src]');
      for(var i=0;i<frames.length;i++){
        var frame=frames[i];
        var src=frame.getAttribute('src');
        var next=prox(src);
        if(next && next!==src) frame.setAttribute('src', next);
      }
    }
    sweepFrames();
    try{ new MutationObserver(sweepFrames).observe(document.documentElement,{subtree:true,childList:true,attributes:true,attributeFilter:['src']}); }catch(e){}
    HOST.postMessage({type:'itm-browse', url:PAGE}, '*');
  })();</script>`
}

export function rewriteHtml(html: string, pageUrl: URL, mode: string, date: string, timestamp = ''): string {
  const base = pageBase(html, pageUrl)
  let out = rewriteAttr(html, base, mode, date, timestamp)
  out = out.replace(/<base\b[^>]*>/gi, '')
  out = out.replace(/\ssrcset=["']([^"']+)["']/gi, (_full, val: string) => {
    const next = val
      .split(',')
      .map((part) => {
        const [target, size] = part.trim().split(/\s+/, 2)
        return `${rewriteTarget(target, base, mode, date, timestamp)}${size ? ` ${size}` : ''}`
      })
      .join(', ')
    return ` srcset="${next}"`
  })
  out = out.replace(/<style\b([^>]*)>([\s\S]*?)<\/style>/gi, (_full, attrs: string, css: string) => {
    return `<style${attrs}>${rewriteCss(css, base, mode, date, timestamp)}</style>`
  })
  out = out.replace(/\sstyle=(["'])([\s\S]*?)\1/gi, (_full, quote: string, css: string) => {
    return ` style=${quote}${rewriteCss(css, base, mode, date, timestamp)}${quote}`
  })
  out = out.replace(/<meta\b[^>]*http-equiv=["']?refresh["']?[^>]*>/gi, (tag) => {
    return tag.replace(/url=([^"'>\s]+)/i, (_m, val: string) => `url=${rewriteTarget(val, base, mode, date, timestamp)}`)
  })
  out = out.replace(/<meta\b[^>]*http-equiv=["']?(?:Content-Security-Policy|X-Frame-Options)["']?[^>]*>/gi, '')
  out = out.replace(/<(script|link)\b[^>]*>/gi, (tag) => {
    if (/recaptcha/i.test(tag)) return tag
    return tag.replace(/\sintegrity=["'][^"']+["']/gi, '').replace(/\scrossorigin=["'][^"']+["']/gi, '')
  })
  if (mode === 'archive') {
    out = out.replace(/<iframe\b[^>]*src=["'][^"']*ServiceLoginBox[^"']*["'][^>]*>\s*<\/iframe>/gi, loginBoxFallback())
  }
  const notify = interceptor(pageUrl, mode, date, timestamp)
  const ruffle =
    mode === 'archive'
      ? '<script>window.RufflePlayer=window.RufflePlayer||{};window.RufflePlayer.config=Object.assign({publicPath:"/emulation/engines/ruffle/",autoplay:"on",unmuteOverlay:"hidden",letterbox:"on"},window.RufflePlayer.config||{})</script><script src="/emulation/engines/ruffle/ruffle.js"></script>'
      : ''
  const repair =
    `<base href="${mode === 'modern' ? browseProxyPath(`${pageUrl.protocol}//${pageUrl.host}/`, mode, date, timestamp) : '/'}">` +
    (mode === 'archive'
      ? '<style id="itm-archive-repair">.gtalk_error_panel,#alertDiv_gtalk_error{display:none!important}</style>'
      : '')
  if (/<head[^>]*>/i.test(out)) return out.replace(/<head[^>]*>/i, (tag) => `${tag}${repair}${ruffle}${notify}`)
  if (/<\/body>/i.test(out)) return out.replace(/<\/body>/i, `${repair}${ruffle}${notify}</body>`)
  return `${repair}${ruffle}${notify}${out}`
}

export function rewriteCss(css: string, pageUrl: URL, mode: string, date: string, timestamp = ''): string {
  return css
    .replace(/url\((['"]?)([^'")]+)\1\)/gi, (_full, quote: string, val: string) => {
      return `url(${quote}${rewriteTarget(val, pageUrl, mode, date, timestamp)}${quote})`
    })
    .replace(/@import\s+(?:url\()?['"]?([^'")\s]+)['"]?\)?/gi, (_full, val: string) => {
      return `@import url("${rewriteTarget(val, pageUrl, mode, date, timestamp)}")`
    })
}

function stampEnd(date: string): string {
  return `${date.replace(/-/g, '')}235959`
}

function isAssetPath(pathname: string): boolean {
  return /\/load\.php$/i.test(pathname) || /\.(css|js|mjs|wasm|png|jpe?g|gif|webp|ico|svg|woff2?|ttf|eot|mp3|wav|ogg|mp4|webm|pdf|swf)(\.|$)/i.test(pathname)
}

function shouldOfferDownload(pageUrl: URL, type: string, disposition: string): boolean {
  if (/attachment/i.test(disposition)) return true
  const path = pageUrl.pathname.toLowerCase()
  if (/\.(zip|7z|rar|iso|mdx|nes|sfc|smc|gba|gb|gbc|jsdos|exe|com)$/i.test(path)) return true
  const lower = type.toLowerCase()
  if (lower.includes('text/html') || lower.includes('text/css') || lower.includes('javascript') || lower.includes('json')) return false
  if (lower.startsWith('image/') || lower.startsWith('audio/') || lower.startsWith('video/') || lower.startsWith('font/')) return false
  if (lower.includes('pdf') || lower.includes('wasm') || lower.includes('xml')) return false
  return /octet-stream|zip|x-iso|x-dosexec/i.test(lower)
}

function downloadNotice(pageUrl: URL): string {
  const safe = pageUrl.toString().replace(/[<>&]/g, '')
  return `<!doctype html><html><body style="font-family:Tahoma,sans-serif;padding:16px"><p>Este endereço aponta para um arquivo. O download começa na pasta escolhida e nada é executado sozinho.</p><script>parent.postMessage({type:'itm-download',url:${JSON.stringify(safe)}},'*');</script></body></html>`
}

function looksLikeHtmlBody(page: { headers: Record<string, string>; body: Buffer }): boolean {
  const type = page.headers['content-type'] || ''
  if (/text\/html|application\/xhtml/i.test(type)) return true
  const head = page.body.subarray(0, 80).toString('utf8').trim().toLowerCase()
  return head.startsWith('<!doctype html') || head.startsWith('<html')
}

function isBrokenHtml(page: { status: number; body: Buffer }): boolean {
  if (page.status === 401 || page.status === 403 || page.status === 404 || page.status >= 500) return true
  const text = page.body.subarray(0, 1200).toString('utf8')
  return /<title>\s*(403 Forbidden|404 Not Found|401 Unauthorized)/i.test(text) || /Got an HTTP 40[34] response/i.test(text)
}

export function assetCandidates(target: string): string[] {
  const url = new URL(target)
  const hosts = [url.hostname]
  const imgHost = /^img\d+\.(.+)$/i.exec(url.hostname)
  if (imgHost) {
    for (const n of [1, 2, 3, 4]) hosts.push(`img${n}.${imgHost[1]}`)
  }
  const versions = [url.pathname]
  const versioned = url.pathname.match(/^(.*?)(\d{2,3})(\.[^/]+)$/)
  if (versioned) {
    const current = Number(versioned[2])
    const width = versioned[2].length
    for (let step = 1; step <= 16 && current - step >= 0; step += 1) {
      versions.push(`${versioned[1]}${String(current - step).padStart(width, '0')}${versioned[3]}`)
    }
  }
  const uniqueHosts = [...new Set(hosts)]
  const out: string[] = []
  const push = (host: string, pathName: string) => {
    const next = new URL(url.toString())
    next.hostname = host
    next.pathname = pathName
    const value = next.toString()
    if (!out.includes(value)) out.push(value)
  }
  for (const host of uniqueHosts) push(host, url.pathname)
  for (const pathName of versions.slice(1)) push(url.hostname, pathName)
  for (const pathName of versions.slice(1)) {
    for (const host of uniqueHosts) {
      if (host !== url.hostname) push(host, pathName)
    }
  }
  return out
}

function identitySnapshot(timestamp: string, original: string): string {
  return `https://web.archive.org/web/${timestamp}id_/${original}`
}

function urlVariants(target: string): string[] {
  const url = new URL(target)
  const hosts = new Set<string>([url.hostname])
  if (url.hostname.startsWith('www.')) hosts.add(url.hostname.slice(4))
  else hosts.add(`www.${url.hostname}`)
  const out: string[] = []
  for (const host of hosts) {
    for (const protocol of ['http:', 'https:'] as const) {
      const next = new URL(url.toString())
      next.protocol = protocol
      next.hostname = host
      out.push(next.toString())
    }
  }
  return out
}

function parseCdxHits(text: string): Array<{ timestamp: string; original: string; status: string }> {
  const lines = text
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean)
  const rows = lines[0]?.startsWith('[') ? (JSON.parse(text) as string[][]).slice(1) : lines.map((line) => line.split(' '))
  const hits: Array<{ timestamp: string; original: string; status: string }> = []
  for (let i = rows.length - 1; i >= 0; i -= 1) {
    const row = rows[i]
    const timestamp = row[0]
    const original = row[1]
    const status = row[2] || ''
    if (!timestamp || !original || status === '404' || status.startsWith('3') || status.startsWith('4') || status.startsWith('5')) continue
    if (!status || status === '200' || status === '-') hits.push({ timestamp, original, status })
  }
  return hits
}

function parseCdx(text: string): { timestamp: string; original: string; status: string } | null {
  return parseCdxHits(text)[0] ?? null
}

function htmlLooksForeign(target: string, html: string): boolean {
  try {
    const host = new URL(target).hostname.replace(/^www\./, '').toLowerCase()
    const title = (/<title[^>]*>([^<]*)/i.exec(html)?.[1] || '').toLowerCase()
    if (host.includes('orkut') && title.includes('google') && /Go to Google\.com|Google Search/i.test(html) && !/orkut/i.test(html.replace(/orkut\.com/gi, ''))) {
      return true
    }
  } catch {
    return false
  }
  return false
}

function pageCandidates(target: string): string[] {
  const url = new URL(target)
  const out = [url.toString()]
  if (url.pathname === '/' || url.pathname === '') {
    for (const pathName of ['/Home.aspx', '/Login.aspx', '/index.html']) {
      const next = new URL(url.toString())
      next.pathname = pathName
      out.push(next.toString())
    }
  }
  return out
}

export async function lookupSnapshot(target: string, date: string): Promise<SnapshotInfo> {
  const cacheKey = `${date}|${target}`
  const cached = snapshotCache.get(cacheKey)
  if (cached && cached.until > Date.now()) return cached.info
  const remember = (info: SnapshotInfo) => {
    snapshotCache.set(cacheKey, { until: Date.now() + 30 * 60 * 1000, info })
    return info
  }
  for (const variant of urlVariants(target)) {
    try {
      const cdxBase = `https://web.archive.org/cdx/search/cdx?url=${encodeURIComponent(variant)}&to=${stampEnd(date)}&limit=-8&fl=timestamp,original,statuscode,mimetype`
      let response = await archiveFetch(`${cdxBase}&filter=statuscode:200`, FETCH_MS)
      if (response.status === 429) break
      if (response.status >= 400 || !parseCdx(response.body.toString('utf8'))) {
        response = await archiveFetch(cdxBase, FETCH_MS)
      }
      if (response.status === 429) break
      if (response.status >= 400) continue
      const hit = parseCdx(response.body.toString('utf8'))
      if (!hit) continue
      if (hit.timestamp.slice(0, 8) > date.replace(/-/g, '')) continue
      return remember({ available: true, timestamp: hit.timestamp, original: hit.original, snapshot: identitySnapshot(hit.timestamp, hit.original) })
    } catch {
      /* try the next URL variant */
    }
  }
  try {
    const api = `https://archive.org/wayback/available?url=${encodeURIComponent(target)}&timestamp=${date.replace(/-/g, '')}`
    const response = await fetch(api, { headers: { 'user-agent': UA } })
    if (!response.ok) return { available: false }
    const data = (await response.json()) as {
      archived_snapshots?: { closest?: { available?: boolean; timestamp?: string; url?: string } }
    }
    const closest = data.archived_snapshots?.closest
    if (!closest?.available || !closest.url || !closest.timestamp) return remember({ available: false })
    if (closest.timestamp.slice(0, 8) > date.replace(/-/g, '')) return remember({ available: false })
    const original = closest.url.replace(/^https?:\/\/web\.archive\.org\/web\/\d+[a-z]*_\//i, '')
    return remember({ available: true, timestamp: closest.timestamp, original, snapshot: identitySnapshot(closest.timestamp, original) })
  } catch {
    return { available: false }
  }
}

async function cachedArchiveFetch(raw: string, follow = true) {
  const cached = pageCache.get(raw)
  if (cached && cached.until > Date.now()) return cached.page
  const page = await archiveFetch(raw, FETCH_MS, 0, follow)
  if (page.status >= 200 && page.status < 300 && page.body.length > 0) pageCache.set(raw, { until: Date.now() + 15 * 60 * 1000, page })
  return page
}

function looksLikeHtml(type: string, body: Buffer, pageUrl: URL): boolean {
  if (/text\/html|application\/xhtml/i.test(type)) return true
  if (/\.(css|js|mjs|png|jpe?g|gif|webp|ico|svg|woff2?|ttf|eot)(\.|$)/i.test(pageUrl.pathname)) return false
  const head = body.subarray(0, 180).toString('utf8').trim().toLowerCase()
  return head.startsWith('<!doctype html') || head.startsWith('<html') || head.startsWith('<head')
}

function looksLikeCss(type: string, pageUrl: URL): boolean {
  return /text\/css/i.test(type) || /\.css(\.|$)/i.test(pageUrl.pathname) || (/\/load\.php$/i.test(pageUrl.pathname) && /(?:^|[?&])only=styles(?:&|$)/i.test(pageUrl.search))
}

function looksLikeJs(type: string, pageUrl: URL): boolean {
  return /javascript|ecmascript/i.test(type) || /\.m?js(\.|$)/i.test(pageUrl.pathname) || (/\/load\.php$/i.test(pageUrl.pathname) && /(?:^|[?&])only=scripts(?:&|$)/i.test(pageUrl.search))
}

export function isRecaptchaAsset(pageUrl: URL): boolean {
  const host = pageUrl.hostname.toLowerCase()
  const path = pageUrl.pathname.toLowerCase()
  if (path.includes('/recaptcha/')) return true
  return (host === 'www.gstatic.com' || host === 'www.google.com' || host.endsWith('.google.com') || host.endsWith('.recaptcha.net')) && path.includes('/recaptcha')
}

export function isRecaptchaFrame(pageUrl: URL): boolean {
  return isRecaptchaAsset(pageUrl) && /\/(anchor|bframe|fallback)\/?$/i.test(pageUrl.pathname)
}

function recaptchaBridge(mode: string, date: string, timestamp = ''): string {
  return `<script>(function(){
    var MODE=${JSON.stringify(mode)};
    var DATE=${JSON.stringify(date)};
    var TS=${JSON.stringify(timestamp)};
    var CO='';
    try{ CO=new URL(location.href).searchParams.get('co')||''; }catch(e){}
    function googleOrigin(value){
      var text=String(value||'');
      return text==='https://www.google.com' || text==='https://www.google.com:443' || text==='https://www.google.com/';
    }
    function localTarget(value){
      return googleOrigin(value) ? location.origin : value;
    }
    try{
      var post=window.postMessage;
      function send(win, message, targetOrigin, transfer){
        var next=localTarget(targetOrigin);
        if(transfer!==undefined) return post.call(win, message, next, transfer);
        return post.call(win, message, next);
      }
      Window.prototype.postMessage=function(message, targetOrigin, transfer){
        return send(this, message, targetOrigin, transfer);
      };
      window.postMessage=function(message, targetOrigin, transfer){
        return send(window, message, targetOrigin, transfer);
      };
      try{
        if(parent && parent!==window){
          parent.postMessage=function(message, targetOrigin, transfer){
            return send(parent, message, targetOrigin, transfer);
          };
        }
      }catch(err){}
      var add=EventTarget.prototype.addEventListener;
      EventTarget.prototype.addEventListener=function(type, listener, options){
        if(type==='message' && typeof listener==='function'){
          var raw=listener;
          listener=function(event){
            if(event && event.origin===location.origin){
              event=new Proxy(event,{get:function(target, prop){
                if(prop==='origin') return 'https://www.google.com';
                var value=target[prop];
                return typeof value==='function' ? value.bind(target) : value;
              }});
            }
            return raw.call(this, event);
          };
        }
        return add.call(this, type, listener, options);
      };
    }catch(e){}
    function prox(value){
      if(!value) return value;
      var raw=String(value);
      if(!raw || /^(data|javascript|mailto|blob|about):/i.test(raw) || raw.indexOf('/itm-browse/')===0) return value;
      try{
        var abs=new URL(raw, 'https://www.google.com');
        if(abs.protocol!=='http:' && abs.protocol!=='https:') return value;
        if(abs.pathname.indexOf('/recaptcha')===-1) return value;
        if(!/(^|\\.)google\\.com$|(^|\\.)gstatic\\.com$|(^|\\.)recaptcha\\.net$/i.test(abs.hostname)) return value;
        if(CO && abs.searchParams.has('co')) abs.searchParams.set('co', CO);
        if(TS) abs.searchParams.set('ts', TS);
        var q=abs.searchParams.toString();
        return '/itm-browse/p/'+encodeURIComponent(MODE)+'/'+encodeURIComponent(DATE)+'/'+abs.protocol.replace(':','')+'/'+abs.host+abs.pathname+(q?'?'+q:'');
      }catch(e){ return value; }
    }
    var setAttr=Element.prototype.setAttribute;
    Element.prototype.setAttribute=function(name, value){
      if(/^(href|src|action)$/i.test(name)) value=prox(value);
      return setAttr.call(this, name, value);
    };
    function hookProp(proto, prop){
      var desc=Object.getOwnPropertyDescriptor(proto, prop);
      if(desc && desc.set){
        Object.defineProperty(proto, prop, {configurable:true, enumerable:true, get:desc.get, set:function(v){ desc.set.call(this, prox(v)); }});
      }
    }
    hookProp(HTMLIFrameElement.prototype,'src');
    hookProp(HTMLScriptElement.prototype,'src');
    hookProp(HTMLImageElement.prototype,'src');
    hookProp(HTMLMediaElement.prototype,'src');
    if(window.Worker){
      var NativeWorker=window.Worker;
      window.Worker=function(url, options){
        return new NativeWorker(prox(String(url)), options);
      };
      window.Worker.prototype=NativeWorker.prototype;
    }
    var open=XMLHttpRequest.prototype.open;
    XMLHttpRequest.prototype.open=function(method, url){
      arguments[1]=prox(url);
      return open.apply(this, arguments);
    };
    if(window.fetch){
      var fetchOrig=window.fetch;
      window.fetch=function(input, init){
        if(typeof input==='string') input=prox(input);
        else if(input && typeof URL!=='undefined' && input instanceof URL) input=prox(input.toString());
        else if(input && typeof Request!=='undefined' && input instanceof Request) input=new Request(prox(input.url), input);
        return fetchOrig.call(this, input, init);
      };
    }
    function sweepFrames(){
      var nodes=document.querySelectorAll('iframe[src],img[src],audio[src],source[src]');
      for(var i=0;i<nodes.length;i++){
        var node=nodes[i];
        var src=node.getAttribute('src');
        var next=prox(src);
        if(next && next!==src) node.setAttribute('src', next);
      }
    }
    sweepFrames();
    try{ new MutationObserver(sweepFrames).observe(document.documentElement,{subtree:true,childList:true,attributes:true,attributeFilter:['src']}); }catch(e){}
  })();</script>`
}

function recaptchaBrowseUrl(target: URL, pageUrl: URL, mode: string, date: string, timestamp = ''): string {
  const next = new URL(target.toString())
  if (next.searchParams.has('co')) {
    const port = pageUrl.protocol === 'https:' ? ':443' : ':80'
    const co = Buffer.from(`${pageUrl.protocol}//${pageUrl.hostname}${port}`).toString('base64').replace(/=/g, '.')
    next.searchParams.set('co', co)
  }
  return browseProxyPath(next.toString(), mode, date, timestamp)
}

export function rewriteJs(js: string, fileUrl: URL, mode: string, date: string, timestamp = '', _origin = ''): string {
  return js.replace(/(["'])((?:\.\.?\/|\/)?[A-Za-z0-9_@./-]+\.(?:js|mjs|css|wasm|json))\1/g, (full, quote: string, spec: string) => {
    try {
      if (spec.startsWith('./') || spec.startsWith('../')) return full
      const resolved = new URL(spec.startsWith('/') ? spec : `/${spec}`, fileUrl.origin)
      if (resolved.origin !== fileUrl.origin) return full
      const proxied = browseProxyPath(resolved.toString(), mode, date, timestamp)
      // Archive preload does `'/' + dep`, so bare mapDeps entries must not start with `/`.
      const next = spec.startsWith('/') ? proxied : proxied.replace(/^\//, '')
      return `${quote}${next}${quote}`
    } catch {
      return full
    }
  })
}

function stripArchiveChrome(html: string): string {
  return html
    .replace(/<!-- BEGIN WAYBACK TOOLBAR INSERT -->[\s\S]*?<!-- END WAYBACK TOOLBAR INSERT -->/gi, '')
    .replace(/<script[^>]+src=["'][^"']*archive\.org[^"']*["'][^>]*>\s*<\/script>/gi, '')
    .replace(/<link[^>]+href=["'][^"']*archive\.org[^"']*["'][^>]*>/gi, '')
}

async function serveFetched(
  res: ServerResponse,
  page: { status: number; headers: Record<string, string>; body: Buffer },
  pageUrl: URL,
  mode: string,
  date: string,
  timestamp = '',
  origin = '',
): Promise<void> {
  const type = page.headers['content-type'] || 'application/octet-stream'
  if (mode === 'modern' && shouldOfferDownload(pageUrl, type, page.headers['content-disposition'] || '')) {
    send(res, 200, downloadNotice(pageUrl), 'text/html; charset=utf-8')
    return
  }
  if (looksLikeHtml(type, page.body, pageUrl)) {
    if (mode === 'modern' && isRecaptchaFrame(pageUrl)) {
      const html = decodeBody(page.body, type)
      const bridge = recaptchaBridge(mode, date, timestamp)
      const next = /<head[^>]*>/i.test(html) ? html.replace(/<head[^>]*>/i, (tag) => `${tag}${bridge}`) : `${bridge}${html}`
      send(res, page.status || 200, next, 'text/html; charset=utf-8')
      return
    }
    send(res, page.status || 200, rewriteHtml(stripArchiveChrome(decodeBody(page.body, type)), pageUrl, mode, date, timestamp), 'text/html; charset=utf-8')
    return
  }
  if (looksLikeCss(type, pageUrl)) {
    send(res, page.status || 200, rewriteCss(decodeBody(page.body, type), pageUrl, mode, date, timestamp), 'text/css; charset=utf-8')
    return
  }
  if (looksLikeJs(type, pageUrl)) {
    const raw = decodeBody(page.body, type)
    const js = mode === 'modern' && isRecaptchaAsset(pageUrl) ? raw : rewriteJs(raw, pageUrl, mode, date, timestamp, origin)
    send(res, page.status || 200, js, 'application/javascript; charset=utf-8')
    return
  }
  send(res, page.status || 200, page.body, type)
}

function errorPage(message: string): string {
  return `<!doctype html><html><body style="font-family:Tahoma,sans-serif;padding:16px"><p>${message}</p></body></html>`
}

function originalFromWayback(location: string, fallback: string): string {
  const match = location.match(/https?:\/\/web\.archive\.org\/web\/\d+[a-z]*_\/(.+)$/i)
  return match?.[1] || fallback
}

function archiveOk(page: { status: number; body: Buffer }): boolean {
  return page.status > 0 && page.status < 400 && page.body.length > 0
}

function usableArchive(page: { status: number; headers: Record<string, string>; body: Buffer }, target: string): boolean {
  if (!archiveOk(page)) return false
  try {
    if (isAssetPath(new URL(target).pathname) && looksLikeHtmlBody(page)) return false
  } catch {
    return false
  }
  if (!isAssetPath(new URL(target).pathname) && isBrokenHtml(page)) return false
  return true
}

function snapshotAttempts(timestamp: string, date: string, target: string): string[] {
  if (!timestamp) return [`https://web.archive.org/web/${date.replace(/-/g, '')}id_/${target}`]
  return [identitySnapshot(timestamp, target), `https://web.archive.org/web/${timestamp}/${target}`, `https://web.archive.org/web/${date.replace(/-/g, '')}id_/${target}`]
}

async function fetchArchivePage(target: string, date: string): Promise<{ page: Awaited<ReturnType<typeof archiveFetch>>; pageUrl: URL; timestamp?: string }> {
  let lastError: Error | null = null
  for (const candidate of pageCandidates(target)) {
    let current = candidate
    let timestamp: string | undefined
    try {
      for (let hop = 0; hop < 8; hop += 1) {
        const snapshot = await lookupSnapshot(current, date)
        if (!snapshot.snapshot) throw new Error('missing')
        timestamp = snapshot.timestamp
        const page = await cachedArchiveFetch(snapshot.snapshot, true)
        const location = page.headers.location
        if (location && page.status >= 300 && page.status < 400) {
          current = originalFromWayback(location, new URL(location, current).toString())
          continue
        }
        if (!usableArchive(page, snapshot.original || current)) throw new Error('missing')
        const html = decodeBody(page.body, page.headers['content-type'] || 'text/html')
        if (looksLikeHtmlBody(page) && htmlLooksForeign(candidate, html)) throw new Error('foreign')
        return { page, pageUrl: new URL(snapshot.original || current), timestamp }
      }
    } catch (error) {
      lastError = error instanceof Error ? error : new Error('missing')
    }
  }
  throw lastError ?? new Error('missing')
}

async function tryDirectArchive(
  target: string,
  date: string,
  timestamp: string,
  quick = false,
): Promise<{ page: Awaited<ReturnType<typeof archiveFetch>>; pageUrl: URL; timestamp?: string } | null> {
  const attempts = quick && timestamp ? [identitySnapshot(timestamp, target)] : snapshotAttempts(timestamp, date, target)
  for (const snapshot of attempts) {
    try {
      const page = await cachedArchiveFetch(snapshot, true)
      if (usableArchive(page, target)) return { page, pageUrl: new URL(target), timestamp }
    } catch {
      /* try the next capture address */
    }
  }
  return null
}

async function fetchArchivedResource(
  target: string,
  date: string,
  timestamp: string,
): Promise<{ page: Awaited<ReturnType<typeof archiveFetch>>; pageUrl: URL; timestamp?: string }> {
  const asset = isAssetPath(new URL(target).pathname)
  const candidates = asset ? assetCandidates(target) : [target]
  for (const [index, candidate] of candidates.entries()) {
    const direct = await tryDirectArchive(candidate, date, timestamp, index > 0)
    if (direct) return direct
  }
  if (asset) {
    try {
      const archived = await fetchArchivePage(target, date)
      if (usableArchive(archived.page, target)) return archived
    } catch {
      /* no dated capture for this asset */
    }
    throw new Error('missing')
  }
  return fetchArchivePage(target, date)
}

async function searchArquivo(query: string, date: string): Promise<ArchiveSearchHit[]> {
  const to = `${date.replace(/-/g, '')}235959`
  const api = `https://arquivo.pt/textsearch?q=${encodeURIComponent(query)}&maxItems=12&from=20070101000000&to=${to}`
  const response = await fetch(api, { headers: { 'user-agent': UA, accept: 'application/json' } })
  if (!response.ok) return []
  const data = (await response.json()) as {
    response_items?: Array<{ title?: string; originalURL?: string; snippet?: string; tstamp?: string }>
  }
  return (data.response_items ?? [])
    .filter((item) => item.originalURL && item.title)
    .map((item) => ({
      title: item.title || item.originalURL || '',
      url: item.originalURL || '',
      description: (item.snippet || '').replace(/<[^>]+>/g, ''),
      publishedAt: item.tstamp ? `${item.tstamp.slice(0, 4)}-${item.tstamp.slice(4, 6)}-${item.tstamp.slice(6, 8)}` : date,
      source: 'arquivo' as const,
    }))
}

async function handleSearch(url: URL, res: ServerResponse): Promise<void> {
  const query = (url.searchParams.get('q') || '').trim()
  const date = url.searchParams.get('date') || '2009-06-15'
  if (!query) {
    send(res, 200, JSON.stringify({ hits: [] }), 'application/json')
    return
  }
  const hits: ArchiveSearchHit[] = []
  const seen = new Set<string>()
  const push = (hit: ArchiveSearchHit) => {
    const key = hit.url.replace(/\/$/, '').toLowerCase()
    if (!hit.url || seen.has(key)) return
    seen.add(key)
    hits.push(hit)
  }
  if (/^https?:\/\//i.test(query) || query.includes('.')) {
    try {
      const target = /^https?:\/\//i.test(query) ? query : `http://${query}`
      assertArchiveUrl(target)
      const snapshot = await lookupSnapshot(target, date)
      if (snapshot.available && snapshot.original) {
        push({
          title: snapshot.original,
          url: snapshot.original,
          description: `Captura completa de ${snapshot.timestamp?.slice(0, 8) ?? date} no arquivo da data virtual.`,
          publishedAt: snapshot.timestamp
            ? `${snapshot.timestamp.slice(0, 4)}-${snapshot.timestamp.slice(4, 6)}-${snapshot.timestamp.slice(6, 8)}`
            : date,
          source: 'wayback',
        })
      }
    } catch {
      /* query is not a public address */
    }
  }
  try {
    for (const hit of await searchArquivo(query, date)) push(hit)
  } catch {
    /* full-text archive search is optional */
  }
  send(res, 200, JSON.stringify({ hits }), 'application/json')
}

async function handleResolve(url: URL, res: ServerResponse): Promise<void> {
  const target = url.searchParams.get('url') || ''
  const date = url.searchParams.get('date') || '2009-06-15'
  try {
    assertArchiveUrl(target)
    try {
      const archived = await fetchArchivePage(target, date)
      send(
        res,
        200,
        JSON.stringify({
          archiveReady: true,
          snapshot: archived.timestamp ? identitySnapshot(archived.timestamp, archived.pageUrl.toString()) : undefined,
          timestamp: archived.timestamp,
        }),
        'application/json',
      )
    } catch {
      send(res, 200, JSON.stringify({ archiveReady: false }), 'application/json')
    }
  } catch {
    send(res, 400, JSON.stringify({ archiveReady: false, error: 'invalid' }), 'application/json')
  }
}

function readBody(req: IncomingMessage): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    const chunks: Buffer[] = []
    req.on('data', (chunk) => chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk)))
    req.on('end', () => resolve(Buffer.concat(chunks)))
    req.on('error', reject)
  })
}

function headerText(req: IncomingMessage, name: string): string {
  const value = req.headers[name]
  return typeof value === 'string' ? value : ''
}

export function applyModernFetchMeta(headers: Record<string, string>, req: IncomingMessage, current: URL): void {
  const dest = headerText(req, 'sec-fetch-dest')
  const mode = headerText(req, 'sec-fetch-mode')
  const site = headerText(req, 'sec-fetch-site')
  const user = headerText(req, 'sec-fetch-user')
  const navigate = !dest || dest === 'document' || dest === 'iframe'
  headers['sec-fetch-dest'] = dest || 'document'
  headers['sec-fetch-mode'] = mode || (navigate ? 'navigate' : 'no-cors')
  if (user) headers['sec-fetch-user'] = user
  else if (navigate) headers['sec-fetch-user'] = '?1'
  if (site) headers['sec-fetch-site'] = headers.referer.startsWith(current.origin) ? 'same-origin' : site === 'none' ? 'none' : 'cross-site'
  else headers['sec-fetch-site'] = headers.referer.startsWith(current.origin) ? 'same-origin' : 'none'
}

function modernReferer(req: IncomingMessage, current: URL): string {
  const raw = typeof req.headers.referer === 'string' ? req.headers.referer : ''
  if (raw) {
    try {
      const ref = new URL(raw)
      if (ref.pathname.startsWith(`${PREFIX}/`)) {
        const parsed = parseBrowseRequest(ref)
        if (parsed.target) return parsed.target
      }
    } catch {
      /* keep the site origin */
    }
  }
  return `${current.origin}/`
}

async function fetchModern(pageUrl: URL, req: IncomingMessage): Promise<{ status: number; headers: Record<string, string>; body: Buffer; url: URL }> {
  let current = pageUrl
  let method = (req.method || 'GET').toUpperCase()
  let body = method === 'POST' || method === 'PUT' ? await readBody(req) : undefined
  for (let hop = 0; hop < 8; hop += 1) {
    await assertPublicHttpUrl(current.toString())
    const headers: Record<string, string> = {
      'user-agent': typeof req.headers['user-agent'] === 'string' && req.headers['user-agent'] ? req.headers['user-agent'] : UA,
      accept: typeof req.headers.accept === 'string' && req.headers.accept ? req.headers.accept : 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
      'accept-language': typeof req.headers['accept-language'] === 'string' && req.headers['accept-language'] ? req.headers['accept-language'] : 'pt-BR,pt;q=0.9,en-US;q=0.8,en;q=0.7',
      'upgrade-insecure-requests': '1',
    }
    if (typeof req.headers['sec-ch-ua'] === 'string') headers['sec-ch-ua'] = req.headers['sec-ch-ua']
    if (typeof req.headers['sec-ch-ua-mobile'] === 'string') headers['sec-ch-ua-mobile'] = req.headers['sec-ch-ua-mobile']
    if (typeof req.headers['sec-ch-ua-platform'] === 'string') headers['sec-ch-ua-platform'] = req.headers['sec-ch-ua-platform']
    const cookie = cookieHeaderFor(current)
    if (cookie) headers.cookie = cookie
    headers.referer = modernReferer(req, current)
    applyModernFetchMeta(headers, req, current)
    if (typeof req.headers['content-type'] === 'string' && body) headers['content-type'] = req.headers['content-type']
    const live = await fetch(current.toString(), {
      method,
      headers,
      body,
      redirect: 'manual',
      signal: AbortSignal.timeout(FETCH_MS),
    })
    storeSetCookie(current, live.headers.getSetCookie?.() ?? [])
    if (live.status >= 300 && live.status < 400) {
      const location = live.headers.get('location')
      if (!location) break
      current = new URL(location, current)
      method = 'GET'
      body = undefined
      continue
    }
    return {
      status: live.status,
      headers: {
        'content-type': live.headers.get('content-type') || 'application/octet-stream',
        'content-disposition': live.headers.get('content-disposition') || '',
      },
      body: Buffer.from(await live.arrayBuffer()),
      url: current,
    }
  }
  throw new Error('redirect')
}

export function frameBlockedByHeaders(headers: Record<string, string>): boolean {
  const xfo = headers['x-frame-options'] || ''
  if (/\b(deny|sameorigin)\b/i.test(xfo)) return true
  const csp = `${headers['content-security-policy'] || ''} ${headers['content-security-policy-report-only'] || ''}`
  const ancestors = /frame-ancestors\s+([^;]+)/i.exec(csp)?.[1] || ''
  if (!ancestors) return false
  if (/\*/.test(ancestors)) return false
  return !/localhost|127\.0\.0\.1/i.test(ancestors)
}

async function handleLiveInfo(req: IncomingMessage, url: URL, res: ServerResponse): Promise<void> {
  try {
    const pageUrl = await assertPublicHttpUrl(url.searchParams.get('url') || '')
    const live = await fetch(pageUrl.toString(), {
      method: 'GET',
      redirect: 'manual',
      headers: {
        'user-agent': typeof req.headers['user-agent'] === 'string' && req.headers['user-agent'] ? req.headers['user-agent'] : UA,
        accept: 'text/html,*/*;q=0.8',
      },
      signal: AbortSignal.timeout(FETCH_MS),
    })
    const headers: Record<string, string> = {
      'x-frame-options': live.headers.get('x-frame-options') || '',
      'content-security-policy': live.headers.get('content-security-policy') || '',
    }
    send(
      res,
      200,
      JSON.stringify({
        frameBlocked: frameBlockedByHeaders(headers),
        status: live.status,
      }),
      'application/json; charset=utf-8',
    )
  } catch {
    send(res, 400, JSON.stringify({ frameBlocked: true, status: 0 }), 'application/json; charset=utf-8')
  }
}

async function handleCookie(req: IncomingMessage, url: URL, res: ServerResponse): Promise<void> {
  try {
    const pageUrl = await assertPublicHttpUrl(url.searchParams.get('url') || '')
    if ((req.method || 'GET').toUpperCase() === 'POST') {
      const raw = (await readBody(req)).toString('utf8')
      if (raw) setDocumentCookie(pageUrl, raw)
      send(res, 204, '', 'text/plain')
      return
    }
    send(res, 200, documentCookies(pageUrl), 'text/plain; charset=utf-8')
  } catch {
    send(res, 400, '', 'text/plain')
  }
}

async function handleBrowse(req: IncomingMessage, url: URL, res: ServerResponse): Promise<void> {
  const parsed = parseBrowseRequest(url)
  const target = parsed.target
  const date = parsed.date
  const timestamp = parsed.timestamp
  const mode = parsed.mode
  try {
    const pageUrl = mode === 'archive' ? assertArchiveUrl(target) : await assertPublicHttpUrl(target)
    if (mode === 'archive') {
      const archived = timestamp
        ? await fetchArchivedResource(pageUrl.toString(), date, timestamp)
        : await fetchArchivePage(pageUrl.toString(), date)
      await serveFetched(res, archived.page, archived.pageUrl, mode, date, archived.timestamp || timestamp, `http://${req.headers.host || 'localhost:5173'}`)
      return
    }
    const live = await fetchModern(pageUrl, req)
    await serveFetched(res, live, live.url, mode, date, '', `http://${req.headers.host || 'localhost:5173'}`)
  } catch {
    let asset = false
    try {
      asset = isAssetPath(new URL(target).pathname)
    } catch {
      asset = false
    }
    if (asset) {
      send(res, 404, '', 'text/plain')
      return
    }
    send(
      res,
      502,
      errorPage(mode === 'modern' ? 'Não foi possível abrir o site atual.' : 'Não foi possível carregar esta página no arquivo desta data.'),
      'text/html; charset=utf-8',
    )
  }
}

async function onRequest(req: IncomingMessage, res: ServerResponse, next: () => void): Promise<void> {
  if (!req.url?.startsWith(PREFIX)) {
    next()
    return
  }
  applyCors(req, res)
  if ((req.method || 'GET').toUpperCase() === 'OPTIONS') {
    res.statusCode = 204
    res.end()
    return
  }
  const url = new URL(req.url, 'http://localhost')
  if (url.pathname === `${PREFIX}/resolve`) {
    await handleResolve(url, res)
    return
  }
  if (url.pathname === `${PREFIX}/search`) {
    await handleSearch(url, res)
    return
  }
  if (url.pathname === `${PREFIX}/cookie`) {
    await handleCookie(req, url, res)
    return
  }
  if (url.pathname === `${PREFIX}/live-info`) {
    await handleLiveInfo(req, url, res)
    return
  }
  await handleBrowse(req, url, res)
}

function attachBrowseProxy(server: ViteDevServer | PreviewServer): void {
  const handle = (req: IncomingMessage, res: ServerResponse, next: (err?: unknown) => void) => {
    void onRequest(req, res, () => next())
  }
  server.middlewares.use(handle)
  const stack = server.middlewares.stack
  if (!stack) return
  const index = stack.findIndex((layer) => layer.handle === handle)
  if (index > 0) {
    const [layer] = stack.splice(index, 1)
    if (layer) stack.unshift(layer)
  }
}

export function browseProxyPlugin(): Plugin {
  return {
    name: 'itm-browse-proxy',
    configureServer(server) {
      attachBrowseProxy(server)
      return () => attachBrowseProxy(server)
    },
    configurePreviewServer(server) {
      attachBrowseProxy(server)
      return () => attachBrowseProxy(server)
    },
  }
}
