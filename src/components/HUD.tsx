import React from 'react';
import {
  ChevronDown,
  ChevronUp,
  Focus,
  Pause,
  Play,
  RotateCcw,
  X,
} from 'lucide-react';
import {
  BASE_HEX_CSS,
  CAMERA_PRESETS,
  CameraPresetId,
  CODONS,
  Nucleotide,
  STAGES,
  StageDefinition,
  STRUCTURES,
  StructureId,
} from '../data/biologyData';
import { HoverState } from './MolecularViewport';

interface HUDProps {
  progress: number;
  activeStage: StageDefinition;
  isPlaying: boolean;
  speed: number;
  cameraPreset: CameraPresetId;
  hovered: HoverState | null;
  selectedId: StructureId | null;
  controlsCollapsed: boolean;
  onTogglePlay: () => void;
  onReset: () => void;
  onScrub: (next: number) => void;
  onSelectStage: (stage: StageDefinition) => void;
  onChangeSpeed: (nextSpeed: number) => void;
  onSelectCamera: (preset: CameraPresetId) => void;
  onCloseInspector: () => void;
  onToggleCollapse: () => void;
}

function getActiveTranslationContext(progress: number) {
  if (progress < 0.36) return null;
  if (progress < 0.48) {
    return { codon: CODONS[0], residueCount: progress > 0.45 ? 1 : 0 };
  }
  if (progress < 0.88) {
    const elongU = (progress - 0.48) / 0.4;
    const cycleIdx = Math.min(5, Math.floor(elongU * 6));
    const localU = elongU * 6 - cycleIdx;
    const codonIdx = localU > 0.62 ? cycleIdx + 1 : cycleIdx;
    return {
      codon: CODONS[Math.min(6, codonIdx + 1)],
      residueCount: Math.min(7, cycleIdx + (localU > 0.5 ? 2 : 1)),
    };
  }
  return { codon: CODONS[7], residueCount: 7 };
}

export default function HUD({
  progress,
  activeStage,
  isPlaying,
  speed,
  cameraPreset,
  hovered,
  selectedId,
  controlsCollapsed,
  onTogglePlay,
  onReset,
  onScrub,
  onSelectStage,
  onChangeSpeed,
  onSelectCamera,
  onCloseInspector,
  onToggleCollapse,
}: HUDProps) {
  const selectedInfo = selectedId ? STRUCTURES[selectedId] : null;
  const hoveredInfo = hovered ? STRUCTURES[hovered.structureId] : null;
  const translationCtx = getActiveTranslationContext(progress);

  // Clamp hover tooltip inside viewport cleanly
  const tooltipLeft = hovered
    ? Math.min(Math.max(hovered.x + 14, 16), window.innerWidth - 260)
    : 0;
  const tooltipTop = hovered
    ? Math.min(Math.max(hovered.y - 36, 16), window.innerHeight - 56)
    : 0;

  return (
    <div className="pointer-events-none fixed inset-0 z-10 select-none">
      {/* Minimal Top-Left Header */}
      <header className="pointer-events-none fixed top-5 left-6 flex items-baseline gap-2.5">
        <h1 className="text-base font-semibold tracking-tight text-slate-900 whitespace-nowrap">
          RNA Translation
        </h1>
        <span className="text-slate-300" aria-hidden="true">
          ·
        </span>
        <span className="text-sm font-medium text-slate-600 whitespace-nowrap">
          {activeStage.index}. {activeStage.label}
        </span>
      </header>

      {/* Hover-Only Single-Line Structure Name */}
      {hovered && hoveredInfo && (
        <div
          className="pointer-events-none fixed z-30 flex items-center gap-2 rounded-lg border border-[#DCE5EA] bg-white/95 px-3 py-1.5 text-xs font-medium text-slate-900 shadow-sm transition-opacity duration-150"
          style={{
            transform: `translate3d(${tooltipLeft}px, ${tooltipTop}px, 0)`,
          }}
        >
          <span
            className="h-2 w-2 shrink-0 rounded-full"
            style={{ backgroundColor: hoveredInfo.accentColor }}
            aria-hidden="true"
          />
          <span className="whitespace-nowrap">{hoveredInfo.name}</span>
        </div>
      )}

      {/* Click-to-Inspect Structural Card (Only rendered when user clicks a 3D part) */}
      {selectedInfo && (
        <aside
          aria-label="Selected structure details"
          className="pointer-events-auto fixed top-5 right-5 z-20 w-80 max-w-[calc(100vw-2.5rem)] rounded-xl border border-[#DCE5EA] bg-white/95 p-4 shadow-sm transition-all duration-200"
        >
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <div className="flex items-center gap-2 text-xs font-medium text-slate-500">
                <span
                  className="h-2 w-2 shrink-0 rounded-full"
                  style={{ backgroundColor: selectedInfo.accentColor }}
                  aria-hidden="true"
                />
                <span className="truncate">{selectedInfo.category}</span>
              </div>
              <h2 className="mt-1 text-sm font-semibold text-slate-900">
                {selectedInfo.name}
              </h2>
            </div>
            <button
              type="button"
              onClick={onCloseInspector}
              aria-label="Close inspector"
              className="flex h-7 w-7 shrink-0 items-center justify-center rounded-md text-slate-400 transition-colors hover:bg-slate-100 hover:text-slate-700 focus-visible:outline-2 focus-visible:outline-blue-600"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          <p className="mt-2 text-xs leading-relaxed text-slate-600">
            {selectedInfo.summary}
          </p>

          {translationCtx &&
            (selectedInfo.id === 'mrna' ||
              selectedInfo.id === 'trna' ||
              selectedInfo.id === 'polypeptide' ||
              selectedInfo.id === 'ribosome_small' ||
              selectedInfo.id === 'ribosome_large' ||
              selectedInfo.id === 'release_factor') && (
              <div className="mt-3 flex items-center justify-between border-t border-slate-100 pt-2.5 text-xs">
                <div className="flex items-center gap-1.5">
                  <span className="text-slate-500">Active Codon</span>
                  <span className="font-mono-tabular font-semibold text-slate-900">
                    {translationCtx.codon.codon.split('').map((ch, idx) => (
                      <span
                        key={idx}
                        style={{ color: BASE_HEX_CSS[ch as Nucleotide] }}
                      >
                        {ch}
                      </span>
                    ))}
                  </span>
                </div>
                <div className="flex items-center gap-1.5 text-slate-600">
                  <span aria-hidden="true">→</span>
                  <span className="font-mono-tabular font-medium text-slate-900">
                    {translationCtx.codon.shortName}
                  </span>
                </div>
              </div>
            )}

          <div className="mt-3 flex items-center justify-end gap-2">
            <button
              type="button"
              onClick={() => onSelectCamera(selectedInfo.focusCamera)}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-100 hover:text-slate-900 whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-blue-600"
            >
              <Focus className="h-3.5 w-3.5" />
              Focus View
            </button>
          </div>
        </aside>
      )}

      {/* Unified Collapsible Bottom Dock */}
      <div
        className={`pointer-events-none fixed bottom-4 left-1/2 z-20 flex w-[min(860px,94vw)] -translate-x-1/2 flex-col items-center transition-transform duration-200 ease-out ${
          controlsCollapsed ? 'translate-y-[calc(100%-34px)]' : 'translate-y-0'
        }`}
      >
        {/* Collapse / Expand Tab */}
        <button
          type="button"
          onClick={onToggleCollapse}
          aria-expanded={!controlsCollapsed}
          title="Toggle controls (H)"
          className="pointer-events-auto mb-1.5 inline-flex items-center gap-1.5 rounded-lg border border-[#DCE5EA] bg-white/94 px-3 py-1 text-xs font-medium text-slate-600 shadow-xs transition-colors hover:text-slate-900 whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-blue-600"
        >
          {controlsCollapsed ? (
            <>
              <ChevronUp className="h-3.5 w-3.5" />
              Show Controls
            </>
          ) : (
            <>
              <ChevronDown className="h-3.5 w-3.5" />
              Hide Controls
            </>
          )}
        </button>

        {/* Main Control Surface */}
        <div className="pointer-events-auto w-full rounded-2xl border border-[#DCE5EA] bg-white/94 p-3.5 shadow-sm">
          {/* Stage Chapters */}
          <div
            role="tablist"
            aria-label="Process stages"
            className="grid grid-cols-5 gap-1 rounded-xl bg-slate-100/90 p-1"
          >
            {STAGES.map((stage) => {
              const isActive = stage.id === activeStage.id;
              return (
                <button
                  key={stage.id}
                  type="button"
                  role="tab"
                  aria-selected={isActive}
                  onClick={() => onSelectStage(stage)}
                  className={`rounded-lg px-2 py-1.5 text-center text-xs font-medium transition-colors whitespace-nowrap truncate focus-visible:outline-2 focus-visible:outline-blue-600 ${
                    isActive
                      ? 'bg-white text-slate-900 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  <span className="hidden sm:inline">{stage.index}. </span>
                  {stage.label}
                </button>
              );
            })}
          </div>

          {/* Continuous Scrubber Bar */}
          <div className="mt-2.5 flex items-center gap-3 px-0.5">
            <input
              type="range"
              min={0}
              max={1000}
              step={1}
              value={Math.round(progress * 1000)}
              onChange={(e) => onScrub(Number(e.target.value) / 1000)}
              aria-label="Simulation timeline scrubber"
              className="bio-scrubber h-4 w-full"
              style={{
                background: `linear-gradient(to right, #1D4ED8 0%, #1D4ED8 ${(
                  progress * 100
                ).toFixed(1)}%, #E2E8F0 ${(progress * 100).toFixed(
                  1
                )}%, #E2E8F0 100%)`,
                borderRadius: '9999px',
                height: '6px',
              }}
            />
            <span className="font-mono-tabular w-11 text-right text-xs font-medium text-slate-600 shrink-0">
              {Math.round(progress * 100)}%
            </span>
          </div>

          {/* Playback & Camera Controls */}
          <div className="mt-2.5 flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-2.5">
            {/* Left: Transport & Speed */}
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={onTogglePlay}
                className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-blue-700 px-3.5 text-xs font-medium text-white transition-colors hover:bg-blue-800 whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-blue-600"
              >
                {isPlaying ? (
                  <>
                    <Pause className="h-3.5 w-3.5" />
                    Pause
                  </>
                ) : (
                  <>
                    <Play className="h-3.5 w-3.5" />
                    {progress >= 0.995 ? 'Replay' : 'Play'}
                  </>
                )}
              </button>

              <button
                type="button"
                onClick={onReset}
                title="Reset to start"
                aria-label="Reset simulation"
                className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-600 transition-colors hover:bg-slate-50 hover:text-slate-900 shrink-0 focus-visible:outline-2 focus-visible:outline-blue-600"
              >
                <RotateCcw className="h-3.5 w-3.5" />
              </button>

              <div
                className="ml-1 flex items-center rounded-lg bg-slate-100 p-0.5"
                role="group"
                aria-label="Playback speed"
              >
                {[0.5, 1, 2].map((s) => (
                  <button
                    key={s}
                    type="button"
                    onClick={() => onChangeSpeed(s)}
                    className={`font-mono-tabular rounded-md px-2 py-1 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                      speed === s
                        ? 'bg-white text-slate-900 shadow-xs'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    {s}×
                  </button>
                ))}
              </div>
            </div>

            {/* Right: Camera Focus Presets */}
            <div
              className="flex items-center gap-1 rounded-lg bg-slate-100 p-0.5"
              role="group"
              aria-label="Camera views"
            >
              {(Object.keys(CAMERA_PRESETS) as CameraPresetId[]).map((pid) => {
                const preset = CAMERA_PRESETS[pid];
                const isCamActive = cameraPreset === pid;
                return (
                  <button
                    key={pid}
                    type="button"
                    onClick={() => onSelectCamera(pid)}
                    className={`rounded-md px-2.5 py-1 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                      isCamActive
                        ? 'bg-white text-slate-900 shadow-xs'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    {preset.label}
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
