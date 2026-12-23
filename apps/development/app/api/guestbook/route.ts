import { state } from "../../shared/server";

export const dynamic = "force-dynamic";
export const GET = () => state.readGuestbook();
export const POST = (req: Request) => state.signGuestbook(req);
