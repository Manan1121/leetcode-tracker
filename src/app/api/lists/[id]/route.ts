import { updateListSchema } from "@/lib/validations/practice";
import { route } from "@/server/api";
import { deleteList, updateList } from "@/server/lists";

export const PATCH = route<typeof updateListSchema, { id: string }>(updateListSchema, ({ user, params, input }) => updateList(user.id, params.id, input));
export const DELETE = route<never, { id: string }>(null, ({ user, params }) => deleteList(user.id, params.id));
