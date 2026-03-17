const CHECK = () => (
  <span className="inline-flex items-center justify-center w-6 h-6 rounded-full bg-emerald-100 text-emerald-700 font-bold text-xs">✓</span>
);
const PARTIAL = ({ label }: { label: string }) => (
  <span className="inline-flex items-center justify-center px-2 py-0.5 rounded-full bg-amber-100 text-amber-800 text-xs font-medium whitespace-nowrap">{label}</span>
);
const CROSS = () => (
  <span className="inline-flex items-center justify-center w-6 h-6 rounded-full bg-gray-100 text-gray-400 text-xs">—</span>
);

const roles = [
  { key: "commercial", label: "Commercial", color: "bg-blue-50 text-blue-800 border-blue-200" },
  { key: "manager", label: "Manager", color: "bg-indigo-50 text-indigo-800 border-indigo-200" },
  { key: "store_manager", label: "Store Manager", color: "bg-violet-50 text-violet-800 border-violet-200" },
  { key: "brand_manager", label: "Top Management Team", color: "bg-purple-50 text-purple-800 border-purple-200" },
  { key: "admin", label: "Admin", color: "bg-orange-50 text-orange-800 border-orange-200" },
  { key: "global_admin", label: "Global Admin", color: "bg-red-50 text-red-800 border-red-200" },
];

type CellValue =
  | { type: "check" }
  | { type: "cross" }
  | { type: "partial"; label: string };

const C: CellValue = { type: "check" };
const X: CellValue = { type: "cross" };
const P = (label: string): CellValue => ({ type: "partial", label });

const permissions: { section: string; rows: { label: string; cells: CellValue[] }[] }[] = [
  {
    section: "Trade-ins",
    rows: [
      { label: "Créer une estimation", cells: [C, C, C, X, C, C] },
      { label: "Voir ses propres estimations", cells: [C, C, C, X, C, C] },
      { label: "Voir toutes les estimations de la boutique", cells: [X, C, C, X, C, C] },
      { label: "Voir toutes les estimations de la marque", cells: [X, X, X, C, C, C] },
      { label: "Valider / modifier une estimation", cells: [X, C, C, X, C, C] },
      { label: "Supprimer une estimation", cells: [X, X, X, X, C, C] },
    ],
  },
  {
    section: "Gestion des utilisateurs",
    rows: [
      { label: "Créer un utilisateur (commercial / manager)", cells: [X, X, X, X, C, C] },
      { label: "Créer un Top Management Team", cells: [X, X, X, X, C, C] },
      { label: "Modifier / désactiver un utilisateur", cells: [X, X, X, X, C, C] },
      { label: "Voir la liste des utilisateurs de sa boutique", cells: [X, C, C, X, C, C] },
    ],
  },
  {
    section: "Boutiques & Marques",
    rows: [
      { label: "Voir les boutiques de sa marque", cells: [X, X, X, C, C, C] },
      { label: "Configurer sa boutique", cells: [X, P("Partiel"), P("Partiel"), X, C, C] },
      { label: "Créer / supprimer une boutique", cells: [X, X, X, X, C, C] },
      { label: "Gérer les marques", cells: [X, X, X, X, C, C] },
      { label: "Voir la liste des marques", cells: [X, X, X, C, C, C] },
    ],
  },
  {
    section: "Pricing & Tarification",
    rows: [
      { label: "Consulter les grilles de prix", cells: [C, C, C, C, C, C] },
      { label: "Modifier les prix / décotes", cells: [X, X, X, X, C, C] },
      { label: "Uploader un CSV de pricing", cells: [X, X, X, X, C, C] },
      { label: "Configurer les règles de validation", cells: [X, C, X, X, C, C] },
    ],
  },
  {
    section: "Crédits & Abonnements",
    rows: [
      { label: "Voir les crédits de la boutique", cells: [X, C, X, X, C, C] },
      { label: "Gérer les crédits (ajout / retrait)", cells: [X, X, X, X, C, C] },
      { label: "Accéder au portail de facturation", cells: [X, C, X, X, C, C] },
      { label: "Gérer les abonnements (créer / modifier)", cells: [X, X, X, X, X, C] },
    ],
  },
  {
    section: "Rapports & Analytics",
    rows: [
      { label: "Voir ses propres rapports", cells: [C, C, C, X, C, C] },
      { label: "Voir les rapports de la boutique", cells: [X, C, C, X, C, C] },
      { label: "Voir les rapports de la marque", cells: [X, X, X, C, C, C] },
      { label: "Voir tous les rapports (global)", cells: [X, X, X, X, C, C] },
    ],
  },
  {
    section: "Intelligence Artificielle",
    rows: [
      { label: "Utiliser l'identification IA (Gemini)", cells: [C, C, C, X, C, C] },
      { label: "Configurer les prompts IA", cells: [X, X, X, X, C, C] },
    ],
  },
];

function Cell({ value }: { value: CellValue }) {
  if (value.type === "check") return <CHECK />;
  if (value.type === "partial") return <PARTIAL label={value.label} />;
  return <CROSS />;
}

export function PermissionsTable() {
  return (
    <div className="min-h-screen bg-gray-50 p-6">
      <div className="max-w-6xl mx-auto">
        <div className="mb-6">
          <h1 className="text-2xl font-bold text-gray-900">Matrice des permissions</h1>
          <p className="text-sm text-gray-500 mt-1">Droits d'accès par rôle utilisateur sur la plateforme Trade-in</p>
        </div>

        <div className="bg-white rounded-2xl shadow-sm border border-gray-200 overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="bg-gray-900 text-white">
                  <th className="text-left px-5 py-4 font-semibold text-gray-200 w-64">Permission</th>
                  {roles.map((r) => (
                    <th key={r.key} className="px-3 py-4 text-center min-w-[130px]">
                      <span className={`inline-block px-2.5 py-1 rounded-lg border text-xs font-semibold ${r.color}`}>
                        {r.label}
                      </span>
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {permissions.map((section, si) => (
                  <>
                    <tr key={`section-${si}`} className="bg-gray-100">
                      <td
                        colSpan={roles.length + 1}
                        className="px-5 py-2 text-xs font-bold uppercase tracking-wider text-gray-500"
                      >
                        {section.section}
                      </td>
                    </tr>
                    {section.rows.map((row, ri) => (
                      <tr
                        key={`row-${si}-${ri}`}
                        className={`border-t border-gray-100 ${ri % 2 === 0 ? "bg-white" : "bg-gray-50/50"} hover:bg-blue-50/40 transition-colors`}
                      >
                        <td className="px-5 py-3 text-gray-700 font-medium">{row.label}</td>
                        {row.cells.map((cell, ci) => (
                          <td key={ci} className="px-3 py-3 text-center">
                            <Cell value={cell} />
                          </td>
                        ))}
                      </tr>
                    ))}
                  </>
                ))}
              </tbody>
            </table>
          </div>

          <div className="flex items-center gap-6 px-5 py-3 bg-gray-50 border-t border-gray-200">
            <div className="flex items-center gap-2 text-xs text-gray-600">
              <CHECK /> Autorisé
            </div>
            <div className="flex items-center gap-2 text-xs text-gray-600">
              <PARTIAL label="Partiel" /> Partiel / limité
            </div>
            <div className="flex items-center gap-2 text-xs text-gray-600">
              <CROSS /> Non autorisé
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
