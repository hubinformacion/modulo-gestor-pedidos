import { Field, RadioCard, SelectField, type FieldErrors } from "@/components/ui/form-fields";
import type { BuyerDraft, Campus } from "@/modules/orders/domain/types";

export function BuyerStep({
  buyer,
  campuses,
  errors,
  onChange,
  staffRegistration = false,
}: {
  buyer: BuyerDraft;
  campuses: Campus[];
  errors: FieldErrors;
  staffRegistration?: boolean;
  onChange: (value: BuyerDraft) => void;
}) {
  function set<K extends keyof BuyerDraft>(key: K, value: BuyerDraft[K]) {
    onChange({ ...buyer, [key]: value });
  }
  const identity = (
    <Field
      id="buyer-document"
      placeholder="Ej. 12345678"
      label="DNI, CE o pasaporte"
      value={buyer.document}
      onChange={(event) => set("document", event.target.value)}
      error={errors.document}
      maxLength={20}
      required
    />
  );
  return (
    <div className={staffRegistration ? "space-y-4" : "space-y-7"}>
      <fieldset>
        <legend className="mb-3 text-xs font-medium">Tipo de comprador</legend>
        <div className="grid gap-3 sm:grid-cols-2">
          <RadioCard
            name="buyer-type"
            value="publico_general"
            checked={buyer.type === "publico_general"}
            onChange={() => set("type", "publico_general")}
            title="Público general"
            description={staffRegistration ? "Con sus datos de contacto." : "Indica tus datos de contacto."}
          />
          <RadioCard
            name="buyer-type"
            value="comunidad_continental"
            checked={buyer.type === "comunidad_continental"}
            onChange={() => set("type", "comunidad_continental")}
            disabled={campuses.length === 0}
            title="Comunidad Continental"
            description="Con sede y correo institucional."
          />
        </div>
        {campuses.length === 0 ? (
          <p className="mt-3 text-xs leading-5 text-muted-foreground">
            La opción de comunidad estará disponible cuando se habiliten sus sedes.
          </p>
        ) : null}
      </fieldset>
      {buyer.type === "comunidad_continental" ? (
        <SelectField
          id="buyer-campus"
          label="Sede"
          value={buyer.campus}
          onValueChange={(value) => set("campus", value)}
          error={errors.campus}
          required
        >
          <option value="">{staffRegistration ? "Selecciona la sede" : "Selecciona tu sede"}</option>
          {campuses.map((campus) => (
            <option key={campus.id} value={campus.id}>
              {campus.name}
            </option>
          ))}
        </SelectField>
      ) : null}
      <div className={staffRegistration ? "grid gap-4 sm:grid-cols-2" : "grid gap-5 sm:grid-cols-2"}>
        <div className={staffRegistration ? undefined : "sm:col-span-2"}>
          <Field
            id="buyer-name"
            placeholder="Ej. María Pérez García"
            label="Nombre completo"
            autoComplete="name"
            value={buyer.name}
            onChange={(event) => set("name", event.target.value)}
            error={errors.name}
            maxLength={160}
            required
          />
        </div>
        {staffRegistration ? identity : null}
        <Field
          id="buyer-email"
          placeholder="Ej. maria@correo.com"
          label="Correo electrónico"
          type="email"
          autoComplete="email"
          value={buyer.email}
          onChange={(event) => set("email", event.target.value)}
          error={errors.email}
          hint={
            buyer.type === "comunidad_continental"
              ? "Usa el correo @continental.edu.pe."
              : staffRegistration
                ? undefined
                : "Aquí recibirás la confirmación y el seguimiento."
          }
          maxLength={254}
          required
        />
        <Field
          id="buyer-phone"
          placeholder="Ej. 987654321"
          label="Teléfono"
          type="tel"
          autoComplete="tel"
          value={buyer.phone}
          onChange={(event) => set("phone", event.target.value)}
          error={errors.phone}
          maxLength={24}
          required
        />
        {!staffRegistration ? identity : null}
      </div>
    </div>
  );
}
