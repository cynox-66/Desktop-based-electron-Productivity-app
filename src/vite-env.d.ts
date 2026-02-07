/// <reference types="vite/client" />
/// <reference types="vite-plugin-electron/client" />

interface Window {
    ipcRenderer: {
        invoke<T = any>(channel: string, ...args: any[]): Promise<T>
        send(channel: string, ...args: any[]): void
        on(channel: string, listener: (...args: any[]) => void): () => void
        off(channel: string, ...args: any[]): void
    }
}
