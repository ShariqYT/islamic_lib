import { randomUUID } from "node:crypto";
import { apiErrorResponse } from "@/lib/api/errors";
import { consumeAuthAttempt } from "@/lib/auth/rate-limit";
import { requirePermission } from "@/lib/auth/require-permission";
import { isSameOriginRequest } from "@/lib/auth/same-origin";
import { connectToDatabase } from "@/lib/db/connect";
import {
  createPrivateAudioReadUrl,
  createPrivateAudioUploadUrl,
  deletePrivateAudioObject,
  verifyPrivateArtworkUpload,
} from "@/lib/storage/r2";
import { artworkContentTypes, hasSupportedArtworkSignature } from "@/lib/validation/submission";
import { profileAvatarRequestSchema } from "@/lib/validation/account-avatar";
import { UserModel } from "@/models/user";

const noStore = { "Cache-Control": "private, no-store" };
const extensionByContentType: Record<(typeof artworkContentTypes)[number], string> = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
};

function avatarUrl(objectKey: string | null | undefined) {
  const version = objectKey?.split("/").at(-1);
  return version ? `/api/account/avatar?v=${encodeURIComponent(version)}` : null;
}

function isOwnedAvatarKey(userId: string, objectKey: string, contentType: (typeof artworkContentTypes)[number]) {
  const prefix = `user-avatars/${userId}/`;
  const extension = extensionByContentType[contentType];
  const filename = objectKey.startsWith(prefix) ? objectKey.slice(prefix.length) : "";
  return new RegExp(`^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}\\.${extension}$`, "u").test(filename);
}

export async function GET() {
  try {
    const sessionUser = await requirePermission("account:manage-own");
    await connectToDatabase();
    const user = await UserModel.findOne({ _id: sessionUser.id, status: "ACTIVE" }).select("+avatarObjectKey").lean();
    if (!user?.avatarObjectKey) return Response.json({ error: "No profile photo is set." }, { status: 404, headers: noStore });
    const signedUrl = await createPrivateAudioReadUrl(user.avatarObjectKey, 300);
    return new Response(null, {
      status: 302,
      headers: {
        Location: signedUrl,
        ...noStore,
        "Referrer-Policy": "no-referrer",
        "X-Content-Type-Options": "nosniff",
      },
    });
  } catch (error) {
    return apiErrorResponse(error, "Could not load your profile photo.");
  }
}

export async function POST(request: Request) {
  if (!isSameOriginRequest(request)) return Response.json({ error: "Request origin could not be verified." }, { status: 403, headers: noStore });
  try {
    const sessionUser = await requirePermission("account:manage-own", request);
    const parsed = profileAvatarRequestSchema.safeParse(await request.json().catch(() => null));
    if (!parsed.success) return Response.json({ error: "Choose a JPEG, PNG, or WebP photo up to 3 MB." }, { status: 400, headers: noStore });

    if (parsed.data.action === "prepare") {
      const allowed = await consumeAuthAttempt({
        purpose: "profile-avatar",
        email: sessionUser.id,
        request,
        limit: 12,
        windowSeconds: 60 * 60,
      });
      if (!allowed) return Response.json({ error: "Photo upload limit reached. Try again later." }, { status: 429, headers: noStore });

      const contentType = parsed.data.contentType;
      const objectKey = `user-avatars/${sessionUser.id}/${randomUUID()}.${extensionByContentType[contentType]}`;
      const uploadUrl = await createPrivateAudioUploadUrl({
        key: objectKey,
        contentType,
        contentLength: parsed.data.sizeBytes,
      });
      return Response.json({ uploadUrl, objectKey, expiresInSeconds: 600 }, { headers: noStore });
    }

    const { objectKey, contentType, sizeBytes } = parsed.data;
    if (!isOwnedAvatarKey(sessionUser.id, objectKey, contentType)) {
      return Response.json({ error: "The uploaded photo could not be matched to your account." }, { status: 400, headers: noStore });
    }

    await verifyPrivateArtworkUpload({
      key: objectKey,
      contentType,
      contentLength: sizeBytes,
      signatureCheck: (bytes) => hasSupportedArtworkSignature(contentType, bytes),
    });

    await connectToDatabase();
    const previous = await UserModel.findOne({ _id: sessionUser.id, status: "ACTIVE" }).select("+avatarObjectKey").lean();
    if (!previous) {
      await deletePrivateAudioObject(objectKey).catch(() => undefined);
      return Response.json({ error: "Your account is no longer active." }, { status: 401, headers: noStore });
    }

    try {
      const updated = await UserModel.updateOne(
        { _id: sessionUser.id, status: "ACTIVE" },
        { $set: { avatarObjectKey: objectKey } },
      );
      if (!updated.modifiedCount) throw new Error("Profile photo could not be saved.");
    } catch (error) {
      await deletePrivateAudioObject(objectKey).catch(() => undefined);
      throw error;
    }

    if (previous.avatarObjectKey && previous.avatarObjectKey !== objectKey) {
      await deletePrivateAudioObject(previous.avatarObjectKey).catch(() => undefined);
    }
    return Response.json({ avatarUrl: avatarUrl(objectKey) }, { headers: noStore });
  } catch (error) {
    return apiErrorResponse(error, "Could not update your profile photo.");
  }
}

export async function DELETE(request: Request) {
  if (!isSameOriginRequest(request)) return Response.json({ error: "Request origin could not be verified." }, { status: 403, headers: noStore });
  try {
    const sessionUser = await requirePermission("account:manage-own", request);
    await connectToDatabase();
    const user = await UserModel.findOneAndUpdate(
      { _id: sessionUser.id, status: "ACTIVE" },
      { $unset: { avatarObjectKey: "" } },
      { returnDocument: "before" },
    ).select("+avatarObjectKey").lean();
    if (!user) return Response.json({ error: "Your account is no longer active." }, { status: 401, headers: noStore });
    if (user.avatarObjectKey) await deletePrivateAudioObject(user.avatarObjectKey).catch(() => undefined);
    return Response.json({ avatarUrl: null }, { headers: noStore });
  } catch (error) {
    return apiErrorResponse(error, "Could not remove your profile photo.");
  }
}
