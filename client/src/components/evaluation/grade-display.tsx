import { cn } from "@/lib/utils";

interface GradeDisplayProps {
  grade: string;
  size?: 'small' | 'medium' | 'large';
  showLabel?: boolean;
  className?: string;
}

export default function GradeDisplay({ 
  grade, 
  size = 'medium', 
  showLabel = false,
  className
}: GradeDisplayProps) {
  // Map de tailles
  const sizeMap = {
    small: {
      container: "h-8 w-8",
      grade: "text-xl",
      label: "text-xs"
    },
    medium: {
      container: "h-12 w-12",
      grade: "text-2xl",
      label: "text-sm"
    },
    large: {
      container: "h-16 w-16",
      grade: "text-3xl",
      label: "text-base"
    }
  };
  
  // Couleurs selon le grade
  const getGradeColor = (grade: string) => {
    switch(grade) {
      case 'A+':
      case 'A':
        return 'bg-green-500';
      case 'B+':
      case 'B':
        return 'bg-blue-500';
      case 'C+':
      case 'C':
        return 'bg-amber-500';
      case 'D':
        return 'bg-orange-500';
      case 'E':
        return 'bg-red-500';
      default:
        return 'bg-gray-400';
    }
  };
  
  // Labels selon le grade
  const getGradeLabel = (grade: string) => {
    switch(grade) {
      case 'A+':
        return 'Parfait';
      case 'A':
        return 'Excellent';
      case 'B+':
      case 'B':
        return 'Bon';
      case 'C+':
      case 'C':
        return 'Moyen';
      case 'D':
        return 'Mauvais';
      case 'E':
        return 'Critique';
      default:
        return 'Inconnu';
    }
  };
  
  return (
    <div className={cn("flex flex-col items-center", className)}>
      <div className={cn(
        sizeMap[size].container, 
        "rounded-full flex items-center justify-center text-white", 
        getGradeColor(grade)
      )}>
        <span className={cn("font-bold", sizeMap[size].grade)}>
          {grade}
        </span>
      </div>
      
      {showLabel && (
        <span className={cn("mt-1 font-medium", sizeMap[size].label)}>
          {getGradeLabel(grade)}
        </span>
      )}
    </div>
  );
}