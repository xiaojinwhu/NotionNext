// Run from the project root with node scripts/check-data-kit.cjs.
const assert = require('node:assert/strict')
const convert = require('../public/tools/assets/data-kit.js')
const csv = (object, opts) => convert(JSON.stringify(object), true, opts)
const records = (input, opts) => JSON.parse(convert(input, false, opts).text)

const orders = [
  { order: '0017', customer: { city: 'Portland, OR' }, items: ['mug', 'tea'] },
  { order: '0018', customer: { city: 'Boston, MA' }, items: ['coffee'], ref: null }
]
const exported = csv(orders)
assert.equal(exported.fields, 4)
assert.equal(exported.count, 2)
assert.equal(exported.text.split('\r\n')[0], 'order,customer.city,items,ref')
assert.deepEqual(records(exported.text)[0], {
  order: '0017', 'customer.city': 'Portland, OR', items: '["mug","tea"]', ref: ''
})
assert.equal(records(csv(orders, { flatten: false }).text)[0].customer, '{"city":"Portland, OR"}')
assert.throws(() => csv({ 'a.b': 1, a: { b: 2 } }), /dot/)
assert.throws(() => csv([{ a: 1 }, false]), /Record 2/)
assert.throws(() => convert('{"id":9007199254740993}', true), /double quotes/)
assert.throws(() => convert('{"a":1e3000}', true), /double quotes/)
assert.throws(() => csv({ key: '\0' }), /null characters/)
assert.throws(() => csv([]), /named field/)

assert.deepEqual(records('\uFEFFa,b,c\r\n"one","a\r\nb","Sam ""S"" Lee"\r\n\r\nx,,\r\n'), [
  { a: 'one', b: 'a\r\nb', c: 'Sam "S" Lee' }, { a: 'x', b: '', c: '' }
])
assert.deepEqual(records('007;false', { header: false, delimiter: ';', pretty: false }), [
  { column_1: '007', column_2: 'false' }
])
assert.deepEqual(records('one\n""\n'), [{ one: '' }])
assert.equal(records('__proto__,constructor\na,b')[0].__proto__, 'a')
assert.throws(() => records('x,x\na,b'), /unique/)
assert.throws(() => records('x,\na,b'), /Name each/)
assert.throws(() => records('x,y\n"a\nb",3\n4'), /Line 4/)
assert.throws(() => records('x,y\n"unclosed,3'), /line 2/)
assert.throws(() => records('x\na"b'), /Unexpected/)
assert.throws(() => records('x\n"a"b'), /after a closing/)
assert.throws(() => records('x,y'), /data row/)

const cells = ['=2+2', '+1', '-3', '@SUM', ' \t=hi', '\nhi', '＝2']
for (const text of cells) {
  const result = csv({ [text]: text, balance: -2 })
  assert.equal(result.protectedCount, 2)
  assert.deepEqual(records(result.text), [{ ["'" + text]: "'" + text, balance: '-2' }])
}
assert.throws(() => csv({ '=x': 1, "'=x": 2 }), /identical/)
for (const delimiter of [',', ';', '\t']) {
  for (const pretty of [true, false]) {
    const data = [...cells, '', '😀', 'a,b;c\t', '""\n', ' a ', 'one\rtwo', '007', '👩🏽‍💻'].map(value => ({ value }))
    const table = csv(data, { delimiter, protect: false })
    assert.deepEqual(records(table.text, { delimiter, pretty }), data)
  }
}
assert.throws(() => records('a\n' + '字'.repeat(334000)), /1 MB/)
assert.throws(() => records('x\n' + '1\n'.repeat(20001)), /20,000/)
assert.throws(() => records(','.repeat(501)), /500 columns/)
assert.throws(() => records('a,'.repeat(100).concat('a\n').repeat(2000), { header: false }), /200,000 cells/)
assert.throws(() => records('x'.repeat(10000) + '\n' + '1\n'.repeat(500)), /too large/)
console.log('Data converters passed round trips, quoting, headers, nesting, formula protection and limits.')
