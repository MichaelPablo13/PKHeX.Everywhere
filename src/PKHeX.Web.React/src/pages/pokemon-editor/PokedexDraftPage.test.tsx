import { act } from 'react'
import { App } from 'antd'
import { EngineError } from '@pkhex-everywhere/engine'
import { MemoryRouter, Route, Routes } from 'react-router'
import { beforeAll, beforeEach, expect, it, vi } from 'vitest'
import { render } from '../../testing/render'
import PokedexDraftPage from './PokedexDraftPage'

const { get, addToBox } = vi.hoisted(() => ({
  get: vi.fn().mockResolvedValue({}),
  addToBox: vi.fn().mockResolvedValue({ id: 'mew', at: { source: 'box', box: 0, slot: 0 } }),
}))
const engine = { pokemon: { get, addToBox } }
vi.mock('@pkhex-everywhere/react', () => ({
  useEngine: () => engine,
}))
vi.mock('./DraftEditor', () => ({ DraftEditor: ({ actions }: { actions: React.ReactNode }) => <div>Editable draft{actions}</div> }))

beforeAll(() => {
  vi.stubGlobal('matchMedia', () => ({ matches: false, addEventListener: () => {}, removeEventListener: () => {} }))
})
beforeEach(() => vi.clearAllMocks())

it('adds the edited draft only after confirmation', async () => {
  let container: HTMLElement
  await act(async () => {
    container = render(<MemoryRouter initialEntries={['/draft']}><App><Routes>
      <Route path="/draft" element={<PokedexDraftPage />} />
      <Route path="/pokemon/box/mew" element={<p>Saved Pokémon</p>} />
    </Routes></App></MemoryRouter>).container
  })
  expect(container!.textContent).toContain('Editable draft')
  expect(addToBox).not.toHaveBeenCalled()
  await act(async () => { [...container!.querySelectorAll('button')].find((button) => button.textContent === 'Add to box')!.click() })
  expect(addToBox).toHaveBeenCalledOnce()
  expect(container!.textContent).toContain('Saved Pokémon')
})

it('returns to the previous list after adding a draft opened from it', async () => {
  let container: HTMLElement
  await act(async () => {
    container = render(<MemoryRouter initialEntries={['/pokedex?species=151', { pathname: '/draft', state: { returnToPrevious: true } }]} initialIndex={1}><App><Routes>
      <Route path="/draft" element={<PokedexDraftPage />} />
      <Route path="/pokedex" element={<p>Previous Pokédex</p>} />
    </Routes></App></MemoryRouter>).container
  })
  await act(async () => { [...container!.querySelectorAll('button')].find((button) => button.textContent === 'Add to box')!.click() })
  expect(addToBox).toHaveBeenCalledOnce()
  expect(container!.textContent).toContain('Previous Pokédex')
})

it('returns to the previous list when cancelling its draft', async () => {
  let container: HTMLElement
  await act(async () => {
    container = render(<MemoryRouter initialEntries={['/pokedex?species=151', { pathname: '/draft', state: { returnToPrevious: true } }]} initialIndex={1}><App><Routes>
      <Route path="/draft" element={<PokedexDraftPage />} />
      <Route path="/pokedex" element={<p>Previous Pokédex</p>} />
    </Routes></App></MemoryRouter>).container
  })
  await act(async () => { [...container!.querySelectorAll('button')].find((button) => button.textContent === 'Cancel')!.click() })
  expect(addToBox).not.toHaveBeenCalled()
  expect(container!.textContent).toContain('Previous Pokédex')
})

it('cancels without adding the draft', async () => {
  let container: HTMLElement
  await act(async () => {
    container = render(<MemoryRouter initialEntries={['/draft']}><App><Routes>
      <Route path="/draft" element={<PokedexDraftPage />} />
      <Route path="/pokedex" element={<p>Pokédex</p>} />
    </Routes></App></MemoryRouter>).container
  })
  await act(async () => { container!.querySelector('a')!.click() })
  expect(addToBox).not.toHaveBeenCalled()
  expect(container!.textContent).toContain('Pokédex')
})

it('returns to the encounter search without adding the draft', async () => {
  let container: HTMLElement
  await act(async () => {
    container = render(<MemoryRouter initialEntries={['/draft']}><App><Routes>
      <Route path="/draft" element={<PokedexDraftPage returnTo="/pokemon/search-encounter?version=1&species=151" origin="encounters" />} />
      <Route path="/pokemon/search-encounter" element={<p>Encounters</p>} />
    </Routes></App></MemoryRouter>).container
  })
  expect(container!.querySelector('a')!.getAttribute('href')).toBe('/pokemon/search-encounter?version=1&species=151')
  await act(async () => { container!.querySelector('a')!.click() })
  expect(addToBox).not.toHaveBeenCalled()
  expect(container!.textContent).toContain('Encounters')
})

it('keeps the editor open when the box is full', async () => {
  addToBox.mockRejectedValueOnce(new EngineError('box-full', 'Your box is full.'))
  let container: HTMLElement
  await act(async () => {
    container = render(<MemoryRouter><App><PokedexDraftPage /></App></MemoryRouter>).container
  })
  await act(async () => { container!.querySelector('button')!.click() })
  expect(container!.textContent).toContain('Editable draft')
  expect(document.body.textContent).toContain('Your box is full.')
})
