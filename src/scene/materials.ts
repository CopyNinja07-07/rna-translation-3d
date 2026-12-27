import * as THREE from 'three';
import { BASE_COLORS, Nucleotide } from '../data/biologyData';

export function detectSoftwareWebGL(): boolean {
  if (typeof document === 'undefined') return false;
  try {
    const canvas = document.createElement('canvas');
    const gl = canvas.getContext('webgl2') || canvas.getContext('webgl');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param) || '');
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return false;
  }
}

export interface MolecularMaterials {
  nucleusEnvelope: THREE.MeshPhysicalMaterial;
  nucleusInnerGlow: THREE.MeshStandardMaterial;
  nuclearPore: THREE.MeshStandardMaterial;
  dnaStrandA: THREE.MeshStandardMaterial;
  dnaStrandB: THREE.MeshStandardMaterial;
  dnaRung: THREE.MeshStandardMaterial;
  rnaPolymerase: THREE.MeshPhysicalMaterial;
  mrnaBackbone: THREE.MeshStandardMaterial;
  ribosomeSmall: THREE.MeshPhysicalMaterial;
  ribosomeLarge: THREE.MeshPhysicalMaterial;
  ribosomePocket: THREE.MeshStandardMaterial;
  trnaBody: THREE.MeshPhysicalMaterial;
  releaseFactor: THREE.MeshPhysicalMaterial;
  cellMembrane: THREE.MeshStandardMaterial;
  peptideBond: THREE.MeshStandardMaterial;
  baseMaterials: Record<Nucleotide, THREE.MeshStandardMaterial>;
  dispose: () => void;
}

export function createMolecularMaterials(isSoftwareGl: boolean): MolecularMaterials {
  const nucleusEnvelope = new THREE.MeshPhysicalMaterial({
    color: 0xcab8ed,
    roughness: 0.28,
    metalness: 0.0,
    transmission: isSoftwareGl ? 0 : 0.68,
    transparent: true,
    opacity: isSoftwareGl ? 0.34 : 0.86,
    ior: 1.38,
    thickness: 0.8,
    clearcoat: 0.45,
    clearcoatRoughness: 0.25,
    side: THREE.DoubleSide,
    depthWrite: false,
  });

  const nucleusInnerGlow = new THREE.MeshStandardMaterial({
    color: 0xb9a2e6,
    roughness: 0.65,
    metalness: 0.0,
    transparent: true,
    opacity: 0.22,
    depthWrite: false,
  });

  const nuclearPore = new THREE.MeshStandardMaterial({
    color: 0x7e68b8,
    roughness: 0.38,
    metalness: 0.08,
  });

  const dnaStrandA = new THREE.MeshStandardMaterial({
    color: 0x2563eb,
    roughness: 0.32,
    metalness: 0.06,
  });

  const dnaStrandB = new THREE.MeshStandardMaterial({
    color: 0x60a5fa,
    roughness: 0.35,
    metalness: 0.05,
  });

  const dnaRung = new THREE.MeshStandardMaterial({
    color: 0x94a3b8,
    roughness: 0.45,
    metalness: 0.05,
  });

  const rnaPolymerase = new THREE.MeshPhysicalMaterial({
    color: 0x5c82d6,
    roughness: 0.25,
    metalness: 0.02,
    transmission: isSoftwareGl ? 0 : 0.42,
    transparent: true,
    opacity: isSoftwareGl ? 0.68 : 0.88,
    clearcoat: 0.5,
    clearcoatRoughness: 0.2,
    depthWrite: false,
  });

  const mrnaBackbone = new THREE.MeshStandardMaterial({
    color: 0x1e3a8a,
    roughness: 0.32,
    metalness: 0.08,
  });

  const ribosomeSmall = new THREE.MeshPhysicalMaterial({
    color: 0x7ad4df,
    roughness: 0.26,
    metalness: 0.0,
    transmission: isSoftwareGl ? 0 : 0.55,
    transparent: true,
    opacity: isSoftwareGl ? 0.56 : 0.86,
    ior: 1.36,
    thickness: 1.2,
    clearcoat: 0.55,
    clearcoatRoughness: 0.22,
    depthWrite: false,
  });

  const ribosomeLarge = new THREE.MeshPhysicalMaterial({
    color: 0x5cc0cf,
    roughness: 0.28,
    metalness: 0.0,
    transmission: isSoftwareGl ? 0 : 0.58,
    transparent: true,
    opacity: isSoftwareGl ? 0.52 : 0.84,
    ior: 1.36,
    thickness: 1.5,
    clearcoat: 0.55,
    clearcoatRoughness: 0.24,
    depthWrite: false,
  });

  const ribosomePocket = new THREE.MeshStandardMaterial({
    color: 0x2c8a99,
    roughness: 0.5,
    metalness: 0.0,
    transparent: true,
    opacity: 0.22,
    depthWrite: false,
  });

  const trnaBody = new THREE.MeshPhysicalMaterial({
    color: 0x5cb8ea,
    roughness: 0.26,
    metalness: 0.02,
    clearcoat: 0.45,
    clearcoatRoughness: 0.22,
    transparent: true,
    opacity: 0.92,
  });

  const releaseFactor = new THREE.MeshPhysicalMaterial({
    color: 0xef4444,
    roughness: 0.28,
    metalness: 0.04,
    clearcoat: 0.45,
    transparent: true,
    opacity: 0.92,
  });

  const cellMembrane = new THREE.MeshStandardMaterial({
    color: 0xcbd5e1,
    roughness: 0.65,
    metalness: 0.0,
    transparent: true,
    opacity: 0.45,
  });

  const peptideBond = new THREE.MeshStandardMaterial({
    color: 0x64748b,
    roughness: 0.4,
    metalness: 0.1,
  });

  const baseMaterials: Record<Nucleotide, THREE.MeshStandardMaterial> = {
    A: new THREE.MeshStandardMaterial({ color: BASE_COLORS.A, roughness: 0.34, metalness: 0.04 }),
    U: new THREE.MeshStandardMaterial({ color: BASE_COLORS.U, roughness: 0.34, metalness: 0.04 }),
    T: new THREE.MeshStandardMaterial({ color: BASE_COLORS.T, roughness: 0.34, metalness: 0.04 }),
    G: new THREE.MeshStandardMaterial({ color: BASE_COLORS.G, roughness: 0.34, metalness: 0.04 }),
    C: new THREE.MeshStandardMaterial({ color: BASE_COLORS.C, roughness: 0.34, metalness: 0.04 }),
  };

  const allMaterials: THREE.Material[] = [
    nucleusEnvelope,
    nucleusInnerGlow,
    nuclearPore,
    dnaStrandA,
    dnaStrandB,
    dnaRung,
    rnaPolymerase,
    mrnaBackbone,
    ribosomeSmall,
    ribosomeLarge,
    ribosomePocket,
    trnaBody,
    releaseFactor,
    cellMembrane,
    peptideBond,
    ...Object.values(baseMaterials),
  ];

  return {
    nucleusEnvelope,
    nucleusInnerGlow,
    nuclearPore,
    dnaStrandA,
    dnaStrandB,
    dnaRung,
    rnaPolymerase,
    mrnaBackbone,
    ribosomeSmall,
    ribosomeLarge,
    ribosomePocket,
    trnaBody,
    releaseFactor,
    cellMembrane,
    peptideBond,
    baseMaterials,
    dispose: () => {
      for (const m of allMaterials) {
        m.dispose();
      }
    },
  };
}
