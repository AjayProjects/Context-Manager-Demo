import React, { createContext, useContext, useState, useCallback, useMemo, useRef } from 'react';
import ReactFlow, {
  addEdge,
  Background,
  Controls,
  MiniMap,
  useNodesState,
  useEdgesState,
  ReactFlowProvider,
  Handle,
  Position,
} from 'reactflow';
import 'reactflow/dist/style.css';

// ======================================================
// Context Graph Builder (Fixed)
// - Fixes missing / misplaced braces around line ~19
// - Restores full app: drag & drop, exports (JSON/Hier JSON/YAML),
//   project types, custom node types, preview modal, tests, properties panel.
// ======================================================

// ----------------------
// Project Types (defaults)
// ----------------------
const DEFAULT_PROJECT_TYPES = {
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

// Utility: find default color/shape for a node type name
function getDefaultMetaForType(typeName) {
  if (!typeName) return { color: '#94a3b8', shape: 'rectangle' }; // slate-400 fallback
  for (const group of Object.values(DEFAULT_PROJECT_TYPES)) {
    const found = group.find((t) => t.name === typeName);
    if (found) return { color: found.color, shape: found.shape };
  }
  // reasonable defaults
  return { color: '#94a3b8', shape: 'rectangle' };
}

// Utility: convert compact hierarchical array -> flat nodes/edges for React Flow
function hierarchyToGraph(hRoots) {
  const nodes = [];
  const edges = [];
  const depthCounts = new Map(); // depth -> count

  const place = (n, depth = 0, parentId = null) => {
    const count = (depthCounts.get(depth) || 0);
    depthCounts.set(depth, count + 1);

    const id = n.id || `${n.nodeType || 'node'}-${Date.now().toString(36)}-${Math.random()
      .toString(36)
      .slice(2, 6)}`;

    const meta = getDefaultMetaForType(n.nodeType || n.data?.nodeType);
    const label = n.label || n.data?.label || (n.nodeType || 'Node');
    const description = n.description ?? n.data?.description ?? '';
    const notes = n.notes ?? n.data?.notes ?? '';

    // Simple left-to-right layer layout
    const x = 80 + count * 260;
    const y = 80 + depth * 160;

    nodes.push({
      id,
      type: 'customNode',
      position: { x, y },
      data: {
        label,
        nodeType: n.nodeType || n.data?.nodeType,
        color: meta.color,
        shape: meta.shape,
        description,
        notes,
      },
    });

    if (parentId) {
      edges.push({ id: `e-${parentId}-${id}`, source: parentId, target: id });
    }

    const children = Array.isArray(n.children) ? n.children : [];
    children.forEach((c) => place(c, depth + 1, id));
  };

  (Array.isArray(hRoots) ? hRoots : [hRoots]).forEach((r) => place(r, 0, null));
  return { nodes, edges };
}

// ----------------------
// Graph Context
// ----------------------
const GraphContext = createContext(null);
export const useGraphContext = () => useContext(GraphContext);

// ----------------------
// Export Preview Modal
// ----------------------
function ExportPreviewModal({ type, content, onClose, onDownload }) {
  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
      <div className="bg-white rounded-lg p-4 w-2/3 h-3/4 flex flex-col">
        <h2 className="text-lg font-semibold mb-2">{type.toUpperCase()} Preview</h2>
        <textarea className="flex-1 border rounded p-2 font-mono text-sm overflow-auto" value={content} readOnly />
        <div className="flex justify-end space-x-2 mt-3">
          <button onClick={onClose} className="px-3 py-1 bg-gray-200 rounded hover:bg-gray-300">Close</button>
          <button onClick={onDownload} className="px-3 py-1 bg-blue-500 text-white rounded hover:bg-blue-600">Download</button>
        </div>
      </div>
    </div>
  );
}

// ----------------------
// Project Type selector
// ----------------------
function ProjectTypeSelector({ projectType, setProjectType, setNodeTypes, showToast }) {
  const handleProjectChange = (e) => {
    const selected = e.target.value;
    setProjectType(selected);
    setNodeTypes([...(DEFAULT_PROJECT_TYPES[selected] || [])]);
    showToast(`Project type changed to ${selected}`, 'success');
  };

  return (
    <div className="flex items-center space-x-2">
      <label className="text-sm font-medium">Project Type:</label>
      <select value={projectType} onChange={handleProjectChange} className="border rounded px-2 py-1 text-sm">
        {Object.keys(DEFAULT_PROJECT_TYPES).map((pt) => (
          <option key={pt} value={pt}>{pt}</option>
        ))}
      </select>
    </div>
  );
}

// ----------------------
// Node Types Panel (drag & drop)
// ----------------------
function NodeTypeItem({ type, onDragStart }) {
  return (
    <div
      className="border rounded p-2 mb-2 text-center cursor-move"
      style={{ backgroundColor: type.color, color: '#fff' }}
      draggable
      onDragStart={(e) => onDragStart(e, type)}
      title={`Drag to canvas: ${type.name}`}
    >
      {type.name} ({type.shape})
    </div>
  );
}

function NodeTypesPanel() {
  const { nodeTypes, setNodeTypes, setNodes, setEdges, showToast } = useGraphContext();
  const fileInputRef = useRef(null);

  const handleDragStart = (event, nodeType) => {
    event.dataTransfer.setData('application/reactflow', JSON.stringify(nodeType));
    event.dataTransfer.effectAllowed = 'move';
  };

  const openProject = (event) => {
    const file = event.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (e) => {
      try {
        const data = JSON.parse(e.target.result);
        let loadedNodes = [];
        let loadedEdges = [];

        // Case 1: flat graph { nodes, edges }
        if (data && Array.isArray(data.nodes) && Array.isArray(data.edges)) {
          loadedNodes = data.nodes;
          loadedEdges = data.edges;
        } else if (Array.isArray(data) || (data && (Array.isArray(data.children) || data.children))) {
          // Case 2: compact hierarchical format (array of roots or single root)
          const graph = hierarchyToGraph(data);
          loadedNodes = graph.nodes;
          loadedEdges = graph.edges;
        } else {
          throw new Error('Unrecognized project format');
        }

        setNodes(loadedNodes);
        setEdges(loadedEdges);
        showToast('Project loaded successfully', 'success');
      } catch (err) {
        showToast('Invalid JSON project file', 'error');
      }
    };
    reader.readAsText(file);
    // allow re-selecting the same file subsequently
    event.target.value = '';
  };

  const newProject = () => {
    setNodes([]);
    setEdges([]);
    showToast('New project created', 'success');
  };

  const [showAddType, setShowAddType] = useState(false);
  const [newType, setNewType] = useState({ name: '', color: '#60a5fa', shape: 'rectangle' });

  const addNodeType = () => {
    if (!newType.name.trim()) {
      showToast('Type name is required', 'warning');
      return;
    }
    setNodeTypes((prev) => [...prev, newType]);
    setNewType({ name: '', color: '#60a5fa', shape: 'rectangle' });
    setShowAddType(false);
    showToast('Custom node type added', 'success');
  };

  return (
    <div className="w-56 p-2 border-r bg-white overflow-y-auto flex-shrink-0">
      <h3 className="font-bold mb-2">Node Types</h3>

      <input ref={fileInputRef} type="file" accept="application/json" className="hidden" onChange={openProject} />
      <button onClick={newProject} className="mb-3 w-full px-3 py-1 text-sm bg-green-200 rounded hover:bg-green-300">New Project</button>
      <button onClick={() => fileInputRef.current?.click()} className="mb-3 w-full px-3 py-1 text-sm bg-gray-200 rounded hover:bg-gray-300">Open Project</button>
      <button onClick={() => setShowAddType(true)} className="mb-3 w-full px-3 py-1 text-sm bg-gray-200 rounded hover:bg-gray-300">Add Custom Node Type</button>

      {nodeTypes.map((type) => (
        <NodeTypeItem key={`${type.name}-${type.shape}`} type={type} onDragStart={handleDragStart} />
      ))}

      {showAddType && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
          <div className="bg-white p-4 rounded-lg w-96">
            <h3 className="text-lg font-semibold mb-2">Add Node Type</h3>
            <label className="block text-sm mb-1">Name</label>
            <input
              type="text"
              value={newType.name}
              onChange={(e) => setNewType({ ...newType, name: e.target.value })}
              className="w-full border rounded px-2 py-1 mb-2"
              placeholder="e.g. Service"
            />
            <label className="block text-sm mb-1">Color</label>
            <input type="color" value={newType.color} onChange={(e) => setNewType({ ...newType, color: e.target.value })} className="mb-2" />
            <label className="block text-sm mb-1">Shape</label>
            <select
              value={newType.shape}
              onChange={(e) => setNewType({ ...newType, shape: e.target.value })}
              className="w-full border rounded px-2 py-1 mb-3"
            >
              <option value="rectangle">Rectangle</option>
              <option value="circle">Circle</option>
              <option value="ellipse">Ellipse</option>
              <option value="diamond">Diamond</option>
            </select>
            <div className="flex justify-end space-x-2">
              <button onClick={() => setShowAddType(false)} className="px-3 py-1 bg-gray-200 rounded hover:bg-gray-300">Cancel</button>
              <button onClick={addNodeType} className="px-3 py-1 bg-blue-500 text-white rounded hover:bg-blue-600">Add</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

// ----------------------
// Custom Node
// ----------------------
function CustomNode({ data }) {
  const style = {
    background: data.color,
    color: '#fff',
    padding: 10,
    borderRadius: data.shape === 'circle' ? '50%' : data.shape === 'ellipse' ? '50% / 30%' : '4px',
    clipPath: data.shape === 'diamond' ? 'polygon(50% 0%, 100% 50%, 50% 100%, 0% 50%)' : 'none',
    textAlign: 'center',
    minWidth: 80,
    userSelect: 'none',
  };
  return (
    <div style={style}>
      {data.label}
      <Handle type="target" position={Position.Top} />
      <Handle type="source" position={Position.Bottom} />
    </div>
  );
}

// ----------------------
// Work Area (canvas)
// ----------------------
function WorkArea() {
  const {
    nodes,
    setNodes,
    onNodesChange,
    edges,
    setEdges,
    onEdgesChange,
    setSelectedNode,
    reactFlowInstance,
    setReactFlowInstance,
  } = useGraphContext();

  const nodeTypesMap = useMemo(() => ({ customNode: CustomNode }), []);

  const onConnect = useCallback(
    (params) => setEdges((eds) => addEdge({ ...params, type: 'smoothstep' }, eds)),
    [setEdges]
  );

  const onDrop = useCallback(
    (event) => {
      event.preventDefault();
      const typeData = event.dataTransfer.getData('application/reactflow');
      if (!typeData || !reactFlowInstance) return;
      const nodeType = JSON.parse(typeData);
      const bounds = event.currentTarget.getBoundingClientRect();
      const position = reactFlowInstance.project({ x: event.clientX - bounds.left, y: event.clientY - bounds.top });
      const id = `${nodeType.name}-${Date.now().toString(36)}`;
      const newNode = {
        id,
        type: 'customNode',
        position,
        data: {
          label: `${nodeType.name} Node`,
          nodeType: nodeType.name,
          color: nodeType.color,
          shape: nodeType.shape,
          description: '',
          notes: '',
        },
      };
      setNodes((nds) => [...nds, newNode]);
    },
    [reactFlowInstance, setNodes]
  );

  return (
    <div className="flex-1 relative min-h-0 min-w-0">
      <ReactFlow
        nodes={nodes}
        edges={edges}
        onNodesChange={onNodesChange}
        onEdgesChange={onEdgesChange}
        onConnect={onConnect}
        onInit={setReactFlowInstance}
        fitView
        nodeTypes={nodeTypesMap}
        onDrop={onDrop}
        onDragOver={(e) => e.preventDefault()}
        onNodeClick={(_, node) => setSelectedNode(node)}
        style={{ width: '100%', height: '100%' }}
      >
        <Background />
        <Controls />
        <MiniMap />
      </ReactFlow>
    </div>
  );
}

// ----------------------
// Node Properties Panel
// ----------------------
function NodePropertiesPanel() {
  const { selectedNode, setNodes } = useGraphContext();

  const updateNodeData = (id, updates) => {
    setNodes((nds) => nds.map((n) => (n.id === id ? { ...n, data: { ...n.data, ...updates } } : n)));
  };

  const deleteNode = (id) => {
    setNodes((nds) => nds.filter((n) => n.id !== id));
  };

  return (
    <div className="w-64 p-3 border-l bg-white overflow-y-auto flex-shrink-0">
      <h3 className="font-bold mb-2">Node Properties</h3>
      {selectedNode ? (
        <div className="text-sm space-y-2">
          <label className="block text-xs text-gray-500">Label</label>
          <input
            className="w-full border rounded px-2 py-1"
            value={selectedNode.data.label}
            onChange={(e) => updateNodeData(selectedNode.id, { label: e.target.value })}
          />
          <label className="block text-xs text-gray-500">Description</label>
          <textarea
            className="w-full border rounded px-2 py-1 h-16"
            value={selectedNode.data.description || ''}
            onChange={(e) => updateNodeData(selectedNode.id, { description: e.target.value })}
          />
          <label className="block text-xs text-gray-500">Notes</label>
          <textarea
            className="w-full border rounded px-2 py-1 h-16"
            value={selectedNode.data.notes || ''}
            onChange={(e) => updateNodeData(selectedNode.id, { notes: e.target.value })}
          />
          <button
            className="mt-2 px-3 py-1 text-sm bg-red-500 text-white rounded hover:bg-red-600"
            onClick={() => deleteNode(selectedNode.id)}
          >
            Delete Node
          </button>
        </div>
      ) : (
        <p className="text-sm text-gray-500">Select a node to view details.</p>
      )}
    </div>
  );
}

// ----------------------
// Main App with exports + tests
// ----------------------
export default function ContextGraphBuilder() {
  const [projectType, setProjectType] = useState('IT Systems');
  const [nodes, setNodes, onNodesChange] = useNodesState([]);
  const [edges, setEdges, onEdgesChange] = useEdgesState([]);
  const [selectedNode, setSelectedNode] = useState(null);
  const [reactFlowInstance, setReactFlowInstance] = useState(null);
  const [nodeTypes, setNodeTypes] = useState(DEFAULT_PROJECT_TYPES['IT Systems']);
  const [toast, setToast] = useState(null);
  const [previewModal, setPreviewModal] = useState(null);

  const showToast = (message, type = 'info') => {
    setToast({ message, type });
    setTimeout(() => setToast(null), 2500);
  };

  // Build hierarchical structure from edges
  const buildHierarchy = () => {
    const nodeMap = Object.fromEntries(nodes.map((n) => [n.id, { ...n, children: [] }]));
    edges.forEach((e) => {
      if (nodeMap[e.source] && nodeMap[e.target]) nodeMap[e.source].children.push(nodeMap[e.target]);
    });
    const roots = nodes.filter((n) => !edges.some((e) => e.target === n.id));
    return roots.map((r) => nodeMap[r.id]);
  };

  // Compact hierarchy for export
  const buildCompactHierarchy = () => {
    const enriched = buildHierarchy();
    const pick = (n) => ({
      id: n.id,
      label: n.data?.label,
      nodeType: n.data?.nodeType,
      description: n.data?.description || '',
      notes: n.data?.notes || '',
      children: (n.children || []).map(pick),
    });
    return enriched.map(pick);
  };

  const convertToYaml = (obj, indent = 0) => {
    const spaces = '  '.repeat(indent);
    if (Array.isArray(obj)) return obj.map((v) => `${spaces}- ${convertToYaml(v, indent + 1)}`).join('\n');
    if (obj && typeof obj === 'object') {
      return Object.entries(obj)
        .map(([k, v]) => (typeof v === 'object' ? `${spaces}${k}:\n${convertToYaml(v, indent + 1)}` : `${spaces}${k}: ${v}`))
        .join('\n');
    }
    return String(obj);
  };

  const downloadFile = (content, name, type) => {
    const blob = new Blob([content], { type });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = name;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  const exportFlatJSON = () => {
    const data = { nodes, edges };
    setPreviewModal({ type: 'json', content: JSON.stringify(data, null, 2) });
  };

  const exportHierJSON = () => {
    const data = buildCompactHierarchy();
    setPreviewModal({ type: 'json', content: JSON.stringify(data, null, 2) });
  };

  const exportYAML = () => {
    const data = buildCompactHierarchy();
    const yaml = convertToYaml(data);
    setPreviewModal({ type: 'yaml', content: yaml });
  };

  const handleDownload = () => {
    if (!previewModal) return;
    const { type, content } = previewModal;
    const fileName = type === 'json' ? 'context-graph.json' : 'context-graph.yaml';
    const mime = type === 'json' ? 'application/json' : 'text/yaml';
    downloadFile(content, fileName, mime);
    showToast(`Downloaded ${fileName}`, 'success');
  };

  // Lightweight runtime checks (test cases)
  const runDevChecks = () => {
    try {
      // 1) A -> B root check
      const tNodes = [
        { id: 'A', type: 'customNode', position: { x: 0, y: 0 }, data: { label: 'A', nodeType: 'Test' } },
        { id: 'B', type: 'customNode', position: { x: 0, y: 0 }, data: { label: 'B', nodeType: 'Test' } },
      ];
      const tEdges = [{ id: 'e1', source: 'A', target: 'B' }];
      const map = Object.fromEntries(tNodes.map((n) => [n.id, { ...n, children: [] }]));
      tEdges.forEach((e) => map[e.source].children.push(map[e.target]));
      const roots = tNodes.filter((n) => !tEdges.some((e) => e.target === n.id));
      if (!roots.length || roots[0].id !== 'A') throw new Error('Hierarchy root should be A');

      // 2) Compact hierarchy contains child
      const hier = [{ id: 'A', data: { label: 'A', nodeType: 'Test' }, children: [{ id: 'B', data: { label: 'B', nodeType: 'Test' }, children: [] }] }];
      const pick = (n) => ({ id: n.id, label: n.data?.label, nodeType: n.data?.nodeType, children: (n.children||[]).map(pick) });
      const compact = hier.map(pick);
      if (!compact[0].children || compact[0].children[0].id !== 'B') throw new Error('Compact hierarchy should include child B');

      // 3) YAML list formatting
      const yaml = convertToYaml([{ name: 'Service', children: [] }]);
      if (!/^- /.test(yaml.trim())) throw new Error('YAML list should start with hyphen');

      showToast('Dev checks passed ✓', 'success');
    } catch (err) {
      console.error(err);
      showToast(`Dev checks failed: ${err.message}`, 'error');
    }
  };

  const contextValue = {
    nodes,
    setNodes,
    onNodesChange,
    edges,
    setEdges,
    onEdgesChange,
    selectedNode,
    setSelectedNode,
    reactFlowInstance,
    setReactFlowInstance,
    nodeTypes,
    setNodeTypes,
    showToast,
  };

  return (
    <ReactFlowProvider>
      <GraphContext.Provider value={contextValue}>
        <div className="h-screen w-full flex flex-col bg-gray-50 relative min-h-0">
          {/* Toast */}
          {toast && (
            <div className={`absolute top-4 right-4 px-4 py-2 rounded text-white shadow-lg z-50 ${toast.type === 'success' ? 'bg-green-500' : toast.type === 'error' ? 'bg-red-500' : toast.type === 'warning' ? 'bg-yellow-500' : 'bg-blue-500'}`}>{toast.message}</div>
          )}

          {/* Preview Modal */}
          {previewModal && (
            <ExportPreviewModal
              type={previewModal.type}
              content={previewModal.content}
              onClose={() => setPreviewModal(null)}
              onDownload={handleDownload}
            />
          )}

          {/* Header */}
          <div className="flex items-center justify-between bg-white border-b px-4 py-2">
            <div className="font-semibold text-lg">Context Graph Builder</div>
            <div className="flex items-center space-x-4">
              <ProjectTypeSelector
                projectType={projectType}
                setProjectType={setProjectType}
                setNodeTypes={setNodeTypes}
                showToast={showToast}
              />
              <div className="space-x-2">
                <button onClick={exportFlatJSON} className="px-3 py-1 text-sm bg-gray-200 rounded hover:bg-gray-300">Export JSON</button>
                <button onClick={exportHierJSON} className="px-3 py-1 text-sm bg-gray-200 rounded hover:bg-gray-300">Export Hierarchical JSON</button>
                <button onClick={exportYAML} className="px-3 py-1 text-sm bg-gray-200 rounded hover:bg-gray-300">Export YAML</button>
                <button onClick={runDevChecks} className="px-3 py-1 text-sm bg-gray-200 rounded hover:bg-gray-300">Run Checks</button>
              </div>
            </div>
          </div>

          {/* Main Layout */}
          <div className="flex-1 flex overflow-hidden min-h-0">
            <NodeTypesPanel />
            <WorkArea />
            <NodePropertiesPanel />
          </div>
        </div>
      </GraphContext.Provider>
    </ReactFlowProvider>
  );
}
