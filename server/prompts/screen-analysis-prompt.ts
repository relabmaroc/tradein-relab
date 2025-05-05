/**
 * Structure attendue pour le résultat d'analyse d'écran
 */
export interface ScreenAnalysisPromptResponse {
  analysis_target: string;
  screen_condition_grade: string; // "A+", "A", "B", "C", "D"
  screen_cracks_present: boolean;
  screen_crack_description: string;
  prominent_scratch_count: number;
  minor_scratch_count: number;
  total_distinct_scratch_count: number;
  prominent_scratch_details: Array<{
    location: string;
    description: string;
  }>;
  minor_scratch_locations: string[];
  dirt_smudges_observed: string;
  uncertain_marks_observed: string;
  assessment_notes: string;
}

// Placeholder pour le prompt (supprimé comme demandé)
export const SCREEN_ANALYSIS_PROMPT = '';