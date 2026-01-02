export interface Node {
  id: number;
  x: number;
  y: number;
}

export interface Member {
  id: number;
  node1: number; // Node ID
  node2: number; // Node ID
  E: number; // Young's Modulus (Pa)
  A: number; // Area (m^2)
}

export interface Support {
  nodeId: number;
  fixX: boolean;
  fixY: boolean;
}

export interface Load {
  nodeId: number;
  fx: number; // Newtons
  fy: number; // Newtons
}

export interface MemberResult {
  memberId: number;
  force: number; // Positive = Tension, Negative = Compression
  stress: number; // Pa
  strain: number;
}

export interface NodeDisplacement {
  nodeId: number;
  ux: number; // meters
  uy: number; // meters
}

export interface Reaction {
  nodeId: number;
  rx: number; // Newtons
  ry: number; // Newtons
}

export interface AnalysisResults {
  displacements: Record<number, NodeDisplacement>;
  reactions: Record<number, Reaction>;
  memberForces: Record<number, MemberResult>;
  maxDisplacement: number;
  solved: boolean;
  error?: string;
}

export interface ViewSettings {
  showNodeNumbers: boolean;
  showMemberNumbers: boolean;
  showLoads: boolean;
  showSupports: boolean;
  showForces: boolean;
  showDeformed: boolean;
  deformationScale: number;
}