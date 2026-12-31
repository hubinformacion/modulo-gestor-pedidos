import { CampusLocation } from "@/components/orders/purchase/campus-location";
import { Field, RadioCard, SelectField, type FieldErrors } from "@/components/ui/form-fields";
import { departments, districtsFor, provincesFor } from "@/modules/orders/domain/geography";
import { courierEstimate } from "@/modules/orders/domain/courier";
import { resolveRecipient } from "@/modules/orders/domain/recipient";
import type { BuyerDraft, Campus, DeliveryDraft } from "@/modules/orders/domain/types";

export function DeliveryStep({
  delivery,
  campuses,
  errors,
  onChange,
  buyer,
  staffRegistration = false,
}: {
  delivery: DeliveryDraft;
  campuses: Campus[];
  errors: FieldErrors;
  onChange: (value: DeliveryDraft) => void;
  buyer: BuyerDraft;
  staffRegistration?: boolean;
}) {
  const pickupCampuses = campuses.filter((campus) => campus.libraryAddress.trim());
  const campus = pickupCampuses.find((option) => option.id === delivery.campus);
  const recipient = resolveRecipient(delivery, buyer);
  function set<K extends keyof DeliveryDraft>(key: K, value: DeliveryDraft[K]) {
    onChange({ ...delivery, [key]: value });
  }
  function changeType(type: DeliveryDraft["type"]) {
    onChange({ ...delivery, type, campus: "", department: "", province: "", district: "", address: "", reference: "" });
  }
  return (
    <div className={staffRegistration ? "space-y-4" : "space-y-7"}>
      <fieldset>
        <legend className="mb-3 text-xs font-medium">Modalidad de entrega</legend>
        <div className="grid gap-3 sm:grid-cols-2">
          <RadioCard
            name="delivery-type"
            value="delivery"
            checked={delivery.type === "delivery"}
            onChange={() => changeType("delivery")}
            title="Envío a domicilio"
            description={staffRegistration ? "En la dirección indicada." : "Recibe tu pedido en la dirección indicada."}
          />
          <RadioCard
            name="delivery-type"
            value="recojo_campus"
            checked={delivery.type === "recojo_campus"}
            onChange={() => changeType("recojo_campus")}
            disabled={pickupCampuses.length === 0}
            title="Recojo en campus"
            description={
              staffRegistration ? "En la biblioteca del campus elegido." : "Recoge en la biblioteca del campus elegido."
            }
          />
        </div>
        {pickupCampuses.length === 0 ? (
          <p className="mt-3 text-xs leading-5 text-muted-foreground">
            El recojo estará disponible cuando se habiliten las bibliotecas.
          </p>
        ) : null}
      </fieldset>
      {delivery.type === "recojo_campus" ? (
        <div>
          <SelectField
            id="delivery-campus"
            label="Campus de recojo"
            value={delivery.campus}
            onValueChange={(value) => set("campus", value)}
            error={errors.campus}
            required
          >
            <option value="">Selecciona un campus</option>
            {pickupCampuses.map((option) => (
              <option key={option.id} value={option.id}>
                {option.name}
              </option>
            ))}
          </SelectField>
          {campus && !staffRegistration ? (
            <div className="mt-4">
              <CampusLocation campus={campus} />
            </div>
          ) : null}
          {campus && staffRegistration ? (
            <p className="mt-2 text-sm text-muted-foreground">{campus.libraryAddress}</p>
          ) : null}
        </div>
      ) : (
        <>
          <div className={staffRegistration ? "grid gap-4 sm:grid-cols-2 xl:grid-cols-3" : "grid gap-5 sm:grid-cols-2"}>
            <SelectField
              id="delivery-department"
              label="Departamento"
              value={delivery.department}
              onValueChange={(value) => onChange({ ...delivery, department: value, province: "", district: "" })}
              error={errors.department}
              required
            >
              <option value="">Selecciona el departamento</option>
              {departments.map((option) => (
                <option key={option.id} value={option.id}>
                  {option.name}
                </option>
              ))}
            </SelectField>
            <SelectField
              id="delivery-province"
              label="Provincia"
              value={delivery.province}
              onValueChange={(value) => onChange({ ...delivery, province: value, district: "" })}
              disabled={!delivery.department}
              error={errors.province}
              required
            >
              <option value="">Selecciona la provincia</option>
              {provincesFor(delivery.department).map((option) => (
                <option key={option.id} value={option.id}>
                  {option.name}
                </option>
              ))}
            </SelectField>
            <SelectField
              id="delivery-district"
              label="Distrito"
              value={delivery.district}
              onValueChange={(value) => set("district", value)}
              disabled={!delivery.province}
              error={errors.district}
              required
            >
              <option value="">Selecciona el distrito</option>
              {districtsFor(delivery.province).map((option) => (
                <option key={option.id} value={option.id}>
                  {option.name}
                </option>
              ))}
            </SelectField>
          </div>
          <Field
            id="delivery-address"
            placeholder="Ej. Av. Los Cedros 123, departamento 402"
            label="Dirección completa"
            autoComplete="street-address"
            value={delivery.address}
            onChange={(event) => set("address", event.target.value)}
            error={errors.address}
            maxLength={300}
            hint="Calle, número y departamento, si corresponde."
            required
          />
          <Field
            id="delivery-reference"
            placeholder="Ej. Frente al parque, puerta azul"
            label="Referencia (opcional)"
            value={delivery.reference}
            onChange={(event) => set("reference", event.target.value)}
            error={errors.reference}
            maxLength={300}
          />
        </>
      )}
      {!staffRegistration && delivery.type === "delivery" ? (
        <p className="rounded-sm bg-secondary/30 p-4 text-xs leading-6 text-muted-foreground">
          {courierEstimate(null)}
        </p>
      ) : null}
      <fieldset className={staffRegistration ? "border-t border-border pt-4" : "border-t border-border pt-6"}>
        <legend className="sr-only">Persona que {delivery.type === "recojo_campus" ? "recoge" : "recibe"}</legend>
        <p className="mb-3 text-xs font-medium">
          ¿Quién {delivery.type === "recojo_campus" ? "recoge" : "recibe"} el pedido?
        </p>
        <div className="grid gap-3 sm:grid-cols-2">
          <RadioCard
            name="recipient-type"
            value="comprador"
            checked={delivery.recipientType === "comprador"}
            onChange={() => set("recipientType", "comprador")}
            title={staffRegistration ? "El comprador" : "Yo"}
            description={
              buyer.name || (staffRegistration ? "Usar los datos del comprador." : "Usar mis datos de comprador.")
            }
          />
          <RadioCard
            name="recipient-type"
            value="otra_persona"
            checked={delivery.recipientType === "otra_persona"}
            onChange={() => set("recipientType", "otra_persona")}
            title="Otra persona"
            description="Indica sus datos para la entrega."
          />
        </div>
        {delivery.recipientType === "otra_persona" ? (
          <div className="mt-5 grid gap-5 sm:grid-cols-2">
            <div className="sm:col-span-2">
              <Field
                id="delivery-recipient"
                placeholder="Ej. Ana Torres López"
                label="Nombres y apellidos"
                autoComplete="section-recipient name"
                value={delivery.recipient}
                onChange={(event) => set("recipient", event.target.value)}
                error={errors.recipient}
                maxLength={160}
                required
              />
            </div>
            <Field
              id="delivery-recipient-document"
              placeholder="Ej. 12345678"
              label="DNI"
              inputMode="numeric"
              value={delivery.recipientDocument}
              onChange={(event) => set("recipientDocument", event.target.value)}
              error={errors.recipientDocument}
              maxLength={8}
              required
            />
            <Field
              id="delivery-recipient-phone"
              placeholder="Ej. 987654321"
              label="Teléfono"
              type="tel"
              autoComplete="section-recipient tel"
              value={delivery.recipientPhone}
              onChange={(event) => set("recipientPhone", event.target.value)}
              error={errors.recipientPhone}
              maxLength={24}
              required
            />
          </div>
        ) : !staffRegistration ? (
          <p className="mt-4 text-xs leading-6 text-muted-foreground">
            Documento: {recipient.document} · Teléfono: {recipient.phone}
          </p>
        ) : null}
      </fieldset>
    </div>
  );
}
