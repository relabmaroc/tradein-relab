import React, { ReactNode } from 'react';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import { LucideIcon, Plus } from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';

interface FABProps {
  icon?: LucideIcon;
  label?: string;
  onClick: () => void;
  variant?: 'primary' | 'secondary';
  size?: 'md' | 'lg';
  className?: string;
  tooltip?: string;
  disabled?: boolean;
  loading?: boolean;
  children?: ReactNode;
}

export function FloatingActionButton({
  icon: Icon = Plus,
  label,
  onClick,
  variant = 'primary',
  size = 'lg',
  className,
  tooltip,
  disabled = false,
  loading = false,
  children
}: FABProps) {
  const variants = {
    primary: 'bg-primary hover:bg-primary/90 text-primary-foreground shadow-lg shadow-primary/25',
    secondary: 'bg-secondary hover:bg-secondary/90 text-secondary-foreground shadow-lg shadow-black/10'
  };

  const sizes = {
    md: label ? 'h-12 px-4 gap-2' : 'h-12 w-12',
    lg: label ? 'h-14 px-6 gap-3' : 'h-14 w-14'
  };

  const iconSizes = {
    md: 'w-5 h-5',
    lg: 'w-6 h-6'
  };

  return (
    <motion.div
      className="fixed bottom-6 right-6 z-50 md:bottom-8 md:right-8"
      initial={{ scale: 0, opacity: 0 }}
      animate={{ scale: 1, opacity: 1 }}
      exit={{ scale: 0, opacity: 0 }}
      whileHover={{ scale: 1.05 }}
      whileTap={{ scale: 0.95 }}
    >
      <Button
        onClick={onClick}
        disabled={disabled || loading}
        className={cn(
          'rounded-2xl transition-all duration-200 backdrop-blur-sm',
          variants[variant],
          sizes[size],
          disabled && 'opacity-50 cursor-not-allowed',
          className
        )}
        title={tooltip}
      >
        <AnimatePresence>
          {loading ? (
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className={cn('animate-spin', iconSizes[size])}
            >
              <div className="w-full h-full border-2 border-current border-t-transparent rounded-full" />
            </motion.div>
          ) : (
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="flex items-center gap-2"
            >
              <Icon className={iconSizes[size]} />
              {label && (
                <span className="font-medium text-sm whitespace-nowrap">
                  {label}
                </span>
              )}
            </motion.div>
          )}
        </AnimatePresence>
        {children}
      </Button>
    </motion.div>
  );
}

// Multi-action FAB with expandable menu
interface FABMenuAction {
  icon: LucideIcon;
  label: string;
  onClick: () => void;
  variant?: 'primary' | 'secondary' | 'outline';
}

interface FABMenuProps {
  actions: FABMenuAction[];
  mainAction?: FABProps;
  className?: string;
}

export function FABMenu({ actions, mainAction, className }: FABMenuProps) {
  const [isOpen, setIsOpen] = React.useState(false);

  const toggleMenu = () => setIsOpen(!isOpen);

  return (
    <div className={cn('fixed bottom-6 right-6 z-50 md:bottom-8 md:right-8', className)}>
      <AnimatePresence>
        {isOpen && (
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 20 }}
            className="flex flex-col gap-3 mb-4"
          >
            {actions.map((action, index) => (
              <motion.div
                key={action.label}
                initial={{ opacity: 0, x: 20 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: 20 }}
                transition={{ delay: index * 0.05 }}
              >
                <Button
                  onClick={() => {
                    action.onClick();
                    setIsOpen(false);
                  }}
                  variant={action.variant || 'secondary'}
                  size="sm"
                  className="h-12 px-4 gap-2 rounded-2xl shadow-lg backdrop-blur-sm"
                >
                  <action.icon className="w-4 h-4" />
                  <span className="text-sm font-medium">{action.label}</span>
                </Button>
              </motion.div>
            ))}
          </motion.div>
        )}
      </AnimatePresence>

      <motion.div
        whileHover={{ scale: 1.05 }}
        whileTap={{ scale: 0.95 }}
      >
        <Button
          onClick={mainAction?.onClick || toggleMenu}
          className={cn(
            'h-14 w-14 rounded-2xl bg-primary hover:bg-primary/90 text-primary-foreground shadow-lg shadow-primary/25 transition-all duration-200',
            isOpen && 'rotate-45'
          )}
        >
          <Plus className="w-6 h-6" />
        </Button>
      </motion.div>
    </div>
  );
}