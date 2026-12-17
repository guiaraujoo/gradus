/** Categorias de exercício (mesmos valores do check no banco). */
export const EXERCISE_CATEGORIES = [
  { value: "livre", label: "Peso livre" },
  { value: "maquina", label: "Máquina" },
  { value: "cabo", label: "Cabo / polia" },
  { value: "peso_corporal", label: "Peso corporal" },
  { value: "outro", label: "Outro" },
] as const;

export type ExerciseCategory = (typeof EXERCISE_CATEGORIES)[number]["value"];

export const CATEGORY_VALUES = EXERCISE_CATEGORIES.map((category) => category.value) as [
  ExerciseCategory,
  ...ExerciseCategory[],
];

export function categoryLabel(value: string) {
  return EXERCISE_CATEGORIES.find((category) => category.value === value)?.label ?? value;
}
