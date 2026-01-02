import React, { useMemo, useRef, useEffect } from 'react';
import * as d3 from 'd3';
import { Node, Member, Support, Load, AnalysisResults, ViewSettings, MemberResult } from '../types';

interface TrussViewerProps {
  nodes: Node[];
  members: Member[];
  supports: Support[];
  loads: Load[];
  results: AnalysisResults | null;
  settings: ViewSettings;
}

const TrussViewer: React.FC<TrussViewerProps> = ({
  nodes,
  members,
  supports,
  loads,
  results,
  settings,
}) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const [dimensions, setDimensions] = React.useState({ width: 800, height: 600 });

  // Handle Resize
  useEffect(() => {
    const handleResize = () => {
      if (containerRef.current) {
        setDimensions({
          width: containerRef.current.clientWidth,
          height: containerRef.current.clientHeight,
        });
      }
    };
    window.addEventListener('resize', handleResize);
    handleResize();
    return () => window.removeEventListener('resize', handleResize);
  }, []);

  // Calculate Scales
  const { xScale, yScale, viewPadding } = useMemo(() => {
    if (nodes.length === 0) {
      return { 
        xScale: d3.scaleLinear(), 
        yScale: d3.scaleLinear(), 
        viewPadding: 50 
      };
    }

    // Determine bounds. Include deformed shape if enabled
    let minX = d3.min(nodes, (n) => n.x) || 0;
    let maxX = d3.max(nodes, (n) => n.x) || 1;
    let minY = d3.min(nodes, (n) => n.y) || 0;
    let maxY = d3.max(nodes, (n) => n.y) || 1;

    if (settings.showDeformed && results?.solved) {
        nodes.forEach(n => {
            const disp = results.displacements[n.id];
            if (disp) {
                const defX = n.x + disp.ux * settings.deformationScale;
                const defY = n.y + disp.uy * settings.deformationScale;
                minX = Math.min(minX, defX);
                maxX = Math.max(maxX, defX);
                minY = Math.min(minY, defY);
                maxY = Math.max(maxY, defY);
            }
        });
    }

    const aspect = dimensions.width / dimensions.height;
    const modelWidth = maxX - minX;
    const modelHeight = maxY - minY;

    // Add 20% padding
    const paddingX = modelWidth * 0.2;
    const paddingY = modelHeight * 0.2;

    const domainX = [minX - paddingX, maxX + paddingX];
    const domainY = [minY - paddingY, maxY + paddingY];

    // Maintain aspect ratio
    const xScale = d3.scaleLinear()
      .domain(domainX)
      .range([0, dimensions.width]);

    const yScale = d3.scaleLinear()
      .domain(domainY)
      .range([dimensions.height, 0]); // Flip Y for standard Cartesian

    return { xScale, yScale, viewPadding: 20 };
  }, [nodes, dimensions, results, settings]);


  // Helper for coordinates
  const getCoords = (n: Node, useDeformed = false) => {
    let x = n.x;
    let y = n.y;
    if (useDeformed && settings.showDeformed && results?.solved) {
        const disp = results.displacements[n.id];
        if (disp) {
            x += disp.ux * settings.deformationScale;
            y += disp.uy * settings.deformationScale;
        }
    }
    return { x: xScale(x), y: yScale(y) };
  };

  // Force Color Scale
  const forceColorScale = useMemo(() => {
    if (!results?.solved) return null;
    const forces = (Object.values(results.memberForces) as MemberResult[]).map(m => m.force);
    const maxForce = Math.max(...forces.map(Math.abs), 1); // Avoid div by zero
    
    // Blue for Compression (negative), Red for Tension (positive)
    return d3.scaleDiverging((t) => d3.interpolateRdBu(1 - t))
             .domain([maxForce, 0, -maxForce]);
  }, [results]);

  if (nodes.length === 0) {
    return (
        <div className="flex items-center justify-center h-full text-slate-500 bg-eng-dark">
            <p>No nodes defined. Use the Controls to add nodes or load an example.</p>
        </div>
    )
  }

  return (
    <div ref={containerRef} className="w-full h-full bg-[#0b1120] relative overflow-hidden rounded-lg border border-slate-700 shadow-inner">
      <svg width={dimensions.width} height={dimensions.height}>
        <g>
            {/* Grid / Axes could go here */}
        </g>

        {/* 1. Members (Undeformed - Ghost) */}
        {settings.showDeformed && results?.solved && members.map(mem => {
             const n1 = nodes.find(n => n.id === mem.node1);
             const n2 = nodes.find(n => n.id === mem.node2);
             if(!n1 || !n2) return null;
             const p1 = getCoords(n1, false);
             const p2 = getCoords(n2, false);
             return (
                 <line
                    key={`ghost-${mem.id}`}
                    x1={p1.x} y1={p1.y} x2={p2.x} y2={p2.y}
                    stroke="#334155"
                    strokeWidth={1}
                    strokeDasharray="4,4"
                 />
             )
        })}

        {/* 2. Members (Main) */}
        {members.map(mem => {
             const n1 = nodes.find(n => n.id === mem.node1);
             const n2 = nodes.find(n => n.id === mem.node2);
             if(!n1 || !n2) return null;
             const p1 = getCoords(n1, true);
             const p2 = getCoords(n2, true);
             
             let stroke = "#94a3b8"; // Default Slate-400
             let strokeWidth = 2;

             if (settings.showForces && results?.solved && forceColorScale) {
                 const res = results.memberForces[mem.id];
                 if (res) {
                    stroke = forceColorScale(res.force);
                    strokeWidth = 4;
                 }
             } else if (settings.showDeformed && results?.solved) {
                 stroke = "#3b82f6"; // Blue for deformed
             }

             const mx = (p1.x + p2.x) / 2;
             const my = (p1.y + p2.y) / 2;

             return (
                 <g key={mem.id}>
                    <line
                        x1={p1.x} y1={p1.y} x2={p2.x} y2={p2.y}
                        stroke={stroke}
                        strokeWidth={strokeWidth}
                        strokeLinecap="round"
                    />
                    {settings.showMemberNumbers && (
                        <g transform={`translate(${mx}, ${my})`}>
                            <rect x="-10" y="-8" width="20" height="16" fill="#0f172a" rx="4" opacity="0.8" />
                            <text 
                                textAnchor="middle" 
                                dy="4" 
                                fill="#e2e8f0" 
                                fontSize="10" 
                                className="font-mono font-bold pointer-events-none"
                            >
                                M{mem.id}
                            </text>
                        </g>
                    )}
                 </g>
             )
        })}

        {/* 3. Supports */}
        {settings.showSupports && supports.map((sup, i) => {
            const node = nodes.find(n => n.id === sup.nodeId);
            if (!node) return null;
            const p = getCoords(node, true);
            const size = 12;
            
            return (
                <g key={`sup-${i}`} transform={`translate(${p.x}, ${p.y})`}>
                     {sup.fixX && sup.fixY ? (
                         // Fixed (Triangle)
                         <path d={`M0,0 L-${size/1.5},${size} L${size/1.5},${size} Z`} fill="#10b981" />
                     ) : sup.fixY ? (
                         // Roller Y (Circle on line)
                         <g>
                             <circle cx="0" cy={size/2} r={size/2} fill="#10b981" />
                             <line x1={-size} y1={size} x2={size} y2={size} stroke="#10b981" strokeWidth={2} />
                         </g>
                     ) : (
                         // Roller X (Triangle sideways)
                         <path d={`M0,0 L-${size},${size/1.5} L-${size},-${size/1.5} Z`} fill="#10b981" />
                     )}
                </g>
            )
        })}

        {/* 4. Loads */}
        {settings.showLoads && loads.map((load, i) => {
            const node = nodes.find(n => n.id === load.nodeId);
            if (!node) return null;
            const p = getCoords(node, true);
            
            // Vector calculation
            const mag = Math.sqrt(load.fx ** 2 + load.fy ** 2);
            if (mag === 0) return null;
            
            const arrowLength = 50; 
            // Normalized direction * length
            const dx = (load.fx / mag) * arrowLength;
            const dy = (load.fy / mag) * arrowLength * -1; // Flip Y for SVG

            // Start point (offset from node so arrow points TO node)
            const sx = p.x - dx;
            const sy = p.y - dy;

            return (
                <g key={`load-${i}`}>
                    <defs>
                        <marker id={`arrow-${i}`} markerWidth="10" markerHeight="10" refX="9" refY="3" orient="auto" markerUnits="strokeWidth">
                          <path d="M0,0 L0,6 L9,3 z" fill="#c026d3" />
                        </marker>
                    </defs>
                    <line 
                        x1={sx} y1={sy} x2={p.x} y2={p.y} 
                        stroke="#c026d3" 
                        strokeWidth="2" 
                        markerEnd={`url(#arrow-${i})`} 
                    />
                    <text x={sx} y={sy - 5} fill="#c026d3" fontSize="11" textAnchor="middle" className="font-mono">
                        {Math.round(mag)}N
                    </text>
                </g>
            )
        })}

        {/* 5. Nodes */}
        {nodes.map(n => {
            const p = getCoords(n, true);
            return (
                <g key={n.id} transform={`translate(${p.x}, ${p.y})`}>
                    <circle r={6} fill="#ef4444" stroke="#fff" strokeWidth={1} />
                    {settings.showNodeNumbers && (
                        <text x="8" y="-8" fill="#f87171" fontSize="12" fontWeight="bold" className="font-mono">
                            N{n.id}
                        </text>
                    )}
                </g>
            )
        })}

        {/* Legend */}
        {settings.showForces && results?.solved && (
            <g transform={`translate(20, ${dimensions.height - 80})`}>
                <rect width="140" height="60" fill="#0f172a" fillOpacity="0.8" rx="4" />
                <text x="10" y="20" fill="white" fontSize="12" fontWeight="bold">Force Legend</text>
                
                <rect x="10" y="30" width="10" height="10" fill="#3b82f6" />
                <text x="30" y="39" fill="#94a3b8" fontSize="10">Compression (-)</text>

                <rect x="10" y="45" width="10" height="10" fill="#ef4444" />
                <text x="30" y="54" fill="#94a3b8" fontSize="10">Tension (+)</text>
            </g>
        )}
      </svg>
    </div>
  );
};

export default TrussViewer;