import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { RouterProvider } from 'react-router/dom';
import { OfflineBanner } from '@/ui/OfflineBanner';
import { router } from './router';

const queryClient = new QueryClient();

/**
 * Root component: data (TanStack Query) and routing providers. The offline
 * banner sits above the router so it shows on every screen (S16).
 */
export function App(): React.JSX.Element {
  return (
    <QueryClientProvider client={queryClient}>
      <OfflineBanner />
      <RouterProvider router={router} />
    </QueryClientProvider>
  );
}
