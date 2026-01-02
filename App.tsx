import React, { useState, useEffect } from 'react';
import TrussViewer from './components/TrussViewer';
import ControlPanel from './components/ControlPanel';
import { Node, Member, Support, Load, AnalysisResults, ViewSettings } from './types';
import { calculateTruss } from './services/trussSolver';
import { Activity } from 'lucide-react';

const App: React.FC = () => {
  // --- STATE ---
  const [nodes, setNodes] = useState<Node[]>([]);
  const [members, setMembers] = useState<Member[]>([]);
  const [supports, setSupports] = useState<Support[]>([]);
  const [loads, setLoads] = useState<Load[]>([]);
  
  const [results, setResults] = useState<AnalysisResults | null>(null);
  
  const [settings, setSettings] = useState<ViewSettings>({
    showNodeNumbers: true,
    showMemberNumbers: true,
    showLoads: true,
    showSupports: true,
    showForces: false,
    showDeformed: false,
    deformationScale: 1000,
  });

  // --- ACTIONS ---

  const handleAnalyze = () => {
    if (nodes.length < 2 || members.length < 1 || supports.length < 1) {
        alert("Model is incomplete. Need at least 2 nodes, 1 member, and 1 support.");
        return;
    }
    const res = calculateTruss(nodes, members, supports, loads);
    setResults(res);
    if (res.solved) {
        setSettings(s => ({ ...s, showForces: true, showDeformed: true }));
    } else {
        alert(res.error);
    }
  };

  const handleClearResults = () => {
      setResults(null);
      setSettings(s => ({ ...s, showForces: false, showDeformed: false }));
  };

  const handleLoadExample = () => {
      // Triangle Truss Example
      setNodes([
          { id: 0, x: 0.0, y: 0.0 },
          { id: 1, x: 1.0, y: 0.0 },
          { id: 2, x: 0.5, y: 0.866 }
      ]);
      setMembers([
          { id: 1, node1: 0, node2: 1, E: 210e9, A: 0.001 },
          { id: 2, node1: 1, node2: 2, E: 210e9, A: 0.001 },
          { id: 3, node1: 2, node2: 0, E: 210e9, A: 0.001 }
      ]);
      setSupports([
          { nodeId: 0, fixX: true, fixY: true },
          { nodeId: 1, fixX: false, fixY: true }
      ]);
      setLoads([
          { nodeId: 2, fx: 0, fy: -1000 }
      ]);
      handleClearResults();
  };

  const handleSave = () => {
      const data = { nodes, members, supports, loads };
      const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = 'truss_model.json';
      a.click();
      URL.revokeObjectURL(url);
  };

  const handleLoad = (e: React.ChangeEvent<HTMLInputElement>) => {
      const file = e.target.files?.[0];
      if (!file) return;
      const reader = new FileReader();
      reader.onload = (ev) => {
          try {
              const data = JSON.parse(ev.target?.result as string);
              if (data.nodes) setNodes(data.nodes);
              if (data.members) setMembers(data.members);
              if (data.supports) setSupports(data.supports);
              if (data.loads) setLoads(data.loads);
              handleClearResults();
          } catch (err) {
              alert("Invalid JSON file");
          }
      };
      reader.readAsText(file);
      e.target.value = ''; // Reset input
  };

  // Initial Load
  useEffect(() => {
      handleLoadExample();
      // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <div className="flex flex-col h-screen bg-eng-dark text-slate-200 font-sans selection:bg-eng-accent selection:text-white">
        {/* Header */}
        <header className="flex-none h-14 bg-eng-panel border-b border-slate-700 flex items-center px-6 justify-between z-10">
            <div className="flex items-center gap-3">
                <div className="w-8 h-8 bg-eng-accent rounded flex items-center justify-center text-white shadow-lg shadow-blue-500/20">
                    <Activity size={20} strokeWidth={2.5}/>
                </div>
                <h1 className="text-xl font-bold tracking-tight text-white">
                    Truss<span className="text-eng-accent">Studio</span> Pro
                </h1>
            </div>
            <div className="text-xs text-slate-500 font-mono hidden md:block">v1.0.0 • FEA Solver</div>
        </header>

        {/* Main Workspace */}
        <main className="flex-1 flex flex-col md:flex-row overflow-hidden relative">
            
            {/* Left: Visualization (Canvas) */}
            <div className="flex-1 relative bg-[#0b1120] p-4 flex flex-col">
                <div className="flex-1 relative">
                    <TrussViewer 
                        nodes={nodes}
                        members={members}
                        supports={supports}
                        loads={loads}
                        results={results}
                        settings={settings}
                    />
                </div>
                {/* Viewport Info Overlay */}
                <div className="absolute bottom-6 right-6 bg-slate-800/80 backdrop-blur border border-slate-700 rounded p-2 text-xs font-mono text-slate-400 pointer-events-none">
                    {nodes.length} Nodes • {members.length} Members • {supports.length} Supports
                </div>
            </div>

            {/* Right: Controls */}
            <ControlPanel 
                nodes={nodes} members={members} supports={supports} loads={loads}
                results={results} settings={settings}
                setNodes={setNodes} setMembers={setMembers} setSupports={setSupports}
                setLoads={setLoads} setSettings={setSettings}
                onAnalyze={handleAnalyze}
                onClearResults={handleClearResults}
                onSave={handleSave}
                onLoad={handleLoad}
                onLoadExample={handleLoadExample}
            />

        </main>
    </div>
  );
};

export default App;
