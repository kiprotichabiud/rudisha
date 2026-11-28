export type FaqCategory = "Reporting" | "Matching" | "Privacy" | "Handover";

export interface FaqEntry {
  id: string;
  category: FaqCategory;
  question: string;
  answer: string;
}

export const faqEntries: FaqEntry[] = [
  {
    id: "1",
    category: "Reporting",
    question: "Is Rudisha free to use?",
    answer:
      "Yes. Reporting something lost or found, getting match suggestions and handing an item back are all free during the Nairobi pilot.",
  },
  {
    id: "2",
    category: "Matching",
    question: "How does Rudisha decide two reports match?",
    answer:
      "Every hour we compare reports on location, text and item details, then score each pair out of 100. Strong pairs are suggested to the owner as a possible match, never as a certainty.",
  },
  {
    id: "3",
    category: "Privacy",
    question: "Will other people see my photos or private details?",
    answer:
      "No. A public listing shows only the category, area and day. Photos, colour, lock screen and marks stay hidden until ownership is verified.",
  },
  {
    id: "4",
    category: "Privacy",
    question: "How do I prove an item is mine?",
    answer:
      "The finder sets two or three private questions only the owner can answer. You get three attempts per item, and the finder reviews your answers. Answers are stored encrypted.",
  },
  {
    id: "5",
    category: "Matching",
    question: "What if my answers are rejected?",
    answer:
      "You will see the rejected status and can try again until your attempts run out. After that the case stays open for other possible owners.",
  },
  {
    id: "6",
    category: "Handover",
    question: "How does the handover work?",
    answer:
      "After verification you agree on a public place to meet. The owner shows a one-time code, the finder enters it in the app, and that seals the handover so the right person walks away with the item.",
  },
  {
    id: "7",
    category: "Reporting",
    question: "Which areas does Rudisha cover?",
    answer:
      "The Nairobi pilot covers Westlands, CBD, Kilimani, Kasarani, Karen, Eastleigh, Ngong Rd and South B.",
  },
  {
    id: "8",
    category: "Reporting",
    question: "Do I need an account to report something I found?",
    answer:
      "Yes, a free account with a verified email, so every handover has a name and a trail behind it. It takes about two minutes.",
  },
];
