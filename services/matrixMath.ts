// A lightweight matrix library for the truss solver to avoid heavy external dependencies like mathjs for this demo.

export const zeros = (rows: number, cols: number): number[][] => {
  return Array.from({ length: rows }, () => Array(cols).fill(0));
};

// Gauss-Jordan Elimination to solve Ax = B
export const solveLinearSystem = (A: number[][], B: number[]): number[] => {
  const n = A.length;
  // Create augmented matrix [A | B]
  const M = A.map((row, i) => [...row, B[i]]);

  for (let i = 0; i < n; i++) {
    // Find pivot
    let maxEl = Math.abs(M[i][i]);
    let maxRow = i;
    for (let k = i + 1; k < n; k++) {
      if (Math.abs(M[k][i]) > maxEl) {
        maxEl = Math.abs(M[k][i]);
        maxRow = k;
      }
    }

    // Swap maximum row with current row
    const tmp = M[maxRow];
    M[maxRow] = M[i];
    M[i] = tmp;

    // Make all rows below this one 0 in current column
    for (let k = i + 1; k < n; k++) {
      const c = -M[k][i] / M[i][i];
      for (let j = i; j < n + 1; j++) {
        if (i === j) {
          M[k][j] = 0;
        } else {
          M[k][j] += c * M[i][j];
        }
      }
    }
  }

  // Solve equation Ax=b for an upper triangular matrix A
  const x = Array(n).fill(0);
  for (let i = n - 1; i >= 0; i--) {
    if (Math.abs(M[i][i]) < 1e-10) {
        // Singular matrix or nearly singular
        throw new Error("Structure is unstable or singular matrix detected.");
    }
    x[i] = M[i][n] / M[i][i];
    for (let k = i - 1; k >= 0; k--) {
      M[k][n] -= M[k][i] * x[i];
    }
  }

  return x;
};

export const multiplyMatrixVector = (A: number[][], v: number[]): number[] => {
    const result = Array(A.length).fill(0);
    for (let i = 0; i < A.length; i++) {
        let sum = 0;
        for (let j = 0; j < A[0].length; j++) {
            sum += A[i][j] * v[j];
        }
        result[i] = sum;
    }
    return result;
}
