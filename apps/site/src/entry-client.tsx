import { createRoot, hydrateRoot } from 'react-dom/client';

import { App } from './App';

const root = document.querySelector('#root');
if (!root) throw new Error('#root is missing from index.html');

// The built page is prerendered; `vite dev` serves an empty root.
if (root.hasChildNodes()) hydrateRoot(root, <App />);
else createRoot(root).render(<App />);
