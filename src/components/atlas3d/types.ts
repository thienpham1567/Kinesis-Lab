import type { AtlasPresentation, RenderQuality } from "./render-policy";
import type { AtlasLayer, AtlasStructure } from "@/lib/clinical/atlas-3d";
import type { StudyStatus } from "./tissue-study-resources";
import type { JointMotion, MotionDirection } from "./motion/joint-motion";

export type CameraCommand = {
  type:
    | "front"
    | "front-oblique"
    | "back-oblique"
    | "back"
    | "left"
    | "right"
    | "focus"
    | "search"
    | "reset"
    | "hip"
    | "muscle"
    | "joint"
    | "detail"
    | "zoom-in"
    | "zoom-out";
  revision: number;
};
/** Where the joint is, 0 to 1. Kept out of React so that playing does not render the page on every frame. */
export type MotionTrack = { t: number; moved?: () => void };
export type AtlasMotionProps = {
  data: JointMotion;
  side: "left" | "right";
  track: MotionTrack;
  /** Colours the muscles by what they do in this direction. Null keeps them red, while the question is open. */
  direction: MotionDirection | null;
};
export type AtlasCanvasProps = {
  bundleUrl: string;
  structures: AtlasStructure[];
  layers: Record<AtlasLayer, boolean>;
  hiddenIds: ReadonlySet<string>;
  frameIds?: ReadonlySet<string>;
  isolatedId: string | null;
  selectedId: string | null;
  searchTargetIds?: ReadonlySet<string>;
  thicknessId: string | null;
  materialStudy: boolean;
  showSurfaceLabels: boolean;
  studyRetry: number;
  onStudyStatus: (status: StudyStatus) => void;
  muscleOpacity: number;
  quality: RenderQuality;
  presentation?: AtlasPresentation;
  projection?: "perspective" | "orthographic";
  learningMode?: boolean;
  showStructureLabels?: boolean;
  /** During a question: no label, printed or on hover, may name a structure, and the top edge is left free. */
  hideNames?: boolean;
  /** Highlighted targets normally take every tap; this leaves the rest of the model tappable. */
  pickBeyondTargets?: boolean;
  motion?: AtlasMotionProps | null;
  /** The motion does not fit the model shown; nothing has moved. */
  onMotionError?: () => void;
  command: CameraCommand;
  /** False: a question used the tap up, so a double tap does not zoom in and a camera move under way goes on. */
  onSelect: (id: string) => boolean | void;
  /** Click on empty space (reframe false) or Esc on the canvas (reframe true). */
  onClear?: (reframe: boolean) => boolean | void;
};
