/** Ready-made weekly plans. Day 0 is Sunday. Days left out become rest days. */
type Exercise = [name: string, muscle: string, sets: number, minReps: number, maxReps: number];
export type Program = {
  id: string;
  name: string;
  level: string;
  text: string;
  days: Record<number, { split: string; exercises: Exercise[] }>;
};

const FULL_A: Exercise[] = [
  ["Squat", "Quads", 3, 5, 8],
  ["Barbell Bench Press", "Chest", 3, 6, 10],
  ["Barbell Row", "Back", 3, 8, 12],
  ["Lateral Raise", "Shoulders", 2, 12, 15],
  ["Plank (seconds)", "Core", 3, 30, 60],
];
const FULL_B: Exercise[] = [
  ["Romanian Deadlift", "Hamstrings", 3, 6, 10],
  ["Overhead Press", "Shoulders", 3, 6, 10],
  ["Wide-Grip Lat Pulldown", "Back", 3, 8, 12],
  ["Leg Press", "Quads", 3, 10, 15],
  ["Dumbbell Curl", "Biceps", 2, 10, 15],
];
const FULL_C: Exercise[] = [
  ["Leg Press", "Quads", 3, 8, 12],
  ["Incline Dumbbell Press", "Chest", 3, 8, 12],
  ["Seated Cable Row", "Back", 3, 8, 12],
  ["Lying Leg Curl", "Hamstrings", 3, 10, 15],
  ["Tricep Pushdown", "Triceps", 2, 10, 15],
];
const PUSH: Exercise[] = [
  ["Barbell Bench Press", "Chest", 4, 6, 10],
  ["Overhead Press", "Shoulders", 3, 6, 10],
  ["Incline Dumbbell Press", "Chest", 3, 8, 12],
  ["Lateral Raise", "Shoulders", 3, 12, 20],
  ["Tricep Pushdown", "Triceps", 3, 10, 15],
];
const PULL: Exercise[] = [
  ["Barbell Row", "Back", 4, 6, 10],
  ["Wide-Grip Lat Pulldown", "Back", 3, 8, 12],
  ["Seated Cable Row", "Back", 3, 10, 15],
  ["Face Pull", "Shoulders", 3, 12, 20],
  ["Dumbbell Curl", "Biceps", 3, 8, 12],
];
const LEGS: Exercise[] = [
  ["Squat", "Quads", 4, 5, 8],
  ["Romanian Deadlift", "Hamstrings", 3, 8, 12],
  ["Leg Press", "Quads", 3, 10, 15],
  ["Lying Leg Curl", "Hamstrings", 3, 10, 15],
  ["Calf Raise", "Calves", 4, 10, 15],
];
const UPPER: Exercise[] = [
  ["Barbell Bench Press", "Chest", 3, 6, 10],
  ["Barbell Row", "Back", 3, 6, 10],
  ["Overhead Press", "Shoulders", 3, 8, 12],
  ["Wide-Grip Lat Pulldown", "Back", 3, 8, 12],
  ["Dumbbell Curl", "Biceps", 2, 10, 15],
  ["Tricep Pushdown", "Triceps", 2, 10, 15],
];
const LOWER: Exercise[] = [
  ["Squat", "Quads", 3, 5, 8],
  ["Romanian Deadlift", "Hamstrings", 3, 8, 12],
  ["Leg Extension", "Quads", 3, 10, 15],
  ["Lying Leg Curl", "Hamstrings", 3, 10, 15],
  ["Calf Raise", "Calves", 3, 10, 15],
];
const HOME: Exercise[] = [
  ["Push-up", "Chest", 3, 8, 20],
  ["Bodyweight Squat", "Quads", 3, 12, 25],
  ["Reverse Lunge", "Quads", 3, 8, 15],
  ["Glute Bridge", "Glutes", 3, 12, 20],
  ["Plank (seconds)", "Core", 3, 20, 60],
];

export const PROGRAMS: Program[] = [
  {
    id: "full-body",
    name: "Full body",
    level: "3 days · good for beginners",
    text: "Every muscle, three times a week.",
    days: { 0: { split: "Full Body", exercises: FULL_A }, 2: { split: "Full Body", exercises: FULL_B }, 4: { split: "Full Body", exercises: FULL_C } },
  },
  {
    id: "upper-lower",
    name: "Upper and lower",
    level: "4 days · some experience",
    text: "Upper body and legs, twice each.",
    days: {
      0: { split: "Upper", exercises: UPPER }, 1: { split: "Lower", exercises: LOWER },
      3: { split: "Upper", exercises: UPPER }, 4: { split: "Lower", exercises: LOWER },
    },
  },
  {
    id: "push-pull-legs",
    name: "Push, pull, legs",
    level: "6 days · experienced",
    text: "More work for each muscle, one rest day.",
    days: {
      0: { split: "Push", exercises: PUSH }, 1: { split: "Pull", exercises: PULL }, 2: { split: "Legs", exercises: LEGS },
      3: { split: "Push", exercises: PUSH }, 4: { split: "Pull", exercises: PULL }, 5: { split: "Legs", exercises: LEGS },
    },
  },
  {
    id: "home",
    name: "At home",
    level: "3 days · no equipment",
    text: "Bodyweight only. Use 0 kg when you log.",
    days: { 0: { split: "Full Body", exercises: HOME }, 2: { split: "Full Body", exercises: HOME }, 4: { split: "Full Body", exercises: HOME } },
  },
];
