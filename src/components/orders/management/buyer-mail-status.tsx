import { buyerMailEvent, buyerMailStatus, type BuyerMail } from "@/modules/orders/domain/buyer-mail";

const dateFormat = new Intl.DateTimeFormat("es-PE", {
  dateStyle: "medium",
  timeStyle: "short",
  timeZone: "America/Lima",
});

export function BuyerMailStatus({ mails }: { mails: BuyerMail[] }) {
  if (!mails.length) return null;
  return (
    <section aria-labelledby="order-mails" className="min-w-0 border-t border-border pt-4">
      <h3 id="order-mails" className="text-sm font-semibold">
        Correos al comprador
      </h3>
      <ul className="mt-2 divide-y divide-border">
        {mails.map((mail) => (
          <li
            key={mail.id}
            className="flex flex-wrap items-start justify-between gap-x-3 gap-y-0.5 py-2 text-xs leading-5"
          >
            <div className="min-w-0">
              <p className="font-medium">{buyerMailEvent(mail)}</p>
              <p className="text-muted-foreground">{dateFormat.format(mail.createdAt)}</p>
            </div>
            <p className={["ENVIADO", "OMITIDO"].includes(mail.status) ? "text-muted-foreground" : "text-amber-900"}>
              {buyerMailStatus(mail)}
            </p>
          </li>
        ))}
      </ul>
    </section>
  );
}
