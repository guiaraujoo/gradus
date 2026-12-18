import {
  Activity,
  Bike,
  ChevronsUp,
  Footprints,
  Gauge,
  HeartPulse,
  Waves,
  Zap,
  type LucideIcon,
  type LucideProps,
} from "lucide-react";

const ICONS: Record<string, LucideIcon> = {
  esteira: Gauge,
  bicicleta: Bike,
  eliptico: Activity,
  escada: ChevronsUp,
  remo: Waves,
  corrida: Zap,
  caminhada: Footprints,
  outro: HeartPulse,
};

/** Ícone da modalidade de cardio (F12). */
export function CardioIcon({ modality, ...props }: { modality: string } & LucideProps) {
  const Icon = ICONS[modality] ?? HeartPulse;
  return <Icon aria-hidden {...props} />;
}
