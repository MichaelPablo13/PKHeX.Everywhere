import { act } from 'react'
import type { ReactNode } from 'react'
import { App } from 'antd'
import { MemoryRouter } from 'react-router'
import { beforeAll, expect, it, vi } from 'vitest'
import { render } from '../../testing/render'
import BoxPage from './BoxPage'

const { game } = vi.hoisted(() => ({ game: { version: 'Crystal', format: null as string | null } }))

vi.mock('@pkhex-everywhere/react', () => ({
  useBox: () => ({ box: [
    { id: '1', at: { source: 'box', box: 0, slot: 0 }, species: 'Pikachu', nickname: 'Sparky' },
    { id: '2', at: { source: 'box', box: 0, slot: 1 }, species: 'Mew', nickname: 'Mew' },
  ] }),
  useLoadedGame: () => ({ game }),
  useEngine: () => ({}),
}))
vi.mock('../../components/PokemonTable', () => ({
  PokemonTable: ({ pokemon, showNickname, extraColumns, extraActions }: { pokemon: { species: string; nickname: string }[]; showNickname?: boolean; extraColumns: { key?: string }[]; extraActions?: (pokemon: { species: string; nickname: string }) => ReactNode }) =>
    <div>{extraColumns.some((column) => column.key === 'pokedex') && 'Pokédex #'}{extraColumns.some((column) => column.key === 'release') && 'Release column'}{pokemon.map((p) => <span key={p.species}>{p.species}{showNickname && ` (${p.nickname})`}{extraActions?.(p)}</span>)}</div>,
}))
vi.mock('./ReleaseButton', () => ({ ReleaseButton: () => <button>Release</button> }))
vi.mock('../../hooks/useSupports', () => ({ useSupports: () => false }))
vi.mock('../../hooks/useCopyShowdown', () => ({ useCopyShowdown: () => vi.fn() }))
vi.mock('./useLoadPokemonFile', () => ({ useLoadPokemonFile: () => vi.fn() }))

beforeAll(() => {
  vi.stubGlobal('matchMedia', () => ({ matches: false, addEventListener: () => {}, removeEventListener: () => {} }))
})

it('shows Pokédex numbers for standard saves, not custom formats', () => {
  const { container, rerender } = render(<MemoryRouter><App><BoxPage /></App></MemoryRouter>)
  expect(container.textContent).toContain('Pokédex #')
  game.format = 'custom'
  try {
    rerender(<MemoryRouter><App><BoxPage /></App></MemoryRouter>)
    expect(container.textContent).not.toContain('Pokédex #')
  } finally {
    game.format = null
  }
})

it('provides release as an action rather than a separate column', () => {
  const { container } = render(<MemoryRouter><App><BoxPage /></App></MemoryRouter>)
  expect([...container.querySelectorAll('button')].filter((button) => button.textContent === 'Release')).toHaveLength(2)
  expect(container.textContent).not.toContain('Release column')
})

it('filters boxed Pokémon by species or nickname without changing the box', async () => {
  const { container } = render(<MemoryRouter><App><BoxPage /></App></MemoryRouter>)
  const input = container.querySelector<HTMLInputElement>('input[aria-label="Search Pokémon box"]')!
  const search = async (value: string) => {
    await act(async () => {
      Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!.call(input, value)
      input.dispatchEvent(new Event('input', { bubbles: true }))
    })
  }
  await search('spar')
  expect(container.textContent).toContain('Pikachu')
  expect(container.textContent).toContain('Sparky')
  expect(container.textContent).not.toContain('Mew')
  await search('MEW')
  expect(container.textContent).toContain('Mew')
  expect(container.textContent).not.toContain('Pikachu')
  await search('')
  expect(container.textContent).toContain('Pikachu')
  expect(container.textContent).toContain('Mew')
})
