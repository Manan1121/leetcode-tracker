import { createListSchema } from "@/lib/validations/practice";
import { route } from "@/server/api";
import { createList } from "@/server/lists";

export const POST = route(createListSchema, ({ user, input }) => createList(user.id, input));
