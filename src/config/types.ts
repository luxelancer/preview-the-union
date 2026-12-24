export type Language = "en" | "te";
export type Copy = Record<Language, string>;
// Add a theme here, in themes.ts, themes.css and stationery.tsx.
export type Theme = "olive" | "burgundy" | "sand" | "midnight";
// A face on a photograph: how far across and down its centre is, and its radius
// against the width of the photograph, all from 0 to 1.
export type Face = [across: number, down: number, radius: number];
export type Photo = {
  src: string;
  portraitSrc?: string;
  alt: Copy;
  // Optional short words below the photograph in the album, instead of alt.
  caption?: Copy;
  position?: string;
  mobile?: string;
  // Optional, for the opening and story photographs. The mist clears from the
  // faces first and the water stays calm over them. The heart that opens the
  // story photograph holds them side by side.
  faces?: Face[];
  portraitFaces?: Face[];
};
type Person = { name: Copy; parents: Copy; bio: Copy; photo: Photo };
type Place = { name: Copy; address: Copy; map?: string };
type Celebration = {
  title: Copy;
  start: string;
  minutes?: number;
  ceremony?: boolean;
  venue: Place;
  photo?: Photo;
  note?: Copy;
  enabled?: boolean;
};
export type Invitation = {
  id: string;
  slug: string;
  mode: "demo" | "production";
  language: Language;
  // The colours and materials of the whole invitation.
  theme: Theme;
  bride: Person;
  groom: Person;
  // Without it, the opening shows the couple's raised initials.
  hero?: Photo;
  opening: boolean;
  travel?: { arrival: Copy; stay: Copy; hotel?: string };
  arrival?: string;
  // Whom guests may call, shown under the travel notes.
  families?: { side: Copy; name: Copy; phone: string }[];
  wedding: string;
  durationMinutes: number;
  zone: string;
  blessing: Copy;
  story?: {
    milestones?: Copy[];
    photo: Photo;
  };
  events: Celebration[];
  // Without a photo, a pin on a drawn map takes its place.
  venue: Place & { photo?: Photo; city: Copy; space?: Copy };
  gallery?: Photo[];
  // The label is the picture on a record that turns with the music.
  music?: { src: string; label?: string };
  // With a WhatsApp number, replies open there, ready for the guest to send.
  // Start it with + and the country code. Without one, the site sends them.
  reply?: { limit: number; whatsapp?: string };
  closing: {
    photo: Photo;
    contact?: { label: Copy; href: string };
    credit?: string;
    enquiry?: string;
  };
  // The wording of the page, in the order it appears.
  first: {
    // The sealed opening. addressee is used when the link carries no guest name.
    envelope: { greeting: Copy; addressee: Copy; open: Copy };
    tagline: Copy;
    welcome: Copy;
    // Text between asterisks is set in italics.
    coupleTitle: Copy;
    storyTitle: Copy;
    storyIntro: Copy;
    replyTitle: Copy;
    replyIntro: Copy;
    closing: Copy;
    // Shown after the date. Keep it to two or three words.
    ring: Copy;
  };
  show: {
    couple: boolean;
    story: boolean;
    events: boolean;
    countdown: boolean;
    gallery: boolean;
    music: boolean;
    reply: boolean;
    sampleLabel: boolean;
    // A button for trying every theme, and links that name one. For a demo only.
    themes: boolean;
    // The language button and the Telugu page. Off, everyone sees English.
    telugu: boolean;
  };
  seo: {
    title: Copy;
    description: Copy;
    shareTitle?: Copy;
    shareDescription?: Copy;
    shareImage?: string;
    canonical?: string;
    index?: boolean;
  };
};
// data.json as it is written. An event may leave out what it shares with the
// wedding: its address and map, and the ceremony its time.
export type Details = Omit<Invitation, "events"> & {
  events?: (Omit<Celebration, "start" | "venue"> & {
    start?: string;
    venue: { name: Copy } & Partial<Place>;
  })[];
};
