/**
 * Santa's Coding Challenge. Mostly JavaScript, Node.js and CSS, plus a little TypeScript, SQL, Git and HTML.
 * `answer` never leaves the server before grading. `ask` replaces "What's the output?" when that doesn't fit.
 * JavaScript / Node.js answers are checked by running every snippet: npm run verify:code --workspace server
 */
export interface CodeRiddle { lang: string; q: string; options: [string, string, string, string]; answer: number; ask?: string }

export const CODE_BANK: CodeRiddle[] = [
  // ——— JavaScript ———
  { lang: 'JavaScript', q: "console.log(typeof null)", options: ['"null"', '"object"', '"undefined"', '"number"'], answer: 1 },
  { lang: 'JavaScript', q: "console.log([1, 2, 3].map(n => n * 2).filter(n => n > 2).length)", options: ['1', '2', '3', '6'], answer: 1 },
  { lang: 'JavaScript', q: "console.log(0.1 + 0.2 === 0.3)", options: ['true', 'false', 'undefined', 'TypeError'], answer: 1 },
  { lang: 'JavaScript', q: "const gifts = ['🎁', '🧦'];\ngifts.push('🍪');\nconsole.log(gifts.length)", options: ['2', '3', '4', 'TypeError'], answer: 1 },
  { lang: 'JavaScript', q: "console.log('ho'.repeat(3))", options: ['"ho ho ho"', '"hohoho"', '["ho","ho","ho"]', '"ho3"'], answer: 1 },
  { lang: 'JavaScript', q: "console.log([...'santa'].reverse().join(''))", options: ['"santa"', '"atnas"', '"SANTA"', 'TypeError'], answer: 1 },
  { lang: 'JavaScript', q: "let x = 5;\nx += x++ + ++x;\nconsole.log(x)", options: ['15', '17', '16', '18'], answer: 1 },
  { lang: 'JavaScript', q: "console.log(Boolean('false'))", options: ['true', 'false', 'undefined', 'NaN'], answer: 0 },
  { lang: 'JavaScript', q: "console.log(1 + '2' + 3)", options: ['6', '"123"', '"15"', 'NaN'], answer: 1 },
  { lang: 'JavaScript', q: "const elf = { name: 'Jingle' };\nconst { name: n = 'Elf' } = elf;\nconsole.log(n)", options: ['"Elf"', '"Jingle"', 'undefined', 'ReferenceError'], answer: 1 },
  { lang: 'JavaScript', q: "console.log([3, 20, 100].sort())", options: ['[3, 20, 100]', '[100, 20, 3]', '[100, 3, 20]', '[20, 3, 100]'], answer: 1 },
  { lang: 'JavaScript', q: "console.log(Math.max())", options: ['0', 'NaN', '-Infinity', 'Infinity'], answer: 2 },
  { lang: 'JavaScript', q: "console.log(new Array(3).fill('🎅').join('-'))", options: ['"🎅🎅🎅"', '"🎅-🎅-🎅"', '"-🎅-🎅-🎅"', '"3-🎅"'], answer: 1 },
  { lang: 'JavaScript', q: "console.log(!!'' + !!'0')", options: ['0', '1', '"falsetrue"', '2'], answer: 1 },
  { lang: 'JavaScript', q: "console.log([10, 1, 2].sort((a, b) => a - b))", options: ['[1, 2, 10]', '[10, 1, 2]', '[1, 10, 2]', '[10, 2, 1]'], answer: 0 },
  { lang: 'JavaScript', q: "console.log(typeof NaN)", options: ['"NaN"', '"number"', '"undefined"', '"object"'], answer: 1 },
  { lang: 'JavaScript', q: "console.log([1, 2, 3].includes('2'))", options: ['true', 'false', '"2"', 'TypeError'], answer: 1 },
  { lang: 'JavaScript', q: "const a = [1, 2, 3];\nconst b = a;\nb.push(4);\nconsole.log(a.length)", options: ['3', '4', 'undefined', 'TypeError'], answer: 1 },
  { lang: 'JavaScript', q: "console.log('5' - 2, '5' + 2)", options: ['3 52', '52 3', '3 7', 'NaN 52'], answer: 0 },
  { lang: 'JavaScript', q: "for (var i = 0; i < 3; i++) {\n  setTimeout(() => console.log(i));\n}", options: ['0 1 2', '3 3 3', '2 2 2', 'undefined undefined undefined'], answer: 1 },
  { lang: 'JavaScript', q: "console.log(null ?? 'elf', 0 || 'elf', 0 ?? 'elf')", options: ['elf elf 0', 'elf elf elf', 'null elf 0', 'elf 0 0'], answer: 0 },
  { lang: 'JavaScript', q: "const s = new Set(['🎁', '🎁', '🧦']);\nconsole.log(s.size)", options: ['1', '2', '3', 'TypeError'], answer: 1 },
  { lang: 'JavaScript', q: "console.log([1, 2, 3].reduce((sum, n) => sum + n, 10))", options: ['6', '16', '10', '"10123"'], answer: 1 },
  { lang: 'JavaScript', q: "console.log(Array.from({ length: 3 }, (_, i) => i * 2))", options: ['[0, 2, 4]', '[2, 4, 6]', '[undefined, undefined, undefined]', '[0, 1, 2]'], answer: 0 },
  { lang: 'JavaScript', q: "const { a, ...rest } = { a: 1, b: 2, c: 3 };\nconsole.log(Object.keys(rest))", options: ["['b', 'c']", "['a', 'b', 'c']", '[2, 3]', '{ b: 2, c: 3 }'], answer: 0 },
  { lang: 'JavaScript', q: "console.log(parseInt('08.5px'))", options: ['8', '8.5', 'NaN', '0'], answer: 0 },
  { lang: 'JavaScript', q: "const word = 'hello';\nconsole.log([...word].filter((c, i, arr) => arr.indexOf(c) === i).join(''))", options: ['"hello"', '"helo"', '"hel"', '"heo"'], answer: 1 },
  { lang: 'JavaScript', q: "console.log('A');\nsetTimeout(() => console.log('B'), 0);\nPromise.resolve().then(() => console.log('C'));\nconsole.log('D');", options: ['A B C D', 'A D B C', 'A D C B', 'A C D B'], answer: 2 },
  { lang: 'JavaScript', q: "async function wrap() { return '🎁'; }\nconsole.log(typeof wrap())", options: ['"string"', '"object"', '"function"', '"promise"'], answer: 1 },
  { lang: 'JavaScript', q: "console.log([1, [2, [3, [4]]]].flat(2))", options: ['[1, 2, 3, 4]', '[1, 2, 3, [4]]', '[1, 2, [3, [4]]]', '[1, [2, [3, [4]]]]'], answer: 1 },
  { lang: 'JavaScript', q: "const o = { n: 1, get double() { return this.n * 2; } };\no.n = 5;\nconsole.log(o.double)", options: ['2', '10', 'undefined', 'NaN'], answer: 1 },
  { lang: 'JavaScript', q: "console.log(0 === -0, Object.is(0, -0))", options: ['true true', 'true false', 'false true', 'false false'], answer: 1 },
  { lang: 'JavaScript', q: "console.log(['a', 'b', 'c'].at(-1))", options: ['"a"', '"c"', 'undefined', 'TypeError'], answer: 1 },
  { lang: 'JavaScript', q: "console.log(typeof class Sleigh {})", options: ['"class"', '"object"', '"function"', '"undefined"'], answer: 2 },
  { lang: 'JavaScript', q: "console.log(JSON.stringify({ a: undefined, b: null, c: () => 1 }))", options: ['{"a":null,"b":null}', '{"b":null}', '{"a":undefined,"b":null}', '{}'], answer: 1 },
  { lang: 'JavaScript', q: "const fns = [];\nfor (let i = 0; i < 3; i++) fns.push(() => i);\nconsole.log(fns.map(f => f()))", options: ['[3, 3, 3]', '[0, 1, 2]', '[2, 2, 2]', '[undefined, undefined, undefined]'], answer: 1 },

  // ——— Node.js ———
  { lang: 'Node.js', q: "const path = require('node:path');\nconsole.log(path.extname('gifts.tar.gz'))", options: ['".tar.gz"', '".gz"', '"gz"', '"tar.gz"'], answer: 1 },
  { lang: 'Node.js', q: "console.log(Buffer.from('🎅').length)", options: ['1', '2', '4', '8'], answer: 2 },
  { lang: 'Node.js', q: "process.nextTick(() => console.log('tick'));\nPromise.resolve().then(() => console.log('promise'));\nsetImmediate(() => console.log('immediate'));\nconsole.log('sync');", options: ['sync tick promise immediate', 'sync promise tick immediate', 'tick sync promise immediate', 'sync immediate tick promise'], answer: 0 },
  { lang: 'Node.js', q: "const { EventEmitter } = require('node:events');\nconst bell = new EventEmitter();\nbell.once('ring', () => console.log('🔔'));\nbell.emit('ring');\nbell.emit('ring');\nconsole.log(bell.listenerCount('ring'));", options: ['🔔 🔔 0', '🔔 0', '🔔 1', '🔔 🔔 1'], answer: 1 },
  { lang: 'Node.js', q: "// on Linux / macOS\nconst path = require('node:path');\nconsole.log(path.join('/gifts', '../elves', 'list.txt'))", options: ['"/gifts/elves/list.txt"', '"/elves/list.txt"', '"/gifts/../elves/list.txt"', '"elves/list.txt"'], answer: 1 },
  { lang: 'Node.js', q: "// sleigh.js\nexports = { ready: true };\n\n// index.js\nconsole.log(require('./sleigh'));", options: ['{ ready: true }', '{}', 'undefined', 'Error'], answer: 1 },
  { lang: 'Node.js', q: "// a CommonJS file\nconsole.log(typeof require, typeof module.exports)", options: ['function object', 'undefined undefined', 'object object', 'function undefined'], answer: 0 },
  { lang: 'Node.js', q: "const fs = require('node:fs');\nfs.readFile(__filename, () => console.log('read'));\nconsole.log('done');", options: ['read done', 'done read', 'done', 'read'], answer: 1 },
  { lang: 'Node.js', q: "const url = new URL('https://loons.dev/gifts?id=7&id=9');\nconsole.log(url.searchParams.get('id'), url.searchParams.getAll('id').length)", options: ['7 2', '9 2', '7 1', '["7","9"] 2'], answer: 0 },
  { lang: 'Node.js', q: "const { promisify } = require('node:util');\nconst wait = promisify(setTimeout);\nwait(10).then(() => console.log('🦌'));\nconsole.log('🛷');", options: ['🦌 🛷', '🛷 🦌', '🛷', 'TypeError'], answer: 1 },

  // ——— CSS ———
  { lang: 'CSS', q: "#nav a { color: red; }\n.menu a.active { color: green; }\n\n/* <nav id=\"nav\" class=\"menu\">\n     <a class=\"active\">Gifts</a>\n   </nav> */", ask: 'What colour is the link?', options: ['red', 'green', 'black (default)', 'blue (link default)'], answer: 0 },
  { lang: 'CSS', q: ".box {\n  box-sizing: content-box;\n  width: 200px;\n  padding: 20px;\n  border: 5px solid gold;\n}", ask: 'How wide is the box on screen?', options: ['200px', '240px', '250px', '210px'], answer: 2 },
  { lang: 'CSS', q: ".box {\n  box-sizing: border-box;\n  width: 200px;\n  padding: 20px;\n}", ask: 'How wide is the content area inside the padding?', options: ['200px', '160px', '240px', '180px'], answer: 1 },
  { lang: 'CSS', q: ".a { margin-bottom: 30px; }\n.b { margin-top: 20px; }\n\n/* .a and .b are block siblings,\n   .b directly below .a */", ask: 'How big is the gap between them?', options: ['50px', '30px', '20px', '10px'], answer: 1 },
  { lang: 'CSS', q: ".x { visibility: hidden; }\n.y { display: none; }", ask: 'Which element still takes up space in the layout?', options: ['.x', '.y', 'Both', 'Neither'], answer: 0 },
  { lang: 'CSS', q: "html  { font-size: 20px; }\n.card { font-size: 10px; padding: 2rem; }", ask: 'What is the padding of .card?', options: ['20px', '40px', '4px', '32px'], answer: 1 },
  { lang: 'CSS', q: ".parent { font-size: 20px; }\n.child  { font-size: 0.5em; padding: 2em; }", ask: 'What is the padding of .child?', options: ['40px', '20px', '10px', '80px'], answer: 1 },
  { lang: 'CSS', q: ".row { display: flex; width: 300px; }\n.a   { flex: 1; }\n.b   { flex: 2; }\n\n/* .a and .b are empty, no gap */", ask: 'How wide is .b?', options: ['100px', '150px', '200px', '300px'], answer: 2 },
  { lang: 'CSS', q: "li:nth-child(2n + 1) { color: gold; }\n\n/* a list with 5 <li> items */", ask: 'Which items turn gold?', options: ['2 and 4', '1, 3 and 5', '1 and 2', 'All five'], answer: 1 },
  { lang: 'CSS', q: ".grid {\n  display: grid;\n  grid-template-columns: repeat(3, 1fr);\n}\n\n/* .grid has 7 children */", ask: 'How many rows are created?', options: ['2', '3', '7', '1'], answer: 1 },
  { lang: 'CSS', q: "p { color: blue !important; }\n\n/* <p style=\"color: red\">Ho ho ho</p> */", ask: 'What colour is the text?', options: ['red', 'blue', 'black', 'purple'], answer: 1 },
  { lang: 'CSS', q: ".child {\n  position: absolute;\n  top: 0;\n}\n\n/* No ancestor of .child is positioned */", ask: 'What is .child positioned relative to?', options: ['Its parent element', 'The initial containing block (the page)', 'Its previous sibling', 'It stays in normal flow'], answer: 1 },

  // ——— TypeScript ———
  { lang: 'TypeScript', q: "type Elf = { name: string; age?: number };\nconst e: Elf = { name: 'Jingle' };\nconsole.log(e.age ?? 'unknown');", options: ['undefined', 'unknown', '0', 'Compile error'], answer: 1 },
  { lang: 'TypeScript', q: "const gifts = ['🎁', '🧦'] as const;\ntype Gift = typeof gifts[number];", ask: 'What is the type Gift?', options: ['string', "'🎁' | '🧦'", 'string[]', 'readonly string[]'], answer: 1 },

  // ——— SQL ———
  { lang: 'SQL', q: "SELECT COUNT(*) FROM gifts WHERE wrapped = NULL;\n-- the table has 3 rows where wrapped IS NULL", options: ['3', '0', 'NULL', 'Error'], answer: 1 },
  { lang: 'SQL', q: "SELECT 10 / 4;  -- PostgreSQL", options: ['2.5', '2', '3', 'Error'], answer: 1 },

  // ——— Python ———
  { lang: 'Python', q: "print(len('🎄'))  # Python 3", options: ['1', '2', '4', 'Error'], answer: 0 },

  // ——— Git ———
  { lang: 'Git', q: "$ git log --oneline\nc3 (HEAD) Add sleigh lights\nc2 Add reindeer\nc1 Initial commit\n\n$ git reset --soft HEAD~1", ask: 'Where are the changes from c3 now?', options: ['Deleted for good', 'Staged, ready to commit', 'Unstaged in the working tree', 'In the stash'], answer: 1 },

  // ——— HTML ———
  { lang: 'HTML', q: "<form action=\"/wishlist\">\n  <input name=\"gift\" />\n  <button>Wrap it</button>\n</form>", ask: 'What happens when you click the button?', options: ['Nothing', 'The form is submitted', 'The form is reset', 'A console error'], answer: 1 },
];

/** Riddles in today's round. */
export const CODE_LENGTH = 5;
