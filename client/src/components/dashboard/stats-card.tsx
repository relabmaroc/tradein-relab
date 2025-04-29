import { ReactNode } from 'react';
import { Card, CardContent, CardFooter } from '@/components/ui/card';
import { LucideIcon } from 'lucide-react';

interface StatsCardProps {
  title: string;
  value: string | number;
  icon: LucideIcon;
  iconBgColor: string;
  footerText?: string;
  footerLink?: string;
}

export default function StatsCard({
  title,
  value,
  icon: Icon,
  iconBgColor,
  footerText,
  footerLink
}: StatsCardProps) {
  return (
    <Card className="overflow-hidden">
      <CardContent className="p-5">
        <div className="flex items-center">
          <div className={`flex-shrink-0 ${iconBgColor} rounded-md p-3`}>
            <Icon className="h-6 w-6 text-white" />
          </div>
          <div className="ml-5 w-0 flex-1">
            <dl>
              <dt className="text-sm font-medium text-gray-500 truncate">{title}</dt>
              <dd>
                <div className="text-lg font-medium text-gray-900">{value}</div>
              </dd>
            </dl>
          </div>
        </div>
      </CardContent>
      {(footerText || footerLink) && (
        <CardFooter className="bg-gray-50 px-5 py-3">
          <div className="text-sm">
            {footerLink ? (
              <a href={footerLink} className="font-medium text-primary-600 hover:text-primary-500">
                {footerText || 'View details'}
              </a>
            ) : (
              <span className="text-gray-500">{footerText}</span>
            )}
          </div>
        </CardFooter>
      )}
    </Card>
  );
}
