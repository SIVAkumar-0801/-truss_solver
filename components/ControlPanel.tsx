import React, { useState } from 'react';
import { Node, Member, Support, Load, AnalysisResults, ViewSettings, NodeDisplacement, MemberResult, Reaction } from '../types';
import { Trash2, Plus, Play, RotateCcw, Save, Upload, FileText, Pencil, X } from 'lucide-react';

interface ControlPanelProps {
  nodes: Node[];
  members: Member[];
  supports: Support[];
  loads: Load[];
  results: AnalysisResults | null;
  settings: ViewSettings;
  setNodes: React.Dispatch<React.SetStateAction<Node[]>>;
  setMembers: React.Dispatch<React.SetStateAction<Member[]>>;
  setSupports: React.Dispatch<React.SetStateAction<Support[]>>;
  setLoads: React.Dispatch<React.SetStateAction<Load[]>>;
  setSettings: React.Dispatch<React.SetStateAction<ViewSettings>>;
  onAnalyze: () => void;
  onClearResults: () => void;
  onSave: () => void;
  onLoad: (e: React.ChangeEvent<HTMLInputElement>) => void;
  onLoadExample: () => void;
}

const InputGroup = ({ label, children }: { label: string, children: React.ReactNode }) => (
  <div className="flex flex-col mb-3">
      <label className="text-xs text-slate-400 mb-1 uppercase font-semibold tracking-wider">{label}</label>
      <div className="flex gap-2">{children}</div>
  </div>
);

const ControlPanel: React.FC<ControlPanelProps> = ({
  nodes, members, supports, loads, results, settings,
  setNodes, setMembers, setSupports, setLoads, setSettings,
  onAnalyze, onClearResults, onSave, onLoad, onLoadExample
}) => {
  const [activeTab, setActiveTab] = useState<'controls' | 'nodes' | 'members' | 'supports' | 'loads' | 'results'>('controls');

  // Temporary State for Inputs
  const [newNode, setNewNode] = useState({ x: '', y: '' });
  const [newMember, setNewMember] = useState({ n1: '', n2: '', E: '210e9', A: '0.001' });
  const [editingMemberId, setEditingMemberId] = useState<number | null>(null);
  const [newSupport, setNewSupport] = useState({ nodeId: '', fixX: true, fixY: true });
  
  // Load Form State including Mode (Rectangular vs Polar)
  const [loadForm, setLoadForm] = useState({ 
    nodeId: '', 
    fx: '0', 
    fy: '-1000', 
    mag: '1000', 
    angle: '-90', 
    mode: 'rect' as 'rect' | 'polar' 
  });

  // Handlers
  const addNode = () => {
    const x = parseFloat(newNode.x);
    const y = parseFloat(newNode.y);
    if (isNaN(x) || isNaN(y)) return alert("Invalid Coordinates");
    setNodes([...nodes, { id: nodes.length, x, y }]);
    setNewNode({ x: '', y: '' });
  };

  const deleteNode = (id: number) => {
      setNodes(nodes.filter(n => n.id !== id).map((n, i) => ({...n, id: i}))); // Re-index simply for this demo
      setMembers(members.filter(m => m.node1 !== id && m.node2 !== id));
      setSupports(supports.filter(s => s.nodeId !== id));
      setLoads(loads.filter(l => l.nodeId !== id));
      onClearResults();
  }

  const addMember = () => {
    const n1 = parseInt(newMember.n1);
    const n2 = parseInt(newMember.n2);
    const E = parseFloat(newMember.E);
    const A = parseFloat(newMember.A);
    if (isNaN(n1) || isNaN(n2) || isNaN(E) || isNaN(A)) return alert("Invalid inputs");
    if (n1 >= nodes.length || n2 >= nodes.length) return alert("Node ID out of range");
    
    // Find a unique ID
    const nextId = members.length > 0 ? Math.max(...members.map(m => m.id)) + 1 : 1;
    
    setMembers([...members, { id: nextId, node1: n1, node2: n2, E, A }]);
    setNewMember({ ...newMember, n1: '', n2: '' });
    onClearResults();
  };

  const startEditMember = (m: Member) => {
    setEditingMemberId(m.id);
    setNewMember({
        n1: m.node1.toString(),
        n2: m.node2.toString(),
        E: m.E.toString(),
        A: m.A.toString()
    });
  };

  const cancelEditMember = () => {
    setEditingMemberId(null);
    setNewMember({ n1: '', n2: '', E: '210e9', A: '0.001' });
  };

  const updateMember = () => {
    if (editingMemberId === null) return;
    const n1 = parseInt(newMember.n1);
    const n2 = parseInt(newMember.n2);
    const E = parseFloat(newMember.E);
    const A = parseFloat(newMember.A);

    if (isNaN(n1) || isNaN(n2) || isNaN(E) || isNaN(A)) return alert("Invalid inputs");
    if (n1 >= nodes.length || n2 >= nodes.length) return alert("Node ID out of range");

    setMembers(members.map(m => m.id === editingMemberId ? { ...m, node1: n1, node2: n2, E, A } : m));
    onClearResults();
    cancelEditMember();
  };

  const addSupport = () => {
      const nid = parseInt(newSupport.nodeId);
      if (isNaN(nid) || nid >= nodes.length) return alert("Invalid Node ID");
      // Remove existing support at this node if any
      const filtered = supports.filter(s => s.nodeId !== nid);
      setSupports([...filtered, { nodeId: nid, fixX: newSupport.fixX, fixY: newSupport.fixY }]);
      setNewSupport({ ...newSupport, nodeId: '' });
      onClearResults();
  };

  const addLoad = () => {
      const nid = parseInt(loadForm.nodeId);
      if (isNaN(nid) || nid >= nodes.length) return alert("Invalid Node ID");

      let finalFx = 0;
      let finalFy = 0;

      if (loadForm.mode === 'rect') {
          finalFx = parseFloat(loadForm.fx);
          finalFy = parseFloat(loadForm.fy);
      } else {
          // Polar Conversion
          const mag = parseFloat(loadForm.mag);
          const ang = parseFloat(loadForm.angle);
          if (isNaN(mag) || isNaN(ang)) return alert("Invalid polar inputs");
          
          const rad = ang * (Math.PI / 180);
          finalFx = mag * Math.cos(rad);
          finalFy = mag * Math.sin(rad);
      }

      if (isNaN(finalFx) || isNaN(finalFy)) return alert("Invalid Load Values");

      setLoads([...loads, { nodeId: nid, fx: finalFx, fy: finalFy }]);
      setLoadForm({ ...loadForm, nodeId: '' }); // Clear ID but keep values for rapid entry
      onClearResults();
  };


  const tabClass = (name: string) => 
    `px-4 py-2 text-sm font-medium border-b-2 transition-colors duration-200 ${
      activeTab === name 
      ? 'border-eng-accent text-eng-accent bg-eng-dark' 
      : 'border-transparent text-slate-400 hover:text-slate-200 hover:bg-slate-800'
    }`;

  return (
    <div className="h-full flex flex-col bg-eng-panel border-l border-slate-700 w-full md:w-[450px]">
        {/* Tabs */}
        <div className="flex overflow-x-auto bg-eng-panel border-b border-slate-700">
            {['controls', 'nodes', 'members', 'supports', 'loads', 'results'].map(t => (
                <button key={t} onClick={() => setActiveTab(t as any)} className={tabClass(t)}>
                    {t.charAt(0).toUpperCase() + t.slice(1)}
                </button>
            ))}
        </div>

        {/* Content */}
        <div className="flex-1 overflow-y-auto p-4">
            
            {/* CONTROLS TAB */}
            {activeTab === 'controls' && (
                <div className="space-y-6">
                    <div className="p-4 bg-slate-800/50 rounded-lg border border-slate-700">
                        <h3 className="text-white font-bold mb-4 flex items-center gap-2">
                             <Play size={16} className="text-eng-success"/> Analysis
                        </h3>
                        <button onClick={onAnalyze} className="w-full bg-eng-success hover:bg-green-600 text-white font-bold py-3 px-4 rounded shadow-lg transition-all mb-3">
                            SOLVE TRUSS
                        </button>
                        <button onClick={onClearResults} className="w-full bg-slate-700 hover:bg-slate-600 text-slate-200 font-medium py-2 px-4 rounded transition-all">
                            Clear Results
                        </button>
                    </div>

                    <div className="p-4 bg-slate-800/50 rounded-lg border border-slate-700">
                        <h3 className="text-white font-bold mb-4">Display Options</h3>
                        <div className="space-y-2">
                            {Object.entries(settings).map(([key, val]) => {
                                if (key === 'deformationScale') return null;
                                return (
                                    <label key={key} className="flex items-center space-x-3 cursor-pointer p-2 hover:bg-slate-700/50 rounded">
                                        <input 
                                            type="checkbox" 
                                            checked={val as boolean} 
                                            onChange={(e) => setSettings({...settings, [key]: e.target.checked})}
                                            className="form-checkbox h-5 w-5 text-eng-accent rounded border-slate-600 bg-slate-700 focus:ring-0" 
                                        />
                                        <span className="text-slate-300 text-sm">
                                            {key.replace(/([A-Z])/g, ' $1').replace('show ', 'Show ')}
                                        </span>
                                    </label>
                                )
                            })}
                        </div>
                    </div>

                    <div className="p-4 bg-slate-800/50 rounded-lg border border-slate-700">
                        <h3 className="text-white font-bold mb-4">Deformation Scale</h3>
                        <input 
                            type="range" min="1" max="5000" step="10"
                            value={settings.deformationScale}
                            onChange={(e) => setSettings({...settings, deformationScale: parseFloat(e.target.value)})}
                            className="w-full h-2 bg-slate-700 rounded-lg appearance-none cursor-pointer"
                        />
                        <div className="text-right text-eng-accent font-mono mt-2">{settings.deformationScale}x</div>
                    </div>

                    <div className="grid grid-cols-2 gap-3 pt-4 border-t border-slate-700">
                        <button onClick={onSave} className="flex items-center justify-center gap-2 bg-slate-700 p-2 rounded text-sm hover:bg-slate-600">
                            <Save size={14}/> Save JSON
                        </button>
                        <label className="flex items-center justify-center gap-2 bg-slate-700 p-2 rounded text-sm hover:bg-slate-600 cursor-pointer">
                            <Upload size={14}/> Load JSON
                            <input type="file" onChange={onLoad} className="hidden" accept=".json"/>
                        </label>
                        <button onClick={onLoadExample} className="col-span-2 flex items-center justify-center gap-2 bg-slate-800 border border-slate-600 p-2 rounded text-sm hover:bg-slate-700 text-eng-accent">
                            <RotateCcw size={14}/> Load Example Truss
                        </button>
                    </div>
                </div>
            )}

            {/* NODES TAB */}
            {activeTab === 'nodes' && (
                <div>
                    <div className="bg-slate-800 p-3 rounded mb-4">
                        <h4 className="text-xs font-bold text-slate-400 mb-2 uppercase">Add Node</h4>
                        <div className="flex gap-2 mb-2">
                            <input type="number" placeholder="X (m)" className="w-1/2 bg-slate-900 border border-slate-700 text-white p-2 rounded text-sm" value={newNode.x} onChange={e => setNewNode({...newNode, x: e.target.value})} />
                            <input type="number" placeholder="Y (m)" className="w-1/2 bg-slate-900 border border-slate-700 text-white p-2 rounded text-sm" value={newNode.y} onChange={e => setNewNode({...newNode, y: e.target.value})} />
                        </div>
                        <button onClick={addNode} className="w-full bg-eng-accent hover:bg-blue-600 text-white p-2 rounded flex items-center justify-center gap-2 text-sm font-medium">
                            <Plus size={16}/> Add Node
                        </button>
                    </div>
                    <div className="overflow-auto max-h-[500px]">
                        <table className="w-full text-sm text-left text-slate-300">
                            <thead className="text-xs text-slate-500 uppercase bg-slate-800 sticky top-0">
                                <tr>
                                    <th className="px-3 py-2">ID</th>
                                    <th className="px-3 py-2">X</th>
                                    <th className="px-3 py-2">Y</th>
                                    <th className="px-3 py-2"></th>
                                </tr>
                            </thead>
                            <tbody>
                                {nodes.map(n => (
                                    <tr key={n.id} className="border-b border-slate-800 hover:bg-slate-800/50">
                                        <td className="px-3 py-2 font-mono text-eng-accent">{n.id}</td>
                                        <td className="px-3 py-2 font-mono">{n.x}</td>
                                        <td className="px-3 py-2 font-mono">{n.y}</td>
                                        <td className="px-3 py-2 text-right">
                                            <button onClick={() => deleteNode(n.id)} className="text-slate-600 hover:text-red-500"><Trash2 size={14}/></button>
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                </div>
            )}

            {/* MEMBERS TAB */}
            {activeTab === 'members' && (
                <div>
                    <div className={`bg-slate-800 p-3 rounded mb-4 border ${editingMemberId !== null ? 'border-eng-warning/50' : 'border-transparent'}`}>
                        <div className="flex justify-between items-center mb-2">
                            <h4 className={`text-xs font-bold uppercase ${editingMemberId !== null ? 'text-eng-warning' : 'text-slate-400'}`}>
                                {editingMemberId !== null ? 'Edit Member' : 'Add Member'}
                            </h4>
                            {editingMemberId !== null && (
                                <button onClick={cancelEditMember} className="text-xs text-slate-500 hover:text-white flex items-center gap-1">
                                    <X size={12}/> Cancel
                                </button>
                            )}
                        </div>
                        <InputGroup label="Nodes">
                             <input type="number" placeholder="Node 1" className="w-1/2 bg-slate-900 border border-slate-700 text-white p-2 rounded text-sm" value={newMember.n1} onChange={e => setNewMember({...newMember, n1: e.target.value})} />
                             <input type="number" placeholder="Node 2" className="w-1/2 bg-slate-900 border border-slate-700 text-white p-2 rounded text-sm" value={newMember.n2} onChange={e => setNewMember({...newMember, n2: e.target.value})} />
                        </InputGroup>
                        <InputGroup label="Properties">
                            <input type="text" placeholder="E (Pa)" className="w-1/2 bg-slate-900 border border-slate-700 text-white p-2 rounded text-sm" value={newMember.E} onChange={e => setNewMember({...newMember, E: e.target.value})} />
                            <input type="text" placeholder="A (m²)" className="w-1/2 bg-slate-900 border border-slate-700 text-white p-2 rounded text-sm" value={newMember.A} onChange={e => setNewMember({...newMember, A: e.target.value})} />
                        </InputGroup>
                        <button 
                            onClick={editingMemberId !== null ? updateMember : addMember} 
                            className={`w-full ${editingMemberId !== null ? 'bg-eng-warning hover:bg-yellow-600 text-slate-900' : 'bg-eng-accent hover:bg-blue-600 text-white'} p-2 rounded flex items-center justify-center gap-2 text-sm font-medium transition-colors`}
                        >
                            {editingMemberId !== null ? <Save size={16}/> : <Plus size={16}/>} 
                            {editingMemberId !== null ? 'Update Member' : 'Add Member'}
                        </button>
                    </div>
                    <div className="overflow-auto max-h-[500px]">
                        <table className="w-full text-sm text-left text-slate-300">
                            <thead className="text-xs text-slate-500 uppercase bg-slate-800 sticky top-0">
                                <tr>
                                    <th className="px-2 py-2">ID</th>
                                    <th className="px-2 py-2">N1-N2</th>
                                    <th className="px-2 py-2">E (GPa)</th>
                                    <th className="px-2 py-2">A (mm²)</th>
                                    <th className="px-2 py-2 text-right">Actions</th>
                                </tr>
                            </thead>
                            <tbody>
                                {members.map(m => (
                                    <tr key={m.id} className={`border-b border-slate-800 hover:bg-slate-800/50 ${editingMemberId === m.id ? 'bg-slate-800/80 border-l-2 border-l-eng-warning' : ''}`}>
                                        <td className="px-2 py-2 font-mono text-eng-accent">M{m.id}</td>
                                        <td className="px-2 py-2 font-mono">{m.node1}-{m.node2}</td>
                                        <td className="px-2 py-2 font-mono">{(m.E / 1e9).toFixed(1)}</td>
                                        <td className="px-2 py-2 font-mono">{(m.A * 1e6).toFixed(1)}</td>
                                        <td className="px-2 py-2 text-right flex justify-end gap-1">
                                            <button onClick={() => startEditMember(m)} className="p-1 text-slate-400 hover:text-eng-accent transition-colors" title="Edit Member">
                                                <Pencil size={14}/>
                                            </button>
                                            <button onClick={() => {
                                                if (editingMemberId === m.id) cancelEditMember();
                                                setMembers(members.filter(x => x.id !== m.id));
                                                onClearResults();
                                            }} className="p-1 text-slate-400 hover:text-eng-danger transition-colors" title="Delete Member">
                                                <Trash2 size={14}/>
                                            </button>
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                </div>
            )}

            {/* SUPPORTS TAB */}
            {activeTab === 'supports' && (
                 <div>
                 <div className="bg-slate-800 p-3 rounded mb-4">
                     <h4 className="text-xs font-bold text-slate-400 mb-2 uppercase">Add Support</h4>
                     <div className="flex gap-2 mb-2 items-center">
                         <input type="number" placeholder="Node ID" className="w-1/3 bg-slate-900 border border-slate-700 text-white p-2 rounded text-sm" value={newSupport.nodeId} onChange={e => setNewSupport({...newSupport, nodeId: e.target.value})} />
                         <label className="flex items-center gap-2 text-sm text-slate-300">
                             <input type="checkbox" checked={newSupport.fixX} onChange={e => setNewSupport({...newSupport, fixX: e.target.checked})} className="rounded bg-slate-700 border-slate-600 text-eng-accent"/> Fix X
                         </label>
                         <label className="flex items-center gap-2 text-sm text-slate-300">
                             <input type="checkbox" checked={newSupport.fixY} onChange={e => setNewSupport({...newSupport, fixY: e.target.checked})} className="rounded bg-slate-700 border-slate-600 text-eng-accent"/> Fix Y
                         </label>
                     </div>
                     <button onClick={addSupport} className="w-full bg-eng-accent hover:bg-blue-600 text-white p-2 rounded flex items-center justify-center gap-2 text-sm font-medium">
                         <Plus size={16}/> Add Support
                     </button>
                 </div>
                 <div className="overflow-auto">
                     <table className="w-full text-sm text-left text-slate-300">
                         <thead className="text-xs text-slate-500 uppercase bg-slate-800 sticky top-0">
                             <tr>
                                 <th className="px-3 py-2">Node</th>
                                 <th className="px-3 py-2">Restraints</th>
                                 <th className="px-3 py-2"></th>
                             </tr>
                         </thead>
                         <tbody>
                             {supports.map((s, i) => (
                                 <tr key={i} className="border-b border-slate-800 hover:bg-slate-800/50">
                                     <td className="px-3 py-2 font-mono text-eng-accent">N{s.nodeId}</td>
                                     <td className="px-3 py-2 font-mono">
                                         {s.fixX && 'X'} {s.fixY && 'Y'}
                                     </td>
                                     <td className="px-3 py-2 text-right">
                                         <button onClick={() => {
                                            const newSupports = supports.filter(x => x.nodeId !== s.nodeId);
                                            setSupports(newSupports);
                                            onClearResults();
                                         }} className="text-slate-600 hover:text-red-500"><Trash2 size={14}/></button>
                                     </td>
                                 </tr>
                             ))}
                         </tbody>
                     </table>
                 </div>
             </div>
            )}

            {/* LOADS TAB */}
            {activeTab === 'loads' && (
                 <div>
                 <div className="bg-slate-800 p-3 rounded mb-4">
                     <h4 className="text-xs font-bold text-slate-400 mb-2 uppercase">Add Load</h4>
                     
                     {/* Mode Toggle */}
                     <div className="flex gap-2 mb-3">
                         <button 
                             onClick={() => setLoadForm(s => ({...s, mode: 'rect'}))}
                             className={`flex-1 py-1 text-xs font-bold rounded border transition-colors ${loadForm.mode === 'rect' ? 'bg-eng-accent border-eng-accent text-white' : 'bg-slate-800 border-slate-600 text-slate-400 hover:text-slate-200'}`}
                         >
                             Components (X/Y)
                         </button>
                         <button 
                             onClick={() => setLoadForm(s => ({...s, mode: 'polar'}))}
                             className={`flex-1 py-1 text-xs font-bold rounded border transition-colors ${loadForm.mode === 'polar' ? 'bg-eng-accent border-eng-accent text-white' : 'bg-slate-800 border-slate-600 text-slate-400 hover:text-slate-200'}`}
                         >
                             Polar (Mag/Ang)
                         </button>
                     </div>

                     <div className="flex gap-2 mb-2">
                         <input type="number" placeholder="Node ID" className="w-1/3 bg-slate-900 border border-slate-700 text-white p-2 rounded text-sm" value={loadForm.nodeId} onChange={e => setLoadForm({...loadForm, nodeId: e.target.value})} />
                         
                         {loadForm.mode === 'rect' ? (
                             <>
                                <input type="number" placeholder="Fx (N)" className="w-1/3 bg-slate-900 border border-slate-700 text-white p-2 rounded text-sm" value={loadForm.fx} onChange={e => setLoadForm({...loadForm, fx: e.target.value})} />
                                <input type="number" placeholder="Fy (N)" className="w-1/3 bg-slate-900 border border-slate-700 text-white p-2 rounded text-sm" value={loadForm.fy} onChange={e => setLoadForm({...loadForm, fy: e.target.value})} />
                             </>
                         ) : (
                             <>
                                <input type="number" placeholder="Mag (N)" className="w-1/3 bg-slate-900 border border-slate-700 text-white p-2 rounded text-sm" value={loadForm.mag} onChange={e => setLoadForm({...loadForm, mag: e.target.value})} />
                                <input type="number" placeholder="Ang (deg)" className="w-1/3 bg-slate-900 border border-slate-700 text-white p-2 rounded text-sm" value={loadForm.angle} onChange={e => setLoadForm({...loadForm, angle: e.target.value})} />
                             </>
                         )}
                     </div>
                     <button onClick={addLoad} className="w-full bg-eng-accent hover:bg-blue-600 text-white p-2 rounded flex items-center justify-center gap-2 text-sm font-medium">
                         <Plus size={16}/> Add Load
                     </button>
                 </div>
                 <div className="overflow-auto">
                     <table className="w-full text-sm text-left text-slate-300">
                         <thead className="text-xs text-slate-500 uppercase bg-slate-800 sticky top-0">
                             <tr>
                                 <th className="px-3 py-2">Node</th>
                                 <th className="px-3 py-2">Fx (N)</th>
                                 <th className="px-3 py-2">Fy (N)</th>
                                 <th className="px-3 py-2"></th>
                             </tr>
                         </thead>
                         <tbody>
                             {loads.map((l, i) => (
                                 <tr key={i} className="border-b border-slate-800 hover:bg-slate-800/50">
                                     <td className="px-3 py-2 font-mono text-eng-accent">N{l.nodeId}</td>
                                     <td className="px-3 py-2 font-mono">{l.fx.toFixed(1)}</td>
                                     <td className="px-3 py-2 font-mono">{l.fy.toFixed(1)}</td>
                                     <td className="px-3 py-2 text-right">
                                         <button onClick={() => {
                                            const newLoads = loads.filter(x => x !== l);
                                            setLoads(newLoads);
                                            onClearResults();
                                         }} className="text-slate-600 hover:text-red-500"><Trash2 size={14}/></button>
                                     </td>
                                 </tr>
                             ))}
                         </tbody>
                     </table>
                 </div>
             </div>
            )}

            {/* RESULTS TAB */}
            {activeTab === 'results' && (
                <div className="space-y-6">
                    {!results?.solved ? (
                        <div className="text-center text-slate-500 py-10">
                            <FileText size={40} className="mx-auto mb-2 opacity-50"/>
                            <p>No results available. <br/>Run analysis to view data.</p>
                            {results?.error && <p className="text-red-500 mt-2 text-sm">{results.error}</p>}
                        </div>
                    ) : (
                        <>
                            <div className="bg-slate-800/30 border border-slate-700 rounded p-4">
                                <h4 className="text-eng-success font-bold text-sm uppercase mb-2">Analysis Summary</h4>
                                <p className="text-slate-300 text-sm">Status: <span className="text-green-400">Solved</span></p>
                                <p className="text-slate-300 text-sm">Max Displacement: <span className="font-mono text-white">{results.maxDisplacement.toExponential(4)} m</span></p>
                            </div>

                            <div>
                                <h4 className="text-xs font-bold text-slate-400 mb-2 uppercase border-b border-slate-700 pb-1">Nodal Displacements</h4>
                                <div className="overflow-auto max-h-[200px] text-xs">
                                    <table className="w-full text-left text-slate-300">
                                        <thead className="text-slate-500">
                                            <tr><th>Node</th><th>Ux (m)</th><th>Uy (m)</th></tr>
                                        </thead>
                                        <tbody className="font-mono">
                                            {(Object.values(results.displacements) as NodeDisplacement[]).map(d => (
                                                <tr key={d.nodeId} className="border-b border-slate-800">
                                                    <td className="py-1 text-eng-accent">N{d.nodeId}</td>
                                                    <td className="py-1">{d.ux.toExponential(3)}</td>
                                                    <td className="py-1">{d.uy.toExponential(3)}</td>
                                                </tr>
                                            ))}
                                        </tbody>
                                    </table>
                                </div>
                            </div>

                            <div>
                                <h4 className="text-xs font-bold text-slate-400 mb-2 uppercase border-b border-slate-700 pb-1">Member Forces</h4>
                                <div className="overflow-auto max-h-[200px] text-xs">
                                    <table className="w-full text-left text-slate-300">
                                        <thead className="text-slate-500">
                                            <tr><th>Mem</th><th>Force (N)</th><th>Stress (MPa)</th></tr>
                                        </thead>
                                        <tbody className="font-mono">
                                            {(Object.values(results.memberForces) as MemberResult[]).map(m => (
                                                <tr key={m.memberId} className="border-b border-slate-800">
                                                    <td className="py-1 text-eng-accent">M{m.memberId}</td>
                                                    <td className={`py-1 ${m.force > 0 ? 'text-eng-danger' : 'text-eng-accent'}`}>
                                                        {m.force.toFixed(1)}
                                                    </td>
                                                    <td className="py-1">{(Math.abs(m.stress) / 1e6).toFixed(2)}</td>
                                                </tr>
                                            ))}
                                        </tbody>
                                    </table>
                                </div>
                            </div>
                            
                            <div>
                                <h4 className="text-xs font-bold text-slate-400 mb-2 uppercase border-b border-slate-700 pb-1">Reactions</h4>
                                <div className="overflow-auto max-h-[200px] text-xs">
                                    <table className="w-full text-left text-slate-300">
                                        <thead className="text-slate-500">
                                            <tr><th>Node</th><th>Rx (N)</th><th>Ry (N)</th></tr>
                                        </thead>
                                        <tbody className="font-mono">
                                            {(Object.values(results.reactions) as Reaction[]).map(r => {
                                                if (Math.abs(r.rx) < 0.1 && Math.abs(r.ry) < 0.1) return null;
                                                return (
                                                <tr key={r.nodeId} className="border-b border-slate-800">
                                                    <td className="py-1 text-eng-accent">N{r.nodeId}</td>
                                                    <td className="py-1">{r.rx.toFixed(1)}</td>
                                                    <td className="py-1">{r.ry.toFixed(1)}</td>
                                                </tr>
                                            )})}
                                        </tbody>
                                    </table>
                                </div>
                            </div>
                        </>
                    )}
                </div>
            )}
        </div>
    </div>
  );
};

export default ControlPanel;