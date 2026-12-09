import { createBrowserRouter } from 'react-router';
import { HomePage } from '@/pages/home/HomePage';

/** Routes of the app. Navigation and the other tabs arrive in F02. */
export const router = createBrowserRouter([
  { path: '/', element: <HomePage /> },
]);
