import "server-only";
import { requireAdmin } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import type { MuscleGroup } from "./workouts";

/*
 * Consultas da área administrativa (F14).
 * Toda função chama requireAdmin(): quem não for admin é redirecionado.
 * O RLS do banco também impede alterações por quem não é admin.
 */

export type AdminExercise = {
  id: string;
  name: string;
  description: string | null;
  category: string;
  muscleGroupId: number | null;
  muscleGroup: string | null;
  machineId: string | null;
  machine: string | null;
  /** Foto do exercício no Storage (null = sem foto). */
  imagePath: string | null;
  /** Foto da máquina, usada quando o exercício não tem foto própria. */
  machineImagePath: string | null;
  archived: boolean;
};

export type AdminMachine = {
  id: string;
  name: string;
  description: string | null;
  imagePath: string | null;
  exerciseCount: number;
};

export async function getAdminExercises(): Promise<AdminExercise[]> {
  await requireAdmin();
  const supabase = await createClient();

  const { data, error } = await supabase
    .from("exercises")
    .select(
      "id, name, description, category, muscle_group_id, machine_id, image_path, archived_at, muscle_group:muscle_groups(name), machine:machines(name, image_path)",
    )
    .is("owner_id", null)
    .order("name");

  if (error) throw new Error(`Erro ao carregar exercícios: ${error.message}`);

  return (data ?? []).map((row) => ({
    id: row.id,
    name: row.name,
    description: row.description,
    category: row.category,
    muscleGroupId: row.muscle_group_id,
    muscleGroup: row.muscle_group?.name ?? null,
    machineId: row.machine_id,
    machine: row.machine?.name ?? null,
    imagePath: row.image_path,
    machineImagePath: row.machine?.image_path ?? null,
    archived: row.archived_at !== null,
  }));
}

export async function getAdminExercise(id: string): Promise<AdminExercise | null> {
  const exercises = await getAdminExercises();
  return exercises.find((exercise) => exercise.id === id) ?? null;
}

export async function getAdminMachines(): Promise<AdminMachine[]> {
  await requireAdmin();
  const supabase = await createClient();

  const { data, error } = await supabase
    .from("machines")
    .select("id, name, description, image_path, exercises(count)")
    .order("name");

  if (error) throw new Error(`Erro ao carregar máquinas: ${error.message}`);

  return (data ?? []).map((row) => ({
    id: row.id,
    name: row.name,
    description: row.description,
    imagePath: row.image_path,
    exerciseCount: (row.exercises as unknown as { count: number }[])[0]?.count ?? 0,
  }));
}

export async function getAdminMachine(id: string): Promise<AdminMachine | null> {
  const machines = await getAdminMachines();
  return machines.find((machine) => machine.id === id) ?? null;
}

export async function getMuscleGroups(): Promise<MuscleGroup[]> {
  await requireAdmin();
  const supabase = await createClient();
  const { data, error } = await supabase.from("muscle_groups").select("id, name").order("id");
  if (error) throw new Error(`Erro ao carregar grupos musculares: ${error.message}`);
  return data ?? [];
}
