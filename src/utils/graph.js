// Project types and graph utilities

export const DEFAULT_PROJECT_TYPES = {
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
};

export function getDefaultMetaForType(typeName) {
  if (!typeName) return { color: '#94a3b8', shape: 'rectangle' };
  for (const group of Object.values(DEFAULT_PROJECT_TYPES)) {
    const found = group.find((t) => t.name === typeName);
    if (found) return { color: found.color, shape: found.shape };
  }
  return { color: '#94a3b8', shape: 'rectangle' };
}

export function hierarchyToGraph(hRoots) {
  const nodes = [];
  const edges = [];
  const depthCounts = new Map();

  const place = (n, depth = 0, parentId = null) => {
    const count = depthCounts.get(depth) || 0;
    depthCounts.set(depth, count + 1);

    const id = n.id || `${n.nodeType || 'node'}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;

    const meta = getDefaultMetaForType(n.nodeType || n.data?.nodeType);
    const label = n.label || n.data?.label || (n.nodeType || 'Node');
    const description = n.description ?? n.data?.description ?? '';
    const notes = n.notes ?? n.data?.notes ?? '';

    const x = 80 + count * 260;
    const y = 80 + depth * 160;

    nodes.push({
      id,
      type: 'customNode',
      position: { x, y },
      data: { label, nodeType: n.nodeType || n.data?.nodeType, color: meta.color, shape: meta.shape, description, notes },
    });

    if (parentId) edges.push({ id: `e-${parentId}-${id}`, source: parentId, target: id });

    const children = Array.isArray(n.children) ? n.children : [];
    children.forEach((c) => place(c, depth + 1, id));
  };

  (Array.isArray(hRoots) ? hRoots : [hRoots]).forEach((r) => place(r, 0, null));
  return { nodes, edges };
}

export function convertToYaml(obj, indent = 0) {
  const spaces = '  '.repeat(indent);
  if (Array.isArray(obj)) return obj.map((v) => `${spaces}- ${convertToYaml(v, indent + 1)}`).join('\n');
  if (obj && typeof obj === 'object') {
    return Object.entries(obj)
      .map(([k, v]) => (typeof v === 'object' ? `${spaces}${k}:\n${convertToYaml(v, indent + 1)}` : `${spaces}${k}: ${v}`))
      .join('\n');
  }
  return String(obj);
}

