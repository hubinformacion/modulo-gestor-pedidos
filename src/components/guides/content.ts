export type GuideStep = {
  title: string;
  short: string;
  description: string;
  checklist: string[];
  result: string;
  exception: string;
  href: string;
  link: string;
  optional?: boolean;
  branchLabel?: string;
};
export type RoleGuide = {
  title: string;
  intro: string;
  steps: GuideStep[];
  faq: { question: string; answer: string }[];
  reminders: string[];
};
export const managerGuide: RoleGuide = {
  title: "Atención de pedidos",
  intro:
    "Desde la primera revisión hasta la entrega. Selecciona una etapa para consultar sus acciones y condiciones. La atención requiere una cuenta personal; la cuenta maestra solo consulta los pedidos.",
  steps: [
    {
      title: "Tomar atención",
      short: "Asignar responsable",
      description: "Abre un pedido desde la bandeja y toma su atención para registrar decisiones y cambios de estado.",
      checklist: [
        "Revisa comprador, modalidad de entrega y publicaciones.",
        "Toma la atención antes de verificar pagos o registrar el despacho.",
        "Si cambias de responsable, conserva el motivo en el historial.",
      ],
      result: "El pedido tiene un gestor responsable y los cambios quedan registrados.",
      exception: "Los demás gestores pueden consultar. Las decisiones operativas las registra el responsable asignado.",
      href: "/admin/pedidos",
      link: "Abrir pedidos",
    },
    {
      title: "Revisar pagos",
      short: "Verificar depósitos",
      description: "En Pagos, consulta los comprobantes y verifica que cada depósito corresponda al importe requerido.",
      checklist: [
        "Abre los comprobantes desde su enlace privado de Drive.",
        "Aprueba o rechaza cada sello por separado; un rechazo requiere motivo.",
        "En un pedido mixto verifica los dos pagos; el envío se incluye en Universidad.",
      ],
      result: "Cuando todos los pagos requeridos están verificados, el pedido pasa a Distribución.",
      exception: "Si rechazas un pago, el comprador puede volver a cargar únicamente los comprobantes de ese sello.",
      href: "/admin/pedidos",
      link: "Consultar bandeja",
    },
    {
      title: "Coordinar emisión",
      short: "Número de boleta o factura",
      description:
        "Tras verificar el pago o registrar un pedido gratuito, el sistema solicita la emisión al buzón de Tesorería correspondiente.",
      checklist: [
        "Consulta en Pagos el resultado del envío y atiende las respuestas en el correo institucional.",
        "Registra en Pagos el número que te comparta Tesorería.",
        "Si cambia el número, registra el nuevo e indica el motivo.",
      ],
      result:
        "El comprador recibe el número por correo. En un pedido mixto, el aviso espera a que se registren ambos comprobantes.",
      exception: "Puedes continuar con la distribución y registrar los números después de entregar las publicaciones.",
      href: "/admin/pedidos",
      link: "Revisar atención",
      optional: true,
    },
    {
      title: "Distribuir",
      short: "Preparar y despachar",
      description:
        "Revisa las publicaciones y el destino antes de registrar la salida de un pedido con pagos verificados o sin costo.",
      checklist: [
        "Comprueba cantidades y dirección o biblioteca de recojo.",
        "En delivery registra el courier y la guía o enlace de seguimiento si están disponibles.",
        "En recojo registra que el pedido está listo en la biblioteca.",
      ],
      result: "El comprador recibe la actualización con el courier o la ubicación de recojo.",
      exception:
        "Antes del despacho, el responsable puede anular el pedido con un motivo. Las devoluciones de dinero se coordinan por separado.",
      href: "/admin/pedidos",
      link: "Abrir atención",
    },
    {
      title: "Confirmar entrega",
      short: "Cerrar la atención",
      description: "Registra la entrega cuando el comprador haya recibido o recogido sus publicaciones.",
      checklist: [
        "Verifica que el pedido esté despachado o listo para recoger.",
        "Si tienes una foto de constancia, adjúntala; es opcional en ambas modalidades.",
        "Confirma la entrega para registrar la fecha y notificar al comprador.",
      ],
      result: "El pedido queda entregado con su trazabilidad disponible.",
      exception: "No confirmes la entrega al despachar: son momentos distintos del proceso.",
      href: "/admin/pedidos",
      link: "Consultar pedidos",
    },
  ],
  faq: [
    {
      question: "¿Qué hago con una observación de Tesorería Recaudación?",
      answer:
        "Coordina la corrección por correo. Cuando recibas el número corregido, regístralo en Pagos con el motivo del cambio.",
    },
    {
      question: "¿Cómo registro una distribución gratuita?",
      answer:
        "En Pedidos, selecciona Pedido gratuito y completa los datos de compra y entrega. El importe queda en S/ 0.00 y el pedido entra a Distribución.",
    },
    {
      question: "¿Las notas internas se envían al comprador?",
      answer: "Las notas de Fondo Editorial quedan en el historial interno del pedido.",
    },
    {
      question: "¿Tengo que enviar cada correo manualmente?",
      answer:
        "Los cambios operativos envían sus avisos al guardarse. Si falla el aviso a Tesorería, comprueba primero el buzón de envío y coordina manualmente por correo.",
    },
    {
      question: "¿Qué hago si no salió un correo al comprador?",
      answer:
        "Consulta el estado en Correos al comprador, dentro de Atención. Si el último aviso falló, contacta al comprador y compártele su enlace de seguimiento. El siguiente aviso se envía con normalidad.",
    },
    {
      question: "¿Qué hago con los pedidos sin pago?",
      answer:
        "Filtra la bandeja por Sin pago hace más de 7 días. Contacta al comprador o toma la atención y anula el pedido con su motivo. La anulación devuelve los ejemplares al inventario.",
    },
    {
      question: "¿Cómo veo información reciente?",
      answer:
        "Usa el botón de actualizar de la pantalla. No hay refresco periódico. Guarda los borradores y termina las cargas antes de actualizar.",
    },
    {
      question: "¿Dónde gestiono catálogo y descuentos?",
      answer:
        "Inventario permite añadir y editar publicaciones por fila. Promociones programa descuentos por temporada y Cupones administra códigos. No se combinan: el pedido conserva la alternativa de mayor ahorro.",
    },
  ],
  reminders: [
    "Toma la atención antes de revisar pagos, despachar o confirmar la entrega.",
    "Emisión y logística tienen tiempos independientes.",
    "Los documentos y el historial permanecen disponibles al cerrar el pedido.",
  ],
};
