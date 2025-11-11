import React, { useEffect, useMemo, useState } from 'react';
import { ReactFlowProvider } from 'reactflow';
import 'reactflow/dist/style.css';
import LeftPane from './LeftPane';
import EditorPane from './EditorPane';
import PropertiesPane from './PropertiesPane';
import { GraphContext } from '../context/GraphContext';
import { convertToYaml } from '../utils/graph';
import { useEdgesState, useNodesState } from 'reactflow';
import { loadConfig, saveConfig, exportConfig } from '../utils/config';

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

function ProjectTypeSelector({ projectType, setProjectType, setNodeTypes, showToast, projectTypesMap }) {
  const handleProjectChange = (e) => {
    const selected = e.target.value;
    setProjectType(selected);
    setNodeTypes([...(projectTypesMap[selected] || [])]);
    showToast(`Project type changed to ${selected}`, 'success');
  };

  const keys = useMemo(() => Object.keys(projectTypesMap || {}), [projectTypesMap]);

  return (
    <div className="flex items-center space-x-2">
      <label className="text-sm font-medium">Project Type:</label>
      <select value={projectType} onChange={handleProjectChange} className="border rounded px-2 py-1 text-sm">
        {keys.map((pt) => (
          <option key={pt} value={pt}>{pt}</option>
        ))}
      </select>
    </div>
  );
}

export default function MainWindow() {
  const [projectType, setProjectType] = useState('IT Systems');
  const [nodes, setNodes, onNodesChange] = useNodesState([]);
  const [edges, setEdges, onEdgesChange] = useEdgesState([]);
  const [selectedNode, setSelectedNode] = useState(null);
  const [reactFlowInstance, setReactFlowInstance] = useState(null);
  const [nodeTypes, setNodeTypes] = useState([]);
  const [toast, setToast] = useState(null);
  const [previewModal, setPreviewModal] = useState(null);
  const [config, setConfig] = useState({ projectTypes: {} });

  useEffect(() => {
    let mounted = true;
    (async () => {
      const cfg = await loadConfig();
      if (!mounted) return;
      setConfig(cfg);
      const firstKey = Object.keys(cfg.projectTypes || {})[0] || 'IT Systems';
      setProjectType(firstKey);
      setNodeTypes([...(cfg.projectTypes[firstKey] || [])]);
    })();
    return () => { mounted = false; };
  }, []);

  const showToast = (message, type = 'info') => {
    setToast({ message, type });
    setTimeout(() => setToast(null), 2500);
  };

  const buildHierarchy = () => {
    const nodeMap = Object.fromEntries(nodes.map((n) => [n.id, { ...n, children: [] }]));
    edges.forEach((e) => {
      if (nodeMap[e.source] && nodeMap[e.target]) nodeMap[e.source].children.push(nodeMap[e.target]);
    });
    const roots = nodes.filter((n) => !edges.some((e) => e.target === n.id));
    return roots.map((r) => nodeMap[r.id]);
  };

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

  const runDevChecks = () => {
    try {
      const tNodes = [
        { id: 'A', type: 'customNode', position: { x: 0, y: 0 }, data: { label: 'A', nodeType: 'Test' } },
        { id: 'B', type: 'customNode', position: { x: 0, y: 0 }, data: { label: 'B', nodeType: 'Test' } },
      ];
      const tEdges = [{ id: 'e1', source: 'A', target: 'B' }];
      const map = Object.fromEntries(tNodes.map((n) => [n.id, { ...n, children: [] }]));
      tEdges.forEach((e) => map[e.source].children.push(map[e.target]));
      const roots = tNodes.filter((n) => !tEdges.some((e) => e.target === n.id));
      if (!roots.length || roots[0].id !== 'A') throw new Error('Hierarchy root should be A');

      const hier = [{ id: 'A', data: { label: 'A', nodeType: 'Test' }, children: [{ id: 'B', data: { label: 'B', nodeType: 'Test' }, children: [] }] }];
      const pick = (n) => ({ id: n.id, label: n.data?.label, nodeType: n.data?.nodeType, children: (n.children||[]).map(pick) });
      const compact = hier.map(pick);
      if (!compact[0].children || compact[0].children[0].id !== 'B') throw new Error('Compact hierarchy should include child B');

      const yaml = convertToYaml([{ name: 'Service', children: [] }]);
      if (!/^- /.test(yaml.trim())) throw new Error('YAML list should start with hyphen');

      showToast('Dev checks passed ✅', 'success');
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
    config,
    setConfig,
    projectType,
    saveConfigFn: saveConfig,
  };

  return (
    <ReactFlowProvider>
      <GraphContext.Provider value={contextValue}>
        <div className="h-screen w-full flex flex-col bg-gray-50 relative min-h-0">
          {toast && (
            <div className={`absolute top-4 right-4 px-4 py-2 rounded text-white shadow-lg z-50 ${toast.type === 'success' ? 'bg-green-500' : toast.type === 'error' ? 'bg-red-500' : toast.type === 'warning' ? 'bg-yellow-500' : 'bg-blue-500'}`}>{toast.message}</div>
          )}

          {previewModal && (
            <ExportPreviewModal
              type={previewModal.type}
              content={previewModal.content}
              onClose={() => setPreviewModal(null)}
              onDownload={handleDownload}
            />
          )}

          <div className="flex items-center justify-between bg-white border-b px-4 py-2">
            <div className="font-semibold text-lg">Context Graph Builder</div>
            <div className="flex items-center space-x-4">
              <ProjectTypeSelector
                projectType={projectType}
                setProjectType={setProjectType}
                setNodeTypes={setNodeTypes}
                showToast={showToast}
                projectTypesMap={config.projectTypes}
              />
              <div className="space-x-2">
                <button onClick={exportFlatJSON} className="px-3 py-1 text-sm bg-gray-200 rounded hover:bg-gray-300">Export JSON</button>
                <button onClick={exportHierJSON} className="px-3 py-1 text-sm bg-gray-200 rounded hover:bg-gray-300">Export Hierarchical JSON</button>
                <button onClick={exportYAML} className="px-3 py-1 text-sm bg-gray-200 rounded hover:bg-gray-300">Export YAML</button>
                <button onClick={() => exportConfig(config)} className="px-3 py-1 text-sm bg-gray-200 rounded hover:bg-gray-300">Export Config</button>
                <button onClick={runDevChecks} className="px-3 py-1 text-sm bg-gray-200 rounded hover:bg-gray-300">Run Checks</button>
              </div>
            </div>
          </div>

          <div className="flex-1 flex overflow-hidden min-h-0">
            <LeftPane />
            <EditorPane />
            <PropertiesPane />
          </div>
        </div>
      </GraphContext.Provider>
    </ReactFlowProvider>
  );
}
