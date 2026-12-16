import { createHashRouter } from 'react-router-dom';
import { App } from './App.tsx';
import { SectionRedirect, SectionRoute } from './routing/SectionRoute.tsx';

// Hash routing for a static-hosted SPA (base './'): no server fallback needed. The optional
// `:detail` selection lives in the URL; views read it via useParams, not a store.
export const router = createHashRouter([
  {
    path: '/',
    element: <App />,
    children: [
      { index: true, element: <SectionRedirect /> },
      // Single optional-param route (not two) so the view stays mounted when a selection is
      // added/cleared - only the `detail` param changes, no remount of table/scroll state.
      { path: ':section/:detail?', element: <SectionRoute /> },
      { path: '*', element: <SectionRedirect /> },
    ],
  },
]);
