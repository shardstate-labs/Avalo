import { EscrowState } from "@cec/sdk";

/**
 * Spanish UI labels. The SDK keeps English labels (developer-facing); the consumer app
 * speaks one language consistently. A proper i18n layer (next-intl) with a language
 * selector is post-MVP — until then, todo en español.
 */
export const stateLabelEs: Record<EscrowState, string> = {
  [EscrowState.Pending]: "Pendiente de firma",
  [EscrowState.AwaitingDelivery]: "Esperando entrega",
  [EscrowState.Active]: "Activa",
  [EscrowState.Completed]: "Completada",
  [EscrowState.Defaulted]: "En default",
  [EscrowState.Cancelled]: "Cancelada",
  [EscrowState.Settled]: "Liquidada",
  [EscrowState.Disputed]: "En disputa",
};
