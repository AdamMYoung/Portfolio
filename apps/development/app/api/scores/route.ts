import { state } from "../../shared/server";

export const dynamic = "force-dynamic";
export const GET = () => state.readScores();
export const POST = (req: Request) => state.addScore(req);
