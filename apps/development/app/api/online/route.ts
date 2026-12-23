import { state } from "../../shared/server";

export const dynamic = "force-dynamic";
export const POST = (req: Request) => state.here(req);
