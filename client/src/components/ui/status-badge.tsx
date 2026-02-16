import React from 'react';
import { Badge } from '@/components/ui/badge';
import { cn } from '@/lib/utils';
import { 
  Clock, 
  CheckCircle, 
  XCircle, 
  AlertTriangle, 
  Settings, 
  Pause,
  Play,
  FileText,
  Truck,
  Package,
  LucideIcon
} from 'lucide-react';

export type StatusType = 
  | 'pending' 
  | 'approved' 
  | 'rejected' 
  | 'in_progress' 
  | 'completed' 
  | 'cancelled' 
  | 'needs_review'
  | 'draft'
  | 'processing'
  | 'shipped'
  | 'delivered'
  | 'repair_in_progress'
  | 'repair_completed'
  | 'signed'
  | 'evaluated'
  | 'validated'
  | 'revision'
  | 'declined';

interface StatusConfig {
  label: string;
  icon: LucideIcon;
  variant: 'default' | 'secondary' | 'destructive' | 'outline';
  className: string;
}

const statusConfig: Record<StatusType, StatusConfig> = {
  pending: {
    label: 'En attente',
    icon: Clock,
    variant: 'secondary',
    className: 'bg-yellow-100 text-yellow-800 border-yellow-200 hover:bg-yellow-200 dark:bg-yellow-900/20 dark:text-yellow-400 dark:border-yellow-900/20'
  },
  approved: {
    label: 'Approuvé',
    icon: CheckCircle,
    variant: 'default',
    className: 'bg-emerald-100 text-emerald-800 border-emerald-200 hover:bg-emerald-200 dark:bg-emerald-900/20 dark:text-emerald-400 dark:border-emerald-900/20'
  },
  rejected: {
    label: 'Rejeté',
    icon: XCircle,
    variant: 'destructive',
    className: 'bg-red-100 text-red-800 border-red-200 hover:bg-red-200 dark:bg-red-900/20 dark:text-red-400 dark:border-red-900/20'
  },
  in_progress: {
    label: 'En cours',
    icon: Settings,
    variant: 'default',
    className: 'bg-blue-100 text-blue-800 border-blue-200 hover:bg-blue-200 dark:bg-blue-900/20 dark:text-blue-400 dark:border-blue-900/20'
  },
  completed: {
    label: 'Terminé',
    icon: CheckCircle,
    variant: 'default',
    className: 'bg-emerald-100 text-emerald-800 border-emerald-200 hover:bg-emerald-200 dark:bg-emerald-900/20 dark:text-emerald-400 dark:border-emerald-900/20'
  },
  cancelled: {
    label: 'Annulé',
    icon: XCircle,
    variant: 'outline',
    className: 'bg-gray-100 text-gray-800 border-gray-200 hover:bg-gray-200 dark:bg-gray-900/20 dark:text-gray-400 dark:border-gray-900/20'
  },
  needs_review: {
    label: 'À réviser',
    icon: AlertTriangle,
    variant: 'secondary',
    className: 'bg-orange-100 text-orange-800 border-orange-200 hover:bg-orange-200 dark:bg-orange-900/20 dark:text-orange-400 dark:border-orange-900/20'
  },
  draft: {
    label: 'Brouillon',
    icon: FileText,
    variant: 'outline',
    className: 'bg-gray-100 text-gray-600 border-gray-300 hover:bg-gray-200 dark:bg-gray-900/20 dark:text-gray-400 dark:border-gray-900/20'
  },
  processing: {
    label: 'Traitement',
    icon: Settings,
    variant: 'default',
    className: 'bg-purple-100 text-purple-800 border-purple-200 hover:bg-purple-200 dark:bg-purple-900/20 dark:text-purple-400 dark:border-purple-900/20'
  },
  shipped: {
    label: 'Expédié',
    icon: Truck,
    variant: 'default',
    className: 'bg-indigo-100 text-indigo-800 border-indigo-200 hover:bg-indigo-200 dark:bg-indigo-900/20 dark:text-indigo-400 dark:border-indigo-900/20'
  },
  delivered: {
    label: 'Livré',
    icon: Package,
    variant: 'default',
    className: 'bg-emerald-100 text-emerald-800 border-emerald-200 hover:bg-emerald-200 dark:bg-emerald-900/20 dark:text-emerald-400 dark:border-emerald-900/20'
  },
  repair_in_progress: {
    label: 'Réparation en cours',
    icon: Settings,
    variant: 'default',
    className: 'bg-cyan-100 text-cyan-800 border-cyan-200 hover:bg-cyan-200 dark:bg-cyan-900/20 dark:text-cyan-400 dark:border-cyan-900/20'
  },
  repair_completed: {
    label: 'Réparation terminée',
    icon: CheckCircle,
    variant: 'default',
    className: 'bg-emerald-100 text-emerald-800 border-emerald-200 hover:bg-emerald-200 dark:bg-emerald-900/20 dark:text-emerald-400 dark:border-emerald-900/20'
  },
  signed: {
    label: 'Signé',
    icon: CheckCircle,
    variant: 'default',
    className: 'bg-emerald-100 text-emerald-800 border-emerald-200 hover:bg-emerald-200 dark:bg-emerald-900/20 dark:text-emerald-400 dark:border-emerald-900/20'
  },
  evaluated: {
    label: 'Évalué',
    icon: FileText,
    variant: 'default',
    className: 'bg-blue-100 text-blue-800 border-blue-200 hover:bg-blue-200 dark:bg-blue-900/20 dark:text-blue-400 dark:border-blue-900/20'
  },
  validated: {
    label: 'Validée',
    icon: CheckCircle,
    variant: 'default',
    className: 'bg-green-100 text-green-800 border-green-200 hover:bg-green-200 dark:bg-green-900/20 dark:text-green-400 dark:border-green-900/20'
  },
  revision: {
    label: 'Révision',
    icon: AlertTriangle,
    variant: 'default',
    className: 'bg-orange-100 text-orange-800 border-orange-200 hover:bg-orange-200 dark:bg-orange-900/20 dark:text-orange-400 dark:border-orange-900/20'
  },
  declined: {
    label: 'Déclinée',
    icon: XCircle,
    variant: 'default',
    className: 'bg-red-100 text-red-800 border-red-200 hover:bg-red-200 dark:bg-red-900/20 dark:text-red-400 dark:border-red-900/20'
  }
};

interface StatusBadgeProps {
  status: StatusType;
  showIcon?: boolean;
  size?: 'sm' | 'md' | 'lg';
  className?: string;
  animate?: boolean;
}

export function StatusBadge({ 
  status, 
  showIcon = true, 
  size = 'md',
  className,
  animate = false
}: StatusBadgeProps) {
  const config = statusConfig[status] || statusConfig.pending;
  const Icon = config.icon;
  
  const sizeClasses = {
    sm: 'text-xs px-2 py-1 gap-1',
    md: 'text-sm px-2.5 py-1.5 gap-1.5',
    lg: 'text-base px-3 py-2 gap-2'
  };

  const iconSizes = {
    sm: 'w-3 h-3',
    md: 'w-4 h-4',
    lg: 'w-5 h-5'
  };

  return (
    <Badge
      className={cn(
        'inline-flex items-center font-medium border transition-colors',
        sizeClasses[size],
        config.className,
        animate && status === 'in_progress' && 'animate-pulse',
        className
      )}
    >
      {showIcon && (
        <Icon className={cn(iconSizes[size], 'flex-shrink-0')} />
      )}
      <span className="truncate">{config.label}</span>
    </Badge>
  );
}

// Utility function to get status configuration
export function getStatusConfig(status: StatusType): StatusConfig {
  return statusConfig[status];
}

// Hook to get status mapping for forms/selects
export function useStatusOptions() {
  return Object.entries(statusConfig).map(([key, config]) => ({
    value: key as StatusType,
    label: config.label,
    icon: config.icon
  }));
}