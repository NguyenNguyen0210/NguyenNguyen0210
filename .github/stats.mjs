// Run from the repository root with Node 22+ and an authenticated GitHub CLI.
import { execFileSync } from 'node:child_process'
import { writeFileSync } from 'node:fs'

const user = 'NguyenNguyen0210'
const now = new Date()
const api = (...args) => JSON.parse(execFileSync('gh', ['api', ...args], {
  encoding: 'utf8', maxBuffer: 16 * 1024 * 1024
}))

function pullRequests(filter = '') {
  const query = encodeURIComponent(`author:${user} is:public is:pr ${filter}`.trim())
  const result = api(`search/issues?q=${query}&per_page=1`)
  if (result.incomplete_results || !Number.isInteger(result.total_count)) throw Error('Incomplete PR count')
  return result.total_count
}

const repos = api(`users/${user}/repos?per_page=100&type=owner`, '--paginate', '--slurp')
  .flat().filter(repo => !repo.fork && !repo.private)
const opened = pullRequests()
const merged = pullRequests('is:merged')
const months = Array.from({length: 6}, (_, i) => {
  const year = now.getUTCFullYear(), month = now.getUTCMonth() + i - 5
  const start = new Date(Date.UTC(year, month, 1))
  const end = new Date(Date.UTC(year, month + 1, 0))
  const iso = date => date.toISOString().slice(0, 10)
  return [start.toLocaleString('en', {month:'short', timeZone:'UTC'}), pullRequests(`created:${iso(start)}..${iso(end)}`)]
})

const counts = new Map()
for (const {language, name} of repos) {
  if (language && name !== user) counts.set(language, (counts.get(language) || 0) + 1)
}
const languages = [...counts].sort(([a,x],[b,y]) => y - x || a.localeCompare(b, 'en'))
const total = languages.reduce((sum, [, n]) => sum + n, 0)
if (!total || !opened || merged > opened) throw Error('Missing or inconsistent GitHub data')
if (languages.length > 6) languages.push(['Other', languages.splice(5).reduce((sum, [, n]) => sum + n, 0)])

const white = '#f5f9ff', muted = '#bfd1e4', mint = '#77ecdc', orange = '#ffb47d'
const colors = ['#ff996f', '#be9dff', '#61e0d5', '#f48aba', '#ffda72', '#63b9ff']
const escape = s => String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;')
const text = (x,y,value,size=13,color=muted,anchor='start',weight=400) =>
  `<text x="${x}" y="${y}" font-size="${size}" fill="${color}" text-anchor="${anchor}" font-weight="${weight}">${escape(value)}</text>`
const monthLabel = now.toLocaleString('en', {month:'short', year:'numeric', timeZone:'UTC'})

function card(file, title, body) {
  writeFileSync('assets/'+file+'.svg', `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 230" width="400" height="230" font-family="Arial, Helvetica, sans-serif">
<title>${title}</title>
<defs><linearGradient id="sea" x2="1" y2="1"><stop stop-color="#101e3e"/><stop offset="1" stop-color="#0a3552"/></linearGradient></defs>
<rect width="400" height="230" rx="16" fill="url(#sea)"/>
${text(22,33,title,19,white,'start',700)}
${text(378,32,monthLabel,12,muted,'end')}
${body.join('\n')}
</svg>\n`)
}

const stats = []
for (const [x, value, label] of [[22,repos.length,'Public repos'],[148,opened,'PRs opened'],[274,merged,'PRs merged']]) {
  stats.push(text(x,72,value,26,mint,'start',700), text(x,91,label))
}
stats.push('<path d="M22 106H378" stroke="#33516b"/>', text(22,127,'Pull requests opened per month',13,white))
const peak = Math.max(1,...months.map(([,n])=>n))
months.forEach(([month,n],i) => {
  const x = 49 + i*60, height = n ? Math.max(3, Math.round(47*n/peak)) : 0
  stats.push(`<rect x="${x-17}" y="${194-height}" width="34" height="${height}" rx="3" fill="${i===5?orange:mint}"/>`,
    text(x,188-height,n,12,white,'middle',600), text(x,214,month,12,muted,'middle'))
})
card('stats', 'GitHub Stats', stats)

const chart = [text(22,56,'Public repositories by primary language'), text(98,141,total,28,white,'middle',700), text(98,160,'repos',13,muted,'middle')]
const circumference = 2 * Math.PI * 56
let offset = 0
languages.forEach(([name, n], i) => {
  const length = circumference*n/total, y=88+24*i
  chart.push(`<circle cx="98" cy="138" r="56" fill="none" stroke="${colors[i]}" stroke-width="18" stroke-dasharray="${Math.max(.1,length-2)} ${circumference}" stroke-dashoffset="-${offset}" transform="rotate(-90 98 138)"/>`,
    `<circle cx="202" cy="${y-5}" r="5" fill="${colors[i]}"/>`, text(217,y,name,14,white), text(374,y,n,14,white,'end',700))
  offset += length
})
card('languages', 'Top Languages', chart)
