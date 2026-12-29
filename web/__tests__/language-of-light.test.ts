import { readFileSync, statSync } from 'node:fs'
import { join } from 'node:path'
import { runInNewContext } from 'node:vm'
import { describe, expect, it } from 'vitest'

const root = join(process.cwd(), 'public', 'language-of-light')
const read = (name: string) => readFileSync(join(root, name), 'utf8')
type Cue = { kind: string; text: string; duration: number; intensity: number }
type Line = { start: number; end: number; take?: { id: number } }

// Load the same standalone scripts the browser uses, without starting the canvas or audio.
const { presets, cuePlan } = runInNewContext(
  ['score.js', 'takes.js', 'player.js'].map(read).join('\n') + '\n;({ presets, cuePlan })',
) as { presets: Record<string, Cue[]>; cuePlan: (cue: Cue) => Line[] }

describe('Language of Light', () => {
  it('preserves the duration and continuous caption timing of every score', () => {
    expect(Object.keys(presets)).toEqual(['120', '180', '300', '600', '900'])
    for (const [length, score] of Object.entries(presets)) {
      expect(score.reduce((sum, cue) => sum + cue.duration, 0)).toBe(Number(length))
      for (const cue of score) {
        const lines = cuePlan(cue)
        if (['sound', 'still'].includes(cue.kind)) {
          expect(lines).toEqual([])
          continue
        }
        let boundary = 0
        for (const line of lines) {
          expect(line.start).toBeCloseTo(boundary)
          expect(line.end).toBeGreaterThan(line.start)
          boundary = line.end
        }
        expect(boundary).toBeCloseTo(cue.duration)
      }
    }
  })

  it('ships the two-minute voices and rain and drops stale audio on text edits', () => {
    expect(statSync(join(root, 'rain.mp3')).size).toBeGreaterThan(0)
    const spoken = presets['120'].filter(cue => cue.text)
    expect(spoken).toHaveLength(7)
    for (const cue of spoken) {
      const lines = cuePlan(cue)
      const id = lines[0].take?.id
      expect(id).toBeDefined()
      expect(statSync(join(root, 'voice', id + '.mp3')).size).toBeGreaterThan(0)
      const edited = cuePlan({ ...cue, text: 'Different words.' })
      expect(edited[0].take).toBeUndefined()
    }
  })
})
