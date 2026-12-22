export type Language = "en" | "te";
export type Copy = Record<Language, string>;
export type Photo = {
  src: string;
  alt: Copy;
  position?: string;
  mobile?: string;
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
  accent: "olive" | "wine";
  bride: Person;
  groom: Person;
  hero: Photo;
  letter?: Copy[];
  opening: boolean;
  ritual?: Photo;
  travel?: { arrival: Copy; stay: Copy; hotel?: string };
  voice?: { src: string; transcript: Copy };
  coverLine: Copy;
  arrival?: string;
  celebrationInvite: Copy;
  wedding: string;
  durationMinutes: number;
  zone: string;
  blessing: Copy;
  invocation?: Copy;
  invitation: Copy;
  story?: {
    title: Copy;
    body: Copy;
    milestones?: Copy[];
    photo: Photo;
    // Black-and-white copy of the photo, woven over it in the default edition.
    weave?: string;
  };
  events: Celebration[];
  venue: Place & { photo: Photo; city: Copy; space?: Copy };
  gallery?: Photo[];
  // The default edition shows the label on a record that turns with the music.
  music?: { src: string; label?: string };
  rsvp?: { limit: number; intro: Copy };
  closing: {
    heirloomThanks?: Copy;
    text: Copy;
    thanks: Copy;
    signature: Copy;
    photo: Photo;
    contact?: { label: Copy; href: string };
    credit?: string;
  };
  // Wording used only by the default, photo-led edition.
  first: {
    // The sealed opening. addressee is used when the link carries no guest name.
    envelope: { greeting: Copy; addressee: Copy; open: Copy };
    tagline: Copy;
    welcome: Copy;
    // Text between asterisks is set in italics.
    coupleTitle: Copy;
    storyTitle: Copy;
    storyIntro: Copy;
    rsvpTitle: Copy;
    rsvpIntro: Copy;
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
    rsvp: boolean;
    sampleLabel: boolean;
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
