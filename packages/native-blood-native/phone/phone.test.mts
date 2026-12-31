// Runs in blood-native's checkout, where `tools on-phone` puts it: taps an app with the picker in it.
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { after, test } from 'node:test'
import { openExample, wait } from './open.mts'

const root = process.env.VEINTAP_APP!
const copies: string[] = []
Object.assign(globalThis, { expo: { modules: { ExpoClipboard: { setStringAsync: (text: string) => copies.push(text) } } } })
const app = await openExample(root)
const lines = readFileSync(join(root, 'src/main.blood'), 'utf8').split('\n')
const placeOf = (call: string) => { const at = lines.findIndex((line) => line.includes(call)); return `src/main.blood:${at + 1}:${lines[at].indexOf(call) + 1}` }

let taps = 0
const tapApp = async () => { await app.tap('Tap'); taps += 1; assert.ok(app.says(String(taps)), app.texts().join(' | ')) }

// `app.tap` touches the box around a text.
const touchText = async (text: string) => {
  const node = app.node((each) => each.view === 'Paragraph' && each.children.some((child) => child.props.text === text))!
  app.fabric.touch(node, 'topTouchStart')
  app.fabric.touch(node, 'topTouchEnd')
  await wait(20)
}

after(() => setTimeout(() => process.exit(), 300))

test('the app works with the picker in it', async () => {
  await tapApp()
  assert.deepEqual(copies, [])
})

for (const [text, call] of [['Tap', 'v.button("tap"'], ['Your app, in Blood', 'v.text("title"']]) {
  test(`a touch on "${text}" copies its line, and the app doesn't get it`, async () => {
    copies.length = 0
    await app.tap('Veintap')
    await touchText(text)
    assert.equal(copies.length, 1)
    assert.ok(copies[0].split('\n')[0].includes(placeOf(call)), `${copies[0]}\nshould be at ${placeOf(call)}`)
    assert.ok(app.says(String(taps)), app.texts().join(' | '))
    await tapApp()
    await tapApp()
  })
}
