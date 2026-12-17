import type { Locale } from "../config";
import { en, type Dictionary } from "./en";
import { id } from "./id";

export type { Dictionary, NotificationData } from "./en";

/** Both dictionaries are small, so they are bundled directly (they hold functions, which can't cross the server→client boundary as props). */
export const dictionaries: Record<Locale, Dictionary> = { en, id };
