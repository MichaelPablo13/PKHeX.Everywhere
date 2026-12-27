import type { TableColumnsType } from 'antd'
import type { PokemonSummary } from '@pkhex-everywhere/engine'

const boxNumber = (pokemon: PokemonSummary) => (pokemon.at.box ?? 0) + 1

export const pokedexColumn: TableColumnsType<PokemonSummary>[number] = {
  title: 'Pokédex #',
  key: 'pokedex',
  render: (_, pokemon) => pokemon.speciesId ?? '-',
  sorter: (a, b, order) => {
    if (a.speciesId == null || b.speciesId == null) {
      if (a.speciesId == null && b.speciesId == null) return 0
      return (a.speciesId == null ? 1 : -1) * (order === 'descend' ? -1 : 1)
    }
    return a.speciesId - b.speciesId
  },
}

export const boxColumns: TableColumnsType<PokemonSummary> = [
  {
    title: 'Box',
    key: 'box',
    render: (_, pokemon) => boxNumber(pokemon),
    sorter: (a, b) => boxNumber(a) - boxNumber(b) || a.at.slot - b.at.slot,
  },
]
