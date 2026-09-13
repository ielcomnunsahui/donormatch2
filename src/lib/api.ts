import { FunctionsHttpError } from "@supabase/supabase-js";
import { supabase } from "@/integrations/supabase/client";

/** Calls an edge function and surfaces the real server error message. */
export async function callFunction<T>(name: string, body: Record<string, unknown>): Promise<T> {
  const { data, error } = await supabase.functions.invoke(name, { body });
  if (error) {
    let message = error.message;
    if (error instanceof FunctionsHttpError) {
      const text = await error.context.text();
      try {
        const parsed = JSON.parse(text);
        message =
          typeof parsed.error === "string"
            ? parsed.error
            : parsed.error
              ? Object.values(parsed.error).flat().join(", ")
              : text;
      } catch {
        message = text || message;
      }
    }
    throw new Error(message);
  }
  return data as T;
}
