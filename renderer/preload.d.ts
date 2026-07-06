export interface IpcHandler {
  send<T>(channel: string, data: T): void
  on<T>(channel: string, listener: (data: T) => void): void
}

declare global {
  interface Window {
    ipc: IpcHandler
  }
}
