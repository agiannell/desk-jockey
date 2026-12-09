// Same origin everywhere: the Vite dev server proxies these paths locally, and
// CloudFront routes them in AWS.
const config = {
  loginUrl: '/login'
}

export default config
