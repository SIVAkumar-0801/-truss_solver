import { Node, Member, Support, Load, AnalysisResults, NodeDisplacement, Reaction, MemberResult } from '../types';
import { zeros, solveLinearSystem, multiplyMatrixVector } from './matrixMath';

export const calculateTruss = (
  nodes: Node[],
  members: Member[],
  supports: Support[],
  loads: Load[]
): AnalysisResults => {
  try {
    const nNodes = nodes.length;
    const nDof = 2 * nNodes;

    // 1. Initialize Global Stiffness Matrix (K) and Force Vector (F)
    const K = zeros(nDof, nDof);
    const F = Array(nDof).fill(0);

    // 2. Map Node IDs to Array Indices (in case IDs are non-sequential)
    const nodeIndexMap = new Map<number, number>();
    nodes.forEach((n, index) => nodeIndexMap.set(n.id, index));

    const getNode = (id: number) => {
        const idx = nodeIndexMap.get(id);
        if (idx === undefined) throw new Error(`Node ${id} not found`);
        return { node: nodes[idx], index: idx };
    }

    // 3. Assemble Stiffness Matrix
    members.forEach((mem) => {
      const { node: n1, index: idx1 } = getNode(mem.node1);
      const { node: n2, index: idx2 } = getNode(mem.node2);

      const dx = n2.x - n1.x;
      const dy = n2.y - n1.y;
      const L = Math.sqrt(dx * dx + dy * dy);

      if (L < 1e-10) throw new Error(`Member ${mem.id} has zero length`);

      const c = dx / L;
      const s = dy / L;

      const kFactor = (mem.E * mem.A) / L;

      // Local stiffness matrix coefficients
      const kLocal = [
        [c * c, c * s, -c * c, -c * s],
        [c * s, s * s, -c * s, -s * s],
        [-c * c, -c * s, c * c, c * s],
        [-c * s, -s * s, c * s, s * s],
      ];

      // DOF indices: 2*idx1, 2*idx1+1, 2*idx2, 2*idx2+1
      const dofs = [2 * idx1, 2 * idx1 + 1, 2 * idx2, 2 * idx2 + 1];

      for (let i = 0; i < 4; i++) {
        for (let j = 0; j < 4; j++) {
          K[dofs[i]][dofs[j]] += kLocal[i][j] * kFactor;
        }
      }
    });

    // 4. Assemble Force Vector
    loads.forEach((load) => {
      const idx = nodeIndexMap.get(load.nodeId);
      if (idx !== undefined) {
        F[2 * idx] += load.fx;
        F[2 * idx + 1] += load.fy;
      }
    });

    // 5. Apply Boundary Conditions
    const fixedDofs = new Set<number>();
    supports.forEach((sup) => {
      const idx = nodeIndexMap.get(sup.nodeId);
      if (idx !== undefined) {
        if (sup.fixX) fixedDofs.add(2 * idx);
        if (sup.fixY) fixedDofs.add(2 * idx + 1);
      }
    });

    const freeDofs: number[] = [];
    for (let i = 0; i < nDof; i++) {
      if (!fixedDofs.has(i)) {
        freeDofs.push(i);
      }
    }

    if (freeDofs.length === nDof) {
      throw new Error("Structure is unsupported! Add boundary conditions.");
    }

    // 6. Partition Matrices
    const Kff = zeros(freeDofs.length, freeDofs.length);
    const Ff = Array(freeDofs.length).fill(0);

    for (let i = 0; i < freeDofs.length; i++) {
      Ff[i] = F[freeDofs[i]];
      for (let j = 0; j < freeDofs.length; j++) {
        Kff[i][j] = K[freeDofs[i]][freeDofs[j]];
      }
    }

    // 7. Solve for Displacements
    const Uf = solveLinearSystem(Kff, Ff);

    // 8. Reconstruct Full Displacement Vector
    const U = Array(nDof).fill(0);
    freeDofs.forEach((dof, i) => {
      U[dof] = Uf[i];
    });

    // 9. Calculate Results
    const displacementResults: Record<number, NodeDisplacement> = {};
    const reactionResults: Record<number, Reaction> = {};
    const memberResults: Record<number, MemberResult> = {};

    // 9a. Displacements & Reactions
    // R = K * U - F
    const KU = multiplyMatrixVector(K, U);
    const R = KU.map((val, i) => val - F[i]);

    nodes.forEach((n, i) => {
      displacementResults[n.id] = {
        nodeId: n.id,
        ux: U[2 * i],
        uy: U[2 * i + 1],
      };

      // Only store significant reactions
      const rx = fixedDofs.has(2 * i) ? R[2 * i] : 0;
      const ry = fixedDofs.has(2 * i + 1) ? R[2 * i + 1] : 0;
      
      reactionResults[n.id] = {
        nodeId: n.id,
        rx: rx,
        ry: ry,
      };
    });

    // 9b. Member Forces
    members.forEach((mem) => {
      const { node: n1, index: idx1 } = getNode(mem.node1);
      const { node: n2, index: idx2 } = getNode(mem.node2);

      const dx = n2.x - n1.x;
      const dy = n2.y - n1.y;
      const L = Math.sqrt(dx * dx + dy * dy);
      const c = dx / L;
      const s = dy / L;

      const u1x = U[2 * idx1];
      const u1y = U[2 * idx1 + 1];
      const u2x = U[2 * idx2];
      const u2y = U[2 * idx2 + 1];

      // Transformation vector [-c, -s, c, s] dot [u1x, u1y, u2x, u2y]
      const delta = -c * u1x - s * u1y + c * u2x + s * u2y;
      
      const force = (mem.E * mem.A / L) * delta; // + is Tension
      const stress = force / mem.A;
      const strain = delta / L;

      memberResults[mem.id] = {
        memberId: mem.id,
        force,
        stress,
        strain
      };
    });

    const maxDisp = Math.max(...U.map(Math.abs));

    return {
      displacements: displacementResults,
      reactions: reactionResults,
      memberForces: memberResults,
      maxDisplacement: maxDisp,
      solved: true
    };

  } catch (e: any) {
    console.error(e);
    return {
      displacements: {},
      reactions: {},
      memberForces: {},
      maxDisplacement: 0,
      solved: false,
      error: e.message || "Unknown error occurred during analysis"
    };
  }
};
