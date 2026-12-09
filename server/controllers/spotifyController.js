const SCOPES =
  'streaming user-read-private user-read-email user-read-playback-state user-modify-playback-state user-library-read user-library-modify playlist-read-private playlist-modify-public playlist-modify-private';

const encodeBasicAuth = (clientId, clientSecret) =>
  Buffer.from(`${clientId}:${clientSecret}`).toString('base64');

// Built from the host the browser used, so one deploy works on its CloudFront
// domain and on its own. Spotify only accepts URIs registered in its dashboard.
const redirectUri = req => `${req.protocol}://${req.host}/callback`;

module.exports = {
  spotifyLogin: (req, res) => {
    const { spotify } = req.app.get('config');
    const params = new URLSearchParams({
      response_type: 'code',
      client_id: spotify.clientId,
      scope: SCOPES,
      redirect_uri: redirectUri(req),
    });
    res.redirect(`https://accounts.spotify.com/authorize?${params}`);
  },
  spotifyCallback: async (req, res) => {
    const { spotify } = req.app.get('config');
    const response = await fetch('https://accounts.spotify.com/api/token', {
      method: 'POST',
      headers: {
        Authorization: 'Basic ' + encodeBasicAuth(spotify.clientId, spotify.clientSecret),
      },
      body: new URLSearchParams({
        code: req.query.code ?? '',
        redirect_uri: redirectUri(req),
        grant_type: 'authorization_code',
      }),
    });
    const body = await response.json();

    if (!response.ok) {
      console.log('Could not fetch spotify token: ', body.error_description ?? body.error);
      return res.status(400).send({ error: body.error, message: body.error_description });
    }

    req.session.token = body.access_token;
    res.redirect('/');
  },
  pizza: (req, res) => {
    if (req.session.token) {
      res.status(200).send({ token: req.session.token, message: 'token found' });
    } else res.status(404).send({ token: null, message: 'spotify token not found' });
  },
};
