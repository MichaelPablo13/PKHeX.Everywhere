import { act } from 'react'
import type { PokemonSummary } from '@pkhex-everywhere/engine'
import { beforeAll, expect, it, vi } from 'vitest'
import { render } from '../testing/render'
import { pokedexColumn } from '../pages/box/boxColumns'
import { PokemonTable } from './PokemonTable'

vi.mock('./PokemonSprite', () => ({ PokemonSprite: () => null }))
vi.mock('./PokemonActions', () => ({ PokemonActions: () => <button>View</button> }))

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

it('shows extra actions beside View in the action column', () => {
  const { container } = render(<PokemonTable pokemon={[pokemon[0]]} extraActions={() => <button>Release</button>} />)
  const cells = [...container.querySelectorAll('tbody tr[data-row-key] td')]
  expect(cells.find((cell) => cell.textContent === 'ViewRelease')).toBeDefined()
  expect(container.querySelectorAll('th')).toHaveLength(4)
})

it('sorts by Pokédex number in either direction and leaves unknown species last', async () => {
  const unknown = { at: { source: 'box', box: 0, slot: 2 }, species: 'Unknown', speciesId: null, nickname: '', level: 1 } as PokemonSummary
  const ivysaur = { at: { source: 'box', box: 0, slot: 3 }, species: 'Ivysaur', speciesId: 2, nickname: '', level: 1 } as PokemonSummary
  const input = [pokemon[1], unknown, pokemon[0], ivysaur]
  const originalSlots = input.map((item) => ({ ...item.at }))
  const { container } = render(<PokemonTable pokemon={input} extraColumns={[pokedexColumn]} actions={false} />)
  const header = [...container.querySelectorAll<HTMLElement>('th')].find((item) => item.textContent?.includes('Pokédex #'))!
  const names = () => [...container.querySelectorAll('tbody tr[data-row-key]')].map((row) => row.querySelectorAll('td')[1].textContent)
  expect(names()).toEqual(['Mew', 'Unknown', 'Pikachu', 'Ivysaur'])
  expect(container.querySelectorAll('tbody tr[data-row-key]')[1].querySelectorAll('td')[3].textContent).toBe('-')
  await act(async () => { header.click() })
  expect(names()).toEqual(['Ivysaur', 'Pikachu', 'Mew', 'Unknown'])
  await act(async () => { header.click() })
  expect(names()).toEqual(['Mew', 'Pikachu', 'Ivysaur', 'Unknown'])
  expect(input.map((item) => item.at)).toEqual(originalSlots)
  expect(input.map((item) => item.species)).toEqual(['Mew', 'Unknown', 'Pikachu', 'Ivysaur'])
})
