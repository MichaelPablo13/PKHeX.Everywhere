import { act } from 'react'
import { App } from 'antd'
import type { PokemonSummary } from '@pkhex-everywhere/engine'
import { beforeAll, beforeEach, expect, it, vi } from 'vitest'
import { render } from '../../testing/render'
import { ReleaseButton } from './ReleaseButton'

const { release } = vi.hoisted(() => ({ release: vi.fn().mockResolvedValue(undefined) }))
vi.mock('@pkhex-everywhere/react', () => ({ useEngine: () => ({ box: { release } }) }))

const pokemon = {
  id: 'mew-1',
  at: { source: 'box', box: 0, slot: 1 },
  species: 'Mew',
  nickname: 'Mew',
} as PokemonSummary

beforeAll(() => {
  vi.stubGlobal('matchMedia', () => ({ matches: false, addEventListener: () => {}, removeEventListener: () => {} }))
  vi.stubGlobal('ResizeObserver', class {
    observe() {}
    unobserve() {}
    disconnect() {}
  })
})
beforeEach(() => vi.clearAllMocks())

it('releases only after confirmation and describes the Crystal Pokédex rule', async () => {
  const onReleased = vi.fn()
  const { container } = render(<App><ReleaseButton pokemon={pokemon} crystal onReleased={onReleased} /></App>)
  await act(async () => { container.querySelector('button')!.click() })
  expect(release).not.toHaveBeenCalled()
  expect(document.body.textContent).toContain('its caught record is cleared')
  const buttons = [...document.body.querySelectorAll('button')]
  await act(async () => { buttons.find((button) => button.textContent === 'Release' && !container.contains(button))!.click() })
  expect(release).toHaveBeenCalledWith(pokemon.at, pokemon.id)
  expect(onReleased).toHaveBeenCalledOnce()
})

it('does not release on cancel', async () => {
  const { container } = render(<App><ReleaseButton pokemon={pokemon} crystal={false} onReleased={vi.fn()} /></App>)
  await act(async () => { container.querySelector('button')!.click() })
  expect(document.body.textContent).toContain('Its Pokédex record stays unchanged')
  await act(async () => { [...document.body.querySelectorAll('button')].find((button) => button.textContent === 'Cancel')!.click() })
  expect(release).not.toHaveBeenCalled()
})
