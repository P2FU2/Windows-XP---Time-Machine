import { describe, expect, it } from 'vitest'
import { applyModernFetchMeta, assertArchiveUrl, assetCandidates, BROWSE_ISOLATION_HEADERS, frameBlockedByHeaders, isRecaptchaAsset, isRecaptchaFrame, rewriteHtml, rewriteJs, rewriteTarget } from './browse-proxy.ts'
import type { IncomingMessage } from 'node:http'

describe('wayback rewrite', () => {
  const page = new URL('http://www.google.com/')

  it('rewrites quoted, unquoted and relative links to the local archive proxy', () => {
    expect(rewriteTarget('/search', page, 'archive', '2009-06-15')).toContain('/itm-browse/p/archive/2009-06-15/http/www.google.com/search')
    expect(rewriteTarget('http://images.google.com/imghp', page, 'archive', '2009-06-15')).toContain('images.google.com')
    const html = rewriteHtml(
      '<html><head></head><body><a href=/advanced_search?hl=en>Avançada</a><img src="/intl/en_ALL/images/logo.gif"><form action="/search"></form></body></html>',
      page,
      'archive',
      '2009-06-15',
    )
    expect(html).toContain('/itm-browse/p/archive/2009-06-15/http/www.google.com/advanced_search')
    expect(html).toContain('logo.gif')
    expect(html).toContain('/search')
    expect(html).toContain('/emulation/engines/ruffle/ruffle.js')
    expect(html).toContain('publicPath:"/emulation/engines/ruffle/"')
    expect(html).toContain("raw.indexOf('/emulation/')===0")
    const based = rewriteHtml(
      '<html><head><base href="/"></head><body>ok</body></html>',
      new URL('https://archive.org/details/softwarelibrary_flash'),
      'modern',
      '2009-06-17',
    )
    expect(based).toContain('var PAGE="https://archive.org/details/softwarelibrary_flash"')
    expect(based).toContain('<base href="/itm-browse/p/modern/2009-06-17/https/archive.org/">')
    expect(based).toContain("location.pathname.indexOf('/itm-browse/')!==0")
    expect(based).toContain('abs=new URL(raw, PAGE)')
    expect(based).toContain("hookProp(HTMLScriptElement.prototype,'src')")
    expect(based).toContain("Object.defineProperty(window,'top'")
    expect(based).toContain('HOST.postMessage({type:\'itm-browse\'')
    expect(based).toContain("if(!href || href.charAt(0)==='#') return;")
    expect(based).toContain('nestedSameOrigin')
    expect(based).toContain('navigator.sendBeacon')
    expect(based).toContain("MODE==='modern'")
  })

  it('keeps JavaScript URL constructors intact while rewriting CSS urls', () => {
    const html = rewriteHtml(
      '<html><head><style>body{background:url("/logo.png")}</style></head><body style="background:url(/bg.png)"><script>var next=new URL("/search", location.href)</script></body></html>',
      page,
      'modern',
      '2009-06-15',
    )
    expect(html).toContain('new URL("/search", location.href)')
    expect(html).not.toContain('new url(/itm-browse/')
    expect(html).toContain('/itm-browse/p/modern/2009-06-15/http/www.google.com/logo.png')
    expect(html).toContain('/itm-browse/p/modern/2009-06-15/http/www.google.com/bg.png')
  })

  it('decodes HTML entities in stylesheet addresses before proxying', () => {
    const wiki = new URL('https://pt.wikipedia.org/wiki/Internet')
    const next = rewriteTarget('/w/load.php?lang=pt&amp;modules=site.styles&amp;only=styles&amp;skin=vector-2022', wiki, 'modern', '2009-06-17')
    expect(next).toContain('modules=site.styles')
    expect(next).toContain('only=styles')
    expect(next).not.toContain('amp%3B')
    expect(next).not.toContain('amp;modules')
    const html = rewriteHtml(
      '<html><head><link rel="stylesheet" href="/w/load.php?lang=pt&amp;modules=site.styles&amp;only=styles"></head><body>Internet</body></html>',
      wiki,
      'modern',
      '2009-06-17',
    )
    expect(html).toContain('modules=site.styles')
    expect(html).not.toContain('amp%3Bmodules')
    expect(html).not.toContain('/emulation/engines/ruffle/ruffle.js')
  })

  it('drops content security policy tags that would block the local proxy', () => {
    const html = rewriteHtml(
      '<html><head><meta http-equiv="Content-Security-Policy" content="default-src \'none\'"></head><body>ok</body></html>',
      page,
      'modern',
      '2009-06-15',
    )
    expect(html).not.toContain('Content-Security-Policy')
    expect(html).toContain('ok')
  })

  it('replaces a missing archived login box with a local form', () => {
    const html = rewriteHtml(
      '<html><head></head><body><iframe src="https://www.google.com/accounts/ServiceLoginBox?service=orkut"></iframe></body></html>',
      new URL('http://www.orkut.com/Home.aspx'),
      'archive',
      '2009-06-16',
    )
    expect(html).toContain('itm-loginbox')
    expect(html).not.toContain('ServiceLoginBox')
  })

  it('unwraps Wayback replay links back to the original address', () => {
    const next = rewriteTarget('https://web.archive.org/web/20090615110703id_/http://www.google.com/intl/en/about.html', page, 'archive', '2009-06-15')
    expect(next).toContain('about.html')
    expect(next).not.toContain('web.archive.org')
  })

  it('accepts archived asset hosts that no longer resolve on the live internet', () => {
    expect(assertArchiveUrl('http://img1.orkut.com/img/b.gif').hostname).toBe('img1.orkut.com')
    expect(assertArchiveUrl('http://img4.orkut.com/css/gen/base058.css.int').pathname).toContain('base058.css.int')
  })

  it('rewrites module dependency paths to the local proxy', () => {
    const js = rewriteJs(
      'const deps=["offshoot_assets/details-page-router.js"]; import("./vendor-lit.js")',
      new URL('https://archive.org/offshoot_assets/main.js'),
      'modern',
      '2009-06-17',
    )
    expect(js).toContain('"itm-browse/p/modern/2009-06-17/https/archive.org/offshoot_assets/details-page-router.js"')
    expect(js).toContain('import("./vendor-lit.js")')
    expect(js).not.toContain('"/itm-browse/p/modern/2009-06-17/https/archive.org/offshoot_assets/details-page-router.js"')
    const rooted = rewriteJs(
      'import("/offshoot_assets/vendor-lit.js")',
      new URL('https://archive.org/offshoot_assets/main.js'),
      'modern',
      '2009-06-17',
    )
    expect(rooted).toContain('"/itm-browse/p/modern/2009-06-17/https/archive.org/offshoot_assets/vendor-lit.js"')
  })

  it('keeps the Google robot check on Google so the checkbox can load', () => {
    const sorry = new URL('https://www.google.com/sorry/index')
    const script = 'https://www.gstatic.com/recaptcha/releases/abc/recaptcha__pt_br.js'
    expect(isRecaptchaAsset(new URL(script))).toBe(true)
    expect(rewriteTarget(script, sorry, 'modern', '2009-06-17')).toBe(script)
    const html = rewriteHtml(
      `<html><head></head><body><script src="${script}" integrity="sha384-abc" crossorigin="anonymous"></script><div id="recaptcha"></div></body></html>`,
      sorry,
      'modern',
      '2009-06-17',
    )
    expect(html).toContain(script)
    expect(html).toContain('crossorigin="anonymous"')
    expect(html).toContain('integrity="sha384-abc"')
    expect(html).not.toContain('/itm-browse/p/modern/2009-06-17/https/www.gstatic.com/recaptcha')
    expect(html).toContain("pathname.indexOf('/recaptcha')!==-1")
    expect(html).toContain("replace(/=/g,'.')")
    expect(html).toContain("replace(/([?&]co=)[^&]*/")
    expect(html).toContain("/(anchor|bframe|fallback|webworker")
    expect(html).toContain('sweepFrames')
    expect(html).toContain('https://www.google.com')
    const anchor = rewriteTarget(
      'https://www.google.com/recaptcha/enterprise/anchor?k=abc&co=old',
      sorry,
      'modern',
      '2009-06-17',
    )
    expect(anchor).toContain('/itm-browse/p/modern/2009-06-17/https/www.google.com/recaptcha/enterprise/anchor')
    expect(anchor).toContain('co=aHR0cHM6Ly93d3cuZ29vZ2xlLmNvbTo0NDM.')
    expect(isRecaptchaFrame(new URL('https://www.google.com/recaptcha/enterprise/anchor?k=abc'))).toBe(true)
    expect(isRecaptchaFrame(new URL(script))).toBe(false)
    const headers: Record<string, string> = { referer: 'https://www.google.com/' }
    applyModernFetchMeta(headers, { headers: { 'sec-fetch-dest': 'script', 'sec-fetch-mode': 'no-cors', 'sec-fetch-site': 'cross-site' } } as IncomingMessage, new URL('https://www.gstatic.com/recaptcha/api.js'))
    expect(headers['sec-fetch-dest']).toBe('script')
    expect(headers['sec-fetch-mode']).toBe('no-cors')
    expect(headers['sec-fetch-site']).toBe('cross-site')
  })

  it('detects sites that refuse to open inside another frame', () => {
    expect(frameBlockedByHeaders({ 'x-frame-options': 'SAMEORIGIN' })).toBe(true)
    expect(frameBlockedByHeaders({ 'x-frame-options': 'DENY' })).toBe(true)
    expect(frameBlockedByHeaders({ 'content-security-policy': "frame-ancestors 'none'" })).toBe(true)
    expect(frameBlockedByHeaders({})).toBe(false)
  })

  it('marks proxied pages as cross-origin isolated so the desktop can embed them', () => {
    expect(BROWSE_ISOLATION_HEADERS['Cross-Origin-Embedder-Policy']).toBe('require-corp')
    expect(BROWSE_ISOLATION_HEADERS['Cross-Origin-Opener-Policy']).toBe('same-origin')
    expect(BROWSE_ISOLATION_HEADERS['Cross-Origin-Resource-Policy']).toBe('cross-origin')
  })

  it('falls back to sibling image hosts and earlier asset versions', () => {
    const css = assetCandidates('http://img4.orkut.com/css/gen/base058.css.int')
    expect(css[0]).toBe('http://img4.orkut.com/css/gen/base058.css.int')
    expect(css).toContain('http://img1.orkut.com/css/gen/base058.css.int')
    expect(css.indexOf('http://img4.orkut.com/css/gen/base051.css.int')).toBeGreaterThan(-1)
    expect(css.indexOf('http://img4.orkut.com/css/gen/base051.css.int')).toBeLessThan(css.indexOf('http://img1.orkut.com/css/gen/base051.css.int'))
    const image = assetCandidates('http://img2.orkut.com/img/castro/box_top_lh.png')
    expect(image).toContain('http://img1.orkut.com/img/castro/box_top_lh.png')
    expect(assetCandidates('http://img3.orkut.com/js/gen/common053.js')).toContain('http://img3.orkut.com/js/gen/common040.js')
  })
})
