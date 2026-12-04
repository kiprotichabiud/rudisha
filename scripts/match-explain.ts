import { figmaFound, figmaLost } from "../lib/matching/fixtures";
import { scorePair } from "../lib/matching";

const result = scorePair(figmaLost, figmaFound);
console.log("Matching fixture: Figma phone pair");
console.log(`Location:   ${result.scoreLocation}/30`);
console.log(`Text:       ${result.scoreText}/40`);
console.log(`Attributes: ${result.scoreAttributes}/30`);
console.log(
  `Total:      ${result.score}/100 (${result.band ?? "Below threshold"})`,
);
console.log(`Eligible:   ${result.eligible}`);
