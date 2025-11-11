import React, { useCallback, useMemo } from 'react';
import ReactFlow, { addEdge, Background, Controls, MiniMap, Handle, Position } from 'reactflow';
import { useGraphContext } from '../context/GraphContext';

function CustomNode({ data }) {
  // Ensure a perfect square before applying the diamond clip-path so all sides are equal
  const isDiamond = data.shape === 'diamond';
  const style = {
    background: data.color,
    color: '#fff',
    padding: isDiamond ? 8 : 10,
    width: isDiamond ? 110 : undefined,
    height: isDiamond ? 110 : undefined,
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: data.shape === 'circle' ? '50%' : data.shape === 'ellipse' ? '50% / 30%' : '4px',
    clipPath: isDiamond ? 'polygon(50% 0%, 100% 50%, 50% 100%, 0% 50%)' : 'none',
    textAlign: 'center',
    minWidth: isDiamond ? undefined : 80,
    userSelect: 'none',
    wordBreak: 'break-word',
  };
  return (
    <div style={style}>
      {data.label}
      <Handle type="target" position={Position.Top} />
      <Handle type="source" position={Position.Bottom} />
    </div>
  );
}

export default function EditorPane() {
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

  const onConnect = useCallback((params) => setEdges((eds) => addEdge({ ...params, type: 'smoothstep' }, eds)), [setEdges]);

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
