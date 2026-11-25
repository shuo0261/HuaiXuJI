/**
 * 零依赖轻量代码语法着色器（MarkDown.vue 与单元测试共用）。
 * 单遍正则词法扫描，仅输出标准 .hljs-* 类名（复用 custom.css 暖色纸纹代码配色），
 * 绝不改变代码原文字符（code.textContent 与源码完全一致，保障复制按钮准确无误）。
 */

function escapeHtml(text) {
  return String(text ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;')
}

/** 归一化常见语言标识到内置词法族；空语言或纯文本返回 plain，避免目录树等纯文本被误着色。 */
export function normalizeCodeLang(lang) {
  const key = String(lang || '').trim().toLowerCase()
  if (!key || ['text', 'txt', 'plaintext', 'plain', 'none'].includes(key)) return 'plain'
  if (['js', 'javascript', 'mjs', 'cjs', 'ts', 'typescript', 'jsx', 'tsx'].includes(key)) return 'js'
  if (['bash', 'sh', 'shell', 'zsh', 'powershell', 'ps1', 'cmd', 'bat'].includes(key)) return 'shell'
  if (['yaml', 'yml'].includes(key)) return 'yaml'
  if (['json', 'jsonc'].includes(key)) return 'json'
  if (['nginx', 'conf', 'ini', 'toml', 'dockerfile', 'docker'].includes(key)) return 'config'
  if (['html', 'xml', 'vue', 'svg'].includes(key)) return 'markup'
  if (['css', 'scss', 'less'].includes(key)) return 'css'
  if (['sql'].includes(key)) return 'sql'
  if (['md', 'markdown'].includes(key)) return 'markdown'
  return 'generic'
}

function wrapToken(cls, raw) {
  return `<span class="hljs-${cls}">${escapeHtml(raw)}</span>`
}

/** 使用单遍合并正则扫描：按优先级匹配最先出现的词法单元，避免对已生成的 span 标签二次着色。 */
function tokenize(code, rules) {
  const combined = new RegExp(rules.map((r) => `(${r.pattern.source})`).join('|'), 'gm')
  let result = ''
  let lastIndex = 0
  let match

  while ((match = combined.exec(code)) !== null) {
    if (match.index > lastIndex) {
      result += escapeHtml(code.slice(lastIndex, match.index))
    }
    const raw = match[0]
    let handled = false
    for (let i = 0; i < rules.length; i++) {
      if (match[i + 1] !== undefined) {
        const rule = rules[i]
        result += rule.render ? rule.render(raw) : wrapToken(rule.cls, raw)
        handled = true
        break
      }
    }
    if (!handled) result += escapeHtml(raw)
    lastIndex = combined.lastIndex
    if (raw.length === 0) combined.lastIndex++
  }

  if (lastIndex < code.length) result += escapeHtml(code.slice(lastIndex))
  return result
}

const RULES_BY_FAMILY = {
  js: [
    { cls: 'comment', pattern: /\/\*[\s\S]*?\*\/|\/\/[^\n]*/ },
    { cls: 'string', pattern: /`(?:\\[\s\S]|[^`\\])*`|"(?:\\.|[^"\\\n])*"|'(?:\\.|[^'\\\n])*'/ },
    { cls: 'keyword', pattern: /\b(?:async|await|break|case|catch|class|const|continue|default|delete|else|export|extends|finally|for|from|function|if|import|in|instanceof|let|new|of|return|static|switch|throw|try|typeof|var|void|while|yield)\b/ },
    { cls: 'literal', pattern: /\b(?:true|false|null|undefined|NaN|Infinity)\b/ },
    { cls: 'number', pattern: /\b(?:0x[\da-fA-F]+|\d+(?:\.\d+)?)\b/ },
  ],
  shell: [
    { cls: 'comment', pattern: /#[^\n]*/ },
    { cls: 'string', pattern: /"(?:\\.|[^"\\])*"|'[^']*'/ },
    { cls: 'variable', pattern: /\$\{[^}]+\}|\$[A-Za-z_][\w]*/ },
    { cls: 'keyword', pattern: /\b(?:sudo|apt|apt-get|npm|npx|node|git|docker|docker-compose|systemctl|nginx|certbot|curl|chmod|chown|mkdir|cd|ls|cp|mv|rm|cat|echo|export|if|then|else|fi|for|do|done|service|ufw|tar|unzip)\b/ },
    { cls: 'attribute', pattern: /(?:^|(?<=\s))--?[A-Za-z0-9][\w-]*/ },
    { cls: 'number', pattern: /\b\d+(?:\.\d+)?\b/ },
  ],
  yaml: [
    { cls: 'comment', pattern: /#[^\n]*/ },
    { cls: 'string', pattern: /"(?:\\.|[^"\\\n])*"|'(?:''|[^'\n])*'/ },
    {
      cls: 'attr',
      pattern: /^[\t ]*[\w.-]+(?=\s*:)/,
      render: (raw) => {
        const leading = raw.match(/^[\t ]*/)[0]
        return `${escapeHtml(leading)}${wrapToken('attr', raw.slice(leading.length))}`
      },
    },
    { cls: 'literal', pattern: /\b(?:true|false|null|yes|no)\b/ },
    { cls: 'number', pattern: /\b\d{4}-\d{2}-\d{2}\b|\b\d+(?:\.\d+)?\b/ },
  ],
  json: [
    {
      cls: 'attr',
      pattern: /"(?:\\.|[^"\\\n])*"(?=\s*:)/,
    },
    { cls: 'string', pattern: /"(?:\\.|[^"\\\n])*"/ },
    { cls: 'literal', pattern: /\b(?:true|false|null)\b/ },
    { cls: 'number', pattern: /-?\b\d+(?:\.\d+)?(?:[eE][+-]?\d+)?\b/ },
  ],
  config: [
    { cls: 'comment', pattern: /#[^\n]*/ },
    { cls: 'string', pattern: /"(?:\\.|[^"\\\n])*"|'[^'\n]*'/ },
    { cls: 'variable', pattern: /\$[A-Za-z_][\w]*/ },
    { cls: 'keyword', pattern: /\b(?:server|location|listen|server_name|root|index|try_files|error_page|proxy_pass|proxy_set_header|ssl_certificate|ssl_certificate_key|add_header|gzip|include|upstream|FROM|RUN|COPY|WORKDIR|EXPOSE|CMD|ENTRYPOINT|ENV|ARG)\b/ },
    { cls: 'literal', pattern: /\b(?:on|off|true|false)\b/ },
    { cls: 'number', pattern: /\b\d+(?:[kKmMgGsShHdD]|px|%)?\b/ },
  ],
  markup: [
    { cls: 'comment', pattern: /<!--[\s\S]*?-->/ },
    { cls: 'string', pattern: /"(?:\\.|[^"\\])*"|'[^']*'/ },
    {
      cls: 'tag',
      pattern: /<\/?[A-Za-z][\w:-]*/,
      render: (raw) => {
        const prefix = raw.startsWith('</') ? '&lt;/' : '&lt;'
        const name = raw.replace(/^<\/?/, '')
        return `${prefix}${wrapToken('name', name)}`
      },
    },
    { cls: 'attr', pattern: /\b[A-Za-z:@_-][\w:.-]*(?=\s*=)/ },
  ],
  css: [
    { cls: 'comment', pattern: /\/\*[\s\S]*?\*\// },
    { cls: 'string', pattern: /"(?:\\.|[^"\\\n])*"|'[^'\n]*'/ },
    { cls: 'keyword', pattern: /@[A-Za-z-]+/ },
    { cls: 'variable', pattern: /--[A-Za-z0-9_-]+/ },
    { cls: 'attribute', pattern: /\b[a-z-]+(?=\s*:)/ },
    { cls: 'number', pattern: /#[0-9a-fA-F]{3,8}\b|\b\d+(?:\.\d+)?(?:px|rem|em|vh|dvh|vw|%|ms|s|deg)?\b/ },
  ],
  sql: [
    { cls: 'comment', pattern: /--[^\n]*|\/\*[\s\S]*?\*\// },
    { cls: 'string', pattern: /'(?:''|[^'])*'|"(?:\\.|[^"\\])*"/ },
    { cls: 'keyword', pattern: /\b(?:SELECT|FROM|WHERE|INSERT|INTO|VALUES|UPDATE|SET|DELETE|CREATE|DATABASE|TABLE|USER|GRANT|ALL|PRIVILEGES|ON|TO|IDENTIFIED|BY|FLUSH|ALTER|DROP|IF|NOT|EXISTS|CHARACTER|COLLATE|DEFAULT|PRIMARY|KEY|AND|OR|ORDER|LIMIT)\b/i },
    { cls: 'number', pattern: /\b\d+(?:\.\d+)?\b/ },
  ],
  markdown: [
    { cls: 'section', pattern: /^#{1,6}[ \t]+[^\n]+/ },
    { cls: 'code', pattern: /`[^`\n]+`/ },
    { cls: 'string', pattern: /!\[[^\]]*\]\([^)]+\)|\[[^\]]+\]\([^)]+\)/ },
    { cls: 'bullet', pattern: /^[\t ]*(?:[-*+]|\d+\.)(?=[ \t])/ },
  ],
  generic: [
    { cls: 'comment', pattern: /\/\*[\s\S]*?\*\/|\/\/[^\n]*|#[^\n]*/ },
    { cls: 'string', pattern: /"(?:\\.|[^"\\\n])*"|'(?:\\.|[^'\\\n])*'/ },
    { cls: 'literal', pattern: /\b(?:true|false|null|none|on|off)\b/i },
    { cls: 'number', pattern: /\b\d+(?:\.\d+)?\b/ },
  ],
}

/** 对代码块源码执行轻量语法高亮，返回可直接填入 <code> 的安全 HTML。 */
export function highlightCode(code, lang = '') {
  const source = String(code ?? '')
  const family = normalizeCodeLang(lang)
  if (family === 'plain') return escapeHtml(source)
  return tokenize(source, RULES_BY_FAMILY[family] || RULES_BY_FAMILY.generic)
}
