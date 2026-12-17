// Shared step-specific posture cues for the web and mobile prayer guides.
export type GuidePosture = { image: string; label: string; alt: string; detail?: string };
const raised: GuidePosture = { image: "takbir.webp", label: "Raise hands", alt: "Standing and raising the hands for takbir" };
const folded: GuidePosture = { image: "qiyam-retry.png", label: "Fold hands for recitation", alt: "Standing with folded hands for recitation", detail: "For men, place the right hand over the left below the navel." };
const sitting: GuidePosture = { image: "jalsa.webp", label: "Sitting", alt: "Sitting upright with hands on the thighs", detail: "Feet are not clearly shown: in the commonly taught Hanafi male posture, sit on the left foot with the right foot upright." };
export const guidePostures: Record<string, GuidePosture[]> = {
  "Niyyah & takbir": [raised, folded],
  "Thana / Sana": [folded],
  "Qiyam": [folded],
  "Al-Ikhlas (example)": [folded],
  "Qunut": [raised, { ...folded, label: "Fold hands and recite Qunut" }],
  "Ruku‘": [{ image: "ruku.webp", label: "Bow", alt: "Bowing with the back nearly level", detail: "Place the hands on the knees and align the head with the back; the hands are not clearly shown in this drawing." }],
  "I‘tidal": [{ image: "itidal.webp", label: "Standing after bowing", alt: "Standing upright with hands at the sides after bowing" }],
  "First sujud": [{ image: "sujud.webp", label: "First prostration", alt: "Prostrating with forehead, hands, knees and toes toward the ground", detail: "Keep the forehead and nose, palms, knees and toes on the ground as able. Both feet are not visible here." }],
  "Jalsah": [sitting],
  "Second sujud": [{ image: "sujud.webp", label: "Second prostration", alt: "Prostrating again after sitting", detail: "Keep the forehead and nose, palms, knees and toes on the ground as able. Both feet are not visible here." }],
  "Tashahhud": [
    { image: "finger-down.png", label: "La ilaha · raise", alt: "Right index finger raised during tashahhud", detail: "Raise the right index finger at la ilaha." },
    { image: "finger-touch.png", label: "Illallah · lower", alt: "Right index fingertip lowered to touch the knee during tashahhud", detail: "Lower the finger at illallah. The illustration shows it touching the knee; teachers differ on how far to lower it. The thumb and middle-finger circle is not visible." },
  ],
  "Salawat": [sitting],
  "Dua before salam": [sitting],
  "Taslim": [
    { image: "salam_right.webp", label: "First: turn right", alt: "Seated worshipper turning his head to his right" },
    { image: "salam_left.webp", label: "Then: turn left", alt: "Seated worshipper turning his head to his left" },
  ],
};
