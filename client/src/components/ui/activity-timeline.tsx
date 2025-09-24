import React from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { StatusBadge, StatusType } from '@/components/ui/status-badge';
import { cn } from '@/lib/utils';
import { formatDistanceToNow } from 'date-fns';
import { fr } from 'date-fns/locale';
import { 
  User, 
  Bot, 
  Shield,
  LucideIcon,
  MoreHorizontal
} from 'lucide-react';
import { Button } from '@/components/ui/button';

export interface TimelineEvent {
  id: string | number;
  type: 'photo_upload' | 'ai_analysis' | 'evaluation_updated' | 'status_changed' | 'contract_generated' | 'repair_started' | 'repair_completed' | 'custom';
  actor: 'user' | 'admin' | 'system';
  status?: StatusType;
  title: string;
  description?: string;
  timestamp: Date | string;
  metadata?: Record<string, any>;
  icon?: LucideIcon;
}

interface ActivityTimelineProps {
  events: TimelineEvent[];
  maxEvents?: number;
  showViewAll?: boolean;
  onViewAll?: () => void;
  className?: string;
  compact?: boolean;
}

const actorConfig = {
  user: {
    icon: User,
    bgColor: 'bg-blue-100 dark:bg-blue-900/20',
    iconColor: 'text-blue-600 dark:text-blue-400'
  },
  admin: {
    icon: Shield,
    bgColor: 'bg-purple-100 dark:bg-purple-900/20',
    iconColor: 'text-purple-600 dark:text-purple-400'
  },
  system: {
    icon: Bot,
    bgColor: 'bg-gray-100 dark:bg-gray-900/20',
    iconColor: 'text-gray-600 dark:text-gray-400'
  }
};

export function ActivityTimeline({
  events,
  maxEvents = 10,
  showViewAll = true,
  onViewAll,
  className,
  compact = false
}: ActivityTimelineProps) {
  const displayedEvents = maxEvents ? events.slice(0, maxEvents) : events;
  const hasMore = maxEvents && events.length > maxEvents;

  const formatTimestamp = (timestamp: Date | string) => {
    const date = typeof timestamp === 'string' ? new Date(timestamp) : timestamp;
    return formatDistanceToNow(date, { addSuffix: true, locale: fr });
  };

  if (events.length === 0) {
    return (
      <Card className={className}>
        <CardContent className="py-8 text-center">
          <div className="text-muted-foreground">
            <Bot className="w-8 h-8 mx-auto mb-2 opacity-50" />
            <p>Aucune activité récente</p>
          </div>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card className={className}>
      <CardHeader className="pb-4">
        <CardTitle className="text-lg flex items-center justify-between">
          Activité Récente
          {showViewAll && hasMore && onViewAll && (
            <Button variant="ghost" size="sm" onClick={onViewAll}>
              <MoreHorizontal className="w-4 h-4" />
            </Button>
          )}
        </CardTitle>
      </CardHeader>
      <CardContent className="pt-0">
        <div className="relative">
          {/* Timeline line */}
          <div className="absolute left-6 top-0 bottom-0 w-px bg-border" />
          
          <div className="space-y-4">
            {displayedEvents.map((event, index) => {
              const actorInfo = actorConfig[event.actor];
              const ActorIcon = event.icon || actorInfo.icon;
              const isLast = index === displayedEvents.length - 1;
              
              return (
                <div key={event.id} className="relative flex items-start gap-4">
                  {/* Icon */}
                  <div className={cn(
                    "relative z-10 flex items-center justify-center w-12 h-12 rounded-full border-2 border-background",
                    actorInfo.bgColor
                  )}>
                    <ActorIcon className={cn("w-5 h-5", actorInfo.iconColor)} />
                  </div>
                  
                  {/* Content */}
                  <div className={cn(
                    "flex-1 min-w-0",
                    !isLast && "pb-4"
                  )}>
                    <div className="flex items-start justify-between">
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-2 mb-1">
                          <h4 className={cn(
                            "font-medium text-foreground truncate",
                            compact ? "text-sm" : "text-base"
                          )}>
                            {event.title}
                          </h4>
                          {event.status && (
                            <StatusBadge status={event.status} size="sm" />
                          )}
                        </div>
                        
                        {event.description && (
                          <p className={cn(
                            "text-muted-foreground",
                            compact ? "text-xs" : "text-sm"
                          )}>
                            {event.description}
                          </p>
                        )}
                        
                        {/* Metadata */}
                        {event.metadata && (
                          <div className="mt-2 text-xs text-muted-foreground">
                            {Object.entries(event.metadata).map(([key, value]) => (
                              <span key={key} className="inline-block mr-3">
                                <span className="font-medium">{key}:</span> {String(value)}
                              </span>
                            ))}
                          </div>
                        )}
                      </div>
                      
                      <time className={cn(
                        "text-muted-foreground flex-shrink-0 ml-2",
                        compact ? "text-xs" : "text-sm"
                      )}>
                        {formatTimestamp(event.timestamp)}
                      </time>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
        
        {showViewAll && hasMore && onViewAll && (
          <div className="mt-6 text-center">
            <Button variant="outline" onClick={onViewAll}>
              Voir toutes les activités ({events.length})
            </Button>
          </div>
        )}
      </CardContent>
    </Card>
  );
}

// Utility function to create timeline events from trade-in events
export function createTimelineEventsFromTradeIns(tradeInEvents: any[]): TimelineEvent[] {
  return tradeInEvents.map(event => ({
    id: event.id,
    type: event.type,
    actor: event.actor,
    title: event.message,
    description: event.payload ? JSON.stringify(event.payload) : undefined,
    timestamp: event.createdAt,
    status: event.status === 'success' ? 'completed' : 
            event.status === 'error' ? 'rejected' : 
            'in_progress'
  }));
}