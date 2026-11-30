import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'

const css = readFileSync(new URL('./index.css', import.meta.url), 'utf8')

function darkBlocks() {
  return [...css.matchAll(/\/\* dark-theme:start \*\/([\s\S]*?)\/\* dark-theme:end \*\//g)].map((m) =>
    m[1]
      .split('\n')
      .map((line) => line.trim())
      .filter(Boolean)
      .join('\n'),
  )
}

function varNames(block) {
  return new Set([...block.matchAll(/(--[\w-]+)\s*:/g)].map((m) => m[1]))
}

describe('dark theme tokens', () => {
  it('keeps the data-theme="dark" and prefers-color-scheme blocks identical', () => {
    const blocks = darkBlocks()
    expect(blocks).toHaveLength(2)
    expect(blocks[0]).toBe(blocks[1])
  })

  it('overrides every color token from the light theme', () => {
    const light = css.match(/:root,\s*\[data-theme="light"\]\s*\{([\s\S]*?)\n\}/)[1]
    const dark = varNames(darkBlocks()[0])
    const missing = [...varNames(light)].filter((name) => !dark.has(name))
    expect(missing).toEqual([])
  })
})
