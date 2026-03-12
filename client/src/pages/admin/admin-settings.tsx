import { useState } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { useToast } from "@/hooks/use-toast";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { useUserCurrency } from "@/hooks/use-user-currency";
import {
  Settings, Globe, ShieldCheck, ShieldX, Shield, RefreshCw,
  CheckCircle2, XCircle, Clock, AlertTriangle, Trash2, ExternalLink,
} from "lucide-react";

interface ProviderStatus {
  name: string;
  displayName: string;
  description: string;
  requiresApiKey: boolean;
  enabled: boolean;
  hasApiKey: boolean;
  lastUsed: number;
  cooldownMs: number;
  cooldownRemaining: number;
  successCount: number;
  failureCount: number;
}

const PROVIDER_ENV_VARS: Record<string, { env: string; link: string }> = {
  imeicheck_net: {
    env: 'IMEICHECK_NET_TOKEN',
    link: 'https://imeicheck.net/api',
  },
  imeicheck_com: {
    env: 'IMEICHECK_COM_TOKEN',
    link: 'https://imeicheck.com/api',
  },
  gsma: {
    env: 'GSMA_DEVICE_CHECK_API_KEY',
    link: 'https://www.gsma.com/services/device-check',
  },
  checkmend: {
    env: 'CHECKMEND_API_KEY',
    link: 'https://www.checkmend.com/partner',
  },
};

function ProviderCard({ provider }: { provider: ProviderStatus }) {
  const isReady = provider.hasApiKey && provider.enabled;
  const isOnCooldown = provider.cooldownRemaining > 0;

  return (
    <div className={`rounded-lg border p-4 space-y-3 ${
      isReady
        ? 'border-green-200 bg-green-50 dark:border-green-800 dark:bg-green-900/20'
        : 'border-gray-200 bg-gray-50 dark:border-gray-700 dark:bg-gray-800/50'
    }`}>
      <div className="flex items-start justify-between gap-2">
        <div className="flex items-center gap-2">
          {isReady ? (
            <ShieldCheck className="h-5 w-5 text-green-600 flex-shrink-0" />
          ) : (
            <ShieldX className="h-5 w-5 text-gray-400 flex-shrink-0" />
          )}
          <div>
            <p className="font-semibold text-sm">{provider.displayName}</p>
            <p className="text-xs text-gray-500 dark:text-gray-400 mt-0.5">{provider.description}</p>
          </div>
        </div>
        <div className="flex flex-col items-end gap-1 flex-shrink-0">
          {isReady ? (
            <Badge variant="default" className="bg-green-600 text-xs">Actif</Badge>
          ) : provider.hasApiKey ? (
            <Badge variant="secondary" className="text-xs">Clé présente</Badge>
          ) : (
            <Badge variant="outline" className="text-xs text-gray-500">Non configuré</Badge>
          )}
          {isOnCooldown && (
            <span className="text-xs text-amber-600 flex items-center gap-1">
              <Clock className="h-3 w-3" />
              {Math.ceil(provider.cooldownRemaining / 1000)}s cooldown
            </span>
          )}
        </div>
      </div>

      <div className="flex items-center gap-4 text-xs text-gray-500">
        <span className="flex items-center gap-1">
          <CheckCircle2 className="h-3 w-3 text-green-500" />
          {provider.successCount} succès
        </span>
        <span className="flex items-center gap-1">
          <XCircle className="h-3 w-3 text-red-400" />
          {provider.failureCount} échecs
        </span>
        {provider.lastUsed > 0 && (
          <span>Dernier appel: {new Date(provider.lastUsed).toLocaleTimeString('fr-FR')}</span>
        )}
      </div>

      {!provider.hasApiKey && (
        <div className="bg-amber-50 dark:bg-amber-900/30 border border-amber-200 dark:border-amber-700 rounded p-3">
          <p className="text-xs text-amber-800 dark:text-amber-200 font-medium mb-1">
            Token API requis — variable d'environnement :
          </p>
          <code className="text-xs bg-amber-100 dark:bg-amber-900/50 px-2 py-0.5 rounded font-mono">
            {PROVIDER_ENV_VARS[provider.name]?.env}
          </code>
          {PROVIDER_ENV_VARS[provider.name]?.link && (
            <a
              href={PROVIDER_ENV_VARS[provider.name].link}
              target="_blank"
              rel="noopener noreferrer"
              className="flex items-center gap-1 text-xs text-blue-600 hover:underline mt-1.5"
            >
              <ExternalLink className="h-3 w-3" />
              Obtenir un token
            </a>
          )}
        </div>
      )}
    </div>
  );
}

function IMEIProviderSection() {
  const { toast } = useToast();
  const [testImei, setTestImei] = useState('');
  const [testResult, setTestResult] = useState<any>(null);

  const { data: providersData, isLoading, refetch } = useQuery<{ success: boolean; providers: ProviderStatus[] }>({
    queryKey: ['/api/imei/providers'],
    refetchInterval: 10000,
  });

  const clearCacheMutation = useMutation({
    mutationFn: () => apiRequest('DELETE', '/api/imei/cache'),
    onSuccess: () => {
      toast({ title: 'Cache IMEI vidé', description: 'Le cache a été effacé avec succès.' });
    },
  });

  const testMutation = useMutation({
    mutationFn: async (imei: string) => {
      const res = await apiRequest('POST', '/api/verify-imei', { imei });
      return res.json();
    },
    onSuccess: (data) => {
      setTestResult(data);
    },
    onError: (err: any) => {
      toast({ title: 'Erreur', description: err.message, variant: 'destructive' });
    },
  });

  const providers = providersData?.providers || [];
  const activeCount = providers.filter(p => p.hasApiKey && p.enabled).length;

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Shield className="h-5 w-5" />
          Vérification IMEI / Blacklist
        </CardTitle>
        <CardDescription>
          Configurez les services de vérification anti-vol. L'IMEI capturé automatiquement est
          vérifié en rotation sur les providers actifs.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-6">

        {/* Status bar */}
        <div className={`flex items-center gap-3 rounded-lg p-3 border ${
          activeCount > 0
            ? 'bg-green-50 border-green-200 dark:bg-green-900/20 dark:border-green-800'
            : 'bg-amber-50 border-amber-200 dark:bg-amber-900/20 dark:border-amber-800'
        }`}>
          {activeCount > 0 ? (
            <CheckCircle2 className="h-5 w-5 text-green-600 flex-shrink-0" />
          ) : (
            <AlertTriangle className="h-5 w-5 text-amber-600 flex-shrink-0" />
          )}
          <div className="flex-1">
            <p className={`text-sm font-medium ${activeCount > 0 ? 'text-green-800 dark:text-green-200' : 'text-amber-800 dark:text-amber-200'}`}>
              {activeCount > 0
                ? `${activeCount} provider${activeCount > 1 ? 's' : ''} actif${activeCount > 1 ? 's' : ''} — vérification blacklist opérationnelle`
                : 'Aucun provider configuré — seule la validation du format (Luhn) est active'}
            </p>
            <p className="text-xs text-gray-500 mt-0.5">
              Sans token API, l'IMEI est validé localement (format + algorithme Luhn) mais le statut blacklist reste inconnu.
            </p>
          </div>
          <Button variant="ghost" size="sm" onClick={() => refetch()} disabled={isLoading}>
            <RefreshCw className={`h-4 w-4 ${isLoading ? 'animate-spin' : ''}`} />
          </Button>
        </div>

        {/* Provider cards */}
        {isLoading ? (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {[1, 2, 3, 4].map(i => (
              <div key={i} className="h-28 rounded-lg bg-gray-100 dark:bg-gray-800 animate-pulse" />
            ))}
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {providers.map(p => <ProviderCard key={p.name} provider={p} />)}
          </div>
        )}

        {/* How rotation works */}
        <div className="bg-blue-50 dark:bg-blue-900/20 border border-blue-200 dark:border-blue-800 rounded-lg p-4 text-sm text-blue-800 dark:text-blue-200 space-y-1.5">
          <p className="font-medium">Comment fonctionne la rotation ?</p>
          <ul className="space-y-1 list-disc list-inside text-xs">
            <li>Dès qu'un IMEI est extrait (photo ou saisie), une vérification est lancée automatiquement.</li>
            <li>Les providers sont appelés dans l'ordre du moins récemment utilisé.</li>
            <li>Si un provider échoue (timeout, erreur API), le suivant est essayé immédiatement.</li>
            <li>Un cooldown de quelques secondes est respecté entre deux appels au même provider.</li>
            <li>Les résultats sont mis en cache 24h pour éviter les appels redondants.</li>
          </ul>
        </div>

        {/* Test tool */}
        <div className="space-y-3">
          <Label className="text-sm font-medium">Tester un IMEI</Label>
          <div className="flex gap-2">
            <Input
              placeholder="Ex: 353879234973787"
              value={testImei}
              onChange={e => setTestImei(e.target.value.replace(/\D/g, '').slice(0, 15))}
              className="font-mono"
              maxLength={15}
            />
            <Button
              onClick={() => { setTestResult(null); testMutation.mutate(testImei); }}
              disabled={testImei.length !== 15 || testMutation.isPending}
              className="flex-shrink-0"
            >
              {testMutation.isPending ? <RefreshCw className="h-4 w-4 animate-spin" /> : 'Vérifier'}
            </Button>
          </div>

          {testResult && (
            <div className={`rounded-lg border p-4 text-sm space-y-2 ${
              testResult.data?.isBlacklisted === true
                ? 'border-red-300 bg-red-50 dark:border-red-700 dark:bg-red-900/20'
                : testResult.data?.isBlacklisted === false
                  ? 'border-green-300 bg-green-50 dark:border-green-700 dark:bg-green-900/20'
                  : 'border-gray-200 bg-gray-50 dark:border-gray-700 dark:bg-gray-800/50'
            }`}>
              <div className="flex items-center gap-2 font-medium">
                {testResult.data?.isBlacklisted === true ? (
                  <><XCircle className="h-4 w-4 text-red-600" /><span className="text-red-700 dark:text-red-400">IMEI BLACKLISTÉ</span></>
                ) : testResult.data?.isBlacklisted === false ? (
                  <><CheckCircle2 className="h-4 w-4 text-green-600" /><span className="text-green-700 dark:text-green-400">IMEI propre</span></>
                ) : (
                  <><AlertTriangle className="h-4 w-4 text-amber-600" /><span className="text-amber-700 dark:text-amber-400">Statut blacklist inconnu</span></>
                )}
                {testResult.fromCache && <Badge variant="outline" className="text-xs ml-auto">Mis en cache</Badge>}
              </div>
              <div className="grid grid-cols-2 gap-x-4 gap-y-1 text-xs text-gray-600 dark:text-gray-400">
                {testResult.data?.brand && <span><strong>Marque:</strong> {testResult.data.brand}</span>}
                {testResult.data?.model && <span><strong>Modèle:</strong> {testResult.data.model}</span>}
                {testResult.data?.carrier && <span><strong>Opérateur:</strong> {testResult.data.carrier}</span>}
                {testResult.data?.country && <span><strong>Pays:</strong> {testResult.data.country}</span>}
                {testResult.data?.iCloudStatus && <span><strong>iCloud:</strong> {testResult.data.iCloudStatus}</span>}
                <span><strong>Source:</strong> {testResult.data?.source}</span>
              </div>
              {testResult.data?.error && (
                <p className="text-xs text-amber-700 dark:text-amber-400 italic">{testResult.data.error}</p>
              )}
              {testResult.providersAttempted?.length > 0 && (
                <p className="text-xs text-gray-500">
                  Providers essayés: {testResult.providersAttempted.join(' → ')}
                </p>
              )}
            </div>
          )}
        </div>

        {/* Cache management */}
        <div className="flex items-center justify-between pt-2 border-t">
          <div>
            <p className="text-sm font-medium">Cache IMEI</p>
            <p className="text-xs text-gray-500">Les vérifications sont mises en cache 24h.</p>
          </div>
          <Button
            variant="outline"
            size="sm"
            onClick={() => clearCacheMutation.mutate()}
            disabled={clearCacheMutation.isPending}
            className="gap-2"
          >
            <Trash2 className="h-4 w-4" />
            Vider le cache
          </Button>
        </div>

      </CardContent>
    </Card>
  );
}

export default function AdminSettings() {
  const { currency } = useUserCurrency();

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold flex items-center gap-2">
          <Settings className="h-8 w-8" />
          Paramètres Admin
        </h1>
        <p className="text-gray-600 mt-2">Configurez les paramètres globaux de votre boutique</p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Globe className="h-5 w-5" />
            Devise de la boutique
          </CardTitle>
          <CardDescription>
            La devise est définie à la création du compte et ne peut pas être modifiée
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="space-y-2">
            <Label>Devise actuelle</Label>
            <div className="px-4 py-2 bg-gray-100 dark:bg-gray-800 rounded-md border border-gray-300 dark:border-gray-600">
              <p className="font-semibold text-lg">{currency}</p>
            </div>
          </div>
          <div className="bg-amber-50 dark:bg-amber-900/20 border border-amber-200 dark:border-amber-800 p-4 rounded-lg">
            <p className="text-sm text-amber-800 dark:text-amber-200">
              Cette devise s'applique à l'ensemble de l'application : tableau de bord, pricing, contrats, et rapports.
              Elle a été définie lors de la création de votre compte et ne peut pas être modifiée.
            </p>
          </div>
        </CardContent>
      </Card>

      <IMEIProviderSection />
    </div>
  );
}
