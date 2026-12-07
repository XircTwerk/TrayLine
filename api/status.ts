import type { IncomingMessage, ServerResponse } from "node:http";
import { handleStatus, writeNodeResponse } from "../server/http";

export default function handler(_req: IncomingMessage, res: ServerResponse): void {
  void writeNodeResponse(res, handleStatus());
}
