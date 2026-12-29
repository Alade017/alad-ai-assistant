export interface EnvironmentConfig {
  apiBaseUrl: string | null
  isMockMode: boolean
}

const viteEnv = (import.meta as ImportMeta & { env?: Record<string, string | boolean | undefined> }).env

export const environment: EnvironmentConfig = {
  apiBaseUrl: typeof viteEnv?.VITE_API_BASE_URL === 'string' && viteEnv.VITE_API_BASE_URL.trim()
    ? viteEnv.VITE_API_BASE_URL
    : null,
  isMockMode: viteEnv?.VITE_USE_MOCK_DATA !== 'false',
}
