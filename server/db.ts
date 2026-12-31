import Database from 'better-sqlite3';
import path from 'path';
import fs from 'fs';

// Ensure data directory exists
const dataDir = path.resolve(process.cwd(), 'data');
if (!fs.existsSync(dataDir)) {
  fs.mkdirSync(dataDir, { recursive: true });
}

const dbPath = path.join(dataDir, 'nexus.db');
export const db = new Database(dbPath);

// Enable WAL mode for high performance and concurrency
db.pragma('journal_mode = WAL');
db.pragma('foreign_keys = ON');

export function initDatabase() {
  db.exec(`
    CREATE TABLE IF NOT EXISTS tasks (
      id TEXT PRIMARY KEY,
      title TEXT NOT NULL,
      description TEXT DEFAULT '',
      priority TEXT CHECK(priority IN ('high', 'medium', 'low')) DEFAULT 'medium',
      status TEXT CHECK(status IN ('pending', 'in_progress', 'completed')) DEFAULT 'pending',
      due_date TEXT,
      category TEXT DEFAULT 'General',
      project_id TEXT,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS notes (
      id TEXT PRIMARY KEY,
      title TEXT NOT NULL,
      category TEXT CHECK(category IN ('Physics', 'Mathematics', 'AI', 'Web3', 'Programming', 'Research')) DEFAULT 'Physics',
      content TEXT NOT NULL,
      summary TEXT DEFAULT '',
      tags TEXT DEFAULT '[]',
      project_id TEXT,
      is_pinned INTEGER DEFAULT 0,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS projects (
      id TEXT PRIMARY KEY,
      title TEXT NOT NULL,
      description TEXT DEFAULT '',
      category TEXT DEFAULT 'Physics',
      status TEXT CHECK(status IN ('idea', 'in_progress', 'review', 'completed')) DEFAULT 'in_progress',
      technologies TEXT DEFAULT '[]',
      objectives TEXT DEFAULT '[]',
      documentation TEXT DEFAULT '',
      repo_url TEXT DEFAULT '',
      demo_url TEXT DEFAULT '',
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS project_milestones (
      id TEXT PRIMARY KEY,
      project_id TEXT NOT NULL,
      title TEXT NOT NULL,
      due_date TEXT,
      completed INTEGER DEFAULT 0,
      order_index INTEGER DEFAULT 0,
      FOREIGN KEY(project_id) REFERENCES projects(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS skills (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      category TEXT NOT NULL,
      level INTEGER DEFAULT 1,
      target_level INTEGER DEFAULT 5,
      resources TEXT DEFAULT '',
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS opportunities (
      id TEXT PRIMARY KEY,
      title TEXT NOT NULL,
      organization TEXT NOT NULL,
      type TEXT CHECK(type IN ('internship', 'scholarship', 'competition', 'research', 'fellowship', 'volunteering')) DEFAULT 'research',
      deadline TEXT,
      status TEXT CHECK(status IN ('discovering', 'applying', 'submitted', 'interviewing', 'accepted', 'rejected')) DEFAULT 'discovering',
      link TEXT DEFAULT '',
      notes TEXT DEFAULT '',
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS prompt_templates (
      id TEXT PRIMARY KEY,
      title TEXT NOT NULL,
      domain TEXT NOT NULL,
      prompt TEXT NOT NULL,
      description TEXT DEFAULT '',
      is_custom INTEGER DEFAULT 0
    );

    CREATE TABLE IF NOT EXISTS chat_messages (
      id TEXT PRIMARY KEY,
      session_id TEXT NOT NULL,
      domain TEXT NOT NULL,
      role TEXT CHECK(role IN ('user', 'assistant', 'system')) NOT NULL,
      content TEXT NOT NULL,
      created_at TEXT NOT NULL
    );

    -- Academic schema from nexus_schema.py
    CREATE TABLE IF NOT EXISTS matkul (
      id           INTEGER PRIMARY KEY AUTOINCREMENT,
      nama         TEXT NOT NULL UNIQUE,
      bidang       TEXT,
      topik_utama  TEXT,
      status       TEXT NOT NULL DEFAULT 'Belum mulai'
    );

    CREATE TABLE IF NOT EXISTS koleksi (
      id           INTEGER PRIMARY KEY AUTOINCREMENT,
      kategori     TEXT NOT NULL,
      nama         TEXT NOT NULL UNIQUE,
      isi          TEXT,
      level        TEXT,
      sumber       TEXT,
      prioritas    TEXT DEFAULT 'Sedang',
      status       TEXT NOT NULL DEFAULT 'Belum mulai'
    );

    CREATE TABLE IF NOT EXISTS rumus (
      id           INTEGER PRIMARY KEY AUTOINCREMENT,
      koleksi_id   INTEGER REFERENCES koleksi(id) ON DELETE SET NULL,
      nama         TEXT NOT NULL,
      persamaan    TEXT NOT NULL,
      variabel     TEXT,
      syarat       TEXT,
      catatan      TEXT
    );

    CREATE TABLE IF NOT EXISTS referensi (
      id           INTEGER PRIMARY KEY AUTOINCREMENT,
      judul        TEXT NOT NULL,
      penulis      TEXT,
      tahun        INTEGER,
      doi          TEXT,
      jurnal       TEXT,
      ringkasan    TEXT,
      dibaca       INTEGER DEFAULT 0
    );

    CREATE TABLE IF NOT EXISTS latihan (
      id           INTEGER PRIMARY KEY AUTOINCREMENT,
      koleksi_id   INTEGER REFERENCES koleksi(id) ON DELETE SET NULL,
      soal         TEXT NOT NULL,
      kesulitan    TEXT,
      jawaban      TEXT,
      pembahasan   TEXT
    );

    CREATE TABLE IF NOT EXISTS experiences (
      id TEXT PRIMARY KEY,
      title TEXT NOT NULL,
      organization TEXT NOT NULL,
      period TEXT DEFAULT '',
      description TEXT DEFAULT '',
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS certificates (
      id TEXT PRIMARY KEY,
      title TEXT NOT NULL,
      issuer TEXT NOT NULL,
      credential_label TEXT DEFAULT '',
      year TEXT DEFAULT '',
      link TEXT DEFAULT '',
      created_at TEXT NOT NULL
    );
  `);

  seedInitialData();
  seedAcademicData();
  seedCareerCredentials();
}

function seedInitialData() {
  const noteCount = (db.prepare('SELECT COUNT(*) as count FROM notes').get() as { count: number }).count;
  if (noteCount > 0) return;

  const now = new Date().toISOString();

  // 1. Seed Projects
  const insertProject = db.prepare(`
    INSERT INTO projects (id, title, description, category, status, technologies, objectives, documentation, repo_url, demo_url, created_at, updated_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);

  insertProject.run(
    'proj-quant-sim',
    'QuantumSim: 2D Wavepacket Dynamics & Tunneling Simulator',
    'High-fidelity numerical simulator solving the 2D time-dependent Schrödinger equation (TDSE) via split-operator FFT methods with interactive potential barrier tuning.',
    'Computational Physics',
    'in_progress',
    JSON.stringify(['Python', 'NumPy', 'WebAssembly', 'Three.js', 'React']),
    JSON.stringify([
      'Implement 2D Split-Operator FFT algorithm for unitary time evolution',
      'Benchmark quantum tunneling probabilities across double-well potentials',
      'Port numerical core to WebAssembly for 60 FPS real-time phase visualization'
    ]),
    `# QuantumSim: 2D Wavepacket Dynamics Documentation

## Overview
QuantumSim simulates quantum wavepackets traversing arbitrary scalar potential landscapes $V(x,y)$.

### Numerical Method
We employ the **Split-Operator Spectral Method**:
$$e^{-i\\hat{H}\\Delta t / \\hbar} \\approx e^{-i\\hat{V}\\Delta t / 2\\hbar} e^{-i\\hat{T}\\Delta t / \\hbar} e^{-i\\hat{V}\\Delta t / 2\\hbar} + \\mathcal{O}(\\Delta t^3)$$

This guarantees strict norm conservation (unitary evolution) and preserves $L^2$ probability density $\\int |\\psi|^2 d\\mathbf{r} = 1$.

### Milestones & Current Focus
- Completed kinetic and potential propagator matrices
- Currently optimizing FFTW3 execution threads in C++ / WASM wrapper
- Validated barrier transmission coefficients against theoretical rectangular barrier formula:
$$T \\approx e^{-2 \\int \\sqrt{2m(V(x) - E)} / \\hbar \\, dx}$$`,
    'https://github.com/physics-nexus/quantum-sim',
    'https://quantumsim.nexuslab.dev',
    now,
    now
  );

  insertProject.run(
    'proj-pinn-pde',
    'NeuroDiff: Physics-Informed Neural Network (PINN) Navier-Stokes Solver',
    'Deep learning framework enforcing physical conservation laws (Navier-Stokes and heat equation) directly in the loss function for fluid flow modeling.',
    'AI & Physics',
    'in_progress',
    JSON.stringify(['PyTorch', 'JAX', 'Python', 'SciPy', 'Tailwind CSS']),
    JSON.stringify([
      'Formulate automatic differentiation loss for vorticity-streamfunction formulation',
      'Train modified MLP with Fourier feature embeddings on Lid-Driven Cavity flow',
      'Compare convergence rates against standard finite difference discretization'
    ]),
    `# NeuroDiff: Physics-Informed Neural Networks for PDEs

## Problem Formulation
We train a neural network $u_\\theta(\\mathbf{x}, t)$ satisfying:
$$\\mathcal{L}(\\theta) = \\lambda_{\\text{data}} \\mathcal{L}_{\\text{data}} + \\lambda_{\\text{pde}} \\| \\partial_t u + (u \\cdot \\nabla)u + \\frac{1}{\\rho}\\nabla p - \\nu \\nabla^2 u \\|^2$$

Using exact Jacobian-vector products in JAX, the physical residual acts as an unsupervised regularizer requiring zero ground-truth sensor points inside the flow domain.`,
    'https://github.com/physics-nexus/neurodiff-pinn',
    '',
    now,
    now
  );

  insertProject.run(
    'proj-zk-proofs',
    'AetherScan: ZK-Verified Scientific Data & Compute Provenance',
    'Cryptographic verification protocol using zero-knowledge proofs (Groth16/Plonk) to verify deterministic computational physics simulation runs on decentralized networks.',
    'Web3 & Cryptography',
    'idea',
    JSON.stringify(['Rust', 'Circom', 'Solidity', 'SnarkJS', 'Ethers.js']),
    JSON.stringify([
      'Design arithmetic circuit verifying integer-mapped Runge-Kutta 4 step',
      'Deploy on-chain EVM contract verifying simulation proof hash',
      'Publish research preprint on zero-knowledge computational reproducibility'
    ]),
    `# AetherScan: Verifiable Scientific Compute

## Motivation
Scientific computing faces a reproducibility crisis. AetherScan allows researchers to prove a Monte Carlo or N-body simulation reached state $S_n$ from seed $S_0$ without re-running the multi-terabyte simulation.`,
    'https://github.com/physics-nexus/aetherscan-zk',
    '',
    now,
    now
  );

  // 2. Seed Milestones
  const insertMilestone = db.prepare(`
    INSERT INTO project_milestones (id, project_id, title, due_date, completed, order_index)
    VALUES (?, ?, ?, ?, ?, ?)
  `);

  insertMilestone.run('ms-1', 'proj-quant-sim', 'Implement 1D & 2D Split-Operator FFT propagator', '2026-11-10', 1, 1);
  insertMilestone.run('ms-2', 'proj-quant-sim', 'Verify double-barrier tunneling coefficient with analytical model', '2026-11-18', 1, 2);
  insertMilestone.run('ms-3', 'proj-quant-sim', 'Build interactive WebGL phase-angle shader', '2026-11-28', 0, 3);
  insertMilestone.run('ms-4', 'proj-quant-sim', 'Benchmark WASM compilation vs native C++ runtime', '2026-12-05', 0, 4);

  insertMilestone.run('ms-5', 'proj-pinn-pde', 'Formulate JAX autodiff loss for Navier-Stokes equations', '2026-11-12', 1, 1);
  insertMilestone.run('ms-6', 'proj-pinn-pde', 'Incorporate boundary condition penalty functions', '2026-11-22', 0, 2);
  insertMilestone.run('ms-7', 'proj-pinn-pde', 'Run 50,000 epoch parameter sweep across Reynolds numbers', '2026-12-10', 0, 3);

  // 3. Seed Notes
  const insertNote = db.prepare(`
    INSERT INTO notes (id, title, category, content, summary, tags, project_id, is_pinned, created_at, updated_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);

  insertNote.run(
    'note-tdse',
    'Numerical Solutions to the Time-Dependent Schrödinger Equation (TDSE)',
    'Physics',
    `# Numerical Solutions to the Time-Dependent Schrödinger Equation

The 1D TDSE is given by:
$$i\\hbar \\frac{\\partial}{\\partial t} \\psi(x,t) = \\left( -\\frac{\\hbar^2}{2m} \\frac{\\partial^2}{\\partial x^2} + V(x) \\right) \\psi(x,t)$$

## 1. Discretization Pitfalls
- **Standard Forward-Time Central-Space (FTCS)**: Unconditionally unstable for the Schrödinger equation because the eigenvalues of the Hamiltonian lie on the real axis, causing amplification factor $|G| > 1$.
- **Crank-Nicolson Scheme**: Implicit, unconditionally stable, and unitary ($|G| = 1$), but requires solving a tridiagonal matrix at each time step.
- **Split-Operator FFT**: Decouples kinetic operator in momentum space and potential in position space via Fourier Transforms:
  $$\\psi(t+\\Delta t) = e^{-i V \\Delta t / 2\\hbar} \\mathcal{F}^{-1}\\left\\{ e^{-i \\frac{\\hbar k^2}{2m} \\Delta t} \\mathcal{F}\\left\\{ e^{-i V \\Delta t / 2\\hbar} \\psi(t) \\right\\} \\right\\}$$

## Key Invariants to Monitor
1. Norm conservation: $\\int |\\psi(x,t)|^2 dx = 1$
2. Energy expectation value: $\\langle E \\rangle = \\langle \\psi | \\hat{H} | \\psi \\rangle$ (should remain constant for time-independent $V(x)$)
3. Dispersion rate: $\\Delta x(t) = \\sqrt{\\Delta x_0^2 + \\left(\\frac{\\hbar t}{2m \\Delta x_0}\\right)^2}$ for a free Gaussian wavepacket.`,
    'Comparison of numerical integrators for the TDSE highlighting why Split-Operator FFT is superior to standard finite difference methods.',
    JSON.stringify(['Quantum Mechanics', 'FFT', 'Algorithms', 'Wavepackets']),
    'proj-quant-sim',
    1,
    now,
    now
  );

  insertNote.run(
    'note-pinns',
    'Physics-Informed Neural Networks (PINNs): Loss Architecture & Gradient Pathology',
    'AI',
    `# Physics-Informed Neural Networks (PINNs)

PINNs embed partial differential equations directly into the computational graph of deep neural networks.

## Core Loss Formulation
$$\\mathcal{L}_{\\text{total}} = w_{\\text{data}} \\mathcal{L}_{\\text{data}} + w_{\\text{pde}} \\mathcal{L}_{\\text{pde}} + w_{\\text{bc}} \\mathcal{L}_{\\text{bc}}$$

Where:
- $\\mathcal{L}_{\\text{pde}} = \\frac{1}{N_f} \\sum_{i=1}^{N_f} \\| \\mathcal{N}[u_\\theta](x_i, t_i) \\|^2$
- $\\mathcal{N}$ represents the differential operator evaluated using automatic differentiation.

## Mitigating Gradient Pathology
A critical problem identified by Wang et al. (2021) is gradient stiffness: gradients with respect to boundary conditions often dominate or clash with residual PDE gradients.
- **Solution 1**: Learning rate annealing algorithm dynamically balancing $w_{\\text{pde}}$ and $w_{\\text{bc}}$.
- **Solution 2**: Fourier feature embeddings to overcome spectral bias against high frequencies.`,
    'Theoretical analysis of loss weighting and gradient stiffness when training deep neural networks to solve differential equations.',
    JSON.stringify(['Deep Learning', 'PINNs', 'JAX', 'Differential Equations']),
    'proj-pinn-pde',
    1,
    now,
    now
  );

  insertNote.run(
    'note-hamiltonian',
    'Hamiltonian Mechanics & Symplectic Integrators',
    'Mathematics',
    `# Hamiltonian Mechanics & Symplectic Integrators

In Hamiltonian dynamics, the state of a system with $n$ degrees of freedom is represented in phase space $(q, p) \\in \\mathbb{R}^{2n}$:
$$\\dot{q} = \\frac{\\partial H}{\\partial p}, \\quad \\dot{p} = -\\frac{\\partial H}{\\partial q}$$

## Symplectic Geometry & Liouville Theorem
The flow map $\\Phi_t: (q_0, p_0) \\mapsto (q_t, p_t)$ preserves the canonical 2-form:
$$\\omega = \\sum_{i=1}^n dq_i \\wedge dp_i$$

### Why Runge-Kutta 4 Fails for Long Integrations
Standard explicit integrators (like RK4) are **not symplectic**. Over thousands of orbital periods, they introduce artificial numerical dissipation or energy drift.

### Velocity Verlet / Störmer-Verlet Algorithm
$$q_{n+1} = q_n + v_n \\Delta t + \\frac{1}{2} a(q_n) \\Delta t^2$$
$$v_{n+1} = v_n + \\frac{1}{2} [a(q_n) + a(q_{n+1})] \\Delta t$$

- Strictly preserves phase-space volume.
- Bounded energy error with no secular drift.`,
    'Mathematical foundations of phase space flow and why symplectic integrators (Verlet) preserve total energy over planetary or molecular time scales.',
    JSON.stringify(['Classical Mechanics', 'Differential Geometry', 'Symplectic Geometry']),
    null,
    0,
    now,
    now
  );

  insertNote.run(
    'note-zk-math',
    'Zero-Knowledge Proofs: Polynomial Commitments & PlonKish Arithmetization',
    'Web3',
    `# Zero-Knowledge Proofs in Computational Physics

Zero-Knowledge Succinct Non-Interactive Arguments of Knowledge (ZK-SNARKs) allow a prover to convince a verifier that a statement $y = F(x)$ is true without revealing secret inputs $x$.

## PlonKish Arithmetization
Computation is expressed as an execution trace matrix:
- Column vectors for left wire $a_i$, right wire $b_i$, and output wire $c_i$.
- Gate constraints: $q_L a_i + q_R b_i + q_O c_i + q_M (a_i b_i) + q_C = 0$.
- Copy constraints (permutation check) enforced via Grand Product arguments over roots of unity $\\omega^n = 1$.

## Application to Scientific Simulations
By translating the discrete time update $x_{t+1} = A x_t + B$ into an arithmetic circuit, high-performance computing centers can issue proofs of computational integrity.`,
    'Exploring cryptographic SNARKs and polynomial commitments to verify numerical research computations on decentralized ledgers.',
    JSON.stringify(['Zero Knowledge', 'Cryptography', 'PlonK', 'Web3']),
    'proj-zk-proofs',
    0,
    now,
    now
  );

  insertNote.run(
    'note-vqe',
    'Variational Quantum Eigensolver (VQE) for Molecular Ground States',
    'Research',
    `# Variational Quantum Eigensolver (VQE)

VQE is a hybrid quantum-classical algorithm designed for Noisy Intermediate-Scale Quantum (NISQ) processors to calculate molecular ground state energies:
$$E_0 \\le \\langle \\psi(\\vec{\\theta}) | \\hat{H} | \\psi(\\vec{\\theta}) \\rangle$$

## Hybrid Loop Structure
1. **Quantum Processor**: Prepares parameterized ansatz state $|\\psi(\\vec{\\theta})\\rangle$ and measures Pauli observables $P_i$.
2. **Classical Optimizer**: Computes expectation $\\langle \\hat{H} \\rangle$ and updates parameters $\\vec{\\theta}$ using gradient-free (COBYLA, SPSA) or analytical gradients (Parameter-Shift Rule).

## Active Research Questions
- Barren Plateaus: Exponential vanishing of gradients in deep unstructured hardware-efficient ansatzes.
- Unitary Coupled Cluster (UCCSD) vs. symmetry-preserving ADAPT-VQE.`,
    'Literature survey and algorithmic pipeline for quantum chemical simulations on noisy quantum processors.',
    JSON.stringify(['Quantum Computing', 'NISQ', 'VQE', 'Computational Chemistry']),
    null,
    0,
    now,
    now
  );

  // 4. Seed Tasks
  const insertTask = db.prepare(`
    INSERT INTO tasks (id, title, description, priority, status, due_date, category, project_id, created_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);

  insertTask.run(
    'task-1',
    'Derive 2D finite difference Laplacian matrix sparsity structure',
    'Calculate 5-point stencil coefficients and construct compressed sparse row (CSR) format in Python.',
    'high',
    'in_progress',
    '2026-11-03',
    'Physics',
    'proj-quant-sim',
    now
  );

  insertTask.run(
    'task-2',
    'Implement automatic differentiation benchmark in JAX for Navier-Stokes',
    'Compare runtime of forward-mode vs reverse-mode AD on 128x128 grid points.',
    'high',
    'pending',
    '2026-11-05',
    'AI',
    'proj-pinn-pde',
    now
  );

  insertTask.run(
    'task-3',
    'Draft research statement for CERN Summer Student Programme',
    'Highlight computational physics coursework, Monte Carlo simulation experience, and C++/Python skills.',
    'medium',
    'in_progress',
    '2026-11-08',
    'Career',
    null,
    now
  );

  insertTask.run(
    'task-4',
    'Review Chapter 4 on Symplectic Geometry in Arnold Mathematical Methods',
    'Focus on differential forms, canonical transformations, and Poisson brackets.',
    'medium',
    'pending',
    '2026-11-06',
    'Mathematics',
    null,
    now
  );

  insertTask.run(
    'task-5',
    'Complete Circom circuit for verifiable floating-point addition',
    'Write test suite using SnarkJS and verify constraint count stays under 5,000 gates.',
    'low',
    'pending',
    '2026-11-15',
    'Web3',
    'proj-zk-proofs',
    now
  );

  // 5. Seed Skills
  const insertSkill = db.prepare(`
    INSERT INTO skills (id, name, category, level, target_level, resources, updated_at)
    VALUES (?, ?, ?, ?, ?, ?, ?)
  `);

  insertSkill.run('sk-1', 'Quantum Mechanics & Field Theory', 'Physics', 4, 5, 'Sakurai Modern QM, Peskin QFT', now);
  insertSkill.run('sk-2', 'Numerical PDEs & Symplectic Solvers', 'Physics', 4, 5, 'Press Numerical Recipes in C++', now);
  insertSkill.run('sk-3', 'Physics-Informed Deep Learning & JAX', 'AI & ML', 3, 5, 'Karniadakis PINN papers, JAX documentation', now);
  insertSkill.run('sk-4', 'Transformer Architectures & LLM Alignment', 'AI & ML', 4, 5, 'Attention Is All You Need, Google GenAI SDK', now);
  insertSkill.run('sk-5', 'TypeScript, React 19 & WebGL Graphics', 'Web Development', 4, 5, 'React 19 Concurrent Docs, Three.js Journey', now);
  insertSkill.run('sk-6', 'Full-Stack Node.js & High-Concurrency APIs', 'Web Development', 4, 5, 'Express, SQLite WAL optimizations', now);
  insertSkill.run('sk-7', 'Zero-Knowledge Proofs & Cryptographic Primitives', 'Web3', 3, 4, 'MoonMath Manual, Thaler Proofs Book', now);
  insertSkill.run('sk-8', 'Smart Contracts & EVM Architecture', 'Web3', 3, 4, 'Foundry Book, Solidity by Example', now);
  insertSkill.run('sk-9', 'Scientific Computing (NumPy, SciPy, QuTiP)', 'Core Tools', 5, 5, 'QuTiP Quantum Toolbox in Python', now);

  // 6. Seed Opportunities
  const insertOpportunity = db.prepare(`
    INSERT INTO opportunities (id, title, organization, type, deadline, status, link, notes, created_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);

  insertOpportunity.run(
    'opp-1',
    'CERN Summer Student Programme 2027',
    'CERN (European Organization for Nuclear Research)',
    'internship',
    '2027-01-31',
    'applying',
    'https://careers.cern/summer-student-programme',
    'Requires letter of recommendation from physics advisor and transcript. Focus application on computational particle tracking and ROOT analysis.',
    now
  );

  insertOpportunity.run(
    'opp-2',
    'Perimeter Institute International Scholar Fellowship',
    'Perimeter Institute for Theoretical Physics',
    'fellowship',
    '2027-02-15',
    'discovering',
    'https://perimeterinstitute.ca/psi-masters-program',
    'Top theoretical physics program covering quantum gravity, condensed matter, and quantum information theory.',
    now
  );

  insertOpportunity.run(
    'opp-3',
    'Max Planck Institute for Quantum Optics Research Internship',
    'Max Planck Society (Garching, Germany)',
    'research',
    '2026-12-01',
    'submitted',
    'https://www.mpq.mpg.de/en',
    'Application submitted for ultra-cold atoms and quantum simulation group. Interview stage expected in mid-December.',
    now
  );

  insertOpportunity.run(
    'opp-4',
    'Ethereum Foundation Academic Grant for Scientific Verifiability',
    'Ethereum Foundation',
    'scholarship',
    '2026-11-30',
    'applying',
    'https://esp.ethereum.foundation',
    'Proposal drafted for AetherScan: proving numerical PDE simulation integrity with SNARKs. Requesting $15,000 research stipend.',
    now
  );

  insertOpportunity.run(
    'opp-5',
    'ACM Student Research Competition (Computational Science)',
    'Association for Computing Machinery',
    'competition',
    '2026-12-15',
    'discovering',
    'https://src.acm.org',
    'Submit abstract and poster on PINN acceleration using JAX customized GPU kernels.',
    now
  );

  // 7. Seed Prompt Templates
  const insertPrompt = db.prepare(`
    INSERT INTO prompt_templates (id, title, domain, prompt, description, is_custom)
    VALUES (?, ?, ?, ?, ?, ?)
  `);

  insertPrompt.run(
    'pt-phys-derive',
    'Derive Analytical & Numerical Formulation',
    'physics',
    'Given the physical system: [Insert System, e.g. Anharmonic Oscillator / Klein-Gordon Field].\n1. State the exact Lagrangian and derive Euler-Lagrange equations of motion.\n2. Express the system in canonical Hamiltonian form.\n3. Formulate a stable second-order numerical discretization scheme (e.g. Verlet or Runge-Kutta).\n4. Highlight conserved quantities (Noether currents, energy invariants) and potential numerical instabilities.',
    'Comprehensive derivation pipeline from fundamental Lagrangian mechanics to discretized numerical algorithms.',
    0
  );

  insertPrompt.run(
    'pt-ai-pinn',
    'Formulate Physics-Informed Neural Network (PINN)',
    'ai',
    'I want to solve the differential equation: [Insert PDE/ODE] with boundary conditions [Insert BCs].\n1. Design the neural network loss function incorporating the PDE residual via automatic differentiation.\n2. Recommend the best architectural choices (MLP with Fourier features, Modified Residual Network, or DeepONet).\n3. Provide clean Python/PyTorch code implementing the residual loss calculation.',
    'Constructs mathematically rigorous PINN loss functions and architecture recommendations.',
    0
  );

  insertPrompt.run(
    'pt-code-opt',
    'High-Performance Scientific Algorithm Optimization',
    'programming',
    'Review and optimize the following scientific computing code for maximal throughput and vectorization:\n```\n[Insert Code]\n```\n1. Identify computational bottlenecks (cache locality, branch mispredictions, allocation overhead).\n2. Provide vectorized/parallelized refactored code (using NumPy vectorization, C++ SIMD, or GPU kernel hints).\n3. Analyze algorithmic complexity before and after optimization.',
    'Optimizes numerical loops, memory allocation, and SIMD/GPU vectorization.',
    0
  );

  insertPrompt.run(
    'pt-zk-circuit',
    'ZK Circuit Arithmetization & Constraint Audit',
    'web3',
    'I need to write an arithmetic circuit in Circom for the computation: [Insert Computation].\n1. Describe the discrete mapping (handling fixed-point math if floats are required).\n2. Write the Circom template enforcing quadratic constraints.\n3. Calculate the total R1CS constraint count and flag any under-constrained signal vectors.',
    'Designs zero-knowledge circuits and audits R1CS constraints for correctness.',
    0
  );

  insertPrompt.run(
    'pt-lit-review',
    'Rigorous Scientific Paper Critique & Literature Synthesis',
    'research',
    'Analyze the following research abstract or methodology:\n[Insert Paper Text]\n1. Summarize the core claim and theoretical foundation.\n2. Identify methodological limitations, unstated assumptions, or potential edge-case failures.\n3. Propose two concrete extensions or numerical experiments to test the authors conclusions.',
    'Provides academic-grade peer review critique and experimental extension ideas.',
    0
  );

  insertPrompt.run(
    'pt-proj-arch',
    'Project Architectural Decomposition & Milestone Matrix',
    'project',
    'I am building a technical project titled: [Insert Project Concept].\n1. Break this down into 4 sequential developmental phases with clear completion criteria.\n2. Outline the core tech stack choices and explain architectural trade-offs.\n3. Draft the README project summary and key invariants.',
    'Transforms raw project ideas into actionable engineering roadmaps and specifications.',
    0
  );
}

function seedAcademicData() {
  const matkulCount = (db.prepare('SELECT COUNT(*) as count FROM matkul').get() as { count: number }).count;
  const koleksiCount = (db.prepare('SELECT COUNT(*) as count FROM koleksi').get() as { count: number }).count;
  const rumusCount = (db.prepare('SELECT COUNT(*) as count FROM rumus').get() as { count: number }).count;

  if (matkulCount === 0) {
    const insertMatkul = db.prepare(`
      INSERT OR IGNORE INTO matkul (nama, bidang, topik_utama)
      VALUES (?, ?, ?)
    `);
    const contohMatkul: Array<[string, string, string]> = [
      ['Analisis Rangkaian Listrik', 'Fisika', 'Kirchhoff, Thevenin dan Norton, RLC'],
      ['Analisis Pengukuran Fisika', 'Fisika', 'Ketidakpastian, propagasi error, regresi'],
      ['Pemrograman Komputer', 'Komputasi', 'Algoritma, struktur data untuk fisika'],
      ['Kalkulus Multivariabel', 'Matematika', 'Turunan parsial, integral lipat, teorema vektor'],
      ['Pengantar Mekanika, Panas, dan Bunyi', 'Fisika', 'Mekanika dasar, termodinamika awal, gelombang'],
    ];
    const insertManyMatkul = db.transaction((rows: Array<[string, string, string]>) => {
      for (const row of rows) {
        insertMatkul.run(...row);
      }
    });
    insertManyMatkul(contohMatkul);
  }

  if (koleksiCount === 0) {
    const insertKoleksi = db.prepare(`
      INSERT OR IGNORE INTO koleksi (kategori, nama, isi, level, sumber, prioritas)
      VALUES (?, ?, ?, ?, ?, ?)
    `);
    const contohKoleksi: Array<[string, string, string, string, string, string]> = [
      ['Fisika', 'Mekanika Klasik', 'Hukum Newton, energi, momentum', 'Sarjana', 'Goldstein', 'Tinggi'],
      ['Matematika', 'Aljabar Linear', 'Vektor eigen, diagonalisasi', 'Sarjana', 'Strang', 'Tinggi'],
    ];
    const insertManyKoleksi = db.transaction((rows: Array<[string, string, string, string, string, string]>) => {
      for (const row of rows) {
        insertKoleksi.run(...row);
      }
    });
    insertManyKoleksi(contohKoleksi);
  }

  if (rumusCount === 0) {
    const contohRumus: Array<[string, string, string, string, string]> = [
      [
        'Mekanika Klasik',
        'Hukum II Newton',
        'F = m * a',
        'F gaya (N), m massa (kg), a percepatan (m/s^2)',
        'Kecepatan jauh lebih kecil dari cahaya',
      ],
    ];
    const findKoleksi = db.prepare('SELECT id FROM koleksi WHERE nama = ?');
    const insertRumus = db.prepare(`
      INSERT INTO rumus (koleksi_id, nama, persamaan, variabel, syarat)
      VALUES (?, ?, ?, ?, ?)
    `);
    const insertManyRumus = db.transaction((rows: Array<[string, string, string, string, string]>) => {
      for (const [namaKoleksi, nama, persamaan, variabel, syarat] of rows) {
        const row = findKoleksi.get(namaKoleksi) as { id: number } | undefined;
        if (row) {
          insertRumus.run(row.id, nama, persamaan, variabel, syarat);
        }
      }
    });
    insertManyRumus(contohRumus);
  }
}

function seedCareerCredentials() {
  const expCount = (db.prepare('SELECT COUNT(*) as count FROM experiences').get() as { count: number }).count;
  const certCount = (db.prepare('SELECT COUNT(*) as count FROM certificates').get() as { count: number }).count;
  const now = new Date().toISOString();

  if (expCount === 0) {
    const insertExp = db.prepare(`
      INSERT INTO experiences (id, title, organization, period, description, created_at)
      VALUES (?, ?, ?, ?, ?, ?)
    `);
    insertExp.run(
      'exp-1',
      'Computational Physics Laboratory Researcher',
      'University Department of Physics',
      '2025 - Present',
      'Developing numerical algorithms for wavepacket transmission and spectral simulation of low-dimensional quantum wells.',
      now
    );
    insertExp.run(
      'exp-2',
      'Undergraduate Teaching Assistant',
      'Classical Mechanics & Differential Equations',
      '2026',
      'Led discussion sections on Lagrangian formulations, harmonic oscillators, and Taylor expansions for 45 undergraduates.',
      now
    );
  }

  if (certCount === 0) {
    const insertCert = db.prepare(`
      INSERT INTO certificates (id, title, issuer, credential_label, year, link, created_at)
      VALUES (?, ?, ?, ?, ?, ?, ?)
    `);
    insertCert.run(
      'cert-1',
      'IBM Quantum Excellence Certificate',
      'Qiskit Runtime & Variational Quantum Algorithms (VQE)',
      'Verified Credential',
      '2026',
      '',
      now
    );
    insertCert.run(
      'cert-2',
      'DeepLearning.AI Mathematical Foundations for ML',
      'Multivariate Calculus, Eigenvalue Decompositions & Optimization',
      'Verified Credential',
      '2025',
      '',
      now
    );
    insertCert.run(
      'cert-3',
      "Dean's Honor List for Scholastic Achievement",
      'Department of Physics & Applied Mathematics',
      'Faculty Distinction · Top 5%',
      '2026',
      '',
      now
    );
  }
}
