/** "What does this print?" riddles for Santa's Coding Challenge. `answer` never leaves the server before grading. */
export const CODE_BANK: { q: string; options: [string, string, string, string]; answer: number }[] = [
  { q: "console.log(typeof null)", options: ['"null"', '"object"', '"undefined"', '"number"'], answer: 1 },
  { q: "console.log([1, 2, 3].map(n => n * 2).filter(n => n > 2).length)", options: ['1', '2', '3', '6'], answer: 1 },
  { q: "console.log(0.1 + 0.2 === 0.3)", options: ['true', 'false', 'undefined', 'TypeError'], answer: 1 },
  { q: "const gifts = ['🎁', '🧦'];\ngifts.push('🍪');\nconsole.log(gifts.length)", options: ['2', '3', '4', 'TypeError'], answer: 1 },
  { q: "console.log('ho'.repeat(3))", options: ['"ho ho ho"', '"hohoho"', '["ho","ho","ho"]', '"ho3"'], answer: 1 },
  { q: "console.log([..."+"'santa'].reverse().join(''))", options: ['"santa"', '"atnas"', '"SANTA"', 'TypeError'], answer: 1 },
  { q: "let x = 5;\nx += x++ + ++x;\nconsole.log(x)", options: ['15', '17', '16', '18'], answer: 1 },
  { q: "console.log(Boolean('false'))", options: ['true', 'false', 'undefined', 'NaN'], answer: 0 },
  { q: "console.log(1 + '2' + 3)", options: ['6', '"123"', '"15"', 'NaN'], answer: 1 },
  { q: "const elf = { name: 'Jingle' };\nconst { name: n = 'Elf' } = elf;\nconsole.log(n)", options: ['"Elf"', '"Jingle"', 'undefined', 'ReferenceError'], answer: 1 },
  { q: "console.log([3, 20, 100].sort())", options: ['[3, 20, 100]', '[100, 20, 3]', '[100, 3, 20]', '[20, 3, 100]'], answer: 2 },
  { q: "console.log(Math.max())", options: ['0', 'NaN', '-Infinity', 'Infinity'], answer: 2 },
  { q: "SELECT COUNT(*) FROM gifts WHERE wrapped = NULL;\n-- table has 3 rows with wrapped NULL", options: ['3', '0', 'NULL', 'Error'], answer: 1 },
  { q: "print(len('🎄'))  # Python 3", options: ['1', '2', '4', 'Error'], answer: 0 },
  { q: "console.log(new Array(3).fill('🎅').join('-'))", options: ['"🎅🎅🎅"', '"🎅-🎅-🎅"', '"-🎅-🎅-🎅"', '"3-🎅"'], answer: 1 },
  { q: "console.log(!!'' + !!'0')", options: ['0', '1', '"falsetrue"', '2'], answer: 1 },
];

export const CODE_LENGTH = 3;
