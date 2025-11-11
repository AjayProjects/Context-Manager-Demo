import React from 'react';
import ReactDOM from 'react-dom/client';
// Tailwind is built via CLI into tailwind.output.css
import './tailwind.output.css';
import ContextGraphBuilder from './ContextGraphBuilder';

const root = ReactDOM.createRoot(document.getElementById('root'));
root.render(
  <React.StrictMode>
    <ContextGraphBuilder />
  </React.StrictMode>
);
