#!/usr/bin/env node
// Prints the pages AFDocs should score, on one line with commas between them, for its --urls flag:
// every page that llms.txt or the sitemap lists. AFDocs left to itself counts every llms.txt link
// as a page, so the API's JSON files, which can never pass a page check, would pull the score down.
// llms.txt itself is still scored in full, and AFDocs' own coverage check compares the two lists.
//
//   node checks/afdocs-pages.mjs                              read docs.pincast.fm
//   node checks/afdocs-pages.mjs llms.txt sitemap.xml         read two files
import { readFileSync } from 'node:fs'

const SITE = (process.env.DOCS_SITE || 'https://docs.pincast.fm').replace(/\/$/, '')
const files = process.argv.slice(2)
const stop = (why) => { console.error(`afdocs-pages: ${why}`); process.exit(2) }

async function read(name, file) {
  if (file) return readFileSync(file, 'utf8')
  const res = await fetch(`${SITE}/${name}`, { headers: { 'user-agent': 'pincast-docs-checks' } }).catch((e) => stop(`${name}: ${e.message}`))
  if (!res.ok) stop(`${name} answered ${res.status}`)
  return res.text()
}

// A page's address without .md, or null for a file (openapi.json) and for another site's page.
function page(link) {
  let url
  try { url = new URL(link, `${SITE}/`) } catch { return null }
  if (url.origin !== new URL(SITE).origin) return null
  const path = url.pathname.replace(/\.mdx?$/, '')
  if (/\.[a-z0-9]*[a-z][a-z0-9]*$/i.test(path)) return null
  return url.origin + path
}

const index = await read('llms.txt', files[0])
const sitemap = await read('sitemap.xml', files[1])
const listed = [...index.matchAll(/\]\(([^)\s]+)\)/g)].map((m) => page(m[1])).filter(Boolean)
const mapped = [...sitemap.matchAll(/<loc>\s*(.*?)\s*<\/loc>/g)].map((m) => page(m[1])).filter(Boolean)
if (!listed.length) stop('llms.txt lists no pages')
if (!mapped.length) stop('the sitemap lists no pages')
const pages = [...new Set([...listed, ...mapped])].sort()
console.error(`afdocs-pages: ${pages.length} pages`)
console.log(pages.join(','))
