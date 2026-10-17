import Image from "next/image";
import { initialsFor } from "@/app/ui/initials";

type UserAvatarProps = {
  src?: string | null;
  name?: string | null;
  email?: string | null;
  size?: "default" | "lg" | "xl";
  className?: string;
};

/** Account avatar with a consistent initials fallback. Profile photos are served through an authenticated endpoint. */
export function UserAvatar({ src, name, email, size = "default", className = "" }: UserAvatarProps) {
  const classes = ["ui-avatar", size === "lg" ? "ui-avatar-lg" : size === "xl" ? "ui-avatar-xl" : "", className]
    .filter(Boolean)
    .join(" ");

  return (
    <span className={classes} aria-hidden="true">
      {src ? <Image className="user-avatar-photo" src={src} alt="" width={96} height={96} unoptimized referrerPolicy="no-referrer" /> : initialsFor(name, email)}
    </span>
  );
}
