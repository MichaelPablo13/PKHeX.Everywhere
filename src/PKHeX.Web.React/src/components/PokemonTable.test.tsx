import { act } from 'react'
import type { PokemonSummary } from '@pkhex-everywhere/engine'
import { beforeAll, expect, it, vi } from 'vitest'
import { render } from '../testing/render'
import { PokemonTable } from './PokemonTable'

vi.mock('./PokemonSprite', () => ({ PokemonSprite: () => null }))

beforeAll(() => {
  vi.stubGlobal('matchMedia', () => ({ matches: false, addEventListener: () => {}, removeEventListener: () => {} }))
  vi.stubGlobal('ResizeObserver', class {
    observe() {}
    unobserve() {}
    disconnect() {}
  })
})

const pokemon = [
  { at: { source: 'box', box: 0, slot: 0 }, species: 'Pikachu', speciesId: 25, nickname: 'Sparky', level: 10 },
  { at: { source: 'box', box: 0, slot: 1 }, species: 'Mew', speciesId: 151, nickname: 'MEW', level: 5 },
] as PokemonSummary[]

it('shows distinct nicknames alongside species only when requested', () => {
  const { container, rerender } = render(<PokemonTable pokemon={pokemon} actions={false} showNickname />)
  let rows = container.querySelectorAll('tbody tr[data-row-key]')
  expect(rows[0].textContent).toContain('Pikachu (Sparky)')
  expect(rows[1].textContent).toContain('Mew')
  expect(rows[1].textContent).not.toContain('MEW')

  rerender(<PokemonTable pokemon={pokemon} actions={false} />)
  rows = container.querySelectorAll('tbody tr[data-row-key]')
  expect(rows[0].textContent).toContain('Pikachu')
  expect(rows[0].textContent).not.toContain('Sparky')
})

it('filters a box name by nickname', async () => {
  const { container } = render(<PokemonTable pokemon={pokemon} actions={false} showNickname />)
  const trigger = container.querySelector<HTMLElement>('.ant-table-filter-trigger')!
  await act(async () => { trigger.click() })
  const input = document.querySelector<HTMLInputElement>('input[placeholder="Name"]')!
  await act(async () => {
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!.call(input, 'sparky')
    input.dispatchEvent(new Event('input', { bubbles: true }))
    input.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', code: 'Enter', bubbles: true }))
  })
  const rows = container.querySelectorAll('tbody tr[data-row-key]')
  expect(rows).toHaveLength(1)
  expect(rows[0].textContent).toContain('Pikachu (Sparky)')
})
