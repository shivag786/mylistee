import { act, render } from '@testing-library/react'
import { MemoryRouter, useNavigate, type NavigateFunction } from 'react-router-dom'
import { beforeEach, expect, it, vi } from 'vitest'
import { ScrollToTop } from './ScrollToTop'

const scrollTo = vi.fn()
let go: NavigateFunction

function Page() {
  go = useNavigate()
  return <ScrollToTop />
}

beforeEach(() => {
  scrollTo.mockReset()
  vi.stubGlobal('scrollTo', scrollTo)
})

it('starts a newly opened page at the top, and leaves Back and in-page changes alone', async () => {
  render(<MemoryRouter><Page /></MemoryRouter>)
  expect(scrollTo).not.toHaveBeenCalled()

  await act(async () => go('/business/cafe'))
  expect(scrollTo).toHaveBeenCalledTimes(1)
  expect(scrollTo).toHaveBeenCalledWith(expect.objectContaining({ top: 0 }))

  await act(async () => go('/business/cafe?table=4#cart'))
  expect(scrollTo).toHaveBeenCalledTimes(1)

  await act(async () => go('/business/other'))
  expect(scrollTo).toHaveBeenCalledTimes(2)
  await act(async () => go(-1))
  expect(scrollTo).toHaveBeenCalledTimes(2)
})
