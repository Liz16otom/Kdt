import { NextConfig } from 'next'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const rendererRoot = path.dirname(fileURLToPath(import.meta.url))
const workspaceRoot = path.resolve(rendererRoot, '..')

const config: NextConfig = {
  distDir: process.env.NODE_ENV === 'production' ? '../app' : '.next',
  turbopack: {
    root: workspaceRoot,
  },
  trailingSlash: false,
  allowedDevOrigins: [
    'http://localhost:8889',
    'http://127.0.0.1:8889',
    'http://192.168.56.1:8889',
    // Allow local dev host used when starting from the workspace root
    'http://localhost:8890',
    'http://127.0.0.1:8890',
    'http://192.168.56.1:8890',
  ],
  images: {
    unoptimized: true,
  },
}

export default config
