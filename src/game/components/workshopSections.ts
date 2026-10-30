import { Flame, Hammer, LibraryBig, Store, type LucideIcon } from "lucide-react";
import type { WorkshopSection } from "../types";

/** Navegação principal; os IDs internos continuam compatíveis com saves e rotas antigas. */
export const WORKSHOP_SECTIONS: Array<{
  id: WorkshopSection;
  label: string;
  title: string;
  Icon: LucideIcon;
}> = [
  { id: "forgePrep", label: "Forjar", title: "Forjar", Icon: Hammer },
  { id: "collection", label: "Arsenal", title: "Arsenal", Icon: LibraryBig },
  { id: "craft", label: "Fundição", title: "Fundição", Icon: Flame },
  { id: "shop", label: "Loja", title: "Loja", Icon: Store },
];
