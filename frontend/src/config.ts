export const config = {
  keycloak: {
    url: import.meta.env.VITE_KEYCLOAK_URL || 'https://keycloak-lab.orbb.li',
    realm: import.meta.env.VITE_KEYCLOAK_REALM || 'binance-transfers',
    clientId: import.meta.env.VITE_KEYCLOAK_CLIENT_ID || 'binance-subacc-app',
  },
  api: {
    baseUrl: import.meta.env.VITE_API_BASE_URL || 'http://localhost:3000',
  },
};
