import React from 'react';
import { useGraphContext } from '../context/GraphContext';

export default function PropertiesPane() {
  const { selectedNode, setNodes, setSelectedNode } = useGraphContext();

  const updateNodeData = (id, updates) => {
    setNodes((nds) => nds.map((n) => (n.id === id ? { ...n, data: { ...n.data, ...updates } } : n)));
    setSelectedNode((node) =>
      node && node.id === id ? { ...node, data: { ...node.data, ...updates } } : node
    );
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
