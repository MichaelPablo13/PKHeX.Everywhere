import { useState } from 'react'
import { App, Button, Flex, Input, Modal, Select, Table, Tag, Typography } from 'antd'
import { Link } from 'react-router'
import { EngineError, type PokedexEntry, type PokedexPreview } from '@pkhex-everywhere/engine'
import { useEngine, useQuery } from '@pkhex-everywhere/react'
import { PageHeader } from '../../components/PageHeader'
import { PokemonSprite } from '../../components/PokemonSprite'
import { initialTableState, nextTableState, tableColumns } from '../../components/tableState'
import { useHistoryState } from '../../hooks/useHistoryState'
import { useNavigate } from '../../host'
import { routes } from '../../routes'

export default function PokedexPage({ species }: { species?: number | null }) {
  const entries = useQuery('pokedex.list')
  const boxes = useQuery('box.list')
  const boxed = useQuery('box.get')
  const engine = useEngine()
  const navigate = useNavigate()
  const { notification } = App.useApp()
  const [view, setView] = useHistoryState('pokedexView', { search: species?.toString() ?? '', status: 'all', table: initialTableState(25) })
  const [loading, setLoading] = useState<number>()
  const [preview, setPreview] = useState<PokedexPreview>()
  const [time, setTime] = useState<number>()
  const [adding, setAdding] = useState(false)
  const caught = entries.filter((entry) => entry.caught).length
  const speciesNames = new Map(entries.map((entry) => [entry.id, entry.name]))
  const freeSlots = Math.max(0, boxes.reduce((total, box) => total + box.slots, 0) - boxed.length)
  const visible = entries.filter((entry) => {
    const term = view.search.trim().toLowerCase()
    const matchesSearch = /^\d+$/.test(term) ? entry.id === Number(term) : entry.name.toLowerCase().includes(term)
    const matchesStatus = view.status === 'all' || (view.status === 'caught' && entry.caught) ||
      (view.status === 'missing' && !entry.caught) || (view.status === 'seen' && entry.seen) ||
      (view.status === 'not-seen' && !entry.seen)
    return matchesSearch && matchesStatus
  })

  const showPreview = async (entry: PokedexEntry) => {
    setLoading(entry.id)
    try {
      const result = await engine.pokedex.preview(entry.id)
      setTime(result.timeOfDay ?? undefined)
      setPreview(result)
    } catch (error) {
      if (!(error instanceof EngineError)) throw error
      notification.error({ title: "Couldn't preview the Pokémon", description: error.message })
    } finally {
      setLoading(undefined)
    }
  }

  const add = async () => {
    if (!preview) return
    setAdding(true)
    try {
      await engine.pokedex.editPreview(preview.token, time === preview.timeOfDay ? undefined : time)
      setPreview(undefined)
      await navigate(routes.pokedexDraft, { state: { returnToPrevious: true } })
    } catch (error) {
      if (!(error instanceof EngineError)) throw error
      notification.error({ title: "Couldn't open the Pokémon", description: error.message })
    } finally {
      setAdding(false)
    }
  }

  return (
    <Flex vertical gap={20}>
      <PageHeader title="Pokédex" />
      <Typography.Text>{caught} of {entries.length} species caught</Typography.Text>
      <Typography.Text>{freeSlots} free box slots</Typography.Text>
      <Typography.Text>Preview a legal encounter and any possible evolution steps before adding a Pokémon.</Typography.Text>
      <Link to={routes.searchEncounter}>Search encounters</Link>
      <Flex gap="small" wrap>
        <Input aria-label="Search Pokédex" placeholder="Search by name or number" value={view.search} onChange={(event) => setView({ ...view, search: event.target.value, table: { ...view.table, page: 1 } })} style={{ maxWidth: 320 }} />
        <Select aria-label="Filter by Pokédex status" value={view.status} onChange={(value) => setView({ ...view, status: value, table: { ...view.table, page: 1 } })} options={[
          { value: 'all', label: 'All species' },
          { value: 'caught', label: 'Caught' },
          { value: 'missing', label: 'Not caught' },
          { value: 'seen', label: 'Seen' },
          { value: 'not-seen', label: 'Not seen' },
        ]} style={{ minWidth: 160 }} />
      </Flex>
      <Table<PokedexEntry> rowKey="id" dataSource={visible} pagination={{
        current: Math.min(view.table.page, Math.max(1, Math.ceil(visible.length / view.table.pageSize))),
        pageSize: view.table.pageSize,
        showSizeChanger: true,
        pageSizeOptions: [25, 50, 100],
      }} onChange={(...args) => setView({ ...view, table: nextTableState(...args) })} columns={tableColumns<PokedexEntry>([
        { title: '#', key: 'id', dataIndex: 'id', width: 70, sorter: (a, b) => a.id - b.id },
        { title: 'Pokémon', key: 'name', sorter: (a, b) => a.name.localeCompare(b.name), render: (_, entry) => <Flex align="center" gap="small"><PokemonSprite pokemon={{ speciesId: entry.id, species: entry.name }} />{entry.name}</Flex> },
        { title: 'Evolution', key: 'evolution', sorter: (a, b) => a.evolutionFamily - b.evolutionFamily || a.evolutionStage - b.evolutionStage || a.id - b.id, render: (_, entry) => speciesNames.get(entry.evolutionFamily) ?? entry.name },
        { title: 'Seen', key: 'seen', sorter: (a, b) => Number(a.seen) - Number(b.seen), render: (_, entry) => <Tag>{entry.seen ? 'Seen' : 'Not seen'}</Tag> },
        { title: 'Caught', key: 'caught', sorter: (a, b) => Number(a.caught) - Number(b.caught), render: (_, entry) => <Tag color={entry.caught ? 'green' : undefined}>{entry.caught ? 'Caught' : 'Not caught'}</Tag> },
        { title: '', render: (_, entry) => <Flex gap="small" wrap>
          <Button disabled={loading !== undefined} loading={loading === entry.id} onClick={() => void showPreview(entry)}>Preview</Button>
          <Link to={`${routes.searchEncounter}?${new URLSearchParams({ species: String(entry.id) })}`}>Search encounters</Link>
        </Flex> },
      ], view.table)} />
      <Modal title="Preview Pokémon" open={preview !== undefined} onCancel={() => setPreview(undefined)} onOk={() => void add()} okText="Edit Pokémon" confirmLoading={adding}>
        {preview && <Flex vertical gap="small">
          {freeSlots === 0 && <Typography.Text type="danger">All box slots are full.</Typography.Text>}
          <Flex align="center" gap="small">
            <PokemonSprite pokemon={preview.pokemon} />
            <Typography.Text strong>{preview.pokemon.species} · Level {preview.pokemon.level}</Typography.Text>
          </Flex>
          <Typography.Text>Nickname: {preview.pokemon.nickname}</Typography.Text>
          <Typography.Text>Gender: {preview.pokemon.gender} · {preview.pokemon.isShiny ? 'Shiny' : 'Not shiny'}</Typography.Text>
          <Typography.Text>Possible encounter: {preview.origin.species}, {preview.origin.version}, {preview.origin.location}</Typography.Text>
          <Typography.Text>Encounter type: {preview.origin.encounter}</Typography.Text>
          {preview.origin.evolutionSteps.map((step) => <Typography.Text key={step}>{step}</Typography.Text>)}
          {preview.origin.viaTimeCapsule && <Typography.Text>Transfer to Crystal through the Time Capsule.</Typography.Text>}
          <Typography.Text type="secondary">This is a possible path checked by PKHeX, not a record of actual trades.</Typography.Text>
          {preview.timeOfDay === null
            ? <Typography.Text>Met time: not recorded</Typography.Text>
            : preview.legalTimes.length === 0
              ? <Typography.Text>Met time: {['Not applicable', 'Morning', 'Day', 'Night'][preview.timeOfDay]}</Typography.Text>
              : <Flex vertical gap="small">
                <Typography.Text>Met time</Typography.Text>
                <Select aria-label="Met time" value={time} onChange={setTime} options={preview.legalTimes.map((value) => ({
                  value,
                  label: ['Not applicable', 'Morning', 'Day', 'Night'][value],
                }))} />
                <Typography.Text type="secondary">Crystal records a time of day, not the exact hour.</Typography.Text>
              </Flex>}
        </Flex>}
      </Modal>
    </Flex>
  )
}
