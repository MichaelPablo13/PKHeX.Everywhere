import { act } from 'react'
import { App } from 'antd'
import { MemoryRouter, Route, Routes } from 'react-router'
import { beforeAll, beforeEach, expect, it, vi } from 'vitest'
import { render } from '../../testing/render'
import EncountersPage from './EncountersPage'
import PokedexDraftPage from '../pokemon-editor/PokedexDraftPage'

const { search, edit, getDraft, addToBox, encounters } = vi.hoisted(() => ({
  search: vi.fn().mockResolvedValue([]),
  edit: vi.fn().mockResolvedValue(undefined),
  getDraft: vi.fn().mockResolvedValue({}),
  addToBox: vi.fn().mockResolvedValue({ id: 'mew', at: { source: 'box', box: 0, slot: 0 } }),
  encounters: [
    { index: 0, species: 'Mew', speciesId: 151, name: 'Static', levelRange: '30', location: 'Cave', version: 'Red', isEgg: false, isInGameTrade: false, ball: null },
    { index: 1, species: 'Mew', speciesId: 151, name: 'In-game Trade', levelRange: '5', location: 'Forest', version: 'Red', isEgg: false, isInGameTrade: true, ball: null },
  ],
}))
const engine = { encounters: { search, edit }, pokemon: { get: getDraft, addToBox } }
vi.mock('@pkhex-everywhere/react', () => ({
  useLoadedGame: () => ({ game: { version: 'Crystal', format: null } }),
  useEngine: () => engine,
  useQuery: (name: string) => {
    if (name === 'encounters.versions') return { versions: [{ id: 1, name: 'Red' }], default: 1 }
    if (name === 'species.list') return [{ id: 151, name: 'Mew' }]
    return encounters
  },
}))
vi.mock('../../components/VersionSelect', () => ({ VersionSelect: () => null }))
vi.mock('../../components/SpeciesSelect', () => ({ SpeciesSelect: () => null }))
vi.mock('../../components/PokemonSprite', () => ({ PokemonSprite: () => null }))
vi.mock('../pokemon-editor/DraftEditor', () => ({ DraftEditor: ({ actions }: { actions: React.ReactNode }) => <div>Editable draft{actions}</div> }))

beforeAll(() => {
  vi.stubGlobal('matchMedia', () => ({ matches: false, addEventListener: () => {}, removeEventListener: () => {} }))
  vi.stubGlobal('ResizeObserver', class {
    observe() {}
    unobserve() {}
    disconnect() {}
  })
})
beforeEach(() => vi.clearAllMocks())

it('filters for in-game trades, opens the correct encounter and restores the filter', async () => {
  const { container } = render(<MemoryRouter initialEntries={['/pokemon/search-encounter?version=1&species=151']}><App><Routes>
    <Route path="/pokemon/search-encounter" element={<EncountersPage version={1} species={151} />} />
    <Route path="/pokemon/encounter-draft" element={<PokedexDraftPage origin="encounters" />} />
  </Routes></App></MemoryRouter>)
  const select = container.querySelector('input[aria-label="Filter encounter type"]')!.closest('.ant-select-content')!
  await act(async () => { select.dispatchEvent(new MouseEvent('mousedown', { bubbles: true })); select.dispatchEvent(new MouseEvent('click', { bubbles: true })) })
  const option = [...document.body.querySelectorAll('.ant-select-item-option')].find((item) => item.textContent === 'In-game trades')!
  await act(async () => { option.dispatchEvent(new MouseEvent('click', { bubbles: true })) })
  expect([...container.querySelectorAll('tr[data-row-key]')].map((row) => row.getAttribute('data-row-key'))).toEqual(['1'])
  await act(async () => { container.querySelector<HTMLButtonElement>('tbody button')!.click() })
  expect(edit).toHaveBeenCalledWith(1)
  await act(async () => { [...container.querySelectorAll('button')].find((button) => button.textContent === 'Add to box')!.click() })
  expect(container.querySelector('input[aria-label="Filter encounter type"]')!.closest('.ant-select')!.textContent).toContain('In-game trades')
  expect([...container.querySelectorAll('tr[data-row-key]')].map((row) => row.getAttribute('data-row-key'))).toEqual(['1'])
}, 20_000)

it('explains when no in-game trade is available', async () => {
  encounters[1].isInGameTrade = false
  try {
    const { container } = render(<MemoryRouter><App><EncountersPage version={1} species={151} /></App></MemoryRouter>)
    const select = container.querySelector('input[aria-label="Filter encounter type"]')!.closest('.ant-select-content')!
    await act(async () => { select.dispatchEvent(new MouseEvent('mousedown', { bubbles: true })); select.dispatchEvent(new MouseEvent('click', { bubbles: true })) })
    const option = [...document.body.querySelectorAll('.ant-select-item-option')].find((item) => item.textContent === 'In-game trades')!
    await act(async () => { option.dispatchEvent(new MouseEvent('click', { bubbles: true })) })
    expect(container.textContent).toContain('No in-game trade encounters found for this search.')
    expect(container.querySelectorAll('tr[data-row-key]')).toHaveLength(0)
  } finally {
    encounters[1].isInGameTrade = true
  }
}, 20_000)

it('restores encounter filters after adding the edited Pokémon', async () => {
  const { container } = render(<MemoryRouter initialEntries={['/pokemon/search-encounter?version=1&species=151']}><App><Routes>
    <Route path="/pokemon/search-encounter" element={<EncountersPage version={1} species={151} />} />
    <Route path="/pokemon/encounter-draft" element={<PokedexDraftPage returnTo={'/pokemon/search-encounter?version=1&species=151'} origin="encounters" />} />
  </Routes></App></MemoryRouter>)
  const locationHeader = [...container.querySelectorAll('th')].find((cell) => cell.textContent === 'Location')!
  await act(async () => { locationHeader.querySelector<HTMLElement>('.ant-table-filter-trigger')!.click() })
  const input = document.querySelector<HTMLInputElement>('input[placeholder="Location"]')!
  await act(async () => {
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!.call(input, 'cave')
    input.dispatchEvent(new Event('input', { bubbles: true }))
    input.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', code: 'Enter', bubbles: true }))
  })
  expect(container.querySelectorAll('tr[data-row-key]')).toHaveLength(1)
  await act(async () => { container.querySelector<HTMLButtonElement>('tbody button')!.click() })
  expect(container.textContent).toContain('Editable draft')
  await act(async () => { [...container.querySelectorAll('button')].find((button) => button.textContent === 'Add to box')!.click() })
  expect(addToBox).toHaveBeenCalledOnce()
  expect(container.querySelectorAll('tr[data-row-key]')).toHaveLength(1)
  expect(container.querySelector('tr[data-row-key]')!.textContent).toContain('Cave')
  expect(container.querySelector('tr[data-row-key]')!.textContent).not.toContain('Forest')
}, 20_000)
