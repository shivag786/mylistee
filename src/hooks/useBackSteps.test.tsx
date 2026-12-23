import { useState } from 'react'
import { act, render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, Route, Routes, useLocation, useNavigate } from 'react-router-dom'
import { describe, expect, it } from 'vitest'
import { useBackSteps } from './useBackSteps'

let pressBack = () => {}

function Shell() {
  const navigate = useNavigate()
  const { state } = useLocation()
  pressBack = () => act(() => void navigate(-1))
  return <p>entry {(state as { backStep?: number } | null)?.backStep ?? 0}</p>
}

function Bill() {
  const [depth, setDepth] = useState(0)
  useBackSteps(depth, setDepth)
  return (
    <>
      <p>step {depth}</p>
      {[0, 1, 2].map((d) => (
        <button key={d} onClick={() => setDepth(d)}>
          go {d}
        </button>
      ))}
    </>
  )
}

function setup() {
  render(
    <MemoryRouter initialEntries={['/home', '/bill']} initialIndex={1}>
      <Shell />
      <Routes>
        <Route path="/home" element={<p>home</p>} />
        <Route path="/bill" element={<Bill />} />
      </Routes>
    </MemoryRouter>,
  )
}

const at = (step: number) =>
  waitFor(() => {
    expect(screen.getByText(`step ${step}`)).toBeTruthy()
    expect(screen.getByText(`entry ${step}`)).toBeTruthy()
  })

describe('useBackSteps', () => {
  it('Back closes one step at a time, then leaves the page', async () => {
    setup()
    await userEvent.click(screen.getByText('go 1'))
    await at(1)
    await userEvent.click(screen.getByText('go 2'))
    await at(2)
    pressBack()
    await at(1)
    pressBack()
    await at(0)
    pressBack()
    expect(await screen.findByText('home')).toBeTruthy()
  })

  it('a step closed on screen leaves nothing behind for Back', async () => {
    setup()
    await userEvent.click(screen.getByText('go 2'))
    await at(2)
    await userEvent.click(screen.getByText('go 0'))
    await at(0)
    pressBack()
    expect(await screen.findByText('home')).toBeTruthy()
  })
})
