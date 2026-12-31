import { SelectField } from "@/components/ui/form-fields";
import type { PromotionRow } from "@/modules/discounts/domain/validation";

type Scope = PromotionRow["scope"];

export function PublicationScopeField({
  id,
  value,
  onChange,
}: {
  id: string;
  value: Scope;
  onChange: (value: Scope) => void;
}) {
  return (
    <SelectField
      id={id}
      label="Publicaciones incluidas"
      value={value}
      onValueChange={(next) => {
        if (next === "all" || next === "selected") onChange(next);
      }}
    >
      <option value="all">Todo el catálogo</option>
      <option value="selected">Títulos seleccionados</option>
    </SelectField>
  );
}
