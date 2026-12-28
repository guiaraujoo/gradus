// Tipos do banco no formato gerado pelo Supabase.
// Para regenerar a partir do projeto real (depois de alterar o banco):
//   npx supabase gen types typescript --project-id SEU_PROJECT_REF > src/types/database.ts

export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[];

export type Database = {
  public: {
    Tables: {
      profiles: {
        Row: {
          id: string;
          name: string;
          role: string;
          weight_unit: string;
          weigh_in_weekday: number | null;
          weight_goal_kg: number | null;
          weight_goal_date: string | null;
          weekly_goal_days: number | null;
          weigh_in_weekdays: number[];
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id: string;
          name?: string;
          role?: string;
          weight_unit?: string;
          weigh_in_weekday?: number | null;
          weight_goal_kg?: number | null;
          weight_goal_date?: string | null;
          weekly_goal_days?: number | null;
          weigh_in_weekdays?: number[];
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          name?: string;
          role?: string;
          weight_unit?: string;
          weigh_in_weekday?: number | null;
          weight_goal_kg?: number | null;
          weight_goal_date?: string | null;
          weekly_goal_days?: number | null;
          weigh_in_weekdays?: number[];
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [];
      };
      muscle_groups: {
        Row: {
          id: number;
          name: string;
        };
        Insert: {
          name: string;
        };
        Update: {
          name?: string;
        };
        Relationships: [];
      };
      machines: {
        Row: {
          id: string;
          name: string;
          image_path: string | null;
          description: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          name: string;
          image_path?: string | null;
          description?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          name?: string;
          image_path?: string | null;
          description?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [];
      };
      exercises: {
        Row: {
          id: string;
          name: string;
          image_path: string | null;
          description: string | null;
          category: string;
          muscle_group_id: number | null;
          machine_id: string | null;
          owner_id: string | null;
          archived_at: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          name: string;
          image_path?: string | null;
          description?: string | null;
          category?: string;
          muscle_group_id?: number | null;
          machine_id?: string | null;
          owner_id?: string | null;
          archived_at?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          name?: string;
          image_path?: string | null;
          description?: string | null;
          category?: string;
          muscle_group_id?: number | null;
          machine_id?: string | null;
          owner_id?: string | null;
          archived_at?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "exercises_muscle_group_id_fkey";
            columns: ["muscle_group_id"];
            isOneToOne: false;
            referencedRelation: "muscle_groups";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "exercises_machine_id_fkey";
            columns: ["machine_id"];
            isOneToOne: false;
            referencedRelation: "machines";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "exercises_owner_id_fkey";
            columns: ["owner_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      workouts: {
        Row: {
          id: string;
          user_id: string;
          name: string;
          description: string | null;
          position: number;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          user_id?: string;
          name: string;
          description?: string | null;
          position?: number;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          user_id?: string;
          name?: string;
          description?: string | null;
          position?: number;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "workouts_user_id_fkey";
            columns: ["user_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      workout_exercises: {
        Row: {
          id: string;
          workout_id: string;
          exercise_id: string;
          position: number;
          target_sets: number | null;
          target_reps: string | null;
          notes: string | null;
        };
        Insert: {
          id?: string;
          workout_id: string;
          exercise_id: string;
          position?: number;
          target_sets?: number | null;
          target_reps?: string | null;
          notes?: string | null;
        };
        Update: {
          id?: string;
          workout_id?: string;
          exercise_id?: string;
          position?: number;
          target_sets?: number | null;
          target_reps?: string | null;
          notes?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: "workout_exercises_workout_id_fkey";
            columns: ["workout_id"];
            isOneToOne: false;
            referencedRelation: "workouts";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "workout_exercises_exercise_id_fkey";
            columns: ["exercise_id"];
            isOneToOne: false;
            referencedRelation: "exercises";
            referencedColumns: ["id"];
          },
        ];
      };
      workout_sessions: {
        Row: {
          id: string;
          user_id: string;
          workout_id: string | null;
          workout_name: string;
          skipped_exercise_ids: string[];
          status: string;
          started_at: string;
          finished_at: string | null;
          notes: string | null;
        };
        Insert: {
          id?: string;
          user_id?: string;
          workout_id?: string | null;
          workout_name: string;
          skipped_exercise_ids?: string[];
          status?: string;
          started_at?: string;
          finished_at?: string | null;
          notes?: string | null;
        };
        Update: {
          id?: string;
          user_id?: string;
          workout_id?: string | null;
          workout_name?: string;
          skipped_exercise_ids?: string[];
          status?: string;
          started_at?: string;
          finished_at?: string | null;
          notes?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: "workout_sessions_user_id_fkey";
            columns: ["user_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "workout_sessions_workout_id_fkey";
            columns: ["workout_id"];
            isOneToOne: false;
            referencedRelation: "workouts";
            referencedColumns: ["id"];
          },
        ];
      };
      session_sets: {
        Row: {
          id: string;
          session_id: string;
          user_id: string;
          exercise_id: string;
          set_number: number;
          reps: number;
          weight_kg: number;
          notes: string | null;
          reps_in_reserve: number | null;
          created_at: string;
        };
        Insert: {
          id?: string;
          session_id: string;
          user_id?: string;
          exercise_id: string;
          set_number: number;
          reps: number;
          weight_kg?: number;
          notes?: string | null;
          reps_in_reserve?: number | null;
          created_at?: string;
        };
        Update: {
          id?: string;
          session_id?: string;
          user_id?: string;
          exercise_id?: string;
          set_number?: number;
          reps?: number;
          weight_kg?: number;
          notes?: string | null;
          reps_in_reserve?: number | null;
          created_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "session_sets_session_id_fkey";
            columns: ["session_id"];
            isOneToOne: false;
            referencedRelation: "workout_sessions";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "session_sets_user_id_fkey";
            columns: ["user_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "session_sets_exercise_id_fkey";
            columns: ["exercise_id"];
            isOneToOne: false;
            referencedRelation: "exercises";
            referencedColumns: ["id"];
          },
        ];
      };
      cardio_sessions: {
        Row: {
          id: string;
          user_id: string;
          modality: string;
          performed_at: string;
          duration_minutes: number;
          distance_km: number | null;
          notes: string | null;
          created_at: string;
        };
        Insert: {
          id?: string;
          user_id?: string;
          modality: string;
          performed_at?: string;
          duration_minutes: number;
          distance_km?: number | null;
          notes?: string | null;
          created_at?: string;
        };
        Update: {
          id?: string;
          user_id?: string;
          modality?: string;
          performed_at?: string;
          duration_minutes?: number;
          distance_km?: number | null;
          notes?: string | null;
          created_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "cardio_sessions_user_id_fkey";
            columns: ["user_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      cardio_intervals: {
        Row: {
          id: string;
          cardio_session_id: string;
          position: number;
          duration_minutes: number | null;
          speed_kmh: number | null;
          incline_percent: number | null;
          intensity: number | null;
        };
        Insert: {
          id?: string;
          cardio_session_id: string;
          position?: number;
          duration_minutes?: number | null;
          speed_kmh?: number | null;
          incline_percent?: number | null;
          intensity?: number | null;
        };
        Update: {
          id?: string;
          cardio_session_id?: string;
          position?: number;
          duration_minutes?: number | null;
          speed_kmh?: number | null;
          incline_percent?: number | null;
          intensity?: number | null;
        };
        Relationships: [
          {
            foreignKeyName: "cardio_intervals_cardio_session_id_fkey";
            columns: ["cardio_session_id"];
            isOneToOne: false;
            referencedRelation: "cardio_sessions";
            referencedColumns: ["id"];
          },
        ];
      };
      body_weights: {
        Row: {
          id: string;
          user_id: string;
          measured_on: string;
          weight_kg: number;
          notes: string | null;
          created_at: string;
        };
        Insert: {
          id?: string;
          user_id?: string;
          measured_on?: string;
          weight_kg: number;
          notes?: string | null;
          created_at?: string;
        };
        Update: {
          id?: string;
          user_id?: string;
          measured_on?: string;
          weight_kg?: number;
          notes?: string | null;
          created_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "body_weights_user_id_fkey";
            columns: ["user_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
    };
    Views: {
      last_exercise_performance: {
        Row: {
          user_id: string | null;
          exercise_id: string | null;
          session_id: string | null;
          performed_at: string | null;
        };
        Relationships: [];
      };
      session_summaries: {
        Row: {
          id: string;
          user_id: string;
          workout_id: string | null;
          workout_name: string;
          status: string;
          started_at: string;
          finished_at: string | null;
          exercise_count: number;
          set_count: number;
          volume_kg: number;
        };
        Relationships: [];
      };
      exercise_session_stats: {
        Row: {
          user_id: string;
          exercise_id: string;
          session_id: string;
          workout_name: string;
          started_at: string;
          set_count: number;
          total_reps: number;
          top_weight_kg: number;
          volume_kg: number;
          estimated_1rm_kg: number | null;
          recency: number;
        };
        Relationships: [];
      };
      exercise_history: {
        Row: {
          user_id: string;
          exercise_id: string;
          exercise_name: string;
          muscle_group: string | null;
          session_count: number;
          set_count: number;
          best_weight_kg: number;
          last_performed_at: string;
        };
        Relationships: [];
      };
    };
    Functions: {
      is_admin: { Args: Record<PropertyKey, never>; Returns: boolean };
    };
    Enums: { [_ in never]: never };
    CompositeTypes: { [_ in never]: never };
  };
};

type PublicSchema = Database["public"];

export type Tables<T extends keyof PublicSchema["Tables"]> = PublicSchema["Tables"][T]["Row"];
export type TablesInsert<T extends keyof PublicSchema["Tables"]> = PublicSchema["Tables"][T]["Insert"];
export type TablesUpdate<T extends keyof PublicSchema["Tables"]> = PublicSchema["Tables"][T]["Update"];
