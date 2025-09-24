import React, { ReactNode } from 'react';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import { LucideIcon } from 'lucide-react';
import { motion } from 'framer-motion';

interface BottomActionBarAction {
  icon: LucideIcon;
  label: string;
  onClick: () => void;
  variant?: 'default' | 'outline' | 'ghost';
  disabled?: boolean;
  loading?: boolean;
  badge?: string | number;
}

interface BottomActionBarProps {
  actions: BottomActionBarAction[];
  className?: string;
  blur?: boolean;
  visible?: boolean;
}

export function BottomActionBar({
  actions,
  className,
  blur = true,
  visible = true
}: BottomActionBarProps) {
  if (!visible) return null;

  return (
    <motion.div
      initial={{ y: 100, opacity: 0 }}
      animate={{ y: 0, opacity: 1 }}
      exit={{ y: 100, opacity: 0 }}
      className={cn(
        'fixed bottom-0 left-0 right-0 z-50 md:hidden',
        'border-t border-border/40',
        blur && 'backdrop-blur-lg bg-background/95',
        !blur && 'bg-background',
        className
      )}
    >
      {/* Safe area padding for mobile devices */}
      <div className="px-4 py-3 pb-[calc(0.75rem+env(safe-area-inset-bottom))]">
        <div className="flex items-center justify-between gap-2">
          {actions.map((action, index) => {
            const Icon = action.icon;
            
            return (
              <Button
                key={action.label}
                onClick={action.onClick}
                variant={action.variant || 'default'}
                disabled={action.disabled || action.loading}
                className={cn(
                  'flex-1 h-12 flex flex-col items-center justify-center gap-1 relative',
                  'text-xs font-medium rounded-xl',
                  action.variant === 'ghost' && 'hover:bg-accent',
                  action.disabled && 'opacity-50 cursor-not-allowed'
                )}
              >
                <div className="relative">
                  {action.loading ? (
                    <div className="w-5 h-5 border-2 border-current border-t-transparent rounded-full animate-spin" />
                  ) : (
                    <Icon className="w-5 h-5" />
                  )}
                  
                  {action.badge && !action.loading && (
                    <motion.div
                      initial={{ scale: 0 }}
                      animate={{ scale: 1 }}
                      className="absolute -top-2 -right-2 min-w-[18px] h-[18px] bg-destructive text-destructive-foreground rounded-full flex items-center justify-center text-[10px] font-bold"
                    >
                      {action.badge}
                    </motion.div>
                  )}
                </div>
                
                <span className="truncate max-w-full">
                  {action.label}
                </span>
              </Button>
            );
          })}
        </div>
      </div>
    </motion.div>
  );
}

// Hook to detect mobile and show/hide bottom action bar
export function useBottomActionBar() {
  const [isMobile, setIsMobile] = React.useState(false);

  React.useEffect(() => {
    const checkIsMobile = () => {
      setIsMobile(window.innerWidth < 768);
    };

    checkIsMobile();
    window.addEventListener('resize', checkIsMobile);

    return () => window.removeEventListener('resize', checkIsMobile);
  }, []);

  return { isMobile, showBottomBar: isMobile };
}

// Spacer component to add bottom padding when bottom action bar is visible
interface BottomActionBarSpacerProps {
  className?: string;
}

export function BottomActionBarSpacer({ className }: BottomActionBarSpacerProps) {
  const { isMobile } = useBottomActionBar();

  if (!isMobile) return null;

  return (
    <div 
      className={cn(
        'h-[calc(4rem+env(safe-area-inset-bottom))] md:hidden',
        className
      )} 
    />
  );
}