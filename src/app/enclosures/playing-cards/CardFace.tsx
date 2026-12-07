import { driveImageUrl } from "@/lib/google/drive-client";
import { SHEET, type PlayingCard } from "@/lib/tags/playing-card";

export type FaceLabels = { en: { sex: string; year: string; description: string }; th: { sex: string; year: string; description: string } };

const mm = (n: number) => `${n}mm`;

/** One card at its printed size. A language with no text gets no heading, so English never sits under a Thai one. */
export function CardFace({ card, photo, labels }: { card: PlayingCard; photo: string | null; labels: FaceLabels }) {
  const heading = (key: "sex" | "year" | "description", has: { en: unknown; th: unknown }) =>
    [has.en ? labels.en[key] : null, has.th ? labels.th[key] : null].filter(Boolean).join(" / ");
  const both = { en: true, th: true };
  return (
    <div
      data-playing-card={card.code}
      style={{ width: mm(SHEET.cardW), height: mm(SHEET.cardH), display: "flex", overflow: "hidden", background: "#fff", color: "#000", breakInside: "avoid", lineHeight: 1.25 }}
    >
      <div style={{ width: mm(SHEET.photoW), height: "100%", flex: "none", background: "#eee" }}>
        {photo && <img src={driveImageUrl(photo, 800)} alt={card.name} style={{ width: "100%", height: "100%", objectFit: "cover", display: "block" }} />}
      </div>
      <div data-card-text style={{ flex: 1, minWidth: 0, overflow: "hidden", padding: "3mm", fontSize: "7.5pt", overflowWrap: "anywhere" }}>
        <div style={{ fontSize: "12pt", fontWeight: 700 }}>{card.name}</div>
        {card.thaiName && <div style={{ fontSize: "11pt" }}>{card.thaiName}</div>}
        {(card.sex.en || card.sex.th) && (
          <div style={{ marginTop: "1.5mm" }}>
            <b>{heading("sex", card.sex)}:</b> {[card.sex.en, card.sex.th].filter(Boolean).join(" / ")}
          </div>
        )}
        {card.year && (
          <div>
            <b>{heading("year", both)}:</b> {card.year}
          </div>
        )}
        {(card.description.en || card.description.th) && (
          <div style={{ marginTop: "1.5mm" }}>
            <b>{heading("description", card.description)}:</b>
            {card.description.en && <div lang="en">{card.description.en}</div>}
            {card.description.th && <div lang="th">{card.description.th}</div>}
          </div>
        )}
      </div>
    </div>
  );
}
