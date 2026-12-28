import { Suspense, useState } from 'react'
import { App, Flex, Select, Spin } from 'antd'
import { Link } from 'react-router'
import { EngineError, type EncounterRow } from '@pkhex-everywhere/engine'
import { useEngine, useLoadedGame, useQuery } from '@pkhex-everywhere/react'
import { EncountersTable } from '../../components/EncountersTable'
import { PageHeader } from '../../components/PageHeader'
import { SpeciesSelect } from '../../components/SpeciesSelect'
import { initialTableState } from '../../components/tableState'
import { VersionSelect } from '../../components/VersionSelect'
import { useHistoryState } from '../../hooks/useHistoryState'
import { useNavigate } from '../../host'
import { routes } from '../../routes'

interface EncountersPageProps {
  version?: number | null
  species?: number | null
}

export default function EncountersPage(props: EncountersPageProps) {
  const { versions, default: defaultVersion } = useQuery('encounters.versions')
  const allSpecies = useQuery('species.list')
  const { game } = useLoadedGame()
  const navigate = useNavigate()
  const version = versions.find((entry) => entry.id === props.version)?.id ?? defaultVersion
  const species = allSpecies.find((entry) => entry.id === props.species)?.id

  return (
    <Flex vertical gap={20}>
      <PageHeader title="Encounters" />
      {game?.version === 'Crystal' && game.format === null && (
        <div>
          <Link to={species === undefined ? routes.pokedex : `${routes.pokedex}?${new URLSearchParams({ species: String(species) })}`}>Open Pokédex</Link>
          {' '}to check seen and caught status or preview a possible transfer or evolution.
          {' '}For Pokémon such as Mew, select a compatible Generation 1 game below.
        </div>
      )}
      <Flex gap="small" wrap>
        <div style={{ flex: '1 1 160px' }}>
          <VersionSelect
            value={version}
            onChange={(selected) => navigate(routes.encounters({ version: selected.id, species }), { replace: true })}
          />
        </div>
        <div style={{ flex: '3 1 240px' }}>
          <SpeciesSelect
            value={species}
            onChange={(selected) => navigate(routes.encounters({ version, species: selected.id }), { replace: true })}
          />
        </div>
      </Flex>
      {species !== undefined && (
        <Suspense fallback={<Spin />}>
          <Encounters version={version} species={species} alternatives={game?.version === 'Crystal' && game.format === null ? versions : []} />
        </Suspense>
      )}
    </Flex>
  )
}

function Encounters({ version, species, alternatives }: { version: number; species: number; alternatives: { id: number; name: string }[] }) {
  const encounters = useQuery('encounters.search', version, species)
  const engine = useEngine()
  const navigate = useNavigate()
  const { notification } = App.useApp()
  const [opening, setOpening] = useState<number>()
  const [view, setView] = useHistoryState('encountersView', { version, species, type: 'all', table: initialTableState(10) })
  const sameSearch = view.version === version && view.species === species
  const table = sameSearch ? view.table : initialTableState(10)
  const type = sameSearch ? view.type ?? 'all' : 'all'
  const visible = type === 'trade' ? encounters.filter((encounter) => encounter.isInGameTrade) : encounters

  const open = async (encounter: EncounterRow) => {
    setOpening(encounter.index)
    try {
      // The query cache can serve an earlier search, so search again to make the Session hold these rows.
      await engine.encounters.search(version, species)
      await engine.encounters.edit(encounter.index)
      await navigate(`${routes.encounterDraft}?${new URLSearchParams({ version: String(version), species: String(species) })}`, { state: { returnToPrevious: true } })
    } catch (error) {
      if (!(error instanceof EngineError)) throw error
      notification.error({ title: "Couldn't open the Pokémon", description: error.message })
    } finally {
      setOpening(undefined)
    }
  }

  return <>
    <Select
      aria-label="Filter encounter type"
      value={type}
      onChange={(next: string) => setView({ version, species, type: next, table: { ...table, page: 1 } })}
      options={[{ value: 'all', label: 'All encounters' }, { value: 'trade', label: 'In-game trades' }]}
      style={{ width: 200 }}
    />
    {type === 'trade' && visible.length === 0 && <span>No in-game trade encounters found for this search.</span>}
    {encounters.length === 0 && alternatives.length > 1 && <Flex gap="small" wrap>
      <span>No encounters in this game. Try:</span>
      {alternatives.filter((entry) => entry.id !== version).map((entry) => (
        <Link key={entry.id} to={routes.encounters({ version: entry.id, species })}>{entry.name}</Link>
      ))}
    </Flex>}
    <EncountersTable encounters={visible} opening={opening} onOpen={open} tableState={table} onTableStateChange={(next) => setView({ version, species, type, table: next })} />
  </>
}
