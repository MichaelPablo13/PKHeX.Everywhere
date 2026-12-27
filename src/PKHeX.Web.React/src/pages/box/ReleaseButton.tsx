import { useState } from 'react'
import { App, Button, Popconfirm } from 'antd'
import { EngineError, type PokemonSummary } from '@pkhex-everywhere/engine'
import { useEngine } from '@pkhex-everywhere/react'

export function ReleaseButton({ pokemon, crystal, onReleased }: { pokemon: PokemonSummary; crystal: boolean; onReleased: () => void }) {
  const engine = useEngine()
  const { notification } = App.useApp()
  const [releasing, setReleasing] = useState(false)

  const release = async () => {
    setReleasing(true)
    try {
      await engine.box.release(pokemon.at, pokemon.id)
      onReleased()
      notification.success({ title: `${pokemon.species} released` })
    } catch (error) {
      if (!(error instanceof EngineError)) throw error
      notification.error({ title: "Couldn't release the Pokémon", description: error.message })
    } finally {
      setReleasing(false)
    }
  }

  return <Popconfirm
    title={`Release ${pokemon.nickname}?`}
    description={crystal
      ? 'This removes it from the save. If no other copy is in your boxes, party or daycare, its caught record is cleared. Seen stays unchanged.'
      : 'This removes it from the save. Its Pokédex record stays unchanged.'}
    okText="Release"
    okButtonProps={{ danger: true, loading: releasing }}
    cancelText="Cancel"
    onConfirm={release}
  >
    <Button danger type="link" loading={releasing}>Release</Button>
  </Popconfirm>
}
