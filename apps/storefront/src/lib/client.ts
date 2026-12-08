import { createClient, InferClient } from '@mercurjs/client';

type Routes = Record<string, unknown>;

const MEDUSA_BACKEND_URL = process.env.MEDUSA_BACKEND_URL || 'http://localhost:9000';

// Marks every request as coming from the storefront, so the API does not rate
// limit it as an outside caller. Server-only: the value never reaches the browser.
const STOREFRONT_SHARED_SECRET = process.env.STOREFRONT_SHARED_SECRET;

export const sdk: InferClient<Routes> = createClient({
  baseUrl: MEDUSA_BACKEND_URL,
  fetchOptions: {
    headers: {
      'x-publishable-api-key': process.env.NEXT_PUBLIC_MEDUSA_PUBLISHABLE_KEY as string,
      ...(STOREFRONT_SHARED_SECRET ? { 'x-storefront-secret': STOREFRONT_SHARED_SECRET } : {}),
    },
  },
});
