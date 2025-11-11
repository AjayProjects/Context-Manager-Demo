import React, { useRef, useState } from 'react';
import { useGraphContext } from '../context/GraphContext';
import { hierarchyToGraph } from '../utils/graph';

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

export default function LeftPane() {
  const { nodeTypes, setNodeTypes, setNodes, setEdges, showToast, config, setConfig, projectType, saveConfigFn } = useGraphContext();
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

        if (data && Array.isArray(data.nodes) && Array.isArray(data.edges)) {
          loadedNodes = data.nodes;
          loadedEdges = data.edges;
        } else if (Array.isArray(data) || (data && (Array.isArray(data.children) || data.children))) {
          const graph = hierarchyToGraph(data, config?.projectTypes);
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
    event.target.value = '';
  };

  const newProject = () => {
    setNodes([]);
    setEdges([]);
    showToast('New project created', 'success');
  };

  const [showAddType, setShowAddType] = useState(false);
  const [newType, setNewType] = useState({ name: '', color: '#60a5fa', shape: 'rectangle' });
  const [showEditType, setShowEditType] = useState(false);
  const [editType, setEditType] = useState({ name: '', color: '#60a5fa', shape: 'rectangle' });
  const [editIndex, setEditIndex] = useState(-1);
  const [contextMenu, setContextMenu] = useState({ open: false, x: 0, y: 0, index: -1 });

  const addNodeType = () => {
    if (!newType.name.trim()) {
      showToast('Type name is required', 'warning');
      return;
    }
    setNodeTypes((prev) => [...prev, newType]);
    // persist into config under current projectType
    setConfig((prev) => {
      const next = { ...(prev || { projectTypes: {} }), projectTypes: { ...(prev?.projectTypes || {}) } };
      const list = [...(next.projectTypes[projectType] || [])];
      list.push(newType);
      next.projectTypes[projectType] = list;
      saveConfigFn(next);
      return next;
    });
    setNewType({ name: '', color: '#60a5fa', shape: 'rectangle' });
    setShowAddType(false);
    showToast('Custom node type added', 'success');
  };

  const openEditType = (index) => {
    setEditIndex(index);
    setEditType({ ...(nodeTypes[index] || { name: '', color: '#60a5fa', shape: 'rectangle' }) });
    setShowEditType(true);
  };

  const saveEditedType = () => {
    if (editIndex < 0) return setShowEditType(false);
    if (!editType.name.trim()) {
      showToast('Type name is required', 'warning');
      return;
    }
    setNodeTypes((prev) => prev.map((t, i) => (i === editIndex ? editType : t)));
    setConfig((prev) => {
      const next = { ...(prev || { projectTypes: {} }), projectTypes: { ...(prev?.projectTypes || {}) } };
      const list = [...(next.projectTypes[projectType] || [])];
      list[editIndex] = editType;
      next.projectTypes[projectType] = list;
      saveConfigFn(next);
      return next;
    });
    setShowEditType(false);
    showToast('Node type updated', 'success');
  };

  const deleteType = (index) => {
    setNodeTypes((prev) => prev.filter((_, i) => i !== index));
    setConfig((prev) => {
      const next = { ...(prev || { projectTypes: {} }), projectTypes: { ...(prev?.projectTypes || {}) } };
      const list = [...(next.projectTypes[projectType] || [])];
      list.splice(index, 1);
      next.projectTypes[projectType] = list;
      saveConfigFn(next);
      return next;
    });
    showToast('Node type deleted', 'success');
  };

  return (
    <div className="w-56 p-2 border-r bg-white overflow-y-auto flex-shrink-0">
      <h3 className="font-bold mb-2">Node Types</h3>

      <input ref={fileInputRef} type="file" accept="application/json" className="hidden" onChange={openProject} />
      <button onClick={newProject} className="mb-3 w-full px-3 py-1 text-sm bg-green-200 rounded hover:bg-green-300">New Project</button>
      <button onClick={() => fileInputRef.current?.click()} className="mb-3 w-full px-3 py-1 text-sm bg-gray-200 rounded hover:bg-gray-300">Open Project</button>
      <button onClick={() => setShowAddType(true)} className="mb-3 w-full px-3 py-1 text-sm bg-gray-200 rounded hover:bg-gray-300">Add Custom Node Type</button>

      {nodeTypes.map((type, idx) => (
        <div
          key={`${type.name}-${type.shape}-${idx}`}
          className="mb-3"
          onContextMenu={(e) => {
            e.preventDefault();
            setContextMenu({ open: true, x: e.clientX, y: e.clientY, index: idx });
          }}
        >
          <NodeTypeItem type={type} onDragStart={handleDragStart} />
        </div>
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

      {contextMenu.open && (
        <>
          <div className="fixed inset-0 z-40" onClick={() => setContextMenu({ open: false, x: 0, y: 0, index: -1 })} />
          <div
            className="fixed z-50 bg-white border rounded shadow-lg text-sm"
            style={{ top: contextMenu.y, left: contextMenu.x, minWidth: 160 }}
          >
            <button
              className="w-full text-left px-3 py-2 hover:bg-gray-100"
              onClick={() => {
                const idx = contextMenu.index;
                setContextMenu({ open: false, x: 0, y: 0, index: -1 });
                openEditType(idx);
              }}
            >
              Edit Type
            </button>
            <button
              className="w-full text-left px-3 py-2 hover:bg-gray-100 text-red-600"
              onClick={() => {
                const idx = contextMenu.index;
                setContextMenu({ open: false, x: 0, y: 0, index: -1 });
                deleteType(idx);
              }}
            >
              Delete Type
            </button>
          </div>
        </>
      )}

      {showEditType && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
          <div className="bg-white p-4 rounded-lg w-96">
            <h3 className="text-lg font-semibold mb-2">Edit Node Type</h3>
            <label className="block text-sm mb-1">Name</label>
            <input
              type="text"
              value={editType.name}
              onChange={(e) => setEditType({ ...editType, name: e.target.value })}
              className="w-full border rounded px-2 py-1 mb-2"
              placeholder="e.g. Service"
            />
            <label className="block text-sm mb-1">Color</label>
            <input type="color" value={editType.color} onChange={(e) => setEditType({ ...editType, color: e.target.value })} className="mb-2" />
            <label className="block text-sm mb-1">Shape</label>
            <select
              value={editType.shape}
              onChange={(e) => setEditType({ ...editType, shape: e.target.value })}
              className="w-full border rounded px-2 py-1 mb-3"
            >
              <option value="rectangle">Rectangle</option>
              <option value="circle">Circle</option>
              <option value="ellipse">Ellipse</option>
              <option value="diamond">Diamond</option>
            </select>
            <div className="flex justify-end space-x-2">
              <button onClick={() => setShowEditType(false)} className="px-3 py-1 bg-gray-200 rounded hover:bg-gray-300">Cancel</button>
              <button onClick={saveEditedType} className="px-3 py-1 bg-blue-500 text-white rounded hover:bg-blue-600">Save</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
