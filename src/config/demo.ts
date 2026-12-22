import type { Invitation, Photo } from "./types";
const t = (en: string, te: string) => ({ en, te });
const image = (
  file: string,
  en: string,
  te: string,
  position = "50% 50%",
  mobile = position,
): Photo => ({
  src: "/images/" + file + ".webp",
  alt: t(en, te),
  position,
  mobile,
});
const venue = {
  city: t("Hyderabad", "హైదరాబాద్"),
  space: t("Main Lawns", "ప్రధాన ప్రాంగణం"),
  name: t("Taj Falaknuma Palace", "తాజ్ ఫలక్‌నుమా ప్యాలెస్"),
  address: t(
    "Engine Bowli, Falaknuma, Hyderabad, Telangana 500053",
    "ఇంజిన్ బౌలి, ఫలక్‌నుమా, హైదరాబాద్, తెలంగాణ 500053",
  ),
  map: "https://www.google.com/maps/search/?api=1&query=Taj+Falaknuma+Palace+Hyderabad+Telangana+500053",
  photo: image(
    "venue",
    "An artist’s impression of the palace gardens",
    "ప్యాలెస్ తోటల కళాత్మక చిత్రం",
  ),
};
const at = (en: string, te: string) => ({ ...venue, name: t(en, te) });
const wedding = "2027-02-16T08:45:00+05:30";
export const invitation: Invitation = {
  id: "union-ar-2027",
  slug: "ananya-rishi",
  mode: "demo",
  language: "en",
  accent: "olive",
  opening: true,
  letter: [
    t(
      "Somewhere between our first cup of coffee and a year of Sunday breakfasts, we decided we wanted every Sunday together.",
      "కాఫీ తాగుతూ మొదలైన మా పరిచయం, ప్రతి ఆదివారం కలిసి టిఫిన్ చేసేంత స్నేహంగా మారింది. అలా ఓ ఏడాది గడిచేసరికి, జీవితమంతా ఇలాగే కలిసి ఉండాలనిపించింది.",
    ),
    t(
      "Now we’re getting married on a Tuesday. And the morning we keep imagining is the one where we look up from the mandapam and see you there.",
      "మా పెళ్లి మాత్రం మంగళవారం! ఆ ఉదయం పెళ్లి పీటల మీద నుంచి చూస్తే ఎదురుగా మీరు ఉండాలి. మా సంతోషాన్ని మీతో పంచుకోవాలి.",
    ),
    t(
      "Come early, stay for the stories, and save us a seat at breakfast.",
      "కాస్త ముందే రండి. తీరిగ్గా కబుర్లు చెప్పుకుందాం. కలిసి టిఫిన్ చేద్దాం.",
    ),
  ],
  invocation: t("Sri Ganeshaya Namaha", "శ్రీ గణేశాయ నమః"),
  ritual: image(
    "talambralu",
    "Turmeric rice and jasmine for the talambralu ritual",
    "తలంబ్రాల బియ్యం, మల్లెపూలు",
  ),
  travel: {
    arrival: t(
      "Please ask your driver for Taj Falaknuma Palace, Engine Bowli. Once you arrive, join us on the Main Lawns.",
      "తాజ్ ఫలక్‌నుమా ప్యాలెస్, ఇంజిన్ బౌలి వద్ద దిగి ప్రధాన ప్రాంగణానికి రండి.",
    ),
    stay: t(
      "If you’re travelling to Hyderabad, we suggest arriving the evening before. For a stay at the palace, please check availability directly with the hotel.",
      "హైదరాబాద్‌కు దూరం నుంచి వస్తుంటే ముందు రోజు సాయంత్రమే చేరుకోండి. ప్యాలెస్‌లో బస చేయాలనుకుంటే గదుల వివరాలకు హోటల్‌ను సంప్రదించండి.",
    ),
    hotel:
      "https://www.tajhotels.com/en-in/hotels/taj-falaknuma-palace-hyderabad",
  },
  coverLine: t("Join us for our wedding", "మా పెళ్లికి మీరు రావాలి"),
  arrival: "2027-02-16T08:15:00+05:30",
  celebrationInvite: t(
    "We’d love you to join us for each of these celebrations.",
    "ఈ వేడుకలన్నింటికీ మీరు సకుటుంబంగా రావాలని కోరుకుంటున్నాం.",
  ),
  wedding,
  durationMinutes: 120,
  zone: "Asia/Kolkata",
  hero: image(
    "hero",
    "Ananya rests her head on Rishi’s shoulder in a sunlit garden",
    "సాయంత్రపు వెలుగులో రిషి భుజంపై తల వాల్చిన అనన్య",
    "50% 28%",
    "74% 50%",
  ),
  bride: {
    name: t("Ananya", "అనన్య"),
    parents: t(
      "Daughter of\nSri Venkatesh Rao & Smt. Lalitha",
      "శ్రీ వెంకటేష్ రావు, శ్రీమతి లలితల\nకుమార్తె",
    ),
    bio: t(
      "“He still saves me the crispy edge of his dosa.”",
      "“ఇప్పటికీ తన దోసెలో కరకరలాడే అంచు నా కోసం దాచిపెడతాడు.”",
    ),
    photo: image(
      "bride",
      "Ananya smiling, with jasmine in her hair",
      "మల్లెపూలు ధరించిన అనన్య",
      "50% 32%",
    ),
  },
  groom: {
    name: t("Rishi", "రిషి"),
    parents: t(
      "Son of\nSri Srinivas Reddy & Smt. Padma",
      "శ్రీ శ్రీనివాస్ రెడ్డి, శ్రీమతి పద్మల\nకుమారుడు",
    ),
    bio: t(
      "“She can make a ten-minute walk last all morning.”",
      "“తనతో పది నిమిషాలు నడుద్దామని బయలుదేరితే మధ్యాహ్నం అయిపోతుంది.”",
    ),
    photo: image(
      "groom",
      "Rishi in an ivory kurta",
      "ఐవరీ రంగు కుర్తాలో రిషి",
      "50% 32%",
    ),
  },
  blessing: t("With the blessings of our families", "మా పెద్దల ఆశీస్సులతో"),
  invitation: t(
    "We invite you and your family to witness our marriage\nand bless us as we begin our life together.",
    "మా వివాహానికి మీరు సకుటుంబంగా విచ్చేసి\nమమ్మల్ని ఆశీర్వదించవలసిందిగా కోరుకుంటున్నాం.",
  ),
  story: {
    title: t("It began with a Sunday breakfast.", "ఆదివారం అల్పాహారంతో మొదలైన మా కథ."),
    photo: image(
      "story",
      "Ananya and Rishi walking through the garden",
      "తోటలో కలిసి నడుస్తున్న అనన్య, రిషి",
    ),
    weave: "/images/story-mono.webp",
    body: t(
      "Our parents introduced us over coffee. Neither of us knew what to say until we disagreed about where to find Hyderabad’s best dosa. The only fair thing to do was try both places.",
      "మా పెద్దలు మమ్మల్ని పరిచయం చేసిన రోజు కాఫీ తాగుతూ కూర్చున్నాం. మొదట ఏం మాట్లాడాలో తోచలేదు. హైదరాబాద్‌లో దోసె ఎక్కడ బాగుంటుందన్న దగ్గర ఇద్దరి అభిప్రాయాలు వేరయ్యాయి. రెండు చోట్లా తిని చూద్దామనుకున్నాం.",
    ),
    milestones: [
      t(
        "Two Sundays turned into a year of breakfasts and long walks. Back at our first table, Rishi asked, “How about every Sunday?” Ananya said yes before the coffee arrived.",
        "రెండు ఆదివారాలు కాస్తా ఏడాది గడిచిపోయింది. ప్రతి వారం కలిసి టిఫిన్ చేసి కబుర్లు చెప్పుకుంటూ నడిచేవాళ్లం. మొదటిసారి కూర్చున్న బల్ల దగ్గరే రిషి అడిగాడు, “జీవితాంతం ప్రతి ఆదివారం ఇలాగే గడుపుదామా?” కాఫీ రాకముందే అనన్య సరేనంది.",
      ),
      t(
        "You’ll have to ask us at the wedding which dosa won.",
        "ఏ దోసె గెలిచిందో పెళ్లిలో మమ్మల్ని అడగండి.",
      ),
    ],
  },
  venue,
  events: [
    {
      title: t("Haldi", "పసుపు వేడుక"),
      start: "2027-02-14T10:00:00+05:30",
      venue: at("Poolside Lawn", "పూల్‌సైడ్ లాన్"),
      photo: image("haldi", "Turmeric and marigolds", "పసుపు, బంతిపూలు"),
    },
    {
      title: t("Mehendi", "గోరింటాకు"),
      start: "2027-02-14T16:00:00+05:30",
      venue: at("Rajasthani Gardens", "రాజస్థానీ గార్డెన్స్"),
      photo: image(
        "mehendi",
        "Intricate mehendi on the bride’s palms",
        "వధువు చేతులపై గోరింటాకు",
      ),
    },
    {
      title: t("Sangeet", "సంగీత్"),
      minutes: 180,
      start: "2027-02-15T19:00:00+05:30",
      venue: at("Durbar Hall", "దర్బార్ హాల్"),
      photo: image("sangeet", "Garden lights at dusk", "సంధ్యా సమయంలో దీపాలు"),
    },
    {
      title: t("Wedding", "వివాహం"),
      start: wedding,
      ceremony: true,
      venue: { ...venue, name: venue.space },
      photo: image(
        "wedding",
        "Jasmine and rose garlands",
        "మల్లె, గులాబీ పూల మాలలు",
      ),
    },
  ],
  gallery: [
    image("portrait", "Ananya and Rishi, cheek to cheek", "ఒకరి చెంత ఒకరు"),
    image("hands", "The couple holding hands", "చేయి చేయి కలిపిన జంట"),
    image(
      "steps",
      "A quiet moment on the steps",
      "మెట్లపై కబుర్లు చెప్పుకుంటున్న జంట",
    ),
  ],
  music: { src: "/song.mp3", label: "/images/record-label.webp" },
  rsvp: {
    limit: 6,
    intro: t(
      "We’re saving a place for you at our wedding.",
      "మా పెళ్లిలో మీ కోసం ఎదురుచూస్తుంటాం.",
    ),
  },
  closing: {
    text: t("With all our love", "ప్రేమతో"),
    thanks: t(
      "Thank you for being part of our lives. When we look up from the mandapam, we hope to see you there.",
      "మా జీవితాల్లో భాగమైనందుకు ధన్యవాదాలు. పెళ్లి పీటల మీద నుంచి చూస్తే ఎదురుగా మీరు ఉండాలని మా కోరిక.",
    ),
    heirloomThanks: t(
      "When we tell the story of that Tuesday, we hope you’ll be in it.",
      "మా పెళ్లి రోజు కథలో మీరూ ఉండాలి. మీ రాక కోసం ఎదురుచూస్తూ…",
    ),
    signature: t("and both our families", "మరియు మా ఇరు కుటుంబాలు"),
    photo: image(
      "closing",
      "The couple watching the sunset",
      "సూర్యాస్తమయాన్ని చూస్తున్న జంట",
      "50% 50%",
      "28% 50%",
    ),
  },
  first: {
    envelope: {
      greeting: t("A wedding invitation from", "మా పెళ్లి పిలుపు"),
      addressee: t("For you, with love", "మీ కోసం, ప్రేమతో"),
      open: t("Open the invitation", "ఆహ్వాన పత్రిక తెరవండి"),
    },
    tagline: t("Are getting married", "వివాహం చేసుకుంటున్నారు"),
    welcome: t(
      "We cordially invite you to\ncelebrate our wedding",
      "మా వివాహ మహోత్సవానికి మిమ్మల్ని\nసాదరంగా ఆహ్వానిస్తున్నాము",
    ),
    coupleTitle: t("Two sides *of us*", "ఒకరి గురించి మరొకరం"),
    storyTitle: t(
      "Two lives.\nOne beautiful beginning.",
      "రెండు జీవితాలు.\nఒక అందమైన ఆరంభం.",
    ),
    storyIntro: t(
      "Our families introduced us over coffee. We were both a little nervous, so we talked about the best place for dosa in Hyderabad. By the time the cups were empty, we’d made plans for breakfast.",
      "మా పెద్దలు మమ్మల్ని పరిచయం చేసిన రోజు కాఫీ తాగుతూ కూర్చున్నాం. మొదట ఏం మాట్లాడాలో తోచలేదు. హైదరాబాద్‌లో దోసె ఎక్కడ బాగుంటుందన్న దగ్గర ఇద్దరి అభిప్రాయాలు వేరయ్యాయి. రెండు చోట్లా తిని చూద్దామనుకున్నాం.",
    ),
    rsvpTitle: t("Kindly RSVP", "మీ రాకను తెలియజేయండి"),
    rsvpIntro: t(
      "We’d love to know if you can join us.",
      "మీరు వస్తారో లేదో మాకు తెలియజేయండి.",
    ),
    closing: t(
      "Together,\nwith you beside us.",
      "మీ అందరి సమక్షంలో,\nమేమిద్దరం ఒక్కటవుతున్నాం.",
    ),
    ring: t("Together always", "కలకాలం ఒకరికొకరు"),
  },
  show: {
    couple: true,
    story: true,
    events: true,
    countdown: true,
    gallery: true,
    music: true,
    rsvp: true,
    sampleLabel: true,
  },
  seo: {
    title: t("Ananya & Rishi · The Union", "అనన్య & రిషి · ది యూనియన్"),
    description: t(
      "Join us for our wedding on 16 February 2027 at Taj Falaknuma Palace, Hyderabad.",
      "ఫిబ్రవరి 16, 2027న హైదరాబాద్ తాజ్ ఫలక్‌నుమా ప్యాలెస్‌లో మా వివాహానికి విచ్చేయండి.",
    ),
  },
};
