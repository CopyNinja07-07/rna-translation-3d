import * as THREE from 'three';
import {
  BASE_COLORS,
  CODONS,
  MRNA_SEQUENCE,
  Nucleotide,
  StructureId,
} from '../data/biologyData';
import { MolecularMaterials } from './materials';

// Pre-allocated scratch math helpers (zero GC in animation loop)
const _vA = new THREE.Vector3();
const _vB = new THREE.Vector3();
const _vC = new THREE.Vector3();
const _vUp = new THREE.Vector3(0, 1, 0);
const _quat = new THREE.Quaternion();
const _mat4 = new THREE.Matrix4();
const _scale = new THREE.Vector3();

function tagSelectable(root: THREE.Object3D, structureId: StructureId, subLabel?: string) {
  root.userData.structureId = structureId;
  if (subLabel) {
    root.userData.subLabel = subLabel;
  }
  root.traverse((child) => {
    child.layers.enable(1);
    if (!child.userData.structureId) {
      child.userData.structureId = structureId;
    }
  });
}

function getComplementDNA(base: Nucleotide): Nucleotide {
  switch (base) {
    case 'A':
      return 'T';
    case 'U':
    case 'T':
      return 'A';
    case 'G':
      return 'C';
    case 'C':
      return 'G';
  }
}

export interface TRNAActor {
  group: THREE.Group;
  bodyMeshes: THREE.Mesh[];
  prongMeshes: THREE.Mesh[];
  aminoSphere: THREE.Mesh;
  aminoMat: THREE.MeshStandardMaterial;
  prongMats: THREE.MeshStandardMaterial[];
}

function createTRNAActor(mats: MolecularMaterials, withAmino = true): TRNAActor {
  const group = new THREE.Group();

  // Sculpted L-shaped / cloverleaf 3D tRNA body (composite 5-part silhouette)
  const stemCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, -0.58, 0),
    new THREE.Vector3(0, -0.15, 0.05),
    new THREE.Vector3(0.08, 0.35, 0),
    new THREE.Vector3(0.32, 0.68, -0.04),
    new THREE.Vector3(0.55, 0.78, 0),
  ]);
  const stemGeo = new THREE.TubeGeometry(stemCurve, 22, 0.14, 12, false);
  const stemMesh = new THREE.Mesh(stemGeo, mats.trnaBody);

  // D-loop & T-loop lateral lobes
  const lobeGeo = new THREE.SphereGeometry(0.21, 18, 14);
  const dLobe = new THREE.Mesh(lobeGeo, mats.trnaBody);
  dLobe.scale.set(1.15, 0.85, 0.75);
  dLobe.position.set(-0.22, 0.18, 0.08);

  const tLobe = new THREE.Mesh(lobeGeo, mats.trnaBody);
  tLobe.scale.set(1.1, 0.9, 0.75);
  tLobe.position.set(0.24, 0.24, -0.08);

  // Anticodon loop collar
  const collarGeo = new THREE.TorusGeometry(0.18, 0.075, 10, 20);
  const collar = new THREE.Mesh(collarGeo, mats.trnaBody);
  collar.rotation.x = Math.PI / 2;
  collar.scale.set(1.5, 0.85, 1);
  collar.position.set(0, -0.56, 0);

  group.add(stemMesh, dLobe, tLobe, collar);

  // 3 anticodon prongs
  const prongGeo = new THREE.CapsuleGeometry(0.045, 0.18, 6, 10);
  const prongMeshes: THREE.Mesh[] = [];
  const prongMats: THREE.MeshStandardMaterial[] = [];
  const offsets = [-0.21, 0, 0.21];
  for (let i = 0; i < 3; i++) {
    const pMat = new THREE.MeshStandardMaterial({
      color: 0x38bdf8,
      roughness: 0.35,
      metalness: 0.05,
    });
    const prong = new THREE.Mesh(prongGeo, pMat);
    prong.position.set(offsets[i], -0.74, 0);
    group.add(prong);
    prongMeshes.push(prong);
    prongMats.push(pMat);
  }

  // Attached amino acid sphere at 3' acceptor arm
  const aminoMat = new THREE.MeshStandardMaterial({
    color: 0xf59e0b,
    roughness: 0.26,
    metalness: 0.05,
  });
  const aminoSphere = new THREE.Mesh(new THREE.SphereGeometry(0.21, 20, 16), aminoMat);
  aminoSphere.position.set(0.66, 0.82, 0);
  aminoSphere.visible = withAmino;
  group.add(aminoSphere);

  tagSelectable(group, 'trna');

  return {
    group,
    bodyMeshes: [stemMesh, dLobe, tLobe, collar],
    prongMeshes,
    aminoSphere,
    aminoMat,
    prongMats,
  };
}

function setTRNACodonColors(actor: TRNAActor, anticodon: string, aminoHex?: string) {
  const letters = anticodon.split('') as Nucleotide[];
  for (let i = 0; i < 3; i++) {
    const b = letters[i] || 'A';
    actor.prongMats[i].color.setHex(BASE_COLORS[b]);
  }
  if (aminoHex) {
    actor.aminoMat.color.set(aminoHex);
  }
}

interface DNASegment {
  backboneA: THREE.Mesh;
  backboneB: THREE.Mesh;
  rungA: THREE.Mesh;
  rungB: THREE.Mesh;
  u: number;
  basePhase: number;
}

interface MRNABaseNode {
  stem: THREE.Mesh;
  tip: THREE.Mesh;
  codonBracket: THREE.Mesh | null;
  baseLetter: Nucleotide;
  index: number;
}

export interface MolecularSceneController {
  root: THREE.Group;
  selectableRoots: THREE.Object3D[];
  update: (progress: number, elapsed: number) => void;
  setHighlight: (hoveredId: StructureId | null, selectedId: StructureId | null) => void;
  dispose: () => void;
}

export function buildMolecularScene(mats: MolecularMaterials): MolecularSceneController {
  const root = new THREE.Group();
  const selectableRoots: THREE.Object3D[] = [];
  const disposableGeometries: THREE.BufferGeometry[] = [];
  const disposableMaterials: THREE.Material[] = [];

  const trackGeo = <T extends THREE.BufferGeometry>(g: T): T => {
    disposableGeometries.push(g);
    return g;
  };

  // ---------------------------------------------------------------------------
  // 1. Cytoplasmic Cell Membrane Arc & Gentle Floating Vesicles (Background)
  // ---------------------------------------------------------------------------
  const membraneCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(9.5, -8.5, -3.5),
    new THREE.Vector3(13.8, -3.2, -3.2),
    new THREE.Vector3(14.5, 2.5, -3.0),
    new THREE.Vector3(11.2, 8.2, -3.5),
  ]);
  const outerMembrane = new THREE.Mesh(
    trackGeo(new THREE.TubeGeometry(membraneCurve, 48, 0.22, 10, false)),
    mats.cellMembrane
  );
  const innerMembrane = new THREE.Mesh(
    trackGeo(new THREE.TubeGeometry(membraneCurve, 48, 0.12, 8, false)),
    mats.cellMembrane
  );
  innerMembrane.position.set(-0.48, 0, 0.1);
  root.add(outerMembrane, innerMembrane);

  // Cytoplasmic floating micro-particles (InstancedMesh)
  const particleCount = 42;
  const particleGeo = trackGeo(new THREE.SphereGeometry(0.06, 8, 8));
  const particleMat = new THREE.MeshStandardMaterial({
    color: 0xb8d4dc,
    roughness: 0.7,
    transparent: true,
    opacity: 0.48,
  });
  disposableMaterials.push(particleMat);
  const particleMesh = new THREE.InstancedMesh(particleGeo, particleMat, particleCount);
  const particleSeeds: Array<{ x: number; y: number; z: number; s: number; phase: number }> = [];
  for (let i = 0; i < particleCount; i++) {
    const px = -10 + ((i * 37) % 24);
    const py = -5.5 + ((i * 29) % 12);
    const pz = -4.5 + ((i * 19) % 7);
    const s = 0.65 + ((i * 13) % 10) * 0.08;
    particleSeeds.push({ x: px, y: py, z: pz, s, phase: i * 0.7 });
    _vA.set(px, py, pz);
    _scale.set(s, s, s);
    _quat.identity();
    _mat4.compose(_vA, _quat, _scale);
    particleMesh.setMatrixAt(i, _mat4);
  }
  particleMesh.computeBoundingSphere();
  root.add(particleMesh);

  // ---------------------------------------------------------------------------
  // 2. Cell Nucleus & Nuclear Pore Complex (Upper-Left)
  // ---------------------------------------------------------------------------
  const nucleusCenter = new THREE.Vector3(-6.4, 2.7, -0.4);
  const nucleusGroup = new THREE.Group();
  nucleusGroup.position.copy(nucleusCenter);

  // Cutaway outer lavender shell (open toward front-right so DNA is clearly visible)
  const outerShellGeo = trackGeo(
    new THREE.SphereGeometry(3.85, 44, 32, 0.7, Math.PI * 1.62, 0.15, Math.PI - 0.3)
  );
  const outerShell = new THREE.Mesh(outerShellGeo, mats.nucleusEnvelope);
  outerShell.rotation.y = Math.PI * 0.55;
  outerShell.renderOrder = 5;

  // Inner chromatin glow core
  const innerCore = new THREE.Mesh(
    trackGeo(new THREE.SphereGeometry(3.35, 32, 24)),
    mats.nucleusInnerGlow
  );
  innerCore.renderOrder = 2;

  // Cutaway rim ring for clean scientific cross-section read
  const rimCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(2.15, 2.8, 1.5),
    new THREE.Vector3(3.3, 1.1, 1.65),
    new THREE.Vector3(3.55, -0.8, 1.25),
    new THREE.Vector3(2.4, -2.55, 1.5),
    new THREE.Vector3(0.4, -3.3, 1.9),
  ]);
  const rimAccent = new THREE.Mesh(
    trackGeo(new THREE.TubeGeometry(rimCurve, 28, 0.11, 10, false)),
    mats.nuclearPore
  );
  rimAccent.material = mats.nucleusEnvelope;

  nucleusGroup.add(innerCore, outerShell, rimAccent);
  tagSelectable(nucleusGroup, 'nucleus');
  root.add(nucleusGroup);
  selectableRoots.push(nucleusGroup);

  // Nuclear Pore Complex positioned along the mRNA exit path
  const porePos = new THREE.Vector3(-3.05, 1.15, 0.05);
  const poreGroup = new THREE.Group();
  poreGroup.position.copy(porePos);
  poreGroup.lookAt(new THREE.Vector3(-0.6, -0.4, 0.35));

  const poreRing = new THREE.Mesh(
    trackGeo(new THREE.TorusGeometry(0.42, 0.11, 12, 24)),
    mats.nuclearPore
  );
  poreGroup.add(poreRing);
  const subunitGeo = trackGeo(new THREE.SphereGeometry(0.11, 12, 10));
  for (let i = 0; i < 8; i++) {
    const angle = (i / 8) * Math.PI * 2;
    const bead = new THREE.Mesh(subunitGeo, mats.nuclearPore);
    bead.position.set(Math.cos(angle) * 0.44, Math.sin(angle) * 0.44, 0.08);
    poreGroup.add(bead);
  }
  tagSelectable(poreGroup, 'nuclear_pore');
  root.add(poreGroup);
  selectableRoots.push(poreGroup);

  // ---------------------------------------------------------------------------
  // 3. DNA Double Helix & Transcription Bubble
  // ---------------------------------------------------------------------------
  const dnaGroup = new THREE.Group();
  const dnaStart = new THREE.Vector3(-9.2, 3.25, -0.45);
  const dnaEnd = new THREE.Vector3(-3.8, 2.55, -0.45);
  const dnaSegments: DNASegment[] = [];
  const segCount = 34;

  const bbSphereGeo = trackGeo(new THREE.SphereGeometry(0.11, 12, 10));
  const halfRungGeo = trackGeo(new THREE.CylinderGeometry(0.042, 0.042, 0.42, 8));

  for (let i = 0; i < segCount; i++) {
    const u = i / (segCount - 1);
    const backboneA = new THREE.Mesh(bbSphereGeo, mats.dnaStrandA);
    const backboneB = new THREE.Mesh(bbSphereGeo, mats.dnaStrandB);
    const baseLetter = MRNA_SEQUENCE[i % MRNA_SEQUENCE.length];
    const rungA = new THREE.Mesh(halfRungGeo, mats.baseMaterials[baseLetter]);
    const rungB = new THREE.Mesh(halfRungGeo, mats.baseMaterials[getComplementDNA(baseLetter)]);

    dnaGroup.add(backboneA, backboneB, rungA, rungB);
    dnaSegments.push({
      backboneA,
      backboneB,
      rungA,
      rungB,
      u,
      basePhase: u * Math.PI * 6.5,
    });
  }
  tagSelectable(dnaGroup, 'dna');
  root.add(dnaGroup);
  selectableRoots.push(dnaGroup);

  // ---------------------------------------------------------------------------
  // 4. RNA Polymerase Enzyme Complex
  // ---------------------------------------------------------------------------
  const polyGroup = new THREE.Group();
  const polyMain = new THREE.Mesh(
    trackGeo(new THREE.SphereGeometry(0.72, 24, 20)),
    mats.rnaPolymerase
  );
  polyMain.scale.set(1.25, 0.92, 0.95);
  const polyTopLobe = new THREE.Mesh(
    trackGeo(new THREE.SphereGeometry(0.48, 20, 16)),
    mats.rnaPolymerase
  );
  polyTopLobe.position.set(0.28, 0.45, 0.15);
  const polyClamp = new THREE.Mesh(
    trackGeo(new THREE.SphereGeometry(0.44, 18, 14)),
    mats.rnaPolymerase
  );
  polyClamp.position.set(-0.32, -0.38, 0.18);
  polyGroup.add(polyMain, polyTopLobe, polyClamp);
  polyGroup.renderOrder = 4;
  tagSelectable(polyGroup, 'rna_polymerase');
  root.add(polyGroup);
  selectableRoots.push(polyGroup);

  // ---------------------------------------------------------------------------
  // 5. mRNA Strand & Codon Base Nodes
  // ---------------------------------------------------------------------------
  const mrnaGroup = new THREE.Group();
  // Path runs from inside nucleus -> nuclear pore -> horizontal decoding groove -> 3' exit
  const mrnaBasePath = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-8.2, 2.75, -0.35), // 0.00 (inside nucleus)
    new THREE.Vector3(-5.8, 2.25, -0.2),
    new THREE.Vector3(-3.05, 1.15, 0.05), // Nuclear pore
    new THREE.Vector3(-1.3, -0.65, 0.25),
    new THREE.Vector3(0.4, -1.35, 0.35), // Entering ribosome region
    new THREE.Vector3(2.55, -1.35, 0.35), // P-site center
    new THREE.Vector3(4.8, -1.35, 0.35), // Approaching A-site
    new THREE.Vector3(7.6, -1.25, 0.3),
    new THREE.Vector3(10.8, -1.0, 0.15),
    new THREE.Vector3(14.5, -0.8, -0.1),
  ]);

  // Continuous mRNA backbone ribbon made of articulated bead segments for smooth zero-GC emergence
  const mrnaTotalSamples = 96;
  const mrnaBackboneGeo = trackGeo(new THREE.SphereGeometry(0.085, 10, 8));
  const mrnaBackboneInst = new THREE.InstancedMesh(
    mrnaBackboneGeo,
    mats.mrnaBackbone,
    mrnaTotalSamples
  );
  mrnaBackboneInst.frustumCulled = false;
  mrnaGroup.add(mrnaBackboneInst);

  // Nucleotide base bars & triplet codon brackets
  const baseStemGeo = trackGeo(new THREE.BoxGeometry(0.08, 0.34, 0.08));
  const baseTipGeo = trackGeo(new THREE.SphereGeometry(0.055, 10, 8));
  const bracketGeo = trackGeo(new THREE.BoxGeometry(0.84, 0.045, 0.06));
  const bracketMat = new THREE.MeshStandardMaterial({
    color: 0x334155,
    roughness: 0.5,
    transparent: true,
    opacity: 0.42,
  });
  disposableMaterials.push(bracketMat);

  const mrnaNodes: MRNABaseNode[] = [];
  for (let i = 0; i < MRNA_SEQUENCE.length; i++) {
    const base = MRNA_SEQUENCE[i];
    const stem = new THREE.Mesh(baseStemGeo, mats.baseMaterials[base]);
    const tip = new THREE.Mesh(baseTipGeo, mats.baseMaterials[base]);
    mrnaGroup.add(stem, tip);

    // Every start of a coding triplet (indices 3, 6, 9, ..., 24) gets a subtle bracket underneath
    let codonBracket: THREE.Mesh | null = null;
    if (i >= 3 && i < 27 && (i - 3) % 3 === 0) {
      codonBracket = new THREE.Mesh(bracketGeo, bracketMat);
      mrnaGroup.add(codonBracket);
    }

    mrnaNodes.push({
      stem,
      tip,
      codonBracket,
      baseLetter: base,
      index: i,
    });
  }

  tagSelectable(mrnaGroup, 'mrna');
  root.add(mrnaGroup);
  selectableRoots.push(mrnaGroup);

  // ---------------------------------------------------------------------------
  // 6. Ribosome (Small 40S + Large 60S Subunits)
  // ---------------------------------------------------------------------------
  const ribosomeCenter = new THREE.Vector3(2.55, -0.85, 0.35);

  // Small Subunit (40S) - seated below mRNA
  const smallSubunit = new THREE.Group();
  smallSubunit.position.set(ribosomeCenter.x, -1.95, ribosomeCenter.z);
  const smallBody = new THREE.Mesh(
    trackGeo(new THREE.SphereGeometry(1.45, 32, 24)),
    mats.ribosomeSmall
  );
  smallBody.scale.set(1.55, 0.62, 0.92);
  smallBody.renderOrder = 6;
  const smallHead = new THREE.Mesh(
    trackGeo(new THREE.SphereGeometry(0.85, 24, 20)),
    mats.ribosomeSmall
  );
  smallHead.position.set(-0.95, 0.14, 0.05);
  smallHead.scale.set(1.0, 0.72, 0.88);
  smallHead.renderOrder = 6;
  const smallPlatform = new THREE.Mesh(
    trackGeo(new THREE.SphereGeometry(0.82, 24, 20)),
    mats.ribosomeSmall
  );
  smallPlatform.position.set(0.95, 0.1, 0.02);
  smallPlatform.scale.set(1.05, 0.68, 0.88);
  smallPlatform.renderOrder = 6;

  smallSubunit.add(smallBody, smallHead, smallPlatform);
  tagSelectable(smallSubunit, 'ribosome_small');
  root.add(smallSubunit);
  selectableRoots.push(smallSubunit);

  // Large Subunit (60S) - domed cap above mRNA with A/P/E pocket guides
  const largeSubunit = new THREE.Group();
  largeSubunit.position.set(ribosomeCenter.x, 0.15, ribosomeCenter.z);

  const largeDome = new THREE.Mesh(
    trackGeo(new THREE.SphereGeometry(1.95, 36, 26)),
    mats.ribosomeLarge
  );
  largeDome.scale.set(1.38, 1.05, 0.95);
  largeDome.renderOrder = 7;

  const largeLeftRidge = new THREE.Mesh(
    trackGeo(new THREE.SphereGeometry(0.92, 24, 18)),
    mats.ribosomeLarge
  );
  largeLeftRidge.position.set(-1.35, -0.35, 0.12);
  largeLeftRidge.scale.set(0.95, 1.05, 0.85);
  largeLeftRidge.renderOrder = 7;

  const largeRightStalk = new THREE.Mesh(
    trackGeo(new THREE.SphereGeometry(0.86, 24, 18)),
    mats.ribosomeLarge
  );
  largeRightStalk.position.set(1.42, -0.25, 0.1);
  largeRightStalk.scale.set(0.92, 1.0, 0.85);
  largeRightStalk.renderOrder = 7;

  // Translucent E, P, A pocket columns inside the 60S subunit
  const pocketGeo = trackGeo(new THREE.CapsuleGeometry(0.32, 0.65, 8, 14));
  const ePocket = new THREE.Mesh(pocketGeo, mats.ribosomePocket);
  ePocket.position.set(-1.0, -0.62, 0.02);
  const pPocket = new THREE.Mesh(pocketGeo, mats.ribosomePocket);
  pPocket.position.set(0.0, -0.62, 0.02);
  const aPocket = new THREE.Mesh(pocketGeo, mats.ribosomePocket);
  aPocket.position.set(1.0, -0.62, 0.02);

  largeSubunit.add(largeDome, largeLeftRidge, largeRightStalk, ePocket, pPocket, aPocket);
  tagSelectable(largeSubunit, 'ribosome_large');
  root.add(largeSubunit);
  selectableRoots.push(largeSubunit);

  // ---------------------------------------------------------------------------
  // 7. tRNA Actors (Active Ribosome Trio + Ambient Cytoplasmic tRNAs)
  // ---------------------------------------------------------------------------
  const tRNAPSite = createTRNAActor(mats, true);
  const tRNAASite = createTRNAActor(mats, true);
  const tRNAESite = createTRNAActor(mats, false);
  root.add(tRNAPSite.group, tRNAASite.group, tRNAESite.group);
  selectableRoots.push(tRNAPSite.group, tRNAASite.group, tRNAESite.group);

  // 2 ambient waiting charged tRNAs in upper-right cytoplasm (like NIH diagram)
  const ambientTRNA1 = createTRNAActor(mats, true);
  setTRNACodonColors(ambientTRNA1, CODONS[3].anticodon!, CODONS[3].color);
  ambientTRNA1.group.position.set(7.8, 2.3, -0.8);
  ambientTRNA1.group.rotation.z = -0.35;

  const ambientTRNA2 = createTRNAActor(mats, true);
  setTRNACodonColors(ambientTRNA2, CODONS[5].anticodon!, CODONS[5].color);
  ambientTRNA2.group.position.set(10.2, 3.6, -1.6);
  ambientTRNA2.group.rotation.z = -0.5;

  root.add(ambientTRNA1.group, ambientTRNA2.group);
  selectableRoots.push(ambientTRNA1.group, ambientTRNA2.group);

  // ---------------------------------------------------------------------------
  // 8. Release Factor (Termination Complex)
  // ---------------------------------------------------------------------------
  const rfGroup = new THREE.Group();
  const rfLobe1 = new THREE.Mesh(
    trackGeo(new THREE.SphereGeometry(0.36, 20, 16)),
    mats.releaseFactor
  );
  rfLobe1.scale.set(0.9, 1.35, 0.85);
  const rfLobe2 = new THREE.Mesh(
    trackGeo(new THREE.SphereGeometry(0.26, 18, 14)),
    mats.releaseFactor
  );
  rfLobe2.position.set(0.24, 0.42, 0);
  rfGroup.add(rfLobe1, rfLobe2);
  rfGroup.visible = false;
  tagSelectable(rfGroup, 'release_factor');
  root.add(rfGroup);
  selectableRoots.push(rfGroup);

  // ---------------------------------------------------------------------------
  // 9. Growing Polypeptide Chain (7 Amino Acid Beads + Peptide Bonds)
  // ---------------------------------------------------------------------------
  const polyChainGroup = new THREE.Group();
  const chainBeads: THREE.Mesh[] = [];
  const chainBonds: THREE.Mesh[] = [];
  const chainGeo = trackGeo(new THREE.SphereGeometry(0.21, 20, 16));
  const bondGeo = trackGeo(new THREE.CylinderGeometry(0.055, 0.055, 1.0, 10));

  for (let i = 0; i < 7; i++) {
    const aaMat = new THREE.MeshStandardMaterial({
      color: CODONS[i].color,
      roughness: 0.25,
      metalness: 0.05,
    });
    disposableMaterials.push(aaMat);
    const bead = new THREE.Mesh(chainGeo, aaMat);
    bead.visible = false;
    polyChainGroup.add(bead);
    chainBeads.push(bead);

    if (i > 0) {
      const bond = new THREE.Mesh(bondGeo, mats.peptideBond);
      bond.visible = false;
      polyChainGroup.add(bond);
      chainBonds.push(bond);
    }
  }
  tagSelectable(polyChainGroup, 'polypeptide');
  root.add(polyChainGroup);
  selectableRoots.push(polyChainGroup);

  // Highlight state tracking
  let currentHovered: StructureId | null = null;
  let currentSelected: StructureId | null = null;

  const setHighlight = (hoveredId: StructureId | null, selectedId: StructureId | null) => {
    currentHovered = hoveredId;
    currentSelected = selectedId;
  };

  // ---------------------------------------------------------------------------
  // Helper: evaluate deterministic molecular choreography for t ∈ [0, 1]
  // ---------------------------------------------------------------------------
  const baseSpacing = 0.0145; // curve u distance per nucleotide base

  function update(progress: number, elapsed: number) {
    const t = THREE.MathUtils.clamp(progress, 0, 1);

    // Subtle cytoplasmic vesicle drift
    for (let i = 0; i < particleCount; i++) {
      const p = particleSeeds[i];
      _vA.set(
        p.x + Math.sin(elapsed * 0.35 + p.phase) * 0.18,
        p.y + Math.cos(elapsed * 0.28 + p.phase) * 0.22,
        p.z
      );
      _scale.set(p.s, p.s, p.s);
      _quat.identity();
      _mat4.compose(_vA, _quat, _scale);
      particleMesh.setMatrixAt(i, _mat4);
    }
    particleMesh.instanceMatrix.needsUpdate = true;

    // Gentle hover / selection emissive pulse on materials
    const pulse = 0.18 + Math.sin(elapsed * 3.2) * 0.06;
    const activeTarget = currentSelected || currentHovered;
    mats.nucleusEnvelope.emissive.setHex(activeTarget === 'nucleus' ? 0x6d28d9 : 0x000000);
    mats.nucleusEnvelope.emissiveIntensity = activeTarget === 'nucleus' ? pulse : 0;
    mats.nuclearPore.emissive.setHex(activeTarget === 'nuclear_pore' ? 0x7c3aed : 0x000000);
    mats.nuclearPore.emissiveIntensity = activeTarget === 'nuclear_pore' ? pulse : 0;
    mats.rnaPolymerase.emissive.setHex(activeTarget === 'rna_polymerase' ? 0x2563eb : 0x000000);
    mats.rnaPolymerase.emissiveIntensity = activeTarget === 'rna_polymerase' ? pulse : 0;
    mats.dnaStrandA.emissive.setHex(activeTarget === 'dna' ? 0x1d4ed8 : 0x000000);
    mats.dnaStrandA.emissiveIntensity = activeTarget === 'dna' ? pulse : 0;
    mats.mrnaBackbone.emissive.setHex(activeTarget === 'mrna' ? 0x1d4ed8 : 0x000000);
    mats.mrnaBackbone.emissiveIntensity = activeTarget === 'mrna' ? pulse * 1.4 : 0;
    mats.ribosomeSmall.emissive.setHex(activeTarget === 'ribosome_small' ? 0x0891b2 : 0x000000);
    mats.ribosomeSmall.emissiveIntensity = activeTarget === 'ribosome_small' ? pulse : 0;
    mats.ribosomeLarge.emissive.setHex(activeTarget === 'ribosome_large' ? 0x0e7490 : 0x000000);
    mats.ribosomeLarge.emissiveIntensity = activeTarget === 'ribosome_large' ? pulse : 0;
    mats.trnaBody.emissive.setHex(activeTarget === 'trna' ? 0x0284c7 : 0x000000);
    mats.trnaBody.emissiveIntensity = activeTarget === 'trna' ? pulse : 0;
    mats.releaseFactor.emissive.setHex(activeTarget === 'release_factor' ? 0xdc2626 : 0x000000);
    mats.releaseFactor.emissiveIntensity = activeTarget === 'release_factor' ? pulse : 0;

    // -------------------------------------------------------------------------
    // A. Transcription: DNA Double Helix & RNA Polymerase (t: 0.0 -> 0.22)
    // -------------------------------------------------------------------------
    const transProgress = THREE.MathUtils.clamp(t / 0.22, 0, 1);
    const polyU = THREE.MathUtils.lerp(0.14, 0.86, transProgress);
    const bubbleActive = t < 0.24 ? 1 - THREE.MathUtils.smoothstep(t, 0.2, 0.24) : 0;

    for (let i = 0; i < segCount; i++) {
      const seg = dnaSegments[i];
      _vA.lerpVectors(dnaStart, dnaEnd, seg.u);
      const distToPoly = Math.abs(seg.u - polyU);
      const bubble = bubbleActive * Math.max(0, 1 - distToPoly / 0.19);
      const radius = 0.34 + bubble * 0.42;
      const angle = seg.basePhase + elapsed * 0.12;

      const dy = Math.sin(angle) * radius;
      const dz = Math.cos(angle) * radius;

      seg.backboneA.position.set(_vA.x, _vA.y + dy, _vA.z + dz);
      seg.backboneB.position.set(_vA.x, _vA.y - dy, _vA.z - dz);

      // Rung halves pull apart inside the transcription bubble
      const gap = bubble * 0.24;
      const dirY = Math.sin(angle);
      const dirZ = Math.cos(angle);
      seg.rungA.position.set(
        _vA.x,
        _vA.y + dirY * (radius * 0.48 + gap * 0.5),
        _vA.z + dirZ * (radius * 0.48 + gap * 0.5)
      );
      seg.rungB.position.set(
        _vA.x,
        _vA.y - dirY * (radius * 0.48 + gap * 0.5),
        _vA.z - dirZ * (radius * 0.48 + gap * 0.5)
      );

      _vB.set(0, dirY, dirZ).normalize();
      seg.rungA.quaternion.setFromUnitVectors(_vUp, _vB);
      seg.rungB.quaternion.setFromUnitVectors(_vUp, _vB);
      const rungScale = Math.max(0.45, 1 - bubble * 0.35);
      seg.rungA.scale.set(1, rungScale, 1);
      seg.rungB.scale.set(1, rungScale, 1);
    }

    // Position RNA Polymerase along the DNA gene
    _vA.lerpVectors(dnaStart, dnaEnd, polyU);
    polyGroup.position.set(_vA.x, _vA.y + Math.sin(elapsed * 1.4) * 0.04, _vA.z + 0.06);
    polyGroup.rotation.z = Math.sin(elapsed * 0.8) * 0.05;
    polyGroup.scale.setScalar(t > 0.28 ? THREE.MathUtils.lerp(1, 0.88, THREE.MathUtils.clamp((t - 0.28) / 0.1, 0, 1)) : 1);

    // -------------------------------------------------------------------------
    // B. mRNA Strand Position Along Spline Across All 5 Stages
    // -------------------------------------------------------------------------
    // Anchor math:
    // At t = 0.00..0.22: mRNA emerges from polymerase (head advances from u=0.04 to u=0.22 near pore).
    // At t = 0.22..0.36: mRNA exports through pore so Codon 0 (base indices 3,4,5; center index 4)
    //                    reaches P-site at curve u = 0.525 (world x ≈ 2.55).
    // At t = 0.36..0.48: Initiation — mRNA holds steady at P-site offset.
    // At t = 0.48..0.88: Elongation — 6 translocation steps + final shift to stop codon (7 total shifts).
    //
    // Curve u for P-site center (x = 2.55, y = -1.35): let's compute exact base offset!
    const pSiteCurveU = 0.522;
    const codonCurveSpan = baseSpacing * 3; // 3 bases per codon

    // How many codons have shifted past P-site?
    let codonShiftCount = 0;
    if (t >= 0.48 && t < 0.88) {
      const elongU = (t - 0.48) / 0.4; // 0..1 across 6 elongation steps (codons 1..6)
      const cycleFloat = elongU * 6;
      const cycleIdx = Math.floor(cycleFloat);
      const localU = cycleFloat - cycleIdx;
      // Smooth translocation happens during localU ∈ [0.62, 1.00]
      const stepTrans = THREE.MathUtils.smoothstep(localU, 0.62, 1.0);
      codonShiftCount = cycleIdx + stepTrans;
    } else if (t >= 0.88) {
      // Shift one more partial/full step so Stop codon UAA (index 7) sits right in A-site (codon 6 in P-site)
      codonShiftCount = 6;
    }

    // Center of base index 4 (middle of Codon 0 AUG) when codonShiftCount = 0
    const exportFrac = THREE.MathUtils.smoothstep(t, 0.2, 0.36);
    const transGrowth = THREE.MathUtils.smoothstep(t, 0.01, 0.22);

    // Base 0's curve u position:
    // During transcription (exportFrac = 0), base 0 leads from u=0.05 -> u=0.22
    // During export (exportFrac -> 1), base 4 reaches pSiteCurveU (so base 0 is at pSiteCurveU - 4*baseSpacing)
    const startBase0U = THREE.MathUtils.lerp(0.05, 0.23, transGrowth);
    const dockedBase0U = pSiteCurveU - 4 * baseSpacing - codonShiftCount * codonCurveSpan;
    const base0U = THREE.MathUtils.lerp(startBase0U, dockedBase0U, exportFrac);

    const visibleBaseRatio = t < 0.22 ? THREE.MathUtils.clamp(t / 0.2, 0.06, 1) : 1;
    const visibleTailU = base0U - 2 * baseSpacing;
    const maxVisibleU = base0U + (MRNA_SEQUENCE.length * visibleBaseRatio + 1) * baseSpacing;

    // Position mRNA backbone instanced spheres along visible spline interval
    for (let i = 0; i < mrnaTotalSamples; i++) {
      const f = i / (mrnaTotalSamples - 1);
      const u = THREE.MathUtils.lerp(
        Math.max(0.01, visibleTailU),
        Math.min(0.99, maxVisibleU),
        f
      );
      if (maxVisibleU <= visibleTailU + 0.005) {
        _scale.set(0, 0, 0);
      } else {
        mrnaBasePath.getPointAt(THREE.MathUtils.clamp(u, 0, 1), _vA);
        _scale.set(1, 1, 1);
      }
      _quat.identity();
      _mat4.compose(_vA, _quat, _scale);
      mrnaBackboneInst.setMatrixAt(i, _mat4);
    }
    mrnaBackboneInst.instanceMatrix.needsUpdate = true;

    // Position each of the 30 nucleotide base bars & codon brackets
    for (let i = 0; i < mrnaNodes.length; i++) {
      const node = mrnaNodes[i];
      const u = base0U + i * baseSpacing;
      const isTranscribed = i / mrnaNodes.length <= visibleBaseRatio;
      const visible = isTranscribed && u >= 0.02 && u <= 0.985;

      node.stem.visible = visible;
      node.tip.visible = visible;
      if (node.codonBracket) {
        node.codonBracket.visible = visible && u > 0.34;
      }

      if (visible) {
        mrnaBasePath.getPointAt(u, _vA);
        mrnaBasePath.getTangentAt(u, _vB);
        // Normal pointing upward relative to strand
        _vC.set(-_vB.y, _vB.x, 0).normalize();

        node.stem.position.copy(_vA).addScaledVector(_vC, 0.19);
        node.stem.quaternion.setFromUnitVectors(_vUp, _vC);
        node.tip.position.copy(_vA).addScaledVector(_vC, 0.37);

        if (node.codonBracket) {
          // Place bracket under the middle base (i + 1)
          const midU = THREE.MathUtils.clamp(u + baseSpacing, 0.02, 0.98);
          mrnaBasePath.getPointAt(midU, _vA);
          mrnaBasePath.getTangentAt(midU, _vB);
          _vC.set(-_vB.y, _vB.x, 0).normalize();
          node.codonBracket.position.copy(_vA).addScaledVector(_vC, -0.16);
          node.codonBracket.quaternion.setFromUnitVectors(_vUp, _vC);
        }
      }
    }

    // -------------------------------------------------------------------------
    // C. Ribosome Subunit Assembly & Disassembly
    // -------------------------------------------------------------------------
    const smallClamp =
      t < 0.36
        ? 0
        : t < 0.88
          ? THREE.MathUtils.smoothstep(t, 0.36, 0.42)
          : 1 - THREE.MathUtils.smoothstep(t, 0.93, 1.0);
    const largeClamp =
      t < 0.41
        ? 0
        : t < 0.88
          ? THREE.MathUtils.smoothstep(t, 0.41, 0.48)
          : 1 - THREE.MathUtils.smoothstep(t, 0.92, 0.99);

    smallSubunit.position.set(
      ribosomeCenter.x,
      THREE.MathUtils.lerp(-2.85, -1.96, smallClamp) + Math.sin(elapsed * 1.1) * 0.02,
      ribosomeCenter.z
    );
    smallSubunit.rotation.z = THREE.MathUtils.lerp(-0.14, 0, smallClamp);

    largeSubunit.position.set(
      ribosomeCenter.x,
      THREE.MathUtils.lerp(1.35, 0.16, largeClamp) + Math.sin(elapsed * 1.1 + 1.0) * 0.02,
      ribosomeCenter.z
    );
    largeSubunit.rotation.z = THREE.MathUtils.lerp(0.16, 0, largeClamp);

    // -------------------------------------------------------------------------
    // D. tRNA Docking, Peptide Transfer, Translocation, E-Site Exit & Polypeptide
    // -------------------------------------------------------------------------
    const pSiteX = 2.55;
    const aSiteX = 3.56;
    const eSiteX = 1.54;
    const dockedY = -0.34;
    const siteZ = 0.36;

    // Ambient waiting tRNAs float gently
    ambientTRNA1.group.position.y = 2.35 + Math.sin(elapsed * 1.2) * 0.14;
    ambientTRNA1.group.rotation.z = -0.35 + Math.sin(elapsed * 0.8) * 0.06;
    ambientTRNA2.group.position.y = 3.6 + Math.cos(elapsed * 1.0) * 0.16;
    ambientTRNA2.group.rotation.z = -0.5 + Math.cos(elapsed * 0.7) * 0.06;

    // Default hide active tRNAs and beads; turn on per phase
    tRNAPSite.group.visible = false;
    tRNAASite.group.visible = false;
    tRNAESite.group.visible = false;
    rfGroup.visible = false;

    let completedResidues = 0;
    let chainAnchorWorld = _vA.set(pSiteX + 0.3, 0.45, siteZ);
    let terminatedFloat = 0;

    if (t >= 0.38 && t < 0.48) {
      // Initiation: Initiator Met-tRNA arrives into P-site
      const initU = THREE.MathUtils.smoothstep(t, 0.38, 0.46);
      tRNAPSite.group.visible = true;
      tRNAPSite.aminoSphere.visible = true;
      setTRNACodonColors(tRNAPSite, CODONS[0].anticodon!, CODONS[0].color);

      tRNAPSite.group.position.set(
        THREE.MathUtils.lerp(4.4, pSiteX, initU),
        THREE.MathUtils.lerp(1.4, dockedY, initU),
        siteZ
      );
      tRNAPSite.group.rotation.z = THREE.MathUtils.lerp(-0.4, 0, initU);
      completedResidues = initU > 0.85 ? 1 : 0;
      chainAnchorWorld.set(pSiteX + 0.56, dockedY + 0.82, siteZ);
    } else if (t >= 0.48 && t < 0.88) {
      // Elongation: 6 codon cycles (incoming codons 1..6)
      const elongU = (t - 0.48) / 0.4;
      const cycleFloat = Math.min(5.9999, elongU * 6);
      const cycleIdx = Math.floor(cycleFloat); // 0..5 -> incoming codonIdx = cycleIdx + 1 (1..6)
      const localU = cycleFloat - cycleIdx;

      const pCodonIdx = cycleIdx; // codon in P-site before translocation
      const aCodonIdx = cycleIdx + 1; // incoming codon in A-site

      const dockU = THREE.MathUtils.smoothstep(localU, 0.0, 0.38);
      const transferU = THREE.MathUtils.smoothstep(localU, 0.38, 0.62);
      const transU = THREE.MathUtils.smoothstep(localU, 0.62, 1.0);

      // P-site tRNA (moves P -> E during translocation)
      tRNAPSite.group.visible = true;
      tRNAPSite.aminoSphere.visible = false; // Amino acid is already part of polypeptide chain
      setTRNACodonColors(tRNAPSite, CODONS[pCodonIdx].anticodon!);
      tRNAPSite.group.position.set(
        THREE.MathUtils.lerp(pSiteX, eSiteX, transU),
        dockedY,
        siteZ
      );
      tRNAPSite.group.rotation.z = THREE.MathUtils.lerp(0, 0.08, transU);

      // A-site tRNA (arrives from upper-right -> docks at A-site -> shifts to P-site)
      tRNAASite.group.visible = true;
      setTRNACodonColors(tRNAASite, CODONS[aCodonIdx].anticodon!, CODONS[aCodonIdx].color);
      tRNAASite.aminoSphere.visible = transferU < 0.45; // merges into chain on transfer

      const ax =
        dockU < 1
          ? THREE.MathUtils.lerp(6.4, aSiteX, dockU)
          : THREE.MathUtils.lerp(aSiteX, pSiteX, transU);
      const ay =
        dockU < 1
          ? THREE.MathUtils.lerp(1.9, dockedY, dockU)
          : dockedY;
      const az =
        dockU < 1
          ? THREE.MathUtils.lerp(0.8, siteZ, dockU)
          : siteZ;
      tRNAASite.group.position.set(ax, ay, az);
      tRNAASite.group.rotation.z =
        dockU < 1 ? THREE.MathUtils.lerp(-0.48, 0, dockU) : 0;

      // E-site tRNA (exits during dock phase if cycleIdx > 0)
      if (cycleIdx > 0) {
        const exitU = THREE.MathUtils.smoothstep(localU, 0.0, 0.55);
        if (exitU < 0.98) {
          tRNAESite.group.visible = true;
          tRNAESite.aminoSphere.visible = false;
          setTRNACodonColors(tRNAESite, CODONS[cycleIdx - 1].anticodon!);
          tRNAESite.group.position.set(
            THREE.MathUtils.lerp(eSiteX, -1.6, exitU),
            THREE.MathUtils.lerp(dockedY, 2.1, exitU),
            THREE.MathUtils.lerp(siteZ, 0.7, exitU)
          );
          tRNAESite.group.rotation.z = THREE.MathUtils.lerp(0.08, 0.55, exitU);
        }
      }

      // Polypeptide count & anchor smoothly transition from P-site tRNA to A-site tRNA during peptide bond transfer!
      completedResidues = transferU > 0.3 ? aCodonIdx + 1 : pCodonIdx + 1;
      const pAnchorX = THREE.MathUtils.lerp(pSiteX, eSiteX, transU) + 0.56;
      const aAnchorX = ax + 0.56;
      const chainX = THREE.MathUtils.lerp(pAnchorX, aAnchorX, transferU);
      const chainY = dockedY + 0.82;
      chainAnchorWorld.set(chainX, chainY, siteZ);
    } else if (t >= 0.88) {
      // Termination: Codon 6 (Arg) tRNA in P-site, Release Factor enters A-site on UAA
      const rfArrive = THREE.MathUtils.smoothstep(t, 0.88, 0.93);
      const releaseU = THREE.MathUtils.smoothstep(t, 0.93, 1.0);

      // P-site tRNA releases at end
      if (releaseU < 0.95) {
        tRNAPSite.group.visible = true;
        tRNAPSite.aminoSphere.visible = false;
        setTRNACodonColors(tRNAPSite, CODONS[6].anticodon!);
        tRNAPSite.group.position.set(
          THREE.MathUtils.lerp(pSiteX, 0.8, releaseU),
          THREE.MathUtils.lerp(dockedY, 1.4, releaseU),
          siteZ
        );
        tRNAPSite.group.rotation.z = THREE.MathUtils.lerp(0, 0.45, releaseU);
      }

      rfGroup.visible = true;
      rfGroup.position.set(
        THREE.MathUtils.lerp(5.8, aSiteX, rfArrive),
        THREE.MathUtils.lerp(1.4, dockedY + 0.15, rfArrive) + releaseU * 0.65,
        siteZ
      );
      rfGroup.rotation.z = THREE.MathUtils.lerp(-0.35, 0, rfArrive);

      completedResidues = 7;
      terminatedFloat = releaseU * 1.9;
      chainAnchorWorld.set(pSiteX + 0.45, dockedY + 0.85 + terminatedFloat, siteZ);
    }

    // Update Polypeptide Chain beads & peptide bonds
    // Newest residue (index = completedResidues - 1) is closest to chainAnchorWorld;
    // older residues feed upward out of the ribosomal exit tunnel!
    for (let i = 0; i < 7; i++) {
      const bead = chainBeads[i];
      if (i >= completedResidues) {
        bead.visible = false;
        continue;
      }
      bead.visible = true;
      const distFromTip = completedResidues - 1 - i;
      const bx =
        chainAnchorWorld.x +
        Math.sin(distFromTip * 0.85 + elapsed * 1.2) * 0.28 -
        distFromTip * 0.14;
      const by = chainAnchorWorld.y + distFromTip * 0.36;
      const bz = chainAnchorWorld.z + Math.cos(distFromTip * 0.7 + elapsed * 0.9) * 0.16;
      bead.position.set(bx, by, bz);

      if (activeTarget === 'polypeptide') {
        (bead.material as THREE.MeshStandardMaterial).emissive.setHex(0x64748b);
        (bead.material as THREE.MeshStandardMaterial).emissiveIntensity = pulse;
      } else {
        (bead.material as THREE.MeshStandardMaterial).emissive.setHex(0x000000);
        (bead.material as THREE.MeshStandardMaterial).emissiveIntensity = 0;
      }
    }

    for (let i = 0; i < 6; i++) {
      const bond = chainBonds[i];
      if (i + 1 >= completedResidues) {
        bond.visible = false;
        continue;
      }
      bond.visible = true;
      const b1 = chainBeads[i].position;
      const b2 = chainBeads[i + 1].position;
      bond.position.copy(b1).add(b2).multiplyScalar(0.5);
      _vB.subVectors(b2, b1);
      const len = _vB.length();
      bond.scale.set(1, Math.max(0.01, len), 1);
      if (len > 0.001) {
        _vB.divideScalar(len);
        bond.quaternion.setFromUnitVectors(_vUp, _vB);
      }
    }
  }

  function dispose() {
    for (const g of disposableGeometries) {
      g.dispose();
    }
    for (const m of disposableMaterials) {
      m.dispose();
    }
    const trnas = [tRNAPSite, tRNAASite, tRNAESite, ambientTRNA1, ambientTRNA2];
    for (const actor of trnas) {
      actor.aminoMat.dispose();
      for (const pm of actor.prongMats) {
        pm.dispose();
      }
      actor.group.traverse((child) => {
        if ((child as THREE.Mesh).isMesh) {
          (child as THREE.Mesh).geometry.dispose();
        }
      });
    }
  }

  return {
    root,
    selectableRoots,
    update,
    setHighlight,
    dispose,
  };
}
