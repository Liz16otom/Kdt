import { app, BrowserWindow } from 'electron'
import serve from 'electron-serve'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const isDev = process.env.NODE_ENV === 'development'

const portIndex = process.argv.indexOf('--renderer-port')
const rendererPort = portIndex >= 0 ? process.argv[portIndex + 1] : '8890'
const loadStaticApp = serve({ directory: __dirname })

async function createWindow() {
  const mainWindow = new BrowserWindow({
    width: 1280,
    height: 820,
    minWidth: 1024,
    minHeight: 700,
    autoHideMenuBar: true,
    webPreferences: {
      contextIsolation: true,
      nodeIntegration: false,
    },
  })

  if (isDev) {
    await mainWindow.webContents.session.clearCache()
await mainWindow.webContents.session.clearStorageData()
  }

  if (isDev) {  
    await mainWindow.loadURL(`http://localhost:${rendererPort}`)
    return
  }

  await loadStaticApp(mainWindow)
}

app.whenReady().then(createWindow)

app.on('activate', () => {
  if (BrowserWindow.getAllWindows().length === 0) {
    createWindow()
  }
})

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') {
    app.quit()
  }
})
