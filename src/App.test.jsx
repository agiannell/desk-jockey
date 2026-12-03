import { render, screen } from '@testing-library/react'
import { Provider } from 'react-redux'
import { MemoryRouter } from 'react-router'
import { describe, expect, it, vi } from 'vitest'
import axios from 'axios'
import App from './App'
import { createAppStore } from './ducks/Store'

vi.mock('axios')

describe('App', () => {
  it('shows the Spotify login link on the landing page when there is no session token', async () => {
    axios.get.mockRejectedValue(new Error('spotify token not found'))

    render(
      <Provider store={createAppStore()}>
        <MemoryRouter initialEntries={['/']}>
          <App />
        </MemoryRouter>
      </Provider>
    )

    const loginLinks = await screen.findAllByRole('link', { name: /login with spotify/i })
    expect(loginLinks[0]).toHaveAttribute('href', expect.stringMatching(/\/login$/))
    expect(axios.get).toHaveBeenCalledWith('/pizza')
  })
})
