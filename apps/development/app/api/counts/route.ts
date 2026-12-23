import { state } from "../../shared/server";

export const dynamic = "force-dynamic";
export const GET = () => state.readCounts();
export const POST = (req: Request) => state.addCount(req);
