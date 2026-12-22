import { invitation as i } from "@/config/demo";
import type { Language } from "@/config/types";
import { format, time } from "./dates";
export async function download(l: Language, guest: string, print = false) {
  const canvas = document.createElement("canvas");
  // 5 by 7 inches at 300 pixels per inch.
  canvas.width = print ? 1500 : 1200;
  canvas.height = print ? 2100 : 1800;
  const c = canvas.getContext("2d")!;
  if (print) {
    c.scale(7 / 6, 7 / 6);
    c.translate(300 / 7, 0);
  }
  const [picture, border, crest] = await Promise.all(
    [i.hero.src, "/images/jasmine.webp", ...(print ? ["/cypher.svg"] : [])].map(
      async (src) => {
        const img = new Image();
        img.src = src;
        await img.decode();
        return img;
      },
    ),
  );
  await document.fonts.ready;
  c.fillStyle = "#fdf2de";
  c.fillRect(-44, 0, 1288, 1800);
  if (print) c.drawImage(border, -44, 0, 1288, 540);
  else c.drawImage(border, 0, 0, 1200, 512);
  c.textAlign = "center";
  c.fillStyle = "#692e3c";
  function line(
    value: string,
    y: number,
    size: number,
    font = "Jost Variable",
  ) {
    c.font = size + 'px "' + font + '", NTR, serif';
    c.fillText(value, 600, y, 1060);
  }
  const en = l === "en";
  line(
    guest ? (en ? "Dear " + guest : "ప్రియమైన " + guest + " గారికి") : i.blessing[l],
    print ? 222 : 210,
    print ? 50 : 52,
    "Cormorant Garamond",
  );
  line(
    i.bride.name[l] + " & " + i.groom.name[l],
    373,
    124,
    "Cormorant Garamond",
  );
  line(i.coverLine[l], 470, 46);
  c.save();
  c.beginPath();
  c.roundRect(90, 550, 1020, 575, 4);
  c.clip();
  const scale = Math.max(1020 / picture.width, 575 / picture.height);
  c.drawImage(
    picture,
    90 + (1020 - scale * picture.width) * 0.75,
    550 + (575 - scale * picture.height) * 0.5,
    picture.width * scale,
    picture.height * scale,
  );
  c.restore();
  line(format(i.wedding, i.zone, l), 1260, 83, "Cormorant Garamond");
  line(
    (en ? "Muhurtham" : "సుముహూర్తం") + " · " + time(i.wedding, i.zone, l),
    1344,
    48,
  );
  if (i.arrival)
    line(
      (en ? "Please be seated by " : "ఆసీనులు కావలసిన సమయం ") +
        time(i.arrival, i.zone, l),
      1415,
      36,
    );
  line(
    [i.venue.space?.[l], i.venue.name[l]].filter(Boolean).join(", "),
    1555,
    58,
    "Cormorant Garamond",
  );
  line(i.venue.address[l], 1635, 34);
  c.strokeStyle = "#b9a489";
  c.lineWidth = 2;
  if (!print) {
    c.strokeRect(35, 35, 1130, 1730);
    const link = document.createElement("a");
    link.href = canvas.toDataURL("image/jpeg", 0.94);
    link.download = i.slug + "-" + l + ".jpg";
    link.click();
    return;
  }
  c.strokeRect(2, 44, 1196, 1712);
  c.strokeRect(13, 55, 1174, 1690);
  if (i.bride.name.en.startsWith("A") && i.groom.name.en.startsWith("R")) {
    c.beginPath();
    c.arc(600, 109, 61, 0, Math.PI * 2);
    c.fill();
    c.drawImage(crest, 554, 63, 92, 92);
  }
  c.fillStyle = "#692e3c";
  line(i.blessing[l], 1710, 34, "Cormorant Garamond");
  const a = document.createElement("a");
  const jpeg = await new Promise<Blob>((resolve, reject) =>
    canvas.toBlob(
      (blob) =>
        blob ? resolve(blob) : reject(new Error("JPEG export failed")),
      "image/jpeg",
      0.97,
    ),
  );
  const bytes = new Uint8Array(await jpeg.arrayBuffer());
  // Set the JFIF X and Y densities when the browser supplies that header.
  if (String.fromCharCode(...bytes.slice(6, 11)) === "JFIF\0")
    bytes.set([1, 1, 44, 1, 44], 13);
  a.href = URL.createObjectURL(new Blob([bytes], { type: "image/jpeg" }));
  setTimeout(() => URL.revokeObjectURL(a.href), 30000);
  a.download = i.slug + "-" + l + ".jpg";
  a.click();
}
