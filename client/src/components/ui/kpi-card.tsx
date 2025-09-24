import React, { ReactNode } from 'react';
import { Card, CardContent } from '@/components/ui/card';
import { LucideIcon, TrendingUp, TrendingDown } from 'lucide-react';
import { cn } from '@/lib/utils';

interface KpiCardProps {
  title: string;
  value: string | number;
  icon: LucideIcon;
  trend?: {
    value: number;
    label: string;
    direction: 'up' | 'down' | 'neutral';
  };
  sparkline?: number[];
  variant?: 'default' | 'success' | 'warning' | 'danger';
  className?: string;
  loading?: boolean;
}

export function KpiCard({
  title,
  value,
  icon: Icon,
  trend,
  sparkline,
  variant = 'default',
  className,
  loading = false
}: KpiCardProps) {
  const renderSparkline = () => {
    if (!sparkline || sparkline.length === 0) return null;
    
    const max = Math.max(...sparkline);
    const min = Math.min(...sparkline);
    const range = max - min || 1;
    
    const width = 60;
    const height = 20;
    
    const points = sparkline.map((value, index) => {
      const x = (index / (sparkline.length - 1)) * width;
      const y = height - ((value - min) / range) * height;
      return `${x},${y}`;
    }).join(' ');
    
    const trendColor = trend?.direction === 'up' ? 'stroke-emerald-500' : 
                     trend?.direction === 'down' ? 'stroke-red-500' : 
                     'stroke-blue-500';
    
    return (
      <svg width={width} height={height} className="ml-auto">
        <polyline
          points={points}
          fill="none"
          className={cn("stroke-2", trendColor)}
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
    );
  };

  const getVariantStyles = () => {
    switch (variant) {
      case 'success':
        return {
          icon: 'bg-emerald-100 text-emerald-600 dark:bg-emerald-900/20 dark:text-emerald-400',
          card: 'border-emerald-200 dark:border-emerald-900/20'
        };
      case 'warning':
        return {
          icon: 'bg-amber-100 text-amber-600 dark:bg-amber-900/20 dark:text-amber-400',
          card: 'border-amber-200 dark:border-amber-900/20'
        };
      case 'danger':
        return {
          icon: 'bg-red-100 text-red-600 dark:bg-red-900/20 dark:text-red-400',
          card: 'border-red-200 dark:border-red-900/20'
        };
      default:
        return {
          icon: 'bg-blue-100 text-blue-600 dark:bg-blue-900/20 dark:text-blue-400',
          card: 'border-border'
        };
    }
  };

  const styles = getVariantStyles();

  if (loading) {
    return (
      <Card className={cn("animate-pulse", className)}>
        <CardContent className="p-6">
          <div className="flex items-center justify-between">
            <div className="space-y-2">
              <div className="h-4 bg-muted rounded w-24"></div>
              <div className="h-8 bg-muted rounded w-16"></div>
            </div>
            <div className="h-12 w-12 bg-muted rounded-2xl"></div>
          </div>
          {trend && (
            <div className="mt-4 flex items-center">
              <div className="h-4 bg-muted rounded w-16"></div>
            </div>
          )}
        </CardContent>
      </Card>
    );
  }

  return (
    <Card className={cn(
      "group transition-all duration-200 hover:shadow-lg hover:shadow-primary/5",
      styles.card,
      className
    )}>
      <CardContent className="p-6">
        <div className="flex items-center justify-between">
          <div className="space-y-2">
            <p className="text-sm font-medium text-blue-700 dark:text-blue-300">
              {title}
            </p>
            <p className="text-3xl font-bold tracking-tight">
              {value}
            </p>
          </div>
          <div className={cn(
            "flex items-center justify-center w-12 h-12 rounded-2xl transition-all duration-200 group-hover:scale-110",
            styles.icon
          )}>
            <Icon className="w-6 h-6" />
          </div>
        </div>
        
        {(trend || sparkline) && (
          <div className="mt-4 flex items-center justify-between">
            {trend && (
              <div className="flex items-center space-x-1">
                {trend.direction === 'up' && (
                  <TrendingUp className="w-4 h-4 text-emerald-600" />
                )}
                {trend.direction === 'down' && (
                  <TrendingDown className="w-4 h-4 text-red-600" />
                )}
                <span className={cn(
                  "text-sm font-medium",
                  trend.direction === 'up' && "text-emerald-600",
                  trend.direction === 'down' && "text-red-600",
                  trend.direction === 'neutral' && "text-muted-foreground"
                )}>
                  {trend.direction === 'up' ? '+' : trend.direction === 'down' ? '' : ''}{trend.value}%
                </span>
                <span className="text-sm text-muted-foreground">
                  {trend.label}
                </span>
              </div>
            )}
            {renderSparkline()}
          </div>
        )}
      </CardContent>
    </Card>
  );
}