const { spawn } = require('node:child_process')
const http = require('node:http')
const path = require('node:path')

const portIndex = process.argv.indexOf('--renderer-port')
const rendererPort = portIndex >= 0 ? process.argv[portIndex + 1] : '8890'
const rootDir = path.resolve(__dirname, '..')

const isWindows = process.platform === 'win32'
const nextBin = path.join(rootDir, 'node_modules', 'next', 'dist', 'bin', 'next')
const electronBin = isWindows
  ? path.join(rootDir, 'node_modules', '.bin', 'electron.cmd')
  : path.join(rootDir, 'node_modules', '.bin', 'electron')

const children = []

function run(command, args, options = {}) {
  const useShell = process.platform === 'win32' && (command.endsWith('.cmd') || command.endsWith('.bat'))
  const child = spawn(command, args, {
    cwd: rootDir,
    stdio: 'inherit',
    shell: useShell,
    env: {
      ...process.env,
      NODE_ENV: 'development',
    },
    ...options,
  })

  children.push(child)
  return child
}

function waitForRenderer(retries = 80) {
  return new Promise((resolve, reject) => {
    let attempts = 0

    const check = () => {
      attempts += 1

      const request = http.get(`http://localhost:${rendererPort}`, (response) => {
        response.resume()
        resolve()
      })

      request.on('error', () => {
        if (attempts >= retries) {
          reject(new Error(`Next no respondio en http://localhost:${rendererPort}`))
          return
        }

        setTimeout(check, 500)
      })
    }

    check()
  })
}

function shutdown() {
  for (const child of children) {
    if (!child.killed) {
      child.kill()
    }
  }
}

process.on('SIGINT', () => {
  shutdown()
  process.exit(0)
})

process.on('SIGTERM', () => {
  shutdown()
  process.exit(0)
})

async function main() {
  console.log(`[dev] Starting Next renderer on port ${rendererPort}...`)
  run(process.execPath, [nextBin, 'dev', '-p', rendererPort, 'renderer'])

  await waitForRenderer()

  console.log('[dev] Renderer is ready. Starting Electron...')
  const electron = run(electronBin, ['app/main.js', '--renderer-port', rendererPort])

  electron.on('exit', (code) => {
    shutdown()
    process.exit(code || 0)
  })
}

main().catch((error) => {
  console.error(`[dev] ${error.message}`)
  shutdown()
  process.exit(1)
})
