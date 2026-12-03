import {
  BanknotesIcon,
  BriefcaseIcon,
  BuildingOffice2Icon,
  CalculatorIcon,
  CheckCircleIcon,
  ClipboardDocumentListIcon,
  CreditCardIcon,
  PresentationChartLineIcon,
  ScaleIcon,
  Squares2X2Icon,
  TruckIcon,
  UserGroupIcon,
} from "@heroicons/react/24/outline";

const ICONOS: Record<string, React.ComponentType<React.SVGProps<SVGSVGElement>>> = {
  "clipboard-document-list": ClipboardDocumentListIcon,
  calculator: CalculatorIcon,
  "presentation-chart-line": PresentationChartLineIcon,
  briefcase: BriefcaseIcon,
  banknotes: BanknotesIcon,
  "credit-card": CreditCardIcon,
  truck: TruckIcon,
  "user-group": UserGroupIcon,
  "check-circle": CheckCircleIcon,
  "building-office-2": BuildingOffice2Icon,
  scale: ScaleIcon,
};

export const ICONOS_DISPONIBLES = Object.keys(ICONOS);

export function IconoSistema({ icono, className = "size-6" }: { icono: string; className?: string }) {
  const Icono = ICONOS[icono] ?? Squares2X2Icon;
  return <Icono className={className} aria-hidden />;
}
