import "server-only";

import { decryptAnswer, encryptAnswer } from "./answers";

// Handover codes use the app's existing AES-256-GCM key and envelope format.
export const encryptHandoverCode = encryptAnswer;
export const decryptHandoverCode = decryptAnswer;
