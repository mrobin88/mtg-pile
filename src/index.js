import React from 'react';
import { createRoot } from 'react-dom/client';
import './index.css';
import App from './App';
import * as serviceWorker from '../src/utils/serviceWorker';
import { BrowserRouter as Router } from 'react-router-dom';
import { initializeNative } from './utils/nativeShell';

const container = document.getElementById('root');
const root = createRoot(container);

root.render(
  <Router future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>
    <App />
  </Router>
);

// Status bar, splash screen, and the Android back button. All no-ops on the web.
initializeNative();

// If you want your app to work offline and load faster, you can change
// unregister() to register() below. Note this comes with some pitfalls.
// Learn more about service workers: https://bit.ly/CRA-PWA
serviceWorker.unregister();
