import { z } from "zod";
import { objectIdSchema } from "@/lib/validation/library";

export const playerStateSchema = z.object({
  trackIds: z.array(objectIdSchema).max(500),
  currentIndex: z.number().int().min(0).max(499),
  positionSeconds: z.number().finite().min(0).max(7_200),
  volume: z.number().finite().min(0).max(1),
  shuffle: z.boolean(),
  repeat: z.enum(["off", "all", "one"]),
}).superRefine((state, context) => {
  if (state.trackIds.length === 0 && (state.currentIndex !== 0 || state.positionSeconds !== 0)) {
    context.addIssue({ code: "custom", path: ["currentIndex"], message: "An empty queue must start at the beginning." });
  }
  if (state.trackIds.length > 0 && state.currentIndex >= state.trackIds.length) {
    context.addIssue({ code: "custom", path: ["currentIndex"], message: "Current track must be in the queue." });
  }
});

export type PlayerStateInput = z.infer<typeof playerStateSchema>;
