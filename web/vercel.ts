import { env } from 'node:process'

function getApiOrigin(value: string | undefined) {
  const url = URL.parse(value?.trim() ?? '')
  if (
    url?.protocol !== 'https:' ||
    url.username ||
    url.password ||
    url.pathname !== '/' ||
    url.search ||
    url.hash
  ) {
    throw new Error('Set API_ORIGIN on Vercel to the HTTPS origin of the Express backend.')
  }

  return url.origin
}

const apiOrigin = getApiOrigin(env.API_ORIGIN)

export const config = {
  framework: 'vite',
  rewrites: [
    { source: '/api/:path*', destination: `${apiOrigin}/api/:path*` },
    { source: '/(.*)', destination: '/index.html' },
  ],
}
