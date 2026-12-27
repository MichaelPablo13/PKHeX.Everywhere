import { act } from 'react'
import { App } from 'antd'
import { MemoryRouter, Route, Routes } from 'react-router'
import { beforeAll, describe, expect, it, vi } from 'vitest'
import { render } from '../../testing/render'
import EncountersPage from './EncountersPage'

const { game, encounters, search, edit } = vi.hoisted(() => ({
  game: { version: 'Crystal', format: null as string | null },
  encounters: [] as { index: number; species: string }[],
  search: vi.fn().mockResolvedValue([]),
  edit: vi.fn().mockResolvedValue(undefined),
}))

vi.mock('@pkhex-everywhere/react', () => ({
  useLoadedGame: () => ({ game }),
  useEngine: () => ({ encounters: { search, edit } }),
  useQuery: (name: string) => {
    if (name === 'encounters.versions') return { versions: [{ id: 1, name: 'Red' }, { id: 2, name: 'Crystal' }], default: 2 }
    if (name === 'species.list') return [{ id: 151, name: 'Mew' }]
    return encounters
  },
}))
vi.mock('../../components/VersionSelect', () => ({ VersionSelect: () => null }))
vi.mock('../../components/SpeciesSelect', () => ({ SpeciesSelect: () => null }))
vi.mock('../../components/EncountersTable', () => ({
  EncountersTable: ({ encounters: rows, onOpen }: { encounters: { index: number; species: string }[]; onOpen: (row: { index: number; species: string }) => void }) =>
    rows.length ? <button onClick={() => onOpen(rows[0])}>Preview and edit</button> : null,
}))

beforeAll(() => {
  vi.stubGlobal('matchMedia', () => ({ matches: false, addEventListener: () => {}, removeEventListener: () => {} }))
})

describe('EncountersPage', () => {
  it('links the selected Crystal species to the Pokédex and explains compatible origins', () => {
    const { container } = render(<MemoryRouter><App><EncountersPage species={151} /></App></MemoryRouter>)
    expect(container.querySelector('a')?.getAttribute('href')).toBe('/pokedex?species=151')
    expect(container.textContent).toContain('select a compatible Generation 1 game')
    const red = [...container.querySelectorAll('a')].find((link) => link.textContent === 'Red')
    expect(red?.getAttribute('href')).toBe('/pokemon/search-encounter?version=1&species=151')
  })

  it('does not link unsupported saves to the Crystal Pokédex', () => {
    game.version = 'Emerald'
    try {
      const { container } = render(<MemoryRouter><App><EncountersPage /></App></MemoryRouter>)
      expect(container.querySelector('a')).toBeNull()
    } finally {
      game.version = 'Crystal'
    }
  })

  it('opens an encounter as a draft without adding it to the box', async () => {
    encounters.push({ index: 3, species: 'Mew' })
    try {
      const { container } = render(<MemoryRouter initialEntries={['/search']}><App><Routes>
        <Route path="/search" element={<EncountersPage species={151} version={1} />} />
        <Route path="/pokemon/encounter-draft" element={<p>Editable draft</p>} />
      </Routes></App></MemoryRouter>)
      const button = [...container.querySelectorAll('button')].find((item) => item.textContent === 'Preview and edit')!
      await act(async () => { button.click() })
      expect(search).toHaveBeenCalledWith(1, 151)
      expect(edit).toHaveBeenCalledWith(3)
      expect(container.textContent).toContain('Editable draft')
    } finally {
      encounters.length = 0
    }
  })
})
