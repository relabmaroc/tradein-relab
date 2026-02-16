import { 
  Table, 
  TableBody, 
  TableCell, 
  TableHead, 
  TableHeader, 
  TableRow 
} from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { 
  Laptop, 
  Smartphone, 
  Tablet,
  ExternalLink,
  PlayCircle
} from "lucide-react";
import { Link } from "wouter";
import { TradeIn } from "@shared/schema";

interface TradeInTableProps {
  tradeIns: TradeIn[];
  isLoading?: boolean;
  isAdmin?: boolean;
  showActions?: boolean;
  onValidateClick?: (tradeInId: number) => void;
  onRowClick?: (tradeInId: number) => void;
}

// Helper to determine the device icon
const DeviceIcon = ({ type }: { type: string }) => {
  if (!type) return <Smartphone className="h-5 w-5 text-gray-500" />;
  switch (type.toLowerCase()) {
    case 'laptop':
      return <Laptop className="h-5 w-5 text-gray-500" />;
    case 'phone':
      return <Smartphone className="h-5 w-5 text-gray-500" />;
    case 'tablet':
      return <Tablet className="h-5 w-5 text-gray-500" />;
    default:
      return <Laptop className="h-5 w-5 text-gray-500" />;
  }
};

// Helper to format status as badge
const StatusBadge = ({ status }: { status: string }) => {
  const getStatusColor = () => {
    switch (status) {
      case 'completed':
        return "bg-green-100 text-green-800";
      case 'signed':
        return "bg-emerald-100 text-emerald-800";
      case 'pending':
        return "bg-yellow-100 text-yellow-800";
      case 'pending_review':
        return "bg-amber-100 text-amber-800";
      case 'rejected':
        return "bg-red-100 text-red-800";
      case 'approved':
        return "bg-blue-100 text-blue-800";
      case 'validated':
        return "bg-green-100 text-green-800";
      default:
        return "bg-gray-100 text-gray-800";
    }
  };

  const getStatusLabel = () => {
    switch (status) {
      case 'completed':
        return 'Complétée';
      case 'signed':
        return 'Signée';
      case 'pending':
        return 'En attente';
      case 'pending_review':
        return 'En attente de révision';
      case 'rejected':
        return 'Rejetée';
      case 'approved':
        return 'Approuvée';
      case 'validated':
        return 'Validée';
      default:
        return status.charAt(0).toUpperCase() + status.slice(1);
    }
  };

  return (
    <Badge className={`${getStatusColor()} font-medium`} variant="outline">
      {getStatusLabel()}
    </Badge>
  );
};

// Helper to format date
const formatDate = (dateString: string | Date) => {
  const date = new Date(dateString);
  return date.toLocaleDateString('en-US', {
    year: 'numeric',
    month: 'long',
    day: 'numeric'
  });
};

export default function TradeInTable({ 
  tradeIns, 
  isLoading = false, 
  isAdmin = false, 
  showActions = false,
  onValidateClick,
  onRowClick
}: TradeInTableProps) {
  if (isLoading) {
    return (
      <div className="flex justify-center py-8">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary-600"></div>
      </div>
    );
  }

  if (!tradeIns || tradeIns.length === 0) {
    return (
      <div className="text-center py-8 text-gray-500">
        <p>No trade-ins found</p>
      </div>
    );
  }

  return (
    <div className="mt-4 flex flex-col">
      <div className="-my-2 overflow-x-auto sm:-mx-6 lg:-mx-8">
        <div className="py-2 align-middle inline-block min-w-full sm:px-6 lg:px-8">
          <div className="shadow overflow-hidden border-b border-gray-200 sm:rounded-lg">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Device</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>Value</TableHead>
                  <TableHead>Date</TableHead>
                  <TableHead className="relative">
                    <span className="sr-only">Actions</span>
                  </TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {tradeIns.map((tradeIn) => (
                  <TableRow 
                    key={tradeIn.id} 
                    className={onRowClick ? "cursor-pointer hover:bg-gray-50" : ""}
                    onClick={() => onRowClick ? onRowClick(tradeIn.id) : null}
                  >
                    <TableCell>
                      <div className="flex items-center">
                        <div className="flex-shrink-0 h-10 w-10 bg-gray-200 rounded-full flex items-center justify-center">
                          <DeviceIcon type={tradeIn.deviceType} />
                        </div>
                        <div className="ml-4">
                          <div className="text-sm font-medium text-gray-900">
                            {tradeIn.deviceModel}
                          </div>
                          <div className="text-sm text-gray-500">
                            TI-{String(tradeIn.id).padStart(6, '0')}
                          </div>
                        </div>
                      </div>
                    </TableCell>
                    <TableCell>
                      <StatusBadge status={tradeIn.evaluationStatus || tradeIn.status} />
                    </TableCell>
                    <TableCell className="text-sm text-gray-900">
                      {tradeIn.evaluationValue ? `${tradeIn.evaluationValue.toFixed(2)} ${tradeIn.currency || 'MAD'}` : 'N/A'}
                    </TableCell>
                    <TableCell className="text-sm text-gray-500">
                      {tradeIn.createdAt ? formatDate(tradeIn.createdAt) : 'N/A'}
                    </TableCell>
                    <TableCell className="text-right text-sm font-medium">
                      <div className="flex items-center justify-end gap-1">
                        {showActions && isAdmin && (tradeIn.status === 'pending' || tradeIn.status === 'pending_review') ? (
                          <Button 
                            variant="outline" 
                            size="sm" 
                            className={tradeIn.status === 'pending_review' ? "bg-amber-50 border-amber-200 text-amber-700" : ""}
                            onClick={() => onValidateClick ? onValidateClick(tradeIn.id) : null}
                          >
                            {tradeIn.status === 'pending_review' ? "Review" : "Validate"}
                          </Button>
                        ) : null}
                        <Link href={`/trade-in/${tradeIn.id}`}>
                          <Button variant="link" size="sm" className="text-primary-600 hover:text-primary-900">
                            View
                          </Button>
                        </Link>
                        {(tradeIn.evaluationStatus === 'validated' && tradeIn.status !== 'completed' && tradeIn.status !== 'declined') ? (
                          <Link href={`/evaluation?continueWithId=${tradeIn.id}`}>
                            <Button variant="default" size="sm" className="bg-green-600 hover:bg-green-700 text-white gap-1">
                              <PlayCircle className="h-3.5 w-3.5" />
                              Continuer
                            </Button>
                          </Link>
                        ) : null}
                      </div>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        </div>
      </div>
    </div>
  );
}
