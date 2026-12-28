import { act } from 'react'
import { App } from 'antd'
import { MemoryRouter, Route, Routes, useParams } from 'react-router'
import { beforeAll, beforeEach, expect, it, vi } from 'vitest'
import { render } from '../../testing/render'
import BoxPage from './BoxPage'
import PokemonEditorPage from '../pokemon-editor/PokemonEditorPage'
import PokemonClonePage from '../pokemon-editor/PokemonClonePage'

const { box, edit, commit, clone, addToBox } = vi.hoisted(() => ({
  box: Array.from({ length: 12 }, (_, index) => ({
    id: String(index + 1), at: { source: 'box', box: 0, slot: index },
    species: 'Pikachu', speciesId: 25, nickname: `Sparky ${index + 1}`, level: 10, editable: true,
  })),
  edit: vi.fn().mockResolvedValue(undefined),
  commit: vi.fn().mockResolvedValue('changed-id'),
  clone: vi.fn().mockResolvedValue(undefined),
  addToBox: vi.fn().mockResolvedValue({ id: 'clone', at: { source: 'box', box: 0, slot: 12 } }),
}))
const engine = { pokemon: { edit, commit, clone, addToBox } }
vi.mock('@pkhex-everywhere/react', () => ({
  useBox: () => ({ box }),
  useParty: () => ({ party: [] }),
  useLoadedGame: () => ({ game: { version: 'Crystal', format: null } }),
  useEngine: () => engine,
}))
vi.mock('../../components/PokemonSprite', () => ({ PokemonSprite: () => null }))
vi.mock('../../hooks/useSupports', () => ({ useSupports: () => false }))
vi.mock('../../hooks/useCopyShowdown', () => ({ useCopyShowdown: () => vi.fn() }))
vi.mock('./useLoadPokemonFile', () => ({ useLoadPokemonFile: () => vi.fn() }))
vi.mock('./ReleaseButton', () => ({ ReleaseButton: () => <button>Release</button> }))
vi.mock('../pokemon-editor/DraftEditor', () => ({ DraftEditor: ({ actions }: { actions: React.ReactNode }) => <div>Editable draft{actions}</div> }))
vi.mock('../pokemon-editor/SaveDropdown', () => ({ SaveDropdown: ({ onSave }: { onSave: () => void }) => <button onClick={onSave}>Save</button> }))

beforeAll(() => {
  vi.stubGlobal('matchMedia', () => ({ matches: false, addEventListener: () => {}, removeEventListener: () => {} }))
  vi.stubGlobal('ResizeObserver', class {
    observe() {}
    unobserve() {}
    disconnect() {}
  })
  beforeEach(() => vi.clearAllMocks())
})

function Editor() {
  const { source, id } = useParams()
  return <PokemonEditorPage source={source} id={id} />
}

function Clone() {
  const { source, id } = useParams()
  return <PokemonClonePage source={source} id={id} />
}

it('restores box search, table filter, sort and page after saving an edit', async () => {
  const { container } = render(<MemoryRouter initialEntries={['/pokemon-box']}><App><Routes>
    <Route path="/pokemon-box" element={<BoxPage />} />
    <Route path="/pokemon/:source/:id" element={<Editor />} />
  </Routes></App></MemoryRouter>)
  const search = container.querySelector<HTMLInputElement>('input[aria-label="Search Pokémon box"]')!
  await act(async () => {
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!.call(search, 'pika')
    search.dispatchEvent(new Event('input', { bubbles: true }))
  })
  const filter = container.querySelector<HTMLElement>('.ant-table-filter-trigger')!
  await act(async () => { filter.click() })
  const name = document.querySelector<HTMLInputElement>('input[placeholder="Name"]')!
  await act(async () => {
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!.call(name, 'sparky')
    name.dispatchEvent(new Event('input', { bubbles: true }))
    name.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', code: 'Enter', bubbles: true }))
  })
  const level = [...container.querySelectorAll<HTMLElement>('th')].find((cell) => cell.textContent === 'Level')!
  await act(async () => { level.click() })
  await act(async () => { container.querySelector<HTMLElement>('.ant-pagination-item-2 a')!.click() })
  expect(container.querySelectorAll('tr[data-row-key]')).toHaveLength(2)
  await act(async () => { [...container.querySelectorAll<HTMLButtonElement>('tbody button')].find((button) => button.textContent === 'View')!.click() })
  expect(container.textContent).toContain('Editable draft')
  await act(async () => { [...container.querySelectorAll('button')].find((button) => button.textContent === 'Save')!.click() })
  expect(commit).toHaveBeenCalledOnce()
  expect(container.querySelector<HTMLInputElement>('input[aria-label="Search Pokémon box"]')!.value).toBe('pika')
  expect(container.querySelectorAll('tr[data-row-key]')).toHaveLength(2)
  expect(container.querySelector('.ant-pagination-item-active')!.textContent).toBe('2')
  expect([...container.querySelectorAll('th')].find((cell) => cell.textContent === 'Level')!.getAttribute('aria-sort')).toBe('ascending')
  expect(container.querySelector('.ant-table-filter-trigger.active')).not.toBeNull()
}, 20_000)

it('returns to the filtered box after adding a clone', async () => {
  const { container } = render(<MemoryRouter initialEntries={['/pokemon-box']}><App><Routes>
    <Route path="/pokemon-box" element={<BoxPage />} />
    <Route path="/pokemon/:source/:id/clone" element={<Clone />} />
  </Routes></App></MemoryRouter>)
  const search = container.querySelector<HTMLInputElement>('input[aria-label="Search Pokémon box"]')!
  await act(async () => {
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!.call(search, 'sparky 1')
    search.dispatchEvent(new Event('input', { bubbles: true }))
  })
  await act(async () => { container.querySelector<HTMLElement>('tbody .ant-dropdown-trigger')!.click() })
  const cloneAction = [...document.body.querySelectorAll<HTMLElement>('[role="menuitem"]')].find((item) => item.textContent === 'Clone')!
  await act(async () => { cloneAction.click() })
  expect(container.textContent).toContain('Editable draft')
  await act(async () => { [...container.querySelectorAll('button')].find((button) => button.textContent === 'Add to box')!.click() })
  expect(addToBox).toHaveBeenCalledOnce()
  expect(container.querySelector<HTMLInputElement>('input[aria-label="Search Pokémon box"]')!.value).toBe('sparky 1')
  expect(container.querySelectorAll('tr[data-row-key]')).toHaveLength(4)
}, 20_000)
