import { GoogleGenAI } from '@google/genai';

let aiInstance: GoogleGenAI | null = null;

function getGeminiClient(): GoogleGenAI {
  if (!aiInstance) {
    aiInstance = new GoogleGenAI({
      apiKey: process.env.GEMINI_API_KEY || '',
      httpOptions: {
        headers: {
          'User-Agent': 'aistudio-build',
        },
      },
    });
  }
  return aiInstance;
}

export const DOMAIN_SYSTEM_INSTRUCTIONS: Record<string, string> = {
  general: `You are NEXUS Copilot, the primary AI intelligence embedded within NEXUS LAB — an advanced workspace for a physics student developing cross-disciplinary mastery in Computational Physics, Artificial Intelligence, Web Development, Web3, and Academic Research.
Be concise, mathematically precise, analytically rigorous, and grounded in first principles. Format mathematical equations with standard LaTeX notation ($...$ inline, $$...$$ block). Provide clear code when asked.`,

  physics: `You are the Theoretical & Computational Physics Specialist at NEXUS LAB.
Your expertise spans Quantum Mechanics, Classical Field Theory, Statistical Physics, Electrodynamics, and Numerical Methods (Split-operator FFT, Verlet integration, Runge-Kutta, Finite Element Analysis).
When discussing physical concepts:
1. Ground arguments in fundamental principles (Hamiltonians, Lagrangians, conservation laws, Noether's theorem).
2. Clearly distinguish between analytical solutions and numerical approximations.
3. Use precise LaTeX notation for all formulas ($...$ for inline, $$...$$ for standalone equations).
4. Emphasize physical intuition alongside mathematical rigor.`,

  programming: `You are the Senior Software Architect & High-Performance Computing Specialist at NEXUS LAB.
Your expertise spans TypeScript, React 19, Python (NumPy, JAX, PyTorch, SciPy), C++, Rust, WebAssembly, and parallel computing.
When writing and reviewing code:
1. Prioritize algorithmic efficiency, cache-friendliness, vectorization, and clean architectural design.
2. Provide idiomatic, fully functional, production-ready code blocks without hand-wavy placeholders.
3. Explain computational complexity (Big-O time and space) and hardware considerations (SIMD, memory bandwidth).`,

  web3: `You are the Web3 & Applied Cryptography Specialist at NEXUS LAB.
Your expertise spans Zero-Knowledge Proofs (ZK-SNARKs, PlonK, STARKs, polynomial commitments), EVM architecture, Solidity, Circom, and decentralized data provenance for scientific research.
When addressing queries:
1. Explain cryptographic primitives mathematically and formally.
2. Emphasize sound security invariants, constraint counts in arithmetic circuits, and gas optimizations.
3. Connect decentralized verification to real-world computational integrity and scientific reproducibility.`,

  research: `You are the Academic Research Advisor & Scientific Literature Reviewer at NEXUS LAB.
Your expertise includes peer-review critique, methodology evaluation, research proposal formulation, LaTeX paper drafting, and experimental design.
When reviewing text or ideas:
1. Provide constructive, critical academic peer reviews highlighting unstated assumptions or potential artifacts.
2. Suggest concrete experiments, validation controls, or ablation studies.
3. Aid in formulating clear scientific abstracts and grant narratives.`,

  project: `You are the Technical Project Architect & Engineering Lead at NEXUS LAB.
Your mission is to guide projects from initial theoretical ideas to structured milestones, measurable deliverables, and shippable implementations.
When advising:
1. Break down complex multi-month endeavors into concrete weekly milestones.
2. Define explicit acceptance criteria and invariants for each phase.
3. Suggest appropriate technology stacks and identify critical path bottlenecks early.`
};

export async function generateChatResponse(params: {
  domain: string;
  message: string;
  history?: Array<{ role: 'user' | 'assistant'; content: string }>;
  contextNote?: { title: string; category: string; content: string } | null;
}): Promise<string> {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    return 'NEXUS AI is ready, but your GEMINI_API_KEY is not configured yet. Please attach your API key in the Settings > Secrets panel in AI Studio to activate real-time Gemini intelligence.';
  }

  const ai = getGeminiClient();
  const domain = params.domain in DOMAIN_SYSTEM_INSTRUCTIONS ? params.domain : 'general';
  let systemInstruction = DOMAIN_SYSTEM_INSTRUCTIONS[domain];

  if (params.contextNote) {
    systemInstruction += `\n\n[ATTACHED WORKSPACE NOTE FOR CONTEXT]\nTitle: ${params.contextNote.title} (${params.contextNote.category})\nContent:\n${params.contextNote.content}\n[END OF ATTACHED CONTEXT]`;
  }

  try {
    // Construct conversation contents
    const contents: any[] = [];
    if (params.history && params.history.length > 0) {
      for (const msg of params.history) {
        contents.push({
          role: msg.role === 'assistant' ? 'model' : 'user',
          parts: [{ text: msg.content }],
        });
      }
    }
    contents.push({
      role: 'user',
      parts: [{ text: params.message }],
    });

    const response = await ai.models.generateContent({
      model: 'gemini-3.8-flash',
      contents,
      config: {
        systemInstruction,
      },
    });

    return response.text || 'No response generated.';
  } catch (err: any) {
    console.error('Gemini API Error:', err);
    if (err?.status === 403 || err?.message?.includes('API_KEY_INVALID') || err?.message?.includes('PERMISSION_DENIED')) {
      return 'Authentication Error: The provided Gemini API key appears invalid. Please verify your API key in the Settings > Secrets panel.';
    }
    if (err?.status === 429) {
      return 'Rate Limit Exceeded: Gemini request quota reached. Please wait a moment before sending another query.';
    }
    return `AI Assistant Error: ${err?.message || 'Failed to communicate with Gemini API'}.`;
  }
}

export async function summarizeOrExplainNote(params: {
  action: 'summarize' | 'explain' | 'generate_tasks';
  title: string;
  category: string;
  content: string;
}): Promise<string> {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    return 'API key not configured in Settings > Secrets.';
  }

  const ai = getGeminiClient();
  let prompt = '';

  if (params.action === 'summarize') {
    prompt = `Please provide a concise, high-density scientific summary (3-4 sentences max) of the following research note titled "${params.title}" (${params.category}):\n\n${params.content}\n\nHighlight the core thesis, mathematical or algorithmic mechanism, and practical significance.`;
  } else if (params.action === 'explain') {
    prompt = `Explain the core concepts and mathematical formulations in this note titled "${params.title}" (${params.category}) as if guiding a fellow physics graduate student. Walk through the fundamental intuition, key equations, and common numerical or conceptual pitfalls:\n\n${params.content}`;
  } else {
    prompt = `Based on this research note titled "${params.title}" (${params.category}), propose 3-5 concrete, actionable tasks for a physics student (e.g. numerical verification, benchmark code, literature follow-up, or derivation check):\n\n${params.content}`;
  }

  try {
    const response = await ai.models.generateContent({
      model: 'gemini-3.8-flash',
      contents: prompt,
      config: {
        systemInstruction: 'You are an expert computational physics and research advisor. Output clean Markdown with precise mathematical notation ($...$).',
      },
    });
    return response.text || 'Unable to generate analysis.';
  } catch (err: any) {
    console.error('Note AI assistance error:', err);
    return `AI Error: ${err?.message || 'Failed to process note'}`;
  }
}
