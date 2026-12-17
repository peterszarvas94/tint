import { defineConfig } from 'astro/config'
import { satteri } from '@astrojs/markdown-satteri'
import { base, docsLinks } from '@peterszarvas94/docs/paths'
import starlight from '@astrojs/starlight'
import docs from '@peterszarvas94/docs'
import { copyFileSync, mkdirSync } from 'node:fs'
import { hostname } from 'node:os'
import { dirname, resolve } from 'node:path'

// Keep the standalone sample and bundle downloads on the same files as npm.
const assets = new Map([
  ['src/vendor/markdown-actions/LICENSE', 'licenses/markdown-actions.txt'],
  ['site/LICENSE-vanilia', 'licenses/vanilia.txt'],
  ['site/vendor/LICENSE-datastar', 'licenses/datastar.txt'],
  ['docs/node_modules/@peterszarvas94/docs/src/fonts/OFL.txt', 'licenses/openmono.txt'],
  ['tint-editor.js'], ['tint-editor.iife.js'], ['site/tint.svg'], ['site/tint.css'],
  ['site/site.js'], ['site/demo.js'], ['site/demos.js'], ['site/uploads.js'], ['site/vendor/datastar.js'],
].map(([source, destination = source]) => [resolve('..', source), resolve('public', destination)]))
for (const [source, destination] of assets) {
  mkdirSync(dirname(destination), { recursive: true })
  copyFileSync(source, destination)
}

// Go checks Origin against Host on HTTP requests without Sec-Fetch-Site.
const api = { target: `http://127.0.0.1:${process.env.API_PORT || 4342}`, changeOrigin: false }

export default defineConfig({
  site: process.env.DOCS_SITE || (base ? 'https://hypernova.studio' : 'https://tint.peterszarvas.hu'),
  base: base || '/',
  markdown: { processor: satteri({ mdastPlugins: [docsLinks] }) },
  devToolbar: { enabled: false },
  integrations: [
    starlight({
      title: 'Tint',
      logo: { src: './public/site/tint.svg', alt: '' },
      favicon: '/site/tint.svg',
      social: [{ icon: 'github', label: 'GitHub', href: 'https://github.com/peterszarvas94/tint' }],
      plugins: [docs()],
      components: {
        SiteTitle: '@peterszarvas94/docs/StudioTitle.astro',
        Hero: './src/components/EditorHero.astro',
      },
      customCss: ['./src/brand.css'],
      head: [{ tag: 'script', attrs: { src: `${base}/site/site.js`, defer: true } }],
      sidebar: [
        { label: 'Guide', items: [{ autogenerate: { directory: 'docs' } }] },
        { label: 'Reference', items: [{ autogenerate: { directory: 'reference' } }] },
        { label: 'Examples', items: [
          { autogenerate: { directory: 'examples' } },
          { label: 'Framework demos', items: [{ autogenerate: { directory: 'demos' } }] },
        ] },
      ],
    }),
  ],
  server: {
    host: '::',
    allowedHosts: [process.env.DOCS_HOST || hostname()],
  },
  vite: {
    plugins: [{
      name: 'tint-assets',
      configureServer({ watcher }) {
        watcher.add([...assets.keys()])
        watcher.on('change', (source) => {
          if (assets.has(source)) copyFileSync(source, assets.get(source))
        })
      },
    }],
    server: {
      strictPort: true,
      proxy: {
        '/api/': api,
        '/uploads/': api,
        '^/(healthz|docs|reference|examples|demos|docs/values|examples/(script-tag|datastar|htmx|alpine))/?(\\?|$)': api,
      },
    },
  },
})
