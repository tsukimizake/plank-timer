type Step = {
  message: string;
  seconds: number;
  cues: readonly number[];
};

type Workout = {
  label: string;
  rounds: number;
  steps: readonly Step[];
};

export const WORKOUTS = {
  plank: {
    label: 'プランク',
    rounds: 1,
    steps: [
      { message: 'ダイアゴナルプランク', seconds: 30, cues: [20, 10] },
      { message: '交代', seconds: 30, cues: [20, 10] },
      { message: 'サイドプランク', seconds: 30, cues: [20, 10] },
      { message: '交代', seconds: 30, cues: [20, 10] },
      { message: 'バックプランク', seconds: 30, cues: [20, 10] },
    ],
  },
  pushup: {
    label: '腕立て',
    rounds: 1,
    steps: [
      { message: 'うでたて', seconds: 10, cues: [9, 8, 7, 6, 5, 4, 3, 2, 1] },
      { message: 'レスト', seconds: 30, cues: [] },
    ],
  },
  kettlebell_swing: {
    label: 'ケトルベルスイング',
    rounds: 6,
    steps: [
      { message: 'ケトルベルスイング', seconds: 30, cues: [] },
      { message: 'レスト', seconds: 30, cues: [] },
    ],
  },
} satisfies Record<string, Workout>;

export type WorkoutName = keyof typeof WORKOUTS;
export const preparationSeconds = 5;

export function isWorkoutName(name: string): name is WorkoutName {
  return Object.hasOwn(WORKOUTS, name);
}

export function workoutList() {
  return Object.entries(WORKOUTS).map(([name, workout]) => ({
    name,
    label: workout.label,
  }));
}
