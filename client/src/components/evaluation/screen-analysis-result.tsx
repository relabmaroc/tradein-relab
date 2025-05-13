import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Check, X, AlertTriangle, Shield, Cpu, Cog, CircleAlert } from "lucide-react";
import { Progress } from "@/components/ui/progress";
import GradeDisplay from "./grade-display";

interface AnalysisResult {
  partType?: string;
  overall_grade?: string;
  grade?: string;
  grade_justification?: string;
  details?: string;
  screen_scratch_count?: number;
  microScratches?: number;
  normalScratches?: number;
  scratches_visible_from_20cm?: boolean;
  screen_cracks_present?: boolean;
  isCracked?: boolean;
  defects?: string[];
  [key: string]: any; // Pour d'autres propriétés possibles
}

interface ScreenAnalysisResultProps {
  result: AnalysisResult | undefined;
  isLoading?: boolean;
}

export default function ScreenAnalysisResult({ result, isLoading = false }: ScreenAnalysisResultProps) {
  if (isLoading) {
    return (
      <Card className="w-full border-blue-200 bg-blue-50">
        <CardHeader className="pb-2">
          <CardTitle className="text-lg text-blue-700 flex items-center">
            <Cog className="h-5 w-5 mr-2 animate-spin" />
            Analyse en cours...
          </CardTitle>
        </CardHeader>
        <CardContent>
          <Progress value={65} className="h-2 mb-4" />
          <p className="text-sm text-blue-600">
            L'IA analyse actuellement l'écran de l'appareil. Veuillez patienter...
          </p>
        </CardContent>
      </Card>
    );
  }

  if (!result) {
    return (
      <Card className="w-full border-amber-200 bg-amber-50">
        <CardHeader className="pb-2">
          <CardTitle className="text-lg text-amber-700 flex items-center">
            <AlertTriangle className="h-5 w-5 mr-2" />
            Aucun résultat d'analyse
          </CardTitle>
        </CardHeader>
        <CardContent>
          <p className="text-sm text-amber-600">
            Aucune analyse n'a été effectuée pour cette image. Veuillez réessayer l'analyse.
          </p>
        </CardContent>
      </Card>
    );
  }

  // Récupérer des valeurs depuis le résultat
  const grade = result.overall_grade || result.grade || "?";
  const justification = result.grade_justification || result.details || "";
  const microScratches = result.microScratches || result.screen_scratch_count || 0;
  const normalScratches = result.normalScratches || 0;
  const hasVisibleScratches = result.scratches_visible_from_20cm || false;
  const isCracked = result.isCracked || result.screen_cracks_present || false;
  const defects = result.defects || [];

  // Déterminer l'état global de l'écran
  const getScreenState = () => {
    if (isCracked) {
      return {
        icon: <CircleAlert className="h-5 w-5 text-red-600" />,
        text: "Fissuré ou cassé",
        color: "text-red-600"
      };
    }

    if (normalScratches > 5 || hasVisibleScratches) {
      return {
        icon: <AlertTriangle className="h-5 w-5 text-amber-600" />,
        text: "Rayures visibles",
        color: "text-amber-600"
      };
    }

    if (microScratches > 10) {
      return {
        icon: <AlertTriangle className="h-5 w-5 text-amber-600" />,
        text: "Micro-rayures nombreuses",
        color: "text-amber-600"
      };
    }

    if (microScratches > 0) {
      return {
        icon: <Shield className="h-5 w-5 text-blue-600" />,
        text: "Quelques micro-rayures",
        color: "text-blue-600"
      };
    }

    return {
      icon: <Check className="h-5 w-5 text-green-600" />,
      text: "Parfait état",
      color: "text-green-600"
    };
  };

  const screenState = getScreenState();

  return (
    <div className="flex flex-col items-center justify-center w-full">
      <GradeDisplay 
        grade={grade} 
        size="large" 
        showLabel={true}
      />
    </div>
  );
}