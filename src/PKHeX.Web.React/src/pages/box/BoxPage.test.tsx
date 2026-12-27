import { act } from 'react'
import { App } from 'antd'
import { MemoryRouter } from 'react-router'
import { beforeAll, expect, it, vi } from 'vitest'
import { render } from '../../testing/render'
import BoxPage from './BoxPage'

vi.mock('@pkhex-everywhere/react', () => ({
  useBox: () => ({ box: [
    { id: '1', at: { source: 'box', box: 0, slot: 0 }, species: 'Pikachu', nickname: 'Sparky' },
    { id: '2', at: { source: 'box', box: 0, slot: 1 }, species: 'Mew', nickname: 'Mew' },
  ] }),
  useLoadedGame: () => ({ game: null }),
  useEngine: () => ({}),
}))
vi.mock('../../components/PokemonTable', () => ({
  PokemonTable: ({ pokemon, showNickname }: { pokemon: { species: string; nickname: string }[]; showNickname?: boolean }) =>
    <div>{pokemon.map((p) => <span key={p.species}>{p.species}{showNickname && ` (${p.nickname})`}</span>)}</div>,
}))
vi.mock('../../hooks/useSupports', () => ({ useSupports: () => false }))
vi.mock('../../hooks/useCopyShowdown', () => ({ useCopyShowdown: () => vi.fn() }))
vi.mock('./useLoadPokemonFile', () => ({ useLoadPokemonFile: () => vi.fn() }))

beforeAll(() => {
  vi.stubGlobal('matchMedia', () => ({ matches: false, addEventListener: () => {}, removeEventListener: () => {} }))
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
