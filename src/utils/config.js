// Client-side config loader/saver for project/node types (localStorage only)

const STORAGE_KEY = 'cg-config';

const DEFAULT_FALLBACK = {
  projectTypes: {
    'IT Systems': [
      { name: 'Service', color: '#60a5fa', shape: 'rectangle' },
      { name: 'API', color: '#34d399', shape: 'circle' },
      { name: 'Database', color: '#fbbf24', shape: 'diamond' },
      { name: 'Team', color: '#f87171', shape: 'ellipse' },
    ],
    'Healthcare Systems': [
      { name: 'EHR', color: '#6366f1', shape: 'rectangle' },
      { name: 'HL7 Interface', color: '#34d399', shape: 'ellipse' },
      { name: 'FHIR API', color: '#fbbf24', shape: 'diamond' },
      { name: 'Compliance', color: '#f87171', shape: 'circle' },
    ],
    'Medical Supplies': [
      { name: 'Inventory', color: '#60a5fa', shape: 'rectangle' },
      { name: 'Shipment', color: '#34d399', shape: 'diamond' },
      { name: 'Customer', color: '#fbbf24', shape: 'ellipse' },
      { name: 'Insurance', color: '#f87171', shape: 'circle' },
    ],
  },
};

export async function loadConfig() {
  try {
    const stored = localStorage.getItem(STORAGE_KEY);
    if (stored) return JSON.parse(stored);
  } catch {}

  try {
    const res = await fetch('/config.json', { cache: 'no-cache' });
    if (res.ok) {
      const data = await res.json();
      return data && data.projectTypes ? data : DEFAULT_FALLBACK;
    }
  } catch {}

  return DEFAULT_FALLBACK;
}

export function saveConfig(cfg) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(cfg));
  } catch {}
  return cfg;
}

export function exportConfig(cfg) {
  const blob = new Blob([JSON.stringify(cfg, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = 'config.json';
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}
