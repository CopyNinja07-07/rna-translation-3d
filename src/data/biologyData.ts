export type Nucleotide = 'A' | 'U' | 'G' | 'C' | 'T';

export type StageId =
  | 'transcription'
  | 'export'
  | 'initiation'
  | 'elongation'
  | 'termination';

export type CameraPresetId = 'overview' | 'nucleus' | 'ribosome';

export type StructureId =
  | 'nucleus'
  | 'nuclear_pore'
  | 'dna'
  | 'rna_polymerase'
  | 'mrna'
  | 'ribosome_small'
  | 'ribosome_large'
  | 'trna'
  | 'polypeptide'
  | 'release_factor';

export interface StageDefinition {
  id: StageId;
  index: number;
  label: string;
  start: number;
  end: number;
  anchor: number;
  defaultCamera: CameraPresetId;
  summary: string;
}

export interface CodonEntry {
  index: number;
  codon: string;
  anticodon: string | null;
  aminoAcid: string;
  shortName: string;
  color: string;
  isStart?: boolean;
  isStop?: boolean;
}

export interface StructureInfo {
  id: StructureId;
  name: string;
  category: string;
  summary: string;
  accentColor: string;
  focusCamera: CameraPresetId;
}

export interface CameraPreset {
  id: CameraPresetId;
  label: string;
  position: [number, number, number];
  target: [number, number, number];
}

export const BASE_COLORS: Record<Nucleotide, number> = {
  A: 0x22c55e, // Green
  U: 0xf97316, // Coral Orange
  T: 0xea580c, // Deep Orange (DNA)
  G: 0xa855f7, // Soft Violet
  C: 0x38bdf8, // Sky Azure
};

export const BASE_HEX_CSS: Record<Nucleotide, string> = {
  A: '#22C55E',
  U: '#F97316',
  T: '#EA580C',
  G: '#A855F7',
  C: '#38BDF8',
};

export const BASE_NAMES: Record<Nucleotide, string> = {
  A: 'Adenine',
  U: 'Uracil',
  T: 'Thymine',
  G: 'Guanine',
  C: 'Cytosine',
};

export const STAGES: StageDefinition[] = [
  {
    id: 'transcription',
    index: 1,
    label: 'Transcription',
    start: 0.0,
    end: 0.22,
    anchor: 0.12,
    defaultCamera: 'nucleus',
    summary: 'RNA Polymerase unzips DNA inside the nucleus to copy a gene into mRNA.',
  },
  {
    id: 'export',
    index: 2,
    label: 'Nuclear Export',
    start: 0.22,
    end: 0.36,
    anchor: 0.29,
    defaultCamera: 'overview',
    summary: 'The newly transcribed mRNA exits through a nuclear pore into the cytoplasm.',
  },
  {
    id: 'initiation',
    index: 3,
    label: 'Initiation',
    start: 0.36,
    end: 0.48,
    anchor: 0.42,
    defaultCamera: 'ribosome',
    summary: 'Ribosome subunits clamp onto the AUG start codon with the initiator Met-tRNA.',
  },
  {
    id: 'elongation',
    index: 4,
    label: 'Elongation',
    start: 0.48,
    end: 0.88,
    anchor: 0.68,
    defaultCamera: 'ribosome',
    summary: 'Charged tRNAs match codons at the A-site, extending the polypeptide chain.',
  },
  {
    id: 'termination',
    index: 5,
    label: 'Termination',
    start: 0.88,
    end: 1.0,
    anchor: 0.94,
    defaultCamera: 'ribosome',
    summary: 'A release factor binds the UAA stop codon, freeing the completed polypeptide.',
  },
];

// 5' UTR (3 bases) + 8 Codons (24 bases) + 3' Tail (3 bases) = 30 bases
export const MRNA_LEADER: Nucleotide[] = ['G', 'U', 'C'];
export const MRNA_TAIL: Nucleotide[] = ['C', 'G', 'G'];

export const CODONS: CodonEntry[] = [
  {
    index: 0,
    codon: 'AUG',
    anticodon: 'UAC',
    aminoAcid: 'Methionine',
    shortName: 'Met',
    color: '#F59E0B',
    isStart: true,
  },
  {
    index: 1,
    codon: 'GUC',
    anticodon: 'CAG',
    aminoAcid: 'Valine',
    shortName: 'Val',
    color: '#10B981',
  },
  {
    index: 2,
    codon: 'AGU',
    anticodon: 'UCA',
    aminoAcid: 'Serine',
    shortName: 'Ser',
    color: '#EC4899',
  },
  {
    index: 3,
    codon: 'CAU',
    anticodon: 'GUA',
    aminoAcid: 'Histidine',
    shortName: 'His',
    color: '#3B82F6',
  },
  {
    index: 4,
    codon: 'GGA',
    anticodon: 'CCU',
    aminoAcid: 'Glycine',
    shortName: 'Gly',
    color: '#8B5CF6',
  },
  {
    index: 5,
    codon: 'UCA',
    anticodon: 'AGU',
    aminoAcid: 'Serine',
    shortName: 'Ser',
    color: '#EC4899',
  },
  {
    index: 6,
    codon: 'CGA',
    anticodon: 'GCU',
    aminoAcid: 'Arginine',
    shortName: 'Arg',
    color: '#06B6D4',
  },
  {
    index: 7,
    codon: 'UAA',
    anticodon: null,
    aminoAcid: 'Stop Signal',
    shortName: 'STOP',
    color: '#EF4444',
    isStop: true,
  },
];

export const MRNA_SEQUENCE: Nucleotide[] = [
  ...MRNA_LEADER,
  ...CODONS.flatMap((c) => c.codon.split('') as Nucleotide[]),
  ...MRNA_TAIL,
];

export const CAMERA_PRESETS: Record<CameraPresetId, CameraPreset> = {
  overview: {
    id: 'overview',
    label: 'Full Cell',
    position: [0.5, 4.2, 22.5],
    target: [0.0, 0.2, 0.0],
  },
  nucleus: {
    id: 'nucleus',
    label: 'Nucleus',
    position: [-5.8, 3.8, 9.6],
    target: [-6.4, 2.5, -0.5],
  },
  ribosome: {
    id: 'ribosome',
    label: 'Ribosome',
    position: [3.2, 2.1, 10.2],
    target: [2.8, -0.8, 0.2],
  },
};

export const STRUCTURES: Record<StructureId, StructureInfo> = {
  nucleus: {
    id: 'nucleus',
    name: 'Cell Nucleus',
    category: 'Pre-Process · Transcription',
    summary: 'Protective double-membrane compartment housing chromosomal DNA where transcription occurs.',
    accentColor: '#9F86D9',
    focusCamera: 'nucleus',
  },
  nuclear_pore: {
    id: 'nuclear_pore',
    name: 'Nuclear Pore Complex',
    category: 'Transport Gateway',
    summary: 'Eight-fold protein channel embedded in the nuclear envelope that exports mature mRNA into the cytoplasm.',
    accentColor: '#7C65B8',
    focusCamera: 'overview',
  },
  dna: {
    id: 'dna',
    name: 'DNA Double Helix',
    category: 'Genetic Template',
    summary: 'Double-stranded genetic blueprint that locally unzips to expose template bases during transcription.',
    accentColor: '#3B82F6',
    focusCamera: 'nucleus',
  },
  rna_polymerase: {
    id: 'rna_polymerase',
    name: 'RNA Polymerase',
    category: 'Transcription Enzyme',
    summary: 'Molecular enzyme that separates DNA strands and stitches complementary RNA nucleotides into mRNA.',
    accentColor: '#4F74C9',
    focusCamera: 'nucleus',
  },
  mrna: {
    id: 'mrna',
    name: 'Messenger RNA (mRNA)',
    category: 'Genetic Carrier',
    summary: 'Single-stranded RNA transcript carrying triplet codons from the nucleus to the cytoplasmic ribosome.',
    accentColor: '#1E3A8A',
    focusCamera: 'overview',
  },
  ribosome_small: {
    id: 'ribosome_small',
    name: 'Ribosome — Small Subunit (40S)',
    category: 'Decoding Center',
    summary: 'Binds the mRNA strand and aligns each 3-base codon for accurate tRNA anticodon verification.',
    accentColor: '#4EB4C4',
    focusCamera: 'ribosome',
  },
  ribosome_large: {
    id: 'ribosome_large',
    name: 'Ribosome — Large Subunit (60S)',
    category: 'Catalytic Core',
    summary: 'Forms the A, P, and E tRNA binding pockets and catalyzes peptide bonds between amino acids.',
    accentColor: '#2E98A8',
    focusCamera: 'ribosome',
  },
  trna: {
    id: 'trna',
    name: 'Transfer RNA (tRNA)',
    category: 'Molecular Adaptor',
    summary: 'L-shaped RNA adaptor pairing a 3-base anticodon with mRNA while delivering a specific amino acid.',
    accentColor: '#3B9ED8',
    focusCamera: 'ribosome',
  },
  polypeptide: {
    id: 'polypeptide',
    name: 'Growing Polypeptide Chain',
    category: 'Protein Product',
    summary: 'Linked chain of amino acids emerging from the ribosomal exit tunnel to fold into a functional protein.',
    accentColor: '#EC4899',
    focusCamera: 'ribosome',
  },
  release_factor: {
    id: 'release_factor',
    name: 'Release Factor',
    category: 'Termination Complex',
    summary: 'Protein complex recognizing the UAA stop codon to cleave the finished polypeptide and separate subunits.',
    accentColor: '#EF4444',
    focusCamera: 'ribosome',
  },
};

export function getStageForProgress(t: number): StageDefinition {
  const clamped = Math.max(0, Math.min(1, t));
  for (const stage of STAGES) {
    if (clamped >= stage.start && clamped <= stage.end) {
      return stage;
    }
  }
  return STAGES[STAGES.length - 1];
}
