import React, { useEffect, useState } from 'react';
import {
  Check,
  ChevronLeft,
  ChevronRight,
  Flame,
  Pause,
  Play,
  RotateCcw,
  Timer,
  X,
} from 'lucide-react';
import type { ActivityCard, ExercisePoseKey, WorkoutMove } from '../types/bosluk';

type Pt = [number, number];

interface StickPose {
  head: Pt;
  neck: Pt;
  hip: Pt;
  lElbow: Pt;
  lHand: Pt;
  rElbow: Pt;
  rHand: Pt;
  lKnee: Pt;
  lFoot: Pt;
  rKnee: Pt;
  rFoot: Pt;
  /** Optional subtle dashed arrow guide: [x1, y1, x2, y2] */
  arrow?: [number, number, number, number];
  /** Optional curved/second guide */
  arrow2?: [number, number, number, number];
  /** Draw a vertical wall line at x */
  wallX?: number;
}

const POSE_FRAMES: Record<ExercisePoseKey, [StickPose, StickPose]> = {
  jumping_jack: [
    {
      head: [90, 22],
      neck: [90, 34],
      hip: [90, 62],
      lElbow: [78, 48],
      lHand: [74, 62],
      rElbow: [102, 48],
      rHand: [106, 62],
      lKnee: [84, 82],
      lFoot: [82, 100],
      rKnee: [96, 82],
      rFoot: [98, 100],
      arrow: [68, 52, 62, 24],
      arrow2: [112, 52, 118, 24],
    },
    {
      head: [90, 18],
      neck: [90, 30],
      hip: [90, 58],
      lElbow: [74, 22],
      lHand: [84, 8],
      rElbow: [106, 22],
      rHand: [96, 8],
      lKnee: [74, 78],
      lFoot: [64, 96],
      rKnee: [106, 78],
      rFoot: [116, 96],
      arrow: [74, 94, 58, 94],
      arrow2: [106, 94, 122, 94],
    },
  ],
  arm_circle: [
    {
      head: [90, 22],
      neck: [90, 34],
      hip: [90, 62],
      lElbow: [68, 36],
      lHand: [50, 34],
      rElbow: [112, 36],
      rHand: [130, 34],
      lKnee: [83, 82],
      lFoot: [80, 100],
      rKnee: [97, 82],
      rFoot: [100, 100],
      arrow: [46, 26, 46, 44],
      arrow2: [134, 44, 134, 26],
    },
    {
      head: [90, 22],
      neck: [90, 34],
      hip: [90, 62],
      lElbow: [70, 24],
      lHand: [54, 18],
      rElbow: [110, 44],
      rHand: [126, 52],
      lKnee: [83, 82],
      lFoot: [80, 100],
      rKnee: [97, 82],
      rFoot: [100, 100],
      arrow: [54, 28, 66, 16],
      arrow2: [126, 40, 114, 52],
    },
  ],
  squat: [
    {
      head: [90, 20],
      neck: [90, 32],
      hip: [90, 60],
      lElbow: [76, 44],
      lHand: [74, 58],
      rElbow: [104, 44],
      rHand: [106, 58],
      lKnee: [82, 80],
      lFoot: [80, 100],
      rKnee: [98, 80],
      rFoot: [100, 100],
      arrow: [122, 46, 122, 74],
    },
    {
      head: [82, 40],
      neck: [80, 52],
      hip: [66, 76],
      lElbow: [98, 52],
      lHand: [114, 50],
      rElbow: [96, 56],
      rHand: [112, 54],
      lKnee: [94, 78],
      lFoot: [88, 100],
      rKnee: [98, 80],
      rFoot: [96, 100],
      arrow: [62, 68, 62, 44],
    },
  ],
  squat_jump: [
    {
      head: [84, 42],
      neck: [80, 54],
      hip: [66, 78],
      lElbow: [68, 68],
      lHand: [58, 78],
      rElbow: [96, 62],
      rHand: [112, 60],
      lKnee: [96, 80],
      lFoot: [90, 100],
      rKnee: [100, 82],
      rFoot: [96, 100],
      arrow: [122, 78, 122, 34],
    },
    {
      head: [90, 14],
      neck: [90, 26],
      hip: [90, 52],
      lElbow: [76, 18],
      lHand: [72, 6],
      rElbow: [104, 18],
      rHand: [108, 6],
      lKnee: [82, 70],
      lFoot: [80, 88],
      rKnee: [98, 70],
      rFoot: [100, 88],
      arrow: [124, 24, 124, 62],
    },
  ],
  high_knees: [
    {
      head: [88, 22],
      neck: [88, 34],
      hip: [86, 60],
      lElbow: [72, 46],
      lHand: [62, 36],
      rElbow: [100, 48],
      rHand: [110, 58],
      lKnee: [84, 82],
      lFoot: [82, 100],
      rKnee: [108, 56],
      rFoot: [102, 78],
      arrow: [116, 72, 116, 48],
    },
    {
      head: [92, 22],
      neck: [92, 34],
      hip: [94, 60],
      lElbow: [80, 48],
      lHand: [70, 58],
      rElbow: [108, 46],
      rHand: [118, 36],
      lKnee: [112, 58],
      lFoot: [106, 80],
      rKnee: [92, 82],
      rFoot: [90, 100],
      arrow: [68, 72, 68, 48],
    },
  ],
  step_touch: [
    {
      head: [78, 22],
      neck: [78, 34],
      hip: [78, 60],
      lElbow: [62, 46],
      lHand: [56, 36],
      rElbow: [94, 46],
      rHand: [108, 42],
      lKnee: [68, 82],
      lFoot: [64, 100],
      rKnee: [86, 82],
      rFoot: [90, 100],
      arrow: [94, 90, 122, 90],
    },
    {
      head: [106, 22],
      neck: [106, 34],
      hip: [106, 60],
      lElbow: [90, 46],
      lHand: [76, 42],
      rElbow: [122, 46],
      rHand: [128, 36],
      lKnee: [96, 82],
      lFoot: [92, 100],
      rKnee: [116, 82],
      rFoot: [120, 100],
      arrow: [88, 90, 60, 90],
    },
  ],
  lunge: [
    {
      head: [90, 22],
      neck: [90, 34],
      hip: [90, 60],
      lElbow: [78, 48],
      lHand: [78, 62],
      rElbow: [102, 48],
      rHand: [102, 62],
      lKnee: [86, 82],
      lFoot: [86, 100],
      rKnee: [94, 82],
      rFoot: [94, 100],
      arrow: [80, 94, 54, 94],
    },
    {
      head: [90, 34],
      neck: [90, 46],
      hip: [86, 72],
      lElbow: [76, 58],
      lHand: [84, 66],
      rElbow: [100, 58],
      rHand: [106, 66],
      lKnee: [112, 74],
      lFoot: [112, 100],
      rKnee: [68, 92],
      rFoot: [50, 96],
      arrow: [124, 58, 124, 78],
    },
  ],
  mountain_climber: [
    {
      head: [130, 56],
      neck: [120, 64],
      hip: [82, 74],
      lElbow: [122, 82],
      lHand: [124, 100],
      rElbow: [116, 82],
      rHand: [116, 100],
      lKnee: [62, 86],
      lFoot: [40, 98],
      rKnee: [98, 86],
      rFoot: [84, 98],
      arrow: [62, 72, 92, 68],
    },
    {
      head: [130, 56],
      neck: [120, 64],
      hip: [82, 74],
      lElbow: [122, 82],
      lHand: [124, 100],
      rElbow: [116, 82],
      rHand: [116, 100],
      lKnee: [100, 84],
      lFoot: [86, 98],
      rKnee: [60, 86],
      rFoot: [38, 98],
      arrow: [94, 72, 64, 72],
    },
  ],
  plank: [
    {
      head: [136, 70],
      neck: [124, 74],
      hip: [84, 78],
      lElbow: [120, 92],
      lHand: [134, 98],
      rElbow: [116, 92],
      rHand: [130, 98],
      lKnee: [60, 86],
      lFoot: [38, 98],
      rKnee: [62, 88],
      rFoot: [40, 99],
      arrow: [84, 64, 84, 74],
    },
    {
      head: [136, 68],
      neck: [124, 72],
      hip: [84, 76],
      lElbow: [120, 91],
      lHand: [134, 98],
      rElbow: [116, 91],
      rHand: [130, 98],
      lKnee: [60, 85],
      lFoot: [38, 98],
      rKnee: [62, 87],
      rFoot: [40, 99],
      arrow: [62, 66, 106, 62],
    },
  ],
  side_plank: [
    {
      head: [122, 46],
      neck: [116, 56],
      hip: [84, 78],
      lElbow: [116, 78],
      lHand: [116, 98],
      rElbow: [116, 36],
      rHand: [116, 18],
      lKnee: [64, 88],
      lFoot: [42, 98],
      rKnee: [66, 86],
      rFoot: [44, 96],
      arrow: [84, 92, 84, 66],
    },
    {
      head: [122, 42],
      neck: [116, 52],
      hip: [84, 70],
      lElbow: [116, 76],
      lHand: [116, 98],
      rElbow: [116, 32],
      rHand: [116, 14],
      lKnee: [64, 84],
      lFoot: [42, 98],
      rKnee: [66, 82],
      rFoot: [44, 96],
      arrow: [128, 38, 128, 18],
    },
  ],
  plank_walkout: [
    {
      head: [82, 44],
      neck: [76, 54],
      hip: [58, 62],
      lElbow: [80, 76],
      lHand: [86, 98],
      rElbow: [84, 76],
      rHand: [90, 98],
      lKnee: [56, 82],
      lFoot: [54, 100],
      rKnee: [60, 82],
      rFoot: [58, 100],
      arrow: [92, 90, 128, 90],
    },
    {
      head: [134, 58],
      neck: [124, 66],
      hip: [84, 76],
      lElbow: [124, 84],
      lHand: [126, 100],
      rElbow: [120, 84],
      rHand: [122, 100],
      lKnee: [62, 88],
      lFoot: [42, 100],
      rKnee: [64, 88],
      rFoot: [44, 100],
      arrow: [118, 86, 82, 86],
    },
  ],
  push_up: [
    {
      head: [134, 56],
      neck: [122, 64],
      hip: [82, 74],
      lElbow: [124, 82],
      lHand: [124, 100],
      rElbow: [118, 82],
      rHand: [118, 100],
      lKnee: [60, 86],
      lFoot: [38, 99],
      rKnee: [62, 88],
      rFoot: [40, 100],
      arrow: [142, 54, 142, 82],
    },
    {
      head: [136, 82],
      neck: [124, 86],
      hip: [84, 88],
      lElbow: [108, 78],
      lHand: [124, 100],
      rElbow: [104, 80],
      rHand: [118, 100],
      lKnee: [62, 93],
      lFoot: [38, 99],
      rKnee: [64, 94],
      rFoot: [40, 100],
      arrow: [142, 82, 142, 54],
    },
  ],
  burpee: [
    {
      head: [90, 48],
      neck: [84, 58],
      hip: [66, 76],
      lElbow: [88, 78],
      lHand: [96, 100],
      rElbow: [94, 78],
      rHand: [102, 100],
      lKnee: [76, 88],
      lFoot: [68, 100],
      rKnee: [82, 88],
      rFoot: [74, 100],
      arrow: [62, 86, 36, 94],
    },
    {
      head: [126, 22],
      neck: [126, 34],
      hip: [124, 58],
      lElbow: [118, 22],
      lHand: [118, 8],
      rElbow: [134, 22],
      rHand: [134, 8],
      lKnee: [118, 76],
      lFoot: [116, 92],
      rKnee: [130, 76],
      rFoot: [132, 92],
      arrow: [98, 60, 98, 20],
    },
  ],
  glute_bridge: [
    {
      head: [42, 88],
      neck: [54, 94],
      hip: [86, 95],
      lElbow: [68, 96],
      lHand: [92, 98],
      rElbow: [68, 98],
      rHand: [94, 99],
      lKnee: [110, 70],
      lFoot: [126, 100],
      rKnee: [114, 72],
      rFoot: [130, 100],
      arrow: [86, 86, 86, 62],
    },
    {
      head: [42, 88],
      neck: [54, 90],
      hip: [88, 68],
      lElbow: [70, 95],
      lHand: [96, 98],
      rElbow: [72, 97],
      rHand: [98, 99],
      lKnee: [114, 62],
      lFoot: [128, 100],
      rKnee: [118, 64],
      rFoot: [132, 100],
      arrow: [86, 56, 86, 84],
    },
  ],
  dead_bug: [
    {
      head: [48, 88],
      neck: [60, 92],
      hip: [94, 92],
      lElbow: [64, 72],
      lHand: [64, 52],
      rElbow: [68, 74],
      rHand: [68, 54],
      lKnee: [96, 68],
      lFoot: [116, 68],
      rKnee: [100, 70],
      rFoot: [120, 70],
      arrow: [62, 54, 34, 74],
      arrow2: [116, 68, 144, 86],
    },
    {
      head: [48, 88],
      neck: [60, 92],
      hip: [94, 92],
      lElbow: [42, 82],
      lHand: [26, 84],
      rElbow: [66, 72],
      rHand: [66, 52],
      lKnee: [96, 68],
      lFoot: [116, 68],
      rKnee: [120, 86],
      rFoot: [144, 88],
      arrow: [34, 78, 62, 58],
    },
  ],
  bicycle_crunch: [
    {
      head: [54, 72],
      neck: [64, 82],
      hip: [92, 92],
      lElbow: [78, 64],
      lHand: [58, 64],
      rElbow: [68, 62],
      rHand: [52, 66],
      lKnee: [96, 68],
      lFoot: [112, 76],
      rKnee: [120, 84],
      rFoot: [144, 80],
      arrow: [82, 62, 96, 64],
    },
    {
      head: [56, 74],
      neck: [66, 84],
      hip: [92, 92],
      lElbow: [72, 62],
      lHand: [54, 68],
      rElbow: [86, 66],
      rHand: [60, 66],
      lKnee: [122, 84],
      lFoot: [146, 78],
      rKnee: [96, 66],
      rFoot: [112, 74],
      arrow: [112, 86, 134, 76],
    },
  ],
  russian_twist: [
    {
      head: [66, 46],
      neck: [72, 58],
      hip: [88, 86],
      lElbow: [78, 70],
      lHand: [62, 74],
      rElbow: [84, 70],
      rHand: [66, 74],
      lKnee: [112, 72],
      lFoot: [130, 88],
      rKnee: [116, 74],
      rFoot: [134, 90],
      arrow: [58, 64, 92, 64],
    },
    {
      head: [70, 46],
      neck: [74, 58],
      hip: [88, 86],
      lElbow: [94, 68],
      lHand: [108, 72],
      rElbow: [88, 70],
      rHand: [104, 72],
      lKnee: [112, 72],
      lFoot: [130, 88],
      rKnee: [116, 74],
      rFoot: [134, 90],
      arrow: [102, 64, 66, 64],
    },
  ],
  superman: [
    {
      head: [122, 90],
      neck: [112, 94],
      hip: [82, 94],
      lElbow: [134, 96],
      lHand: [152, 98],
      rElbow: [134, 98],
      rHand: [152, 99],
      lKnee: [60, 96],
      lFoot: [38, 98],
      rKnee: [60, 98],
      rFoot: [38, 99],
      arrow: [148, 92, 148, 68],
      arrow2: [40, 92, 40, 68],
    },
    {
      head: [122, 72],
      neck: [112, 82],
      hip: [82, 92],
      lElbow: [136, 74],
      lHand: [152, 68],
      rElbow: [136, 78],
      rHand: [152, 72],
      lKnee: [58, 82],
      lFoot: [38, 74],
      rKnee: [58, 86],
      rFoot: [38, 78],
      arrow: [148, 62, 148, 84],
    },
  ],
  bird_dog: [
    {
      head: [126, 60],
      neck: [116, 66],
      hip: [74, 68],
      lElbow: [112, 84],
      lHand: [112, 100],
      rElbow: [118, 84],
      rHand: [118, 100],
      lKnee: [70, 86],
      lFoot: [52, 100],
      rKnee: [76, 86],
      rFoot: [56, 100],
      arrow: [126, 72, 152, 62],
      arrow2: [52, 82, 26, 66],
    },
    {
      head: [124, 60],
      neck: [114, 66],
      hip: [74, 68],
      lElbow: [112, 84],
      lHand: [112, 100],
      rElbow: [136, 64],
      rHand: [156, 62],
      lKnee: [50, 68],
      lFoot: [26, 66],
      rKnee: [74, 86],
      rFoot: [56, 100],
    },
  ],
  wall_sit: [
    {
      head: [58, 36],
      neck: [58, 48],
      hip: [58, 76],
      lElbow: [68, 62],
      lHand: [78, 72],
      rElbow: [68, 64],
      rHand: [80, 74],
      lKnee: [90, 76],
      lFoot: [90, 100],
      rKnee: [94, 78],
      rFoot: [94, 100],
      wallX: 48,
      arrow: [108, 62, 108, 82],
    },
    {
      head: [58, 36],
      neck: [58, 48],
      hip: [58, 76],
      lElbow: [68, 62],
      lHand: [78, 72],
      rElbow: [68, 64],
      rHand: [80, 74],
      lKnee: [90, 76],
      lFoot: [90, 100],
      rKnee: [94, 78],
      rFoot: [94, 100],
      wallX: 48,
      arrow: [90, 68, 66, 68],
    },
  ],
  calf_raise: [
    {
      head: [90, 24],
      neck: [90, 36],
      hip: [90, 62],
      lElbow: [78, 48],
      lHand: [76, 62],
      rElbow: [102, 48],
      rHand: [104, 62],
      lKnee: [84, 82],
      lFoot: [84, 100],
      rKnee: [96, 82],
      rFoot: [96, 100],
      arrow: [118, 88, 118, 60],
    },
    {
      head: [90, 16],
      neck: [90, 28],
      hip: [90, 54],
      lElbow: [78, 40],
      lHand: [76, 54],
      rElbow: [102, 40],
      rHand: [104, 54],
      lKnee: [84, 76],
      lFoot: [86, 94],
      rKnee: [96, 76],
      rFoot: [98, 94],
      arrow: [118, 56, 118, 86],
    },
  ],
  cat_cow: [
    {
      head: [130, 56],
      neck: [116, 68],
      hip: [74, 66],
      lElbow: [114, 84],
      lHand: [114, 100],
      rElbow: [118, 84],
      rHand: [118, 100],
      lKnee: [70, 86],
      lFoot: [52, 100],
      rKnee: [74, 86],
      rFoot: [56, 100],
      arrow: [95, 76, 95, 50],
    },
    {
      head: [128, 74],
      neck: [114, 62],
      hip: [74, 64],
      lElbow: [114, 82],
      lHand: [114, 100],
      rElbow: [118, 82],
      rHand: [118, 100],
      lKnee: [70, 86],
      lFoot: [52, 100],
      rKnee: [74, 86],
      rFoot: [56, 100],
      arrow: [95, 48, 95, 74],
    },
  ],
  child_pose: [
    {
      head: [108, 86],
      neck: [96, 84],
      hip: [64, 88],
      lElbow: [120, 94],
      lHand: [142, 98],
      rElbow: [120, 96],
      rHand: [144, 99],
      lKnee: [76, 98],
      lFoot: [50, 100],
      rKnee: [78, 98],
      rFoot: [52, 100],
      arrow: [118, 76, 142, 76],
    },
    {
      head: [112, 90],
      neck: [98, 88],
      hip: [62, 90],
      lElbow: [124, 95],
      lHand: [148, 98],
      rElbow: [124, 97],
      rHand: [150, 99],
      lKnee: [76, 98],
      lFoot: [48, 100],
      rKnee: [78, 98],
      rFoot: [50, 100],
      arrow: [62, 76, 50, 86],
    },
  ],
  downward_dog: [
    {
      head: [104, 72],
      neck: [108, 66],
      hip: [82, 34],
      lElbow: [122, 82],
      lHand: [134, 100],
      rElbow: [120, 82],
      rHand: [132, 100],
      lKnee: [62, 68],
      lFoot: [46, 100],
      rKnee: [66, 68],
      rFoot: [50, 100],
      arrow: [82, 40, 82, 22],
    },
    {
      head: [102, 76],
      neck: [106, 68],
      hip: [80, 30],
      lElbow: [122, 82],
      lHand: [136, 100],
      rElbow: [120, 82],
      rHand: [134, 100],
      lKnee: [62, 66],
      lFoot: [44, 100],
      rKnee: [66, 66],
      rFoot: [48, 100],
      arrow: [46, 86, 46, 98],
    },
  ],
  cobra_stretch: [
    {
      head: [126, 68],
      neck: [118, 76],
      hip: [84, 96],
      lElbow: [118, 92],
      lHand: [126, 100],
      rElbow: [114, 92],
      rHand: [122, 100],
      lKnee: [62, 98],
      lFoot: [38, 100],
      rKnee: [64, 98],
      rFoot: [40, 100],
      arrow: [136, 76, 136, 48],
    },
    {
      head: [124, 52],
      neck: [118, 64],
      hip: [84, 96],
      lElbow: [122, 82],
      lHand: [124, 100],
      rElbow: [118, 82],
      rHand: [120, 100],
      lKnee: [62, 98],
      lFoot: [38, 100],
      rKnee: [64, 98],
      rFoot: [40, 100],
      arrow: [136, 48, 136, 74],
    },
  ],
  hamstring_stretch: [
    {
      head: [78, 46],
      neck: [78, 58],
      hip: [74, 92],
      lElbow: [88, 68],
      lHand: [96, 82],
      rElbow: [90, 70],
      rHand: [98, 84],
      lKnee: [104, 94],
      lFoot: [134, 96],
      rKnee: [86, 94],
      rFoot: [78, 100],
      arrow: [92, 62, 122, 78],
    },
    {
      head: [106, 62],
      neck: [98, 70],
      hip: [72, 92],
      lElbow: [116, 78],
      lHand: [130, 88],
      rElbow: [118, 80],
      rHand: [132, 90],
      lKnee: [104, 94],
      lFoot: [134, 96],
      rKnee: [86, 94],
      rFoot: [78, 100],
    },
  ],
  quad_stretch: [
    {
      head: [90, 22],
      neck: [90, 34],
      hip: [90, 62],
      lElbow: [74, 48],
      lHand: [66, 62],
      rElbow: [102, 50],
      rHand: [98, 68],
      lKnee: [86, 82],
      lFoot: [84, 100],
      rKnee: [96, 82],
      rFoot: [94, 72],
      arrow: [110, 84, 102, 64],
    },
    {
      head: [90, 22],
      neck: [90, 34],
      hip: [90, 62],
      lElbow: [70, 40],
      lHand: [56, 36],
      rElbow: [106, 52],
      rHand: [102, 72],
      lKnee: [86, 82],
      lFoot: [84, 100],
      rKnee: [98, 84],
      rFoot: [104, 68],
    },
  ],
  shoulder_stretch: [
    {
      head: [90, 22],
      neck: [90, 34],
      hip: [90, 62],
      lElbow: [78, 42],
      lHand: [114, 40],
      rElbow: [100, 50],
      rHand: [98, 38],
      lKnee: [84, 82],
      lFoot: [82, 100],
      rKnee: [96, 82],
      rFoot: [98, 100],
      arrow: [118, 36, 98, 36],
    },
    {
      head: [90, 22],
      neck: [90, 34],
      hip: [90, 62],
      lElbow: [80, 50],
      lHand: [82, 38],
      rElbow: [102, 42],
      rHand: [66, 40],
      lKnee: [84, 82],
      lFoot: [82, 100],
      rKnee: [96, 82],
      rFoot: [98, 100],
      arrow: [62, 36, 82, 36],
    },
  ],
  spinal_twist: [
    {
      head: [50, 88],
      neck: [62, 92],
      hip: [94, 92],
      lElbow: [56, 76],
      lHand: [36, 76],
      rElbow: [68, 76],
      rHand: [88, 76],
      lKnee: [106, 68],
      lFoot: [120, 84],
      rKnee: [110, 70],
      rFoot: [124, 86],
      arrow: [108, 60, 128, 78],
    },
    {
      head: [50, 88],
      neck: [62, 92],
      hip: [94, 90],
      lElbow: [56, 76],
      lHand: [34, 78],
      rElbow: [74, 80],
      rHand: [92, 82],
      lKnee: [116, 84],
      lFoot: [130, 96],
      rKnee: [118, 78],
      rFoot: [134, 92],
      arrow: [126, 82, 108, 64],
    },
  ],
  knee_hug: [
    {
      head: [46, 88],
      neck: [58, 92],
      hip: [92, 92],
      lElbow: [78, 82],
      lHand: [94, 72],
      rElbow: [80, 84],
      rHand: [96, 74],
      lKnee: [104, 68],
      lFoot: [122, 80],
      rKnee: [108, 70],
      rFoot: [126, 82],
      arrow: [106, 60, 82, 60],
    },
    {
      head: [48, 86],
      neck: [60, 92],
      hip: [92, 92],
      lElbow: [76, 78],
      lHand: [88, 64],
      rElbow: [78, 80],
      rHand: [90, 66],
      lKnee: [90, 64],
      lFoot: [108, 76],
      rKnee: [94, 66],
      rFoot: [112, 78],
    },
  ],
};

function renderStickFigure(pose: StickPose, opacity: number, highlightKey: string) {
  const {
    head,
    neck,
    hip,
    lElbow,
    lHand,
    rElbow,
    rHand,
    lKnee,
    lFoot,
    rKnee,
    rFoot,
    arrow,
    arrow2,
    wallX,
  } = pose;

  return (
    <g
      key={highlightKey}
      style={{
        opacity,
        transition: 'opacity 320ms ease-in-out',
      }}
    >
      {/* Optional vertical wall for Wall Sit */}
      {wallX !== undefined && (
        <line
          x1={wallX}
          y1={14}
          x2={wallX}
          y2={104}
          stroke="var(--text-muted)"
          strokeWidth="3"
          strokeLinecap="round"
          opacity="0.45"
        />
      )}

      {/* Motion guide arrows */}
      {arrow && (
        <g opacity="0.72">
          <line
            x1={arrow[0]}
            y1={arrow[1]}
            x2={arrow[2]}
            y2={arrow[3]}
            stroke="var(--accent)"
            strokeWidth="2"
            strokeDasharray="3 3"
            strokeLinecap="round"
          />
          <circle cx={arrow[2]} cy={arrow[3]} r="2.8" fill="var(--accent)" />
        </g>
      )}
      {arrow2 && (
        <g opacity="0.58">
          <line
            x1={arrow2[0]}
            y1={arrow2[1]}
            x2={arrow2[2]}
            y2={arrow2[3]}
            stroke="var(--accent)"
            strokeWidth="1.8"
            strokeDasharray="3 3"
            strokeLinecap="round"
          />
          <circle cx={arrow2[2]} cy={arrow2[3]} r="2.4" fill="var(--accent)" />
        </g>
      )}

      {/* Back limbs (slightly softer for depth perception) */}
      <polyline
        points={`${hip[0]},${hip[1]} ${lKnee[0]},${lKnee[1]} ${lFoot[0]},${lFoot[1]}`}
        fill="none"
        stroke="var(--text-secondary)"
        strokeWidth="5.5"
        strokeLinecap="round"
        strokeLinejoin="round"
        opacity="0.58"
      />
      <polyline
        points={`${neck[0]},${neck[1]} ${lElbow[0]},${lElbow[1]} ${lHand[0]},${lHand[1]}`}
        fill="none"
        stroke="var(--text-secondary)"
        strokeWidth="4.8"
        strokeLinecap="round"
        strokeLinejoin="round"
        opacity="0.58"
      />

      {/* Torso */}
      <line
        x1={neck[0]}
        y1={neck[1]}
        x2={hip[0]}
        y2={hip[1]}
        stroke="var(--text-primary)"
        strokeWidth="7.5"
        strokeLinecap="round"
      />

      {/* Front leg (accented slightly) */}
      <polyline
        points={`${hip[0]},${hip[1]} ${rKnee[0]},${rKnee[1]} ${rFoot[0]},${rFoot[1]}`}
        fill="none"
        stroke="var(--text-primary)"
        strokeWidth="6"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <circle cx={rKnee[0]} cy={rKnee[1]} r="2.2" fill="var(--accent)" />

      {/* Front arm (accented so hand path stands out clearly) */}
      <polyline
        points={`${neck[0]},${neck[1]} ${rElbow[0]},${rElbow[1]} ${rHand[0]},${rHand[1]}`}
        fill="none"
        stroke="var(--accent)"
        strokeWidth="5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <circle cx={rHand[0]} cy={rHand[1]} r="3" fill="var(--accent)" />

      {/* Head */}
      <circle
        cx={head[0]}
        cy={head[1]}
        r="8.5"
        fill="var(--bg-surface)"
        stroke="var(--text-primary)"
        strokeWidth="3.5"
      />
    </g>
  );
}

interface ExerciseFigureProps {
  pose: ExercisePoseKey;
  playing?: boolean;
  size?: 'sm' | 'md' | 'lg';
  className?: string;
}

export const ExerciseFigure: React.FC<ExerciseFigureProps> = ({
  pose,
  playing = true,
  size = 'md',
  className = '',
}) => {
  const [frame, setFrame] = useState<0 | 1>(0);
  const pair = POSE_FRAMES[pose] || POSE_FRAMES.squat;

  useEffect(() => {
    setFrame(0);
    if (!playing) return;
    const id = window.setInterval(() => {
      setFrame((prev) => (prev === 0 ? 1 : 0));
    }, 1050);
    return () => window.clearInterval(id);
  }, [pose, playing]);

  const dimensions =
    size === 'sm'
      ? 'w-20 h-14'
      : size === 'lg'
      ? 'w-full max-w-[340px] h-[200px]'
      : 'w-full max-w-[230px] h-[140px]';

  return (
    <div
      className={`relative rounded-xl border flex flex-col items-center justify-center overflow-hidden ${dimensions} ${className}`}
      style={{
        backgroundColor: 'var(--bg-subtle)',
        borderColor: 'var(--border-hairline)',
      }}
    >
      <svg
        viewBox="0 0 180 112"
        className="w-full h-full"
        aria-label="Egzersiz hareket çizimi"
      >
        {/* Subtle studio grid */}
        <g stroke="var(--border-hairline)" strokeWidth="0.7" opacity="0.5">
          <line x1="20" y1="36" x2="160" y2="36" strokeDasharray="2 4" />
          <line x1="20" y1="68" x2="160" y2="68" strokeDasharray="2 4" />
        </g>

        {/* Ground / Exercise Mat */}
        <line
          x1="18"
          y1="103"
          x2="162"
          y2="103"
          stroke="var(--text-muted)"
          strokeWidth="2.5"
          strokeLinecap="round"
          opacity="0.45"
        />
        <line
          x1="32"
          y1="106"
          x2="148"
          y2="106"
          stroke="var(--accent)"
          strokeWidth="2"
          strokeLinecap="round"
          opacity="0.32"
        />

        {renderStickFigure(pair[0], frame === 0 ? 1 : 0.14, `${pose}-0`)}
        {renderStickFigure(pair[1], frame === 1 ? 1 : 0.14, `${pose}-1`)}
      </svg>

      {size !== 'sm' && (
        <div
          className="absolute bottom-1.5 right-2 flex items-center gap-1 text-[10px] font-semibold"
          style={{ color: 'var(--text-muted)' }}
        >
          <span
            className="w-1.5 h-1.5 rounded-full transition-colors"
            style={{
              backgroundColor: frame === 0 ? 'var(--accent)' : 'var(--border-strong)',
            }}
          />
          <span
            className="w-1.5 h-1.5 rounded-full transition-colors"
            style={{
              backgroundColor: frame === 1 ? 'var(--accent)' : 'var(--border-strong)',
            }}
          />
          <span className="ml-1 font-mono-num">
            {frame === 0 ? 'Başlangıç' : 'Hareket'}
          </span>
        </div>
      )}
    </div>
  );
};

interface WorkoutMoveListProps {
  moves: WorkoutMove[];
  rounds?: number;
  difficulty?: string;
  calories?: string;
  onOpenGuided: () => void;
}

export const WorkoutMoveList: React.FC<WorkoutMoveListProps> = ({
  moves,
  rounds = 1,
  difficulty,
  calories,
  onOpenGuided,
}) => {
  const [expandedIdx, setExpandedIdx] = useState<number>(0);
  const [doneMap, setDoneMap] = useState<Record<number, boolean>>({});
  const [animating, setAnimating] = useState(true);

  const doneCount = Object.values(doneMap).filter(Boolean).length;

  return (
    <div className="space-y-3" onClick={(e) => e.stopPropagation()}>
      {/* Compact workout summary bar */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2 text-[11px] font-semibold">
          {difficulty && (
            <span
              className="px-2 py-0.5 rounded-md border"
              style={{
                backgroundColor: 'var(--bg-subtle)',
                borderColor: 'var(--border-hairline)',
                color: 'var(--text-primary)',
              }}
            >
              {difficulty}
            </span>
          )}
          <span
            className="px-2 py-0.5 rounded-md border font-mono-num"
            style={{
              backgroundColor: 'var(--bg-subtle)',
              borderColor: 'var(--border-hairline)',
              color: 'var(--text-secondary)',
            }}
          >
            {moves.length} hareket · {rounds} tur
          </span>
          {calories && (
            <span
              className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md border font-mono-num"
              style={{
                backgroundColor: 'var(--bg-subtle)',
                borderColor: 'var(--border-hairline)',
                color: 'var(--accent)',
              }}
            >
              <Flame className="w-3 h-3" />
              {calories}
            </span>
          )}
        </div>

        <button
          type="button"
          onClick={onOpenGuided}
          className="h-8 px-3 rounded-lg text-[11px] font-semibold inline-flex items-center gap-1.5 cursor-pointer"
          style={{
            backgroundColor: 'var(--accent)',
            color: 'var(--accent-contrast)',
          }}
        >
          <Play className="w-3 h-3" />
          Çizimli Rehber ({doneCount}/{moves.length})
        </button>
      </div>

      {/* Expandable illustrated move rows */}
      <div className="space-y-2">
        {moves.map((move, idx) => {
          const isOpen = expandedIdx === idx;
          const isDone = Boolean(doneMap[idx]);

          return (
            <div
              key={`${move.name}-${idx}`}
              className="rounded-xl border transition-colors overflow-hidden"
              style={{
                backgroundColor: isOpen ? 'var(--bg-subtle)' : 'var(--bg-surface)',
                borderColor: isOpen ? 'var(--accent)' : 'var(--border-hairline)',
              }}
            >
              <div className="flex items-center gap-2.5 p-2">
                <button
                  type="button"
                  aria-label={`${move.name} hareketini tamamlandı işaretle`}
                  onClick={() =>
                    setDoneMap((prev) => ({ ...prev, [idx]: !prev[idx] }))
                  }
                  className="w-6 h-6 rounded-md border flex items-center justify-center shrink-0 cursor-pointer"
                  style={{
                    borderColor: isDone ? 'var(--success)' : 'var(--border-hairline)',
                    backgroundColor: isDone ? 'var(--success)' : 'transparent',
                    color: '#FFFFFF',
                  }}
                >
                  {isDone && <Check className="w-3.5 h-3.5" />}
                </button>

                <button
                  type="button"
                  onClick={() => setExpandedIdx(isOpen ? -1 : idx)}
                  className="flex-1 flex items-center gap-2.5 text-left min-w-0 cursor-pointer"
                >
                  <ExerciseFigure pose={move.pose} playing={isOpen && animating} size="sm" />
                  <div className="min-w-0 flex-1">
                    <p
                      className={`text-xs font-bold leading-tight truncate ${
                        isDone ? 'line-through opacity-60' : ''
                      }`}
                      style={{ color: 'var(--text-primary)' }}
                    >
                      {idx + 1}. {move.name}
                    </p>
                    <p
                      className="text-[11px] font-mono-num mt-0.5"
                      style={{ color: 'var(--accent)' }}
                    >
                      {move.repsOrTime}
                      {move.targetMuscle ? ` · ${move.targetMuscle}` : ''}
                    </p>
                  </div>
                </button>
              </div>

              {isOpen && (
                <div
                  className="px-3 pb-3 pt-1 border-t flex flex-col sm:flex-row items-center gap-3"
                  style={{ borderColor: 'var(--border-hairline)' }}
                >
                  <ExerciseFigure pose={move.pose} playing={animating} size="md" />
                  <div className="flex-1 space-y-2 text-left w-full">
                    <p className="text-xs leading-relaxed" style={{ color: 'var(--text-secondary)' }}>
                      {move.cue}
                    </p>
                    <div className="flex items-center justify-between gap-2 text-[11px]">
                      <span style={{ color: 'var(--text-muted)' }}>
                        Dinlenme: <strong className="font-mono-num">{move.restSeconds || 15} sn</strong>
                      </span>
                      <button
                        type="button"
                        onClick={() => setAnimating((a) => !a)}
                        className="font-semibold inline-flex items-center gap-1 cursor-pointer underline underline-offset-2"
                        style={{ color: 'var(--accent)' }}
                      >
                        {animating ? (
                          <>
                            <Pause className="w-3 h-3" /> Durdur
                          </>
                        ) : (
                          <>
                            <Play className="w-3 h-3" /> Oynat
                          </>
                        )}
                      </button>
                    </div>
                  </div>
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
};

interface WorkoutGuideModalProps {
  card: ActivityCard;
  moves: WorkoutMove[];
  onClose: () => void;
  onComplete: () => void;
  isCompleted: boolean;
}

export const WorkoutGuideModal: React.FC<WorkoutGuideModalProps> = ({
  card,
  moves,
  onClose,
  onComplete,
  isCompleted,
}) => {
  const totalRounds = card.workoutRounds || 1;
  const [roundIdx, setRoundIdx] = useState(0);
  const [moveIdx, setMoveIdx] = useState(0);
  const [phase, setPhase] = useState<'work' | 'rest'>('work');
  const [running, setRunning] = useState(false);

  const currentMove = moves[moveIdx] || moves[0];
  const initialSec =
    phase === 'work' ? currentMove.seconds : currentMove.restSeconds || 15;
  const [secondsLeft, setSecondsLeft] = useState(initialSec);

  useEffect(() => {
    setSecondsLeft(
      phase === 'work' ? currentMove.seconds : currentMove.restSeconds || 15
    );
  }, [moveIdx, roundIdx, phase, currentMove.seconds, currentMove.restSeconds]);

  useEffect(() => {
    if (!running) return;
    const t = window.setInterval(() => {
      setSecondsLeft((prev) => {
        if (prev <= 1) {
          if (phase === 'work' && (currentMove.restSeconds || 0) > 0) {
            setPhase('rest');
            return currentMove.restSeconds || 15;
          }
          // Advance to next move or next round
          if (moveIdx < moves.length - 1) {
            setPhase('work');
            setMoveIdx((m) => m + 1);
            return moves[moveIdx + 1].seconds;
          }
          if (roundIdx < totalRounds - 1) {
            setPhase('work');
            setRoundIdx((r) => r + 1);
            setMoveIdx(0);
            return moves[0].seconds;
          }
          setRunning(false);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(t);
  }, [running, phase, moveIdx, roundIdx, moves, totalRounds, currentMove.restSeconds]);

  const progressRatio = Math.max(
    0,
    Math.min(1, 1 - secondsLeft / Math.max(1, initialSec))
  );

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 backdrop-blur-sm"
      style={{ backgroundColor: 'rgba(10, 10, 14, 0.72)' }}
      role="dialog"
      aria-modal="true"
      aria-label={`${card.title} çizimli antrenman rehberi`}
      onClick={onClose}
    >
      <div
        className="w-full max-w-lg rounded-2xl border p-5 sm:p-6 shadow-2xl space-y-5 max-h-[92vh] overflow-y-auto bosluk-scroll"
        style={{
          backgroundColor: 'var(--bg-surface)',
          borderColor: 'var(--border-strong)',
        }}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <p className="text-xs font-semibold" style={{ color: 'var(--accent)' }}>
              Tur {roundIdx + 1}/{totalRounds} · Hareket {moveIdx + 1}/{moves.length}
            </p>
            <h2 className="font-display text-xl font-bold leading-snug mt-0.5">
              {card.title}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Kapat"
            className="w-9 h-9 rounded-xl border flex items-center justify-center cursor-pointer shrink-0"
            style={{
              backgroundColor: 'var(--bg-subtle)',
              borderColor: 'var(--border-hairline)',
              color: 'var(--text-primary)',
            }}
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Big Animated Stick-Figure Drawing */}
        <div className="flex flex-col items-center gap-3">
          <ExerciseFigure
            pose={currentMove.pose}
            playing={phase === 'work'}
            size="lg"
          />

          <div className="text-center space-y-1">
            <span
              className="inline-block text-[11px] font-bold uppercase tracking-wider px-2.5 py-0.5 rounded-full"
              style={{
                backgroundColor: phase === 'rest' ? 'var(--bg-subtle)' : 'var(--accent-soft)',
                color: phase === 'rest' ? 'var(--text-muted)' : 'var(--accent)',
              }}
            >
              {phase === 'rest' ? 'Dinlenme & Nefes' : currentMove.targetMuscle || 'Hareket'}
            </span>
            <h3 className="font-display text-2xl font-bold">
              {currentMove.name}
            </h3>
            <p className="text-xs font-mono-num font-semibold" style={{ color: 'var(--accent)' }}>
              {currentMove.repsOrTime}
            </p>
            <p className="text-sm leading-relaxed max-w-md mx-auto pt-1" style={{ color: 'var(--text-secondary)' }}>
              {phase === 'rest'
                ? 'Omuzlarını gevşet, burnundan derin nefes alıp ağızdan ver. Bir sonraki harekete hazırlan.'
                : currentMove.cue}
            </p>
          </div>
        </div>

        {/* Progress Bar + Timer */}
        <div
          className="rounded-xl border p-4 space-y-3"
          style={{
            backgroundColor: 'var(--bg-subtle)',
            borderColor: 'var(--border-hairline)',
          }}
        >
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Timer className="w-4 h-4" style={{ color: 'var(--accent)' }} />
              <span className="text-xs font-medium" style={{ color: 'var(--text-muted)' }}>
                {phase === 'rest' ? 'Kalan Dinlenme' : 'Kalan Süre'}
              </span>
            </div>
            <span className="font-mono-num text-2xl font-bold">
              00:{String(secondsLeft).padStart(2, '0')}
            </span>
          </div>
          <div
            className="h-2 rounded-full overflow-hidden"
            style={{ backgroundColor: 'var(--bg-surface)' }}
          >
            <div
              className="h-full transition-all duration-700"
              style={{
                width: `${Math.round(progressRatio * 100)}%`,
                backgroundColor: phase === 'rest' ? 'var(--text-muted)' : 'var(--accent)',
              }}
            />
          </div>
          <div className="flex items-center justify-between gap-2 pt-1">
            <button
              type="button"
              disabled={moveIdx === 0 && roundIdx === 0}
              onClick={() => {
                setPhase('work');
                if (moveIdx > 0) setMoveIdx((m) => m - 1);
                else if (roundIdx > 0) {
                  setRoundIdx((r) => r - 1);
                  setMoveIdx(moves.length - 1);
                }
              }}
              className="h-10 px-3 rounded-xl border text-xs font-semibold inline-flex items-center gap-1 cursor-pointer disabled:opacity-40"
              style={{
                backgroundColor: 'var(--bg-surface)',
                borderColor: 'var(--border-hairline)',
              }}
            >
              <ChevronLeft className="w-4 h-4" />
              Önceki
            </button>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setRunning((r) => !r)}
                className="h-10 px-5 rounded-xl text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
                style={{
                  backgroundColor: 'var(--accent)',
                  color: 'var(--accent-contrast)',
                }}
              >
                {running ? (
                  <>
                    <Pause className="w-4 h-4" /> Duraklat
                  </>
                ) : (
                  <>
                    <Play className="w-4 h-4" /> Başlat
                  </>
                )}
              </button>
              <button
                type="button"
                aria-label="Süreyi sıfırla"
                onClick={() => {
                  setRunning(false);
                  setSecondsLeft(initialSec);
                }}
                className="h-10 w-10 rounded-xl border inline-flex items-center justify-center cursor-pointer"
                style={{
                  backgroundColor: 'var(--bg-surface)',
                  borderColor: 'var(--border-hairline)',
                }}
              >
                <RotateCcw className="w-4 h-4" />
              </button>
            </div>

            <button
              type="button"
              onClick={() => {
                setPhase('work');
                if (moveIdx < moves.length - 1) setMoveIdx((m) => m + 1);
                else if (roundIdx < totalRounds - 1) {
                  setRoundIdx((r) => r + 1);
                  setMoveIdx(0);
                } else {
                  setRunning(false);
                }
              }}
              className="h-10 px-3 rounded-xl border text-xs font-semibold inline-flex items-center gap-1 cursor-pointer"
              style={{
                backgroundColor: 'var(--bg-surface)',
                borderColor: 'var(--border-hairline)',
              }}
            >
              Sonraki
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Footer action */}
        <div className="flex items-center justify-between gap-3 pt-1">
          <button
            type="button"
            onClick={onClose}
            className="text-xs font-semibold underline underline-offset-4 cursor-pointer"
            style={{ color: 'var(--text-muted)' }}
          >
            Karta Dön
          </button>
          <button
            type="button"
            disabled={isCompleted}
            onClick={() => {
              onComplete();
              onClose();
            }}
            className="h-10 px-4 rounded-xl text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
            style={{
              backgroundColor: isCompleted ? 'var(--bg-subtle)' : 'var(--success)',
              color: isCompleted ? 'var(--success)' : '#FFFFFF',
            }}
          >
            <Check className="w-4 h-4" />
            {isCompleted ? 'Tamamlandı' : 'Antrenmanı Tamamla (+25 XP)'}
          </button>
        </div>
      </div>
    </div>
  );
};
