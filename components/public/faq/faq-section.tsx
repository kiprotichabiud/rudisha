"use client";

import { useState } from "react";

import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/components/ui/accordion";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { faqEntries, type FaqCategory } from "@/lib/faq-content";

const categories = [
  "All 8",
  "Reporting",
  "Matching",
  "Privacy",
  "Handover",
] as const;
type CategoryTab = (typeof categories)[number];

export function FaqSection() {
  const [selected, setSelected] = useState<CategoryTab>("All 8");
  const filtered =
    selected === "All 8"
      ? faqEntries
      : faqEntries.filter(
          (entry) => entry.category === (selected as FaqCategory),
        );

  return (
    <div>
      <Tabs
        value={selected}
        onValueChange={(value) => setSelected(value as CategoryTab)}
      >
        <TabsList
          aria-label="Filter questions by topic"
          className="flex h-auto w-full flex-wrap justify-start gap-1 rounded-full bg-secondary p-1"
        >
          {categories.map((category) => (
            <TabsTrigger
              key={category}
              value={category}
              className="h-10 flex-none rounded-full px-4 data-active:bg-foreground data-active:text-background"
            >
              {category}
            </TabsTrigger>
          ))}
        </TabsList>
      </Tabs>
      <Accordion defaultValue={["1"]} multiple={false} className="mt-6 gap-3">
        {filtered.map((entry) => (
          <AccordionItem
            key={entry.id}
            value={entry.id}
            className="rounded-card border border-border bg-card px-5 data-open:border-transparent data-open:bg-accent sm:px-7"
          >
            <AccordionTrigger className="items-center gap-5 py-5 text-base font-semibold hover:no-underline sm:text-lg **:data-[slot=accordion-trigger-icon]:hidden">
              <span>{entry.question}</span>
              <span
                aria-hidden="true"
                className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-secondary font-normal text-2xl text-foreground group-aria-expanded/accordion-trigger:bg-rust group-aria-expanded/accordion-trigger:text-background"
              >
                <span className="group-aria-expanded/accordion-trigger:hidden">
                  +
                </span>
                <span className="hidden group-aria-expanded/accordion-trigger:inline">
                  −
                </span>
              </span>
            </AccordionTrigger>
            <AccordionContent className="max-w-[760px] pb-6 text-[15px] leading-7 text-muted-foreground">
              {entry.answer}
            </AccordionContent>
          </AccordionItem>
        ))}
      </Accordion>
    </div>
  );
}
