const config = require('../config')

const encodeBasicAuth = (clientId, clientSecret) =>
  Buffer.from(`${clientId}:${clientSecret}`).toString('base64')

module.exports = {
  spotifyLogin: (_req, res) => {
    const params = {
      response_type: 'code',
      client_id: config.spotify.clientId,
      scope:
        'streaming user-read-private user-read-email user-read-playback-state user-modify-playback-state user-library-read user-library-modify playlist-read-private playlist-modify-public playlist-modify-private',
      redirect_uri: config.spotify.redirectUri
    }
    let spotifyAuthParams = new URLSearchParams(params)
    res.redirect(
      'https://accounts.spotify.com/authorize?' + spotifyAuthParams.toString()
    )
  },
  spotifyCallback: async (req, res) => {
    const response = await fetch('https://accounts.spotify.com/api/token', {
      method: 'POST',
      headers: {
        Authorization:
          'Basic ' + encodeBasicAuth(config.spotify.clientId, config.spotify.clientSecret)
      },
      body: new URLSearchParams({
        code: req.query.code ?? '',
        redirect_uri: config.spotify.redirectUri,
        grant_type: 'authorization_code'
      })
    })
    const body = await response.json()

    if (!response.ok) {
      console.log('Could not fetch spotify token: ', body.error_description ?? body.error)
      return res.status(400).send({ error: body.error, message: body.error_description })
    }

    req.session.token = body.access_token
    res.redirect(`${config.callbackBaseUrl}/`)
  },
  pizza: (req, res) => {
    if (req.session.token) {
      res.status(200).send({token: req.session.token, message: 'token found'})
    } else res.status(404).send({token: null, message: 'spotify token not found'})
  }
}
