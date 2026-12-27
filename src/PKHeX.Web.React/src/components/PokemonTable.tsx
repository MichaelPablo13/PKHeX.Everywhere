import type { ReactNode } from 'react'
import { Table, type TableColumnsType } from 'antd'
import type { PokemonSummary } from '@pkhex-everywhere/engine'
import { PokemonActions } from './PokemonActions'
import { PokemonSprite } from './PokemonSprite'
import { NumberFilter } from './filters/NumberFilter'
import { containsText } from './filters/containsText'
import { TextFilter } from './filters/TextFilter'

const leadingColumns = (showNickname: boolean): TableColumnsType<PokemonSummary> => [
  {
    key: 'sprite',
    width: 80,
    render: (_, pokemon) => <PokemonSprite pokemon={pokemon} />,
  },
  {
    title: 'Name',
    dataIndex: 'species',
    render: (_, pokemon) => {
      const nickname = pokemon.nickname.trim()
      return showNickname && nickname && nickname.toLowerCase() !== pokemon.species.toLowerCase()
        ? `${pokemon.species} (${nickname})`
        : pokemon.species
    },
    sorter: (a, b) => a.species.localeCompare(b.species),
    filterDropdown: (props) => <TextFilter {...props} placeholder="Name" />,
    onFilter: (value, pokemon) => containsText(pokemon.species, value) || (showNickname && containsText(pokemon.nickname, value)),
  },
  {
    title: 'Level',
    dataIndex: 'level',
    sorter: (a, b) => a.level - b.level,
    filterDropdown: (props) => <NumberFilter {...props} placeholder="Level" min={1} max={100} />,
    onFilter: (value, pokemon) => pokemon.level === value,
  },
]

const actionColumn = (extraActions?: (pokemon: PokemonSummary) => ReactNode): TableColumnsType<PokemonSummary>[number] => ({
  title: 'Action',
  key: 'action',
  render: (_, pokemon) => <><PokemonActions pokemon={pokemon} />{extraActions?.(pokemon)}</>,
})

const rowKey = (pokemon: PokemonSummary) => JSON.stringify(pokemon.at)

interface PokemonTableProps {
  pokemon: PokemonSummary[]
  extraColumns?: TableColumnsType<PokemonSummary>
  actions?: boolean
  extraActions?: (pokemon: PokemonSummary) => ReactNode
  showNickname?: boolean
  selected?: PokemonSummary[]
  onSelectedChange?: (selected: PokemonSummary[]) => void
}

export function PokemonTable({ pokemon, extraColumns = [], actions = true, extraActions, showNickname = false, selected = [], onSelectedChange }: PokemonTableProps) {
  return (
    <Table<PokemonSummary>
      rowKey={rowKey}
      dataSource={pokemon}
      columns={[...leadingColumns(showNickname), ...extraColumns, ...(actions ? [actionColumn(extraActions)] : [])]}
      rowSelection={
        onSelectedChange && {
          selectedRowKeys: selected.map(rowKey),
          preserveSelectedRowKeys: true,
          onChange: (_, rows) => onSelectedChange(rows),
        }
      }
      size="small"
      scroll={{ x: 'max-content' }}
      pagination={{ hideOnSinglePage: true }}
    />
  )
}
