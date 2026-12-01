import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import App from './App.jsx';
import './index.css';

// StrictMode намеренно вызывает reducer и эффекты дважды в dev-режиме.
// Именно поэтому наш движок обязан быть чистым (см. engine/rng.js).
createRoot(document.getElementById('root')).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
