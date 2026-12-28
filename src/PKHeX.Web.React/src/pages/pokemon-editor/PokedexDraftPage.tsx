import { useEffect, useState } from 'react'
import { App, Button, Flex, Result, Spin } from 'antd'
import { draftHandle, EngineError } from '@pkhex-everywhere/engine'
import { useEngine } from '@pkhex-everywhere/react'
import { Link, useLocation, useNavigate as useRouterNavigate } from 'react-router'
import { useNavigate } from '../../host'
import { routes } from '../../routes'
import { DraftEditor } from './DraftEditor'

export default function PokedexDraftPage({ returnTo = routes.pokedex, origin = 'Pokédex' }: { returnTo?: string; origin?: string }) {
  const engine = useEngine()
  const navigate = useNavigate()
  const navigateHistory = useRouterNavigate()
  const returnToPrevious = (useLocation().state as { returnToPrevious?: boolean } | null)?.returnToPrevious === true
  const { notification } = App.useApp()
  const [phase, setPhase] = useState<'opening' | 'editing' | 'adding' | 'missing'>('opening')

  useEffect(() => {
    let current = true
    void engine.pokemon.get(draftHandle).then(
      () => { if (current) setPhase('editing') },
      (error: unknown) => {
        if (!current) return
        if (error instanceof EngineError && error.code === 'no-draft') setPhase('missing')
        else {
          setPhase('missing')
          notification.error({ title: "Couldn't open the Pokémon", description: error instanceof Error ? error.message : String(error) })
        }
      },
    )
    return () => { current = false }
  }, [engine, notification])

  const add = async () => {
    setPhase('adding')
    try {
      const added = await engine.pokemon.addToBox()
      notification.success({ title: 'Pokémon added to your box' })
      if (returnToPrevious) await navigateHistory(-1)
      else await navigate(routes.pokemon(added), { replace: true })
    } catch (error) {
      setPhase('editing')
      if (!(error instanceof EngineError)) throw error
      notification.error({ title: "Couldn't add the Pokémon", description: error.message })
    }
  }

  if (phase === 'opening' || phase === 'adding') return <Spin />
  if (phase === 'missing') return <Result status="404" title={`No ${origin} draft is open`} extra={<Link to={returnTo}>Open {origin}</Link>} />
  return <DraftEditor actions={<Flex gap="small">
    {returnToPrevious ? <Button type="link" onClick={() => void navigateHistory(-1)}>Cancel</Button> : <Link to={returnTo}>Cancel</Link>}
    <Button type="primary" onClick={() => void add()}>Add to box</Button>
  </Flex>} />
}
