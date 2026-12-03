const baseUrl = import.meta.env.VITE_BASE_URL

// The Express server is only reachable on :4004 directly in production;
// locally VITE_BASE_URL already points straight at the dev server.
const socketUrl = import.meta.env.PROD ? `${baseUrl}:4004/` : `${baseUrl}/`

const config = {
  baseUrl,
  loginUrl: `${baseUrl}/login`,
  socketUrl
}

export default config
