import { act } from 'react'
import { App } from 'antd'
import { MemoryRouter, Route, Routes } from 'react-router'
import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { render } from '../../testing/render'
import PokedexPage from './PokedexPage'
import PokedexDraftPage from '../pokemon-editor/PokedexDraftPage'

const { add, preview, getDraft, addToBox, entries, boxes, boxed } = vi.hoisted(() => ({
  add: vi.fn().mockResolvedValue({}),
  getDraft: vi.fn().mockResolvedValue({}),
  addToBox: vi.fn().mockResolvedValue({ id: 'mew', at: { source: 'box', box: 0, slot: 0 } }),
  preview: vi.fn().mockResolvedValue({
    token: 'preview-1',
    pokemon: { speciesId: 150, species: 'Mewtwo', nickname: 'Mewtwo', level: 70, gender: 'genderless', isShiny: false },
    origin: { species: 'Mewtwo', version: 'Red', location: 'Cave', encounter: 'Static', evolutionSteps: [] },
    timeOfDay: null,
    legalTimes: [],
  }),
  entries: [
    { id: 150, name: 'Mewtwo', seen: true, caught: false, evolutionFamily: 150, evolutionStage: 0 },
    { id: 151, name: 'Mew', seen: true, caught: true, evolutionFamily: 151, evolutionStage: 0 },
  ],
  boxes: [{ box: 0, name: null, slots: 20 }],
  boxed: [{}],
}))
const engine = { pokedex: { preview, editPreview: add }, pokemon: { get: getDraft, addToBox } }
vi.mock('@pkhex-everywhere/react', () => ({
  useEngine: () => engine,
  useQuery: (name: string) => name === 'pokedex.list' ? entries : name === 'box.list' ? boxes : boxed,
}))
vi.mock('../pokemon-editor/DraftEditor', () => ({ DraftEditor: ({ actions }: { actions: React.ReactNode }) => <div>Editable draft{actions}</div> }))

const page = () => <MemoryRouter><App><PokedexPage /></App></MemoryRouter>

beforeAll(() => {
  vi.stubGlobal('matchMedia', () => ({ matches: false, addEventListener: () => {}, removeEventListener: () => {} }))
  vi.stubGlobal('ResizeObserver', class {
    observe() {}
    unobserve() {}
    disconnect() {}
  })
})

beforeEach(() => {
  vi.clearAllMocks()
  entries.splice(0, entries.length,
    { id: 150, name: 'Mewtwo', seen: true, caught: false, evolutionFamily: 150, evolutionStage: 0 },
    { id: 151, name: 'Mew', seen: true, caught: true, evolutionFamily: 151, evolutionStage: 0 },
  )
  boxes[0].slots = 20
  boxed.splice(0, boxed.length, {})
})

describe('PokedexPage', () => {
  it('restores search, status and sorting after adding a Pokémon', async () => {
    const { container } = render(<MemoryRouter initialEntries={['/pokedex']}><App><Routes>
      <Route path="/pokedex" element={<PokedexPage />} />
      <Route path="/pokemon/pokedex-draft" element={<PokedexDraftPage />} />
    </Routes></App></MemoryRouter>)
    const search = container.querySelector<HTMLInputElement>('input[aria-label="Search Pokédex"]')!
    await act(async () => {
      Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!.call(search, 'mew')
      search.dispatchEvent(new Event('input', { bubbles: true }))
    })
    const select = container.querySelector('input[aria-label="Filter by Pokédex status"]')!.closest('.ant-select-content')!
    await act(async () => { select.dispatchEvent(new MouseEvent('mousedown', { bubbles: true })); select.dispatchEvent(new MouseEvent('click', { bubbles: true })) })
    const option = [...document.body.querySelectorAll('.ant-select-item-option')].find((item) => item.textContent === 'Seen')!
    await act(async () => { option.dispatchEvent(new MouseEvent('click', { bubbles: true })) })
    const header = [...container.querySelectorAll<HTMLElement>('th')].find((cell) => cell.textContent === '#')!
    await act(async () => { header.click() })
    await act(async () => { header.click() })
    expect(container.querySelector('tr[data-row-key]')!.getAttribute('data-row-key')).toBe('151')
    await act(async () => { container.querySelector('tr[data-row-key="151"] button')!.dispatchEvent(new MouseEvent('click', { bubbles: true })) })
    const edit = [...document.body.querySelectorAll('button')].find((button) => button.textContent === 'Edit Pokémon')!
    await act(async () => { edit.click() })
    expect(container.textContent).toContain('Editable draft')
    await act(async () => { [...container.querySelectorAll('button')].find((button) => button.textContent === 'Add to box')!.click() })
    expect(addToBox).toHaveBeenCalledOnce()
    expect(container.querySelector<HTMLInputElement>('input[aria-label="Search Pokédex"]')!.value).toBe('mew')
    expect(container.querySelector('input[aria-label="Filter by Pokédex status"]')!.closest('.ant-select')!.textContent).toContain('Seen')
    expect([...container.querySelectorAll('tr[data-row-key]')].map((row) => row.getAttribute('data-row-key'))).toEqual(['151', '150'])
    expect([...container.querySelectorAll('th')].find((cell) => cell.textContent === '#')!.getAttribute('aria-sort')).toBe('descending')
  })

  it('groups evolution families in stage order, including branches and later species', async () => {
    entries.splice(0, entries.length,
      { id: 25, name: 'Pikachu', seen: true, caught: true, evolutionFamily: 172, evolutionStage: 1 },
      { id: 26, name: 'Raichu', seen: true, caught: true, evolutionFamily: 172, evolutionStage: 2 },
      { id: 172, name: 'Pichu', seen: false, caught: false, evolutionFamily: 172, evolutionStage: 0 },
      { id: 134, name: 'Vaporeon', seen: true, caught: false, evolutionFamily: 133, evolutionStage: 1 },
      { id: 196, name: 'Espeon', seen: false, caught: false, evolutionFamily: 133, evolutionStage: 1 },
      { id: 133, name: 'Eevee', seen: true, caught: true, evolutionFamily: 133, evolutionStage: 0 },
    )
    const original = entries.map((entry) => ({ ...entry }))
    const { container } = render(page())
    const ids = () => [...container.querySelectorAll('tr[data-row-key]')].map((row) => row.getAttribute('data-row-key'))
    const header = [...container.querySelectorAll<HTMLElement>('th')].find((cell) => cell.textContent === 'Evolution')!
    await act(async () => { header.click() })
    expect(ids()).toEqual(['133', '134', '196', '172', '25', '26'])
    expect(container.querySelector('tr[data-row-key="25"]')!.textContent).toContain('Pichu')
    await act(async () => { header.click() })
    expect(ids()).toEqual(['26', '25', '172', '196', '134', '133'])
    expect(entries).toEqual(original)
  })

  it('sorts by number, seen and caught without changing saved flags', async () => {
    entries.splice(0, entries.length,
      { id: 25, name: 'Pikachu', seen: true, caught: false, evolutionFamily: 172, evolutionStage: 1 },
      { id: 151, name: 'Mew', seen: true, caught: true, evolutionFamily: 151, evolutionStage: 0 },
      { id: 2, name: 'Ivysaur', seen: false, caught: false, evolutionFamily: 1, evolutionStage: 1 },
    )
    const original = entries.map((entry) => ({ ...entry }))
    const { container } = render(page())
    const ids = () => [...container.querySelectorAll('tr[data-row-key]')].map((row) => row.getAttribute('data-row-key'))
    const sort = async (label: string) => {
      const header = [...container.querySelectorAll<HTMLElement>('th')].find((cell) => cell.textContent === label)!
      await act(async () => { header.click() })
    }

    await sort('#')
    expect(ids()).toEqual(['2', '25', '151'])
    await sort('#')
    expect(ids()).toEqual(['151', '25', '2'])
    await sort('Seen')
    expect(ids()).toEqual(['2', '25', '151'])
    await sort('Seen')
    expect(ids()).toEqual(['25', '151', '2'])
    await sort('Caught')
    expect(ids()).toEqual(['25', '2', '151'])
    await sort('Caught')
    expect(ids()).toEqual(['151', '25', '2'])
    await sort('Pokémon')
    expect(ids()).toEqual(['2', '151', '25'])
    await sort('Pokémon')
    expect(ids()).toEqual(['25', '151', '2'])
    expect(entries).toEqual(original)
  })

  it('previews before adding the selected missing species', async () => {
    const { container } = render(page())
    expect(container.textContent).toContain('1 of 2 species caught')
    expect(container.textContent).toContain('19 free box slots')
    const rows = [...container.querySelectorAll('tbody tr')]
    const missing = rows.find((row) => row.textContent?.includes('Mewtwo'))!
    const caught = rows.find((row) => row.textContent?.includes('Mew') && !row.textContent?.includes('Mewtwo'))!
    expect(missing.textContent).toContain('Seen')
    expect(caught.textContent).toContain('Caught')
    expect(caught.querySelector('a')?.getAttribute('href')).toBe('/pokemon/search-encounter?species=151')

    await act(async () => { missing.querySelector('button')!.click() })

    expect(preview).toHaveBeenCalledWith(150)
    expect(add).not.toHaveBeenCalled()
    expect(document.body.textContent).toContain('Possible encounter: Mewtwo, Red, Cave')
    const addButton = [...document.body.querySelectorAll('button')].find((button) => button.textContent === 'Edit Pokémon')!
    await act(async () => { addButton.click() })
    expect(add).toHaveBeenCalledWith('preview-1', undefined)
  })

  it('previews and adds a species already marked caught', async () => {
    const { container } = render(page())
    const row = container.querySelector('tr[data-row-key="151"]')!
    await act(async () => { row.querySelector('button')!.click() })
    expect(preview).toHaveBeenCalledWith(151)
    const addButton = [...document.body.querySelectorAll('button')].find((button) => button.textContent === 'Edit Pokémon')!
    await act(async () => { addButton.click() })
    expect(add).toHaveBeenCalledWith('preview-1', undefined)
  })

  it('opens the exact species selected in encounter search', () => {
    entries.push({ id: 1, name: 'Bulbasaur', seen: false, caught: false, evolutionFamily: 1, evolutionStage: 0 })
    const { container } = render(<MemoryRouter><App><PokedexPage species={1} /></App></MemoryRouter>)
    expect([...container.querySelectorAll('tr[data-row-key]')].map((row) => row.getAttribute('data-row-key'))).toEqual(['1'])
  })

  it('filters seen and not seen using the save flags', async () => {
    entries.push({ id: 152, name: 'Unknown', seen: false, caught: false, evolutionFamily: 152, evolutionStage: 0 })
    const { container } = render(page())
    const select = container.querySelector('input[aria-label="Filter by Pokédex status"]')!.closest('.ant-select-content')!
    const choose = async (label: string) => {
      await act(async () => { select.dispatchEvent(new MouseEvent('mousedown', { bubbles: true })); select.dispatchEvent(new MouseEvent('click', { bubbles: true })) })
      const option = [...document.body.querySelectorAll('.ant-select-item-option')].find((element) => element.textContent === label)!
      await act(async () => { option.dispatchEvent(new MouseEvent('click', { bubbles: true })) })
    }
    await choose('Not seen')
    expect([...container.querySelectorAll('tr[data-row-key]')].map((row) => row.getAttribute('data-row-key'))).toEqual(['152'])
    await choose('Seen')
    expect([...container.querySelectorAll('tr[data-row-key]')].map((row) => row.getAttribute('data-row-key'))).toEqual(['150', '151'])
  })

  it('allows editing a preview even when all boxes are full', async () => {
    boxes[0].slots = 1
    const { container } = render(page())
    await act(async () => { container.querySelector('tr[data-row-key="151"] button')!.dispatchEvent(new MouseEvent('click', { bubbles: true })) })
    expect(document.body.textContent).toContain('All box slots are full.')
    const button = [...document.body.querySelectorAll('button')].find((item) => item.textContent === 'Edit Pokémon')!
    expect(button.disabled).toBe(false)
    await act(async () => { button.click() })
    expect(add).toHaveBeenCalledWith('preview-1', undefined)
  })

  it('changes the number of entries shown per page', async () => {
    entries.splice(0, entries.length, ...Array.from({ length: 120 }, (_, index) => ({
      id: index + 1, name: `Species ${index + 1}`, seen: false, caught: false, evolutionFamily: index + 1, evolutionStage: 0,
    })))
    const { container } = render(page())
    expect(container.querySelectorAll('tbody tr[data-row-key]')).toHaveLength(25)
    const select = container.querySelector('.ant-pagination-options .ant-select-content')!
    await act(async () => { select.dispatchEvent(new MouseEvent('mousedown', { bubbles: true })); select.dispatchEvent(new MouseEvent('click', { bubbles: true })) })
    const option = [...document.body.querySelectorAll('.ant-select-item-option')].find((element) => element.textContent?.includes('100 / page'))!
    await act(async () => { option.dispatchEvent(new MouseEvent('click', { bubbles: true })) })
    expect(container.querySelectorAll('tbody tr[data-row-key]')).toHaveLength(100)
  })

  it('passes the chosen legal met time when adding', async () => {
    preview.mockResolvedValueOnce({
      token: 'preview-2',
      pokemon: { speciesId: 150, species: 'Mewtwo', nickname: 'Mewtwo', level: 70, gender: 'genderless', isShiny: false },
      origin: { species: 'Mewtwo', version: 'Crystal', location: 'Cave', encounter: 'Static', evolutionSteps: [] },
      timeOfDay: 1,
      legalTimes: [1, 2, 3],
    })
    const { container } = render(page())
    const missing = [...container.querySelectorAll('tbody tr')].find((row) => row.textContent?.includes('Mewtwo'))!
    await act(async () => { missing.querySelector('button')!.click() })

    const select = document.querySelector('input[aria-label="Met time"]')!.closest('.ant-select-content')!
    await act(async () => { select.dispatchEvent(new MouseEvent('mousedown', { bubbles: true })); select.dispatchEvent(new MouseEvent('click', { bubbles: true })) })
    const night = [...document.querySelectorAll('.ant-select-item-option')].find((element) => element.textContent === 'Night')!
    await act(async () => { night.dispatchEvent(new MouseEvent('click', { bubbles: true })) })
    const addButton = [...document.querySelectorAll('button')].find((button) => button.textContent === 'Edit Pokémon')!
    await act(async () => { addButton.click() })

    expect(add).toHaveBeenCalledWith('preview-2', 3)
  })
})
