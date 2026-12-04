const SPOTIFY_API_URL = 'https://api.spotify.com/v1'

async function spotifyRequest(accessToken, path, { method = 'GET', body } = {}) {
  const response = await fetch(`${SPOTIFY_API_URL}${path}`, {
    method,
    headers: {
      Authorization: `Bearer ${accessToken}`,
      ...(body && { 'Content-Type': 'application/json' })
    },
    body: body && JSON.stringify(body)
  })

  if (!response.ok) {
    throw new Error(`Spotify ${method} ${path} failed with status ${response.status}`)
  }

  const text = await response.text()
  return text ? JSON.parse(text) : null
}

export const getCurrentUser = (accessToken) => spotifyRequest(accessToken, '/me')

export const getUserPlaylists = (accessToken, userId) =>
  spotifyRequest(accessToken, `/users/${userId}/playlists`)

export const getPlaylistTracks = (accessToken, playlistId) =>
  spotifyRequest(accessToken, `/playlists/${playlistId}/tracks`)

export const getPlaybackState = (accessToken) => spotifyRequest(accessToken, '/me/player')

export const addToQueue = (accessToken, trackUri) =>
  spotifyRequest(accessToken, `/me/player/queue?${new URLSearchParams({ uri: trackUri })}`, {
    method: 'POST'
  })

export const play = (accessToken, { uris, positionMs }) =>
  spotifyRequest(accessToken, '/me/player/play', {
    method: 'PUT',
    body: { uris, position_ms: positionMs }
  })
