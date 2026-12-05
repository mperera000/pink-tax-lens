// Public backend URL only. Never put API keys in the app: they live in Vercel env vars.
export const API_URL = process.env.EXPO_PUBLIC_API_URL ?? 'https://pink-tax-lens.vercel.app';
