import { useCallback, useEffect, useState } from 'react';
import HUD from './components/HUD';
import MolecularViewport, { HoverState } from './components/MolecularViewport';
import {
  CameraPresetId,
  getStageForProgress,
  STAGES,
  StageDefinition,
  StructureId,
} from './data/biologyData';

export default function App() {
  const prefersReducedMotion =
    typeof window !== 'undefined' &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  const [progress, setProgress] = useState<number>(
    prefersReducedMotion ? 0.56 : 0.02
  );
  const [isPlaying, setIsPlaying] = useState<boolean>(!prefersReducedMotion);
  const [speed, setSpeed] = useState<number>(1);
  const [cameraPreset, setCameraPreset] = useState<CameraPresetId>('overview');
  const [cameraTrigger, setCameraTrigger] = useState<number>(0);
  const [hovered, setHovered] = useState<HoverState | null>(null);
  const [selectedStructure, setSelectedStructure] =
    useState<StructureId | null>(null);
  const [controlsCollapsed, setControlsCollapsed] = useState<boolean>(false);

  const activeStage = getStageForProgress(progress);

  const handleTogglePlay = useCallback(() => {
    setIsPlaying((prev) => {
      if (!prev && progress >= 0.995) {
        setProgress(0);
      }
      return !prev;
    });
  }, [progress]);

  const handleReset = useCallback(() => {
    setProgress(0);
    setIsPlaying(false);
    setCameraPreset('overview');
    setCameraTrigger((n) => n + 1);
  }, []);

  const handleScrub = useCallback((next: number) => {
    setIsPlaying(false);
    setProgress(Math.max(0, Math.min(1, next)));
  }, []);

  const handleSelectStage = useCallback((stage: StageDefinition) => {
    setProgress(stage.anchor);
    setCameraPreset(stage.defaultCamera);
    setCameraTrigger((n) => n + 1);
  }, []);

  const handleSelectCamera = useCallback((preset: CameraPresetId) => {
    setCameraPreset(preset);
    setCameraTrigger((n) => n + 1);
  }, []);

  const handleProgressTick = useCallback(
    (nextProgress: number, reachedEnd: boolean) => {
      setProgress(nextProgress);
      if (reachedEnd) {
        setIsPlaying(false);
      }
    },
    []
  );

  // Keyboard shortcuts: Space (Play/Pause), H (Hide/Show dock), Esc (Close inspector), 1-5 (Stages)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (
        e.target instanceof HTMLInputElement &&
        e.target.type !== 'range'
      ) {
        return;
      }
      if (e.code === 'Space') {
        e.preventDefault();
        handleTogglePlay();
      } else if (e.key === 'h' || e.key === 'H') {
        setControlsCollapsed((prev) => !prev);
      } else if (e.key === 'Escape') {
        setSelectedStructure(null);
      } else if (e.key >= '1' && e.key <= '5') {
        const idx = Number(e.key) - 1;
        if (STAGES[idx]) {
          handleSelectStage(STAGES[idx]);
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [handleSelectStage, handleTogglePlay]);

  return (
    <main className="relative h-screen w-screen overflow-hidden bg-[#EEF5F7]">
      <MolecularViewport
        progress={progress}
        isPlaying={isPlaying}
        speed={speed}
        cameraPreset={cameraPreset}
        cameraTrigger={cameraTrigger}
        selectedStructure={selectedStructure}
        onProgressTick={handleProgressTick}
        onHoverChange={setHovered}
        onSelectStructure={setSelectedStructure}
      />
      <HUD
        progress={progress}
        activeStage={activeStage}
        isPlaying={isPlaying}
        speed={speed}
        cameraPreset={cameraPreset}
        hovered={hovered}
        selectedId={selectedStructure}
        controlsCollapsed={controlsCollapsed}
        onTogglePlay={handleTogglePlay}
        onReset={handleReset}
        onScrub={handleScrub}
        onSelectStage={handleSelectStage}
        onChangeSpeed={setSpeed}
        onSelectCamera={handleSelectCamera}
        onCloseInspector={() => setSelectedStructure(null)}
        onToggleCollapse={() => setControlsCollapsed((prev) => !prev)}
      />
    </main>
  );
}
