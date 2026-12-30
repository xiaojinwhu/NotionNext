// Run from the repository root with Node 20 or newer.
const assert = require('node:assert/strict')
global.marked = require('../public/tools/assets/marked.js')
const { measure, duration, plainText } = require('../public/tools/assets/text-kit.js')

assert.deepEqual(measure('Hello, world!\n\nA second.'), {
  Words: 4, Characters: 24, 'Characters without spaces': 20, Sentences: 2, Paragraphs: 2,
  'Words per paragraph': 2
})
assert.equal(measure('  \n\n ').Paragraphs, 0)
assert.equal(measure('a\nb\n \nc').Paragraphs, 2)
assert.equal(measure('  ')['Words per paragraph'], '—')
assert.equal(measure('one\ntwo\n\nthree')['Words per paragraph'], 1.5)
const essay = [100, 150, 150, 150, 150, 100].map(n => 'word '.repeat(n)).join('\n\n')
assert.equal(measure(essay)['Words per paragraph'], 133.3)
assert.equal(measure('👩🏽‍💻 e\u0301').Characters, 3)
assert.equal(measure("Don't stop.").Words, 2)
assert.equal(duration(24, 200), '8 sec')
assert.equal(duration(200, 200), '1 min')
assert.equal(duration(201, 200), '1 min 1 sec')

assert.equal(plainText(''), '')
assert.equal(plainText('# An **example**\n\n> A &amp; B &#x1f600;'), 'An example\n\nA & B 😀')
assert.equal(plainText('3. Third\n   - Inner\n4. Fourth'), '3. Third\n  • Inner\n4. Fourth')
assert.equal(plainText('- [x] A\n- [ ] B'), '☑ A\n☐ B')
assert.equal(plainText('![Cat](cat.jpg) [Example][ref]\n\n[ref]: https://example.org/'), 'Cat Example')
assert.equal(plainText('[Example][ref]\n\n[ref]: https://example.org/', true), 'Example (https://example.org/)')
assert.equal(plainText('| A | B |\n| --- | --- |\n| 01 | **2** |'), 'A\tB\n01\t2')
assert.equal(plainText('~~~\n  **keep** &amp;\n~~~'), '  **keep** &amp;')
assert.equal(plainText('A <b>book</b><br>cover<img src="https://example.org/a.jpg">'), 'A book\ncover')
console.log('Text statistics and Markdown conversion checks passed.')
