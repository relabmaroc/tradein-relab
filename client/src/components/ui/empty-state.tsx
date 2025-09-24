import React, { ReactNode } from 'react';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import { LucideIcon, Package, FileX, Search, Plus } from 'lucide-react';

interface EmptyStateProps {
  icon?: LucideIcon;
  title: string;
  description: string;
  action?: {
    label: string;
    onClick: () => void;
    variant?: 'default' | 'outline' | 'secondary';
  };
  secondaryAction?: {
    label: string;
    onClick: () => void;
  };
  illustration?: ReactNode;
  className?: string;
  size?: 'sm' | 'md' | 'lg';
}

const sizeConfig = {
  sm: {
    container: 'py-6',
    icon: 'w-8 h-8',
    title: 'text-lg',
    description: 'text-sm',
    spacing: 'space-y-2'
  },
  md: {
    container: 'py-8',
    icon: 'w-12 h-12',
    title: 'text-xl',
    description: 'text-base',
    spacing: 'space-y-4'
  },
  lg: {
    container: 'py-12',
    icon: 'w-16 h-16',
    title: 'text-2xl',
    description: 'text-lg',
    spacing: 'space-y-6'
  }
};

export function EmptyState({
  icon: Icon = Package,
  title,
  description,
  action,
  secondaryAction,
  illustration,
  className,
  size = 'md'
}: EmptyStateProps) {
  const config = sizeConfig[size];

  return (
    <Card className={cn("border-dashed", className)}>
      <CardContent className={cn(
        "text-center",
        config.container
      )}>
        <div className={cn("flex flex-col items-center", config.spacing)}>
          {illustration ? (
            <div className="mb-2">
              {illustration}
            </div>
          ) : (
            <div className="flex items-center justify-center w-16 h-16 rounded-full bg-muted/50 mb-2">
              <Icon className={cn(config.icon, "text-muted-foreground")} />
            </div>
          )}
          
          <div className="space-y-2 max-w-md">
            <h3 className={cn(
              "font-semibold text-foreground",
              config.title
            )}>
              {title}
            </h3>
            <p className={cn(
              "text-muted-foreground leading-relaxed",
              config.description
            )}>
              {description}
            </p>
          </div>
          
          {(action || secondaryAction) && (
            <div className="flex flex-col sm:flex-row items-center gap-2 pt-2">
              {action && (
                <Button
                  onClick={action.onClick}
                  variant={action.variant || 'default'}
                  size={size === 'lg' ? 'lg' : 'default'}
                >
                  {action.label}
                </Button>
              )}
              {secondaryAction && (
                <Button
                  onClick={secondaryAction.onClick}
                  variant="ghost"
                  size={size === 'lg' ? 'lg' : 'default'}
                >
                  {secondaryAction.label}
                </Button>
              )}
            </div>
          )}
        </div>
      </CardContent>
    </Card>
  );
}

// Predefined empty states for common scenarios
export const EmptyStates = {
  NoData: (props: Omit<EmptyStateProps, 'icon' | 'title' | 'description'>) => (
    <EmptyState
      icon={FileX}
      title="Aucune donnée"
      description="Il n'y a aucune donnée à afficher pour le moment."
      {...props}
    />
  ),
  
  NoResults: (props: Omit<EmptyStateProps, 'icon' | 'title' | 'description'>) => (
    <EmptyState
      icon={Search}
      title="Aucun résultat"
      description="Aucun résultat ne correspond à votre recherche. Essayez avec d'autres termes."
      {...props}
    />
  ),
  
  CreateFirst: (props: Omit<EmptyStateProps, 'icon'> & { entityName: string }) => (
    <EmptyState
      icon={Plus}
      title={`Créez votre premier ${props.entityName}`}
      description={`Commencez par créer votre premier ${props.entityName} pour voir les données ici.`}
      action={props.action || {
        label: `Créer ${props.entityName}`,
        onClick: () => {}
      }}
      {...props}
    />
  )
};