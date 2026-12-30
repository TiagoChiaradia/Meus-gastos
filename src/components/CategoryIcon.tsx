import React from 'react';
import {
  Utensils,
  Wine,
  Candy,
  Sparkles,
  SprayCan,
  Shirt,
  Car,
  Wrench,
  Scissors,
  Tag,
  ShoppingBag,
  Home,
  HeartPulse,
  GraduationCap,
  Plane,
  Gamepad2,
} from 'lucide-react';

export const ICON_OPTIONS = [
  { id: 'utensils', label: 'Alimentação', Icon: Utensils },
  { id: 'wine', label: 'Bebida', Icon: Wine },
  { id: 'candy', label: 'Doces', Icon: Candy },
  { id: 'sparkles', label: 'Pessoal', Icon: Sparkles },
  { id: 'spray', label: 'Limpeza', Icon: SprayCan },
  { id: 'shirt', label: 'Vestuário', Icon: Shirt },
  { id: 'car', label: 'Transporte', Icon: Car },
  { id: 'wrench', label: 'Manutenção', Icon: Wrench },
  { id: 'scissors', label: 'Serviços', Icon: Scissors },
  { id: 'shopping', label: 'Compras', Icon: ShoppingBag },
  { id: 'home', label: 'Casa', Icon: Home },
  { id: 'health', label: 'Saúde', Icon: HeartPulse },
  { id: 'education', label: 'Educação', Icon: GraduationCap },
  { id: 'travel', label: 'Viagem', Icon: Plane },
  { id: 'games', label: 'Lazer', Icon: Gamepad2 },
  { id: 'tag', label: 'Outros', Icon: Tag },
];

export function CategoryIcon({
  icon,
  className = 'w-4 h-4',
}: {
  icon: string;
  className?: string;
}) {
  const found = ICON_OPTIONS.find((opt) => opt.id === icon);
  const IconComp = found ? found.Icon : Tag;
  return <IconComp className={className} />;
}
