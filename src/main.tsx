import {createRoot} from 'react-dom/client';
import App from './App.tsx';
import {isNative} from './utils/platform.js';
import './fonts.css';
import './index.css';

// The Android app already carries its files; a service worker there could serve stale ones after an update.
if (!isNative) {
  import('virtual:pwa-register').then(({registerSW}) => registerSW({immediate: true}));
}

createRoot(document.getElementById('root')!).render(<App />);
